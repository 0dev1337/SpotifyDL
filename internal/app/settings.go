package app

import (
	"encoding/json"
	"os"
	"path/filepath"

	"github.com/0dev1337/SpotifyDL/internal/tools"
)

const (
	DefaultWorkers = 4
	MinWorkers     = 1
	MaxWorkers     = 50
)

// Settings are the user-adjustable options, persisted between launches.
type Settings struct {
	Workers   int    `json:"workers"`
	OutputDir string `json:"outputDir"`
}

func defaultSettings() Settings {
	return Settings{Workers: DefaultWorkers, OutputDir: defaultOutputDir()}
}

func defaultOutputDir() string {
	home, err := os.UserHomeDir()
	if err != nil {
		return "downloads"
	}
	return filepath.Join(home, "Music", "SpotifyDL")
}

func settingsPath() string {
	dir := tools.AppDataDir()
	if dir == "" {
		return ""
	}
	return filepath.Join(dir, "settings.json")
}

func loadSettings() Settings {
	s := defaultSettings()
	path := settingsPath()
	if path == "" {
		return s
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return s
	}
	_ = json.Unmarshal(data, &s)
	return s.normalized()
}

func saveSettings(s Settings) error {
	path := settingsPath()
	if path == "" {
		return nil
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	data, err := json.MarshalIndent(s, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(path, data, 0o644)
}

func (s Settings) normalized() Settings {
	s.Workers = clampWorkers(s.Workers)
	if s.OutputDir == "" {
		s.OutputDir = defaultOutputDir()
	}
	return s
}

func clampWorkers(workers int) int {
	return max(MinWorkers, min(MaxWorkers, workers))
}
