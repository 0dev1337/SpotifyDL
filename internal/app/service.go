// Package app exposes SpotifyDL's download pipeline to the Wails frontend.
package app

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"sync"
	"time"

	"github.com/0dev1337/SpotifyDL/internal/tools"
	"github.com/0dev1337/SpotifyDL/pkg/spotify"
	"github.com/0dev1337/SpotifyDL/pkg/youtube"
	"github.com/wailsapp/wails/v3/pkg/application"
)

// Downloader is the Wails service bound to the frontend.
//
// The flow is two-step: LoadPlaylist fetches the playlist (installing tools on
// first use) and emits playlist:loaded; DownloadTracks then downloads the
// tracks the user selected from it.
type Downloader struct {
	mu         sync.Mutex
	settings   Settings
	busy       bool
	cancel     context.CancelFunc
	loaded     *loadedPlaylist
	lastRunDir string
}

type loadedPlaylist struct {
	name   string
	tracks []spotify.TrackData
	paths  tools.Paths
}

func NewDownloader() *Downloader {
	return &Downloader{settings: loadSettings()}
}

func (d *Downloader) ServiceShutdown() error {
	d.Cancel()
	return nil
}

// GetSettings returns the current settings.
func (d *Downloader) GetSettings() Settings {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.settings
}

// SetWorkers sets the number of concurrent downloads (clamped to 1–50).
func (d *Downloader) SetWorkers(workers int) (Settings, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.settings.Workers = clampWorkers(workers)
	return d.settings, saveSettings(d.settings)
}

// ChooseOutputDir shows a native folder picker and stores the chosen folder.
// The settings are returned unchanged if the dialog is cancelled.
func (d *Downloader) ChooseOutputDir() (Settings, error) {
	current := d.GetSettings()
	dir, err := application.Get().Dialog.OpenFile().
		SetTitle("Choose download folder").
		SetButtonText("Choose").
		CanChooseDirectories(true).
		CanChooseFiles(false).
		CanCreateDirectories(true).
		SetDirectory(existingDir(current.OutputDir)).
		PromptForSingleSelection()
	if err != nil {
		return current, err
	}
	if dir == "" {
		return current, nil
	}

	d.mu.Lock()
	defer d.mu.Unlock()
	d.settings.OutputDir = dir
	return d.settings, saveSettings(d.settings)
}

// OpenOutputDir opens the last run's folder (or the download root) in the
// system file manager.
func (d *Downloader) OpenOutputDir() error {
	d.mu.Lock()
	dir := d.lastRunDir
	if dir == "" {
		dir = d.settings.OutputDir
	}
	d.mu.Unlock()

	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	return application.Get().Browser.OpenFile(dir)
}

// LoadPlaylist validates the playlist URL/ID and fetches it in the
// background. It emits load:progress, then playlist:loaded or load:error.
func (d *Downloader) LoadPlaylist(input string) error {
	id := ParsePlaylistID(input)
	if id == "" {
		return errors.New("That doesn't look like a playlist link. Copy it from Spotify with Share → Copy link to playlist.")
	}

	ctx, err := d.begin()
	if err != nil {
		return err
	}

	go func() {
		defer d.end()
		resp, paths, err := loadPlaylist(ctx, id, func(detail string) {
			emit(EventLoadProgress, LoadProgress{Detail: detail})
		})
		if err != nil {
			emit(EventLoadError, LoadError{Message: err.Error(), Cancelled: ctx.Err() != nil})
			return
		}
		tracks := resp.Tracks()
		if len(tracks) == 0 {
			emit(EventLoadError, LoadError{Message: "This playlist has no tracks to download."})
			return
		}

		d.mu.Lock()
		d.loaded = &loadedPlaylist{name: resp.Data.PlaylistV2.Name, tracks: tracks, paths: paths}
		d.mu.Unlock()
		emit(EventPlaylistLoaded, toPlaylist(id, resp, tracks))
	}()
	return nil
}

