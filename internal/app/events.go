package app

import "github.com/wailsapp/wails/v3/pkg/application"

// Event names emitted to the frontend.
const (
	EventLoadProgress     = "load:progress"
	EventLoadError        = "load:error"
	EventPlaylistLoaded   = "playlist:loaded"
	EventDownloadStarted  = "download:started"
	EventTrackStarted     = "track:started"
	EventTrackCompleted   = "track:completed"
	EventDownloadFinished = "download:finished"
)

type LoadProgress struct {
	Detail string `json:"detail"`
}

type LoadError struct {
	Message   string `json:"message"`
	Cancelled bool   `json:"cancelled"`
}

type DownloadStarted struct {
	OutputDir string `json:"outputDir"`
	Workers   int    `json:"workers"`
	Indices   []int  `json:"indices"`
}

type TrackStarted struct {
	Index int `json:"index"`
}

type TrackCompleted struct {
	Index int    `json:"index"`
	Error string `json:"error,omitempty"`
}

type DownloadFinished struct {
	Succeeded int   `json:"succeeded"`
	Failed    int   `json:"failed"`
	Cancelled bool  `json:"cancelled"`
	ElapsedMs int64 `json:"elapsedMs"`
}

func init() {
	application.RegisterEvent[LoadProgress](EventLoadProgress)
	application.RegisterEvent[LoadError](EventLoadError)
	application.RegisterEvent[Playlist](EventPlaylistLoaded)
	application.RegisterEvent[DownloadStarted](EventDownloadStarted)
	application.RegisterEvent[TrackStarted](EventTrackStarted)
	application.RegisterEvent[TrackCompleted](EventTrackCompleted)
	application.RegisterEvent[DownloadFinished](EventDownloadFinished)
}

func emit(name string, data any) {
	if app := application.Get(); app != nil {
		app.Event.Emit(name, data)
	}
}
