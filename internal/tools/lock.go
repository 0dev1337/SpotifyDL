package tools

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"time"
)

var ytdlpSetupMu sync.Mutex

func withYTDLPSetupLock(ctx context.Context, root string, fn func() error) error {
	ytdlpSetupMu.Lock()
	defer ytdlpSetupMu.Unlock()

	lockPath, err := ytdlpLockPath(root)
	if err != nil {
		return err
	}

	file, err := os.OpenFile(lockPath, os.O_CREATE|os.O_RDWR, 0o644)
	if err != nil {
		return fmt.Errorf("open yt-dlp lock: %w", err)
	}
	defer file.Close()

	for {
		if err := tryLockFile(file); err == nil {
			break
		}
		select {
		case <-ctx.Done():
			return fmt.Errorf("timed out waiting for other yt-dlp processes to finish")
		case <-time.After(500 * time.Millisecond):
		}
	}
	defer func() { _ = unlockFile(file) }()

	return fn()
}

func ytdlpLockPath(root string) (string, error) {
	dir, err := ToolsDir(root)
	if err != nil {
		return "", err
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", fmt.Errorf("create tools dir: %w", err)
	}
	return filepath.Join(dir, ".yt-dlp.lock"), nil
}

// defaultInstallRoot is where ffmpeg/yt-dlp are installed. During development
// (cwd inside the Go module) it is the module root; a packaged app, whose cwd
// is typically "/", uses the per-user config directory instead.
func defaultInstallRoot() string {
	if wd, err := os.Getwd(); err == nil {
		if moduleRoot := findModuleRoot(wd); moduleRoot != "" {
			return moduleRoot
		}
	}
	if dir := AppDataDir(); dir != "" {
		return dir
	}
	if wd, err := os.Getwd(); err == nil {
		return wd
	}
	return "."
}

// AppDataDir returns the per-user application data directory
// (e.g. ~/Library/Application Support/SpotifyDL), or "" if unavailable.
func AppDataDir() string {
	dir, err := os.UserConfigDir()
	if err != nil {
		return ""
	}
	return filepath.Join(dir, "SpotifyDL")
}