// DownloadTracks downloads the given tracks (indices into the loaded
// playlist's track list) in the background.
func (d *Downloader) DownloadTracks(indices []int) error {
	d.mu.Lock()
	loaded := d.loaded
	settings := d.settings
	d.mu.Unlock()

	if loaded == nil {
		return errors.New("Load a playlist first.")
	}
	indices = validIndices(indices, len(loaded.tracks))
	if len(indices) == 0 {
		return errors.New("Select at least one song.")
	}

	outputDir, err := youtube.NewRunOutputDir(settings.OutputDir, loaded.name)
	if err != nil {
		return err
	}

	ctx, err := d.begin()
	if err != nil {
		return err
	}
	d.mu.Lock()
	d.lastRunDir = outputDir
	d.mu.Unlock()

	go func() {
		defer d.end()
		emit(EventDownloadStarted, DownloadStarted{OutputDir: outputDir, Workers: settings.Workers, Indices: indices})
		start := time.Now()
		succeeded, failed := downloadAll(ctx, loaded.tracks, indices, settings.Workers, loaded.paths, outputDir)
		emit(EventDownloadFinished, DownloadFinished{
			Succeeded: succeeded,
			Failed:    failed,
			Cancelled: ctx.Err() != nil,
			ElapsedMs: time.Since(start).Milliseconds(),
		})
	}()
	return nil
}

// Cancel stops the active load or download, if any.
func (d *Downloader) Cancel() {
	d.mu.Lock()
	cancel := d.cancel
	d.mu.Unlock()
	if cancel != nil {
		cancel()
	}
}

func (d *Downloader) begin() (context.Context, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.busy {
		return nil, errors.New("Wait for the current download to finish, or cancel it.")
	}
	ctx, cancel := context.WithCancel(context.Background())
	d.busy = true
	d.cancel = cancel
	return ctx, nil
}

func (d *Downloader) end() {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.cancel != nil {
		d.cancel()
	}
	d.busy = false
	d.cancel = nil
}

func loadPlaylist(ctx context.Context, playlistID string, onProgress func(string)) (*spotify.PlaylistResponse, tools.Paths, error) {
	onProgress("Getting things ready…")

	installCtx, cancel := context.WithTimeout(ctx, 45*time.Minute)
	defer cancel()

	paths, err := tools.ResolveOrInstallWithProgress(installCtx, "", "", onProgress)
	if err != nil {
		return nil, tools.Paths{}, fmt.Errorf("dependencies: %w", err)
	}
	if err := tools.WarmupYTDLP(installCtx, paths, onProgress); err != nil {
		return nil, tools.Paths{}, fmt.Errorf("prepare yt-dlp: %w", err)
	}

	onProgress("Fetching playlist…")
	client, err := spotify.NewClient()
	if err != nil {
		return nil, tools.Paths{}, fmt.Errorf("create client: %w", err)
	}
	if err := client.Setup(); err != nil {
		return nil, tools.Paths{}, fmt.Errorf("connect to Spotify: %w", err)
	}
	if ctx.Err() != nil {
		return nil, tools.Paths{}, ctx.Err()
	}
	playlist, err := client.GetPlaylist(playlistID)
	if err != nil {
		return nil, tools.Paths{}, fmt.Errorf("fetch playlist: %w", err)
	}
	if ctx.Err() != nil {
		return nil, tools.Paths{}, ctx.Err()
	}
	return playlist, paths, nil
}

func downloadAll(ctx context.Context, tracks []spotify.TrackData, indices []int, workers int, paths tools.Paths, outputDir string) (succeeded, failed int) {
	workers = min(clampWorkers(workers), len(indices))

	jobs := make(chan int, len(indices))
	for _, i := range indices {
		jobs <- i
	}
	close(jobs)

	var (
		wg      sync.WaitGroup
		countMu sync.Mutex
	)
	for range workers {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := range jobs {
				if ctx.Err() != nil {
					return
				}
				emit(EventTrackStarted, TrackStarted{Index: i})
				err := youtube.DownloadMusicWithPaths(ctx, tracks[i], paths, outputDir)

				done := TrackCompleted{Index: i}
				countMu.Lock()
				if err != nil {
					failed++
					done.Error = err.Error()
				} else {
					succeeded++
				}
				countMu.Unlock()
				emit(EventTrackCompleted, done)
			}
		}()
	}
	wg.Wait()
	return succeeded, failed
}

// validIndices returns the sorted, de-duplicated indices that are in range.
func validIndices(indices []int, n int) []int {
	out := make([]int, 0, len(indices))
	for _, i := range indices {
		if i >= 0 && i < n {
			out = append(out, i)
		}
	}
	slices.Sort(out)
	return slices.Compact(out)
}

func existingDir(dir string) string {
	for dir != "" {
		if info, err := os.Stat(dir); err == nil && info.IsDir() {
			return dir
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			break
		}
		dir = parent
	}
	home, _ := os.UserHomeDir()
	return home
}
