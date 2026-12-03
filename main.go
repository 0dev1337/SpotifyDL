package main

import (
	"embed"
	"log"

	"github.com/0dev1337/SpotifyDL/internal/app"
	"github.com/wailsapp/wails/v3/pkg/application"
)

//go:embed all:frontend/out
var assets embed.FS

func main() {
	wailsApp := application.New(application.Options{
		Name:        "SpotifyDL",
		Description: "Download Spotify playlists as MP3",
		Services: []application.Service{
			application.NewService(app.NewDownloader()),
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	wailsApp.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:     "SpotifyDL",
		Width:     980,
		Height:    720,
		MinWidth:  720,
		MinHeight: 560,
		Mac: application.MacWindow{
			InvisibleTitleBarHeight: 52,
			Backdrop:                application.MacBackdropTranslucent,
			TitleBar:                application.MacTitleBarHiddenInset,
		},
		BackgroundColour: application.NewRGB(18, 18, 18),
		URL:              "/",
	})

	if err := wailsApp.Run(); err != nil {
		log.Fatal(err)
	}
}
