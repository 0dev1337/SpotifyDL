package youtube

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/0dev1337/SpotifyDL/internal/tools"
	"github.com/0dev1337/SpotifyDL/pkg/spotify"
)

const (
	downloadTimeout = 10 * time.Minute
)

// NewRunOutputDir creates a directory named after the playlist under root
// (e.g. ~/Music/SpotifyDL/My Playlist) to be used for all downloads in a
// single run, and returns its path.
func NewRunOutputDir(root, playlistName string) (string, error) {
	name := sanitizeFilename(playlistName)
	if name == "" {
		name = time.Now().Format("2006-01-02_15-04-05")
	}
	dir := filepath.Join(root, name)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", fmt.Errorf("create output dir: %w", err)
	}
	return dir, nil
}

func DownloadMusic(ctx context.Context, track spotify.TrackData, root string) error {
	paths, err := tools.Resolve("", "")
	if err != nil {
		return fmt.Errorf("resolve tools: %w", err)
	}
	outputDir, err := NewRunOutputDir(root, "")
	if err != nil {
		return err
	}
	return DownloadMusicWithPaths(ctx, track, paths, outputDir)
}

func DownloadMusicWithPaths(ctx context.Context, track spotify.TrackData, paths tools.Paths, outputDir string) error {
	if err := os.MkdirAll(outputDir, 0o755); err != nil {
		return fmt.Errorf("create output dir: %w", err)
	}

	query := searchQuery(track)
	outputTemplate := filepath.Join(outputDir, sanitizeFilename(baseFilename(track))+".%(ext)s")

	args := []string{
		"--ffmpeg-location", paths.FFmpeg,
		"--no-playlist",
		"--quiet",
		"--no-progress",
		"--no-update",
		"--remote-components", "ejs:github",
		"--extractor-args", "youtube:player_client=default,-android_sdkless",
		"--socket-timeout", "30",
		"--retries", "3",
		"-f", "bestaudio/best",
		"-x",
		"--audio-format", "mp3",
		"--audio-quality", "0",
		"-o", outputTemplate,
		"ytsearch1:" + query,
	}
	args = appendJSRuntimeArgs(args)

	ctx, cancel := context.WithTimeout(ctx, downloadTimeout)
	defer cancel()

	var stderr bytes.Buffer
	cmd := exec.CommandContext(ctx, paths.YTDLP, args...)
	cmd.Stdout = io.Discard
	cmd.Stderr = &stderr

	if err := cmd.Run(); err != nil {
		if ctx.Err() != nil && ctx.Err() != context.DeadlineExceeded {
			return fmt.Errorf("download cancelled for %q", track.Name)
		}
		if detail := strings.TrimSpace(stderr.String()); detail != "" {
			if idx := strings.LastIndex(detail, "\n"); idx >= 0 {
				detail = strings.TrimSpace(detail[idx+1:])
			}
			return fmt.Errorf("download failed for %q: %s", track.Name, detail)
		}
		return fmt.Errorf("download failed for %q", track.Name)
	}

	if err := embedMetadata(outputPath(outputDir, track), track); err != nil {
		return fmt.Errorf("embed metadata for %q: %w", track.Name, err)
	}

	return nil
}

func appendJSRuntimeArgs(args []string) []string {
	for _, runtime := range []string{"deno", "node"} {
		if path, err := exec.LookPath(runtime); err == nil {
			return append(args, "--js-runtimes", runtime+":"+path)
		}
	}
	return args
}

func searchQuery(track spotify.TrackData) string {
	artists := strings.Join(track.ArtistNames(), " ")
	if artists == "" {
		return track.Name
	}
	return artists + " - " + track.Name
}

func baseFilename(track spotify.TrackData) string {
	return searchQuery(track)
}

func sanitizeFilename(name string) string {
	replacer := strings.NewReplacer(
		`\`, "_",
		`/`, "_",
		`:`, "_",
		`*`, "_",
		`?`, "_",
		`"`, "_",
		`<`, "_",
		`>`, "_",
		`|`, "_",
	)
	return strings.TrimSpace(replacer.Replace(name))
}
