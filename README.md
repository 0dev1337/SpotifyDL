# SpotifyDL

Download any Spotify playlist as MP3 files with a desktop app. Paste a link, watch each track download, and find tagged MP3s with album art in your Music folder.

The app is built with [Wails v3](https://v3.wails.io) (Go backend) and a [Next.js](https://nextjs.org) frontend.

## Quick start

**Requirements:** [Go 1.26+](https://go.dev/dl/), [Node.js 20+](https://nodejs.org/), and the Wails CLI:

```bash
go install github.com/wailsapp/wails/v3/cmd/wails3@v3.1.0
wails3 doctor   # checks platform dependencies
```

Run in development mode, with hot reload for the UI:

```bash
git clone https://github.com/0dev1337/SpotifyDL.git
cd SpotifyDL
wails3 dev
```

To build an app you can share, see [Building for distribution](#building-for-distribution).

On first use, SpotifyDL downloads `ffmpeg` and `yt-dlp` automatically if they are not already installed.

## User guide

1. Paste a Spotify playlist link, for example `https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M`, and press **Get songs**. In Spotify, use **Share → Copy link to playlist**.
2. The first run shows progress while `ffmpeg` and `yt-dlp` are installed.
3. The playlist opens with every song selected. Click a song to deselect or select it, and **Shift-click** to select a range. Use **Select all** or **Clear**, or the checkbox in the table header.
4. Press the green download button. Each song shows a live indicator while it downloads, then a green check, or a red alert with the reason if it failed. Press the stop button to cancel.
5. When it's done, press **Open folder**. **Retry failed** downloads only the songs that failed, and **Choose more songs** returns to the selection.

To load another playlist, paste its link in the bar at the top of the window. The back button in the top-left corner (or **⌘[** / **Alt+←**) returns to the start screen. It's unavailable while songs are downloading.

### Settings

Open the gear icon in the top-right corner.

- **Downloads at a time** sets how many tracks download in parallel. The range is 1–50 and the default is 4. More is faster but uses more bandwidth and CPU.
- **Download folder** defaults to `~/Music/SpotifyDL`. Each playlist gets its own subfolder: `<Download folder>/<Playlist name>/Artist - Title.mp3`.

Settings are saved to `settings.json` in the app data folder, so they persist between launches.

### Where things live

| What | Location |
|------|----------|
| MP3s | `~/Music/SpotifyDL/<Playlist>/`, or the folder you choose in Settings |
| `ffmpeg` / `yt-dlp` | `tools/` in the repo during development; otherwise the app data folder: `~/Library/Application Support/SpotifyDL` (macOS), `%AppData%\SpotifyDL` (Windows), `~/.config/SpotifyDL` (Linux) |
| Settings | `settings.json` in the same app data folder |

## Building for distribution

Each platform is easiest to build on that platform. Output goes to `bin/` unless noted.

### Before the first release

1. **App icon:** put a 1024×1024 PNG at `build/appicon.png`, then run `wails3 task common:generate:icons` to create the macOS `.icns` and Windows `.ico`. The DMG background is `build/darwin/dmg-background.png`. Don't use the Spotify logo as the app icon if you distribute the app publicly: it's Spotify's trademark.
2. **Version and metadata:** edit `build/config.yml` (`version`, `companyName`, `copyright`, …), then run `wails3 task common:update:build-assets`. This copies the values into `Info.plist`, the Windows manifest and the Linux package configs.

### macOS

```bash
wails3 task darwin:package:universal   # bin/SpotifyDL.app for Apple Silicon + Intel
wails3 task darwin:create:dmg          # bin/SpotifyDL.dmg with drag-to-Applications
```

`wails3 task darwin:package:dmg` does both in one step, for the current architecture only.

**Signing and notarization.** Other Macs block apps that aren't notarized ("cannot be opened because Apple cannot check it"). You need an Apple Developer account and a *Developer ID Application* certificate in your keychain:

```bash
wails3 setup                           # one-time: choose the signing identity and store notarization credentials
wails3 task darwin:package:universal
wails3 task darwin:sign:notarize       # signs bin/SpotifyDL.app and submits it to Apple
wails3 task darwin:create:dmg          # build the .dmg after signing
```

After signing, use `create:dmg`, not `package:dmg`: `package:dmg` rebuilds the `.app` and discards the signature.

Unsigned builds still work for personal use. Right-click the app, choose **Open** and confirm, or run `xattr -cr /Applications/SpotifyDL.app`.

### Windows

On Windows, with [NSIS](https://nsis.sourceforge.io/) installed (`winget install NSIS.NSIS`):

```bash
wails3 task windows:package                 # NSIS installer: build/windows/nsis/SpotifyDL-installer.exe
wails3 task windows:package FORMAT=msix     # MSIX package instead
```

The installer includes a WebView2 bootstrapper for machines that don't have WebView2 yet. Unsigned installers show a SmartScreen warning. To sign with a code-signing certificate:

```bash
wails3 task windows:sign:installer SIGN_CERTIFICATE=path/to/cert.pfx
```

### Linux

```bash
wails3 task linux:package    # AppImage, .deb and .rpm
```

`linux:sign:packages PGP_KEY=…` signs the `.deb` and `.rpm` packages.

### Cross-compiling

From one machine you can cross-build with Docker: run `wails3 task setup:docker` once, then `wails3 build GOOS=windows` or `wails3 build GOOS=linux`. Native builds are faster and more reliable. For regular releases, use a CI matrix (`macos-latest`, `windows-latest`, `ubuntu-latest`) that installs Go, Node.js and `wails3` and runs each platform's package task.

### What users need

Nothing beyond the app. `ffmpeg` and `yt-dlp` download automatically on first use into the app data folder (see [Where things live](#where-things-live)). Installing [Deno](https://deno.com/) or [Node.js](https://nodejs.org/) makes YouTube downloads more reliable.

## Project layout

| Path | Purpose |
|------|---------|
| `main.go` | Wails app entry point. Embeds `frontend/out` |
| `internal/app` | `Downloader` service bound to the UI: settings, playlist loading, concurrent downloads, progress events |
| `internal/tools` | Finds, installs and updates `ffmpeg` and `yt-dlp` |
| `pkg/spotify`, `pkg/youtube` | Playlist fetching; search, download and tagging |
| `frontend/` | Next.js app (static export). `frontend/bindings` is generated by `wails3 generate bindings` |
| `build/` | Wails build config, icons and per-platform packaging |

## Troubleshooting

| Issue | What to try |
|-------|-------------|
| Downloads fail with YouTube errors | Install [Deno](https://deno.com/) or [Node.js](https://nodejs.org/) so yt-dlp can solve YouTube challenges |
| No cover art on old files | Re-download the track. Art is embedded during download |
| Tools not found or broken | Delete the `tools/` folder in the app data folder (or in the repo during development) and run again |
| `go build` says `pattern all:frontend/out: no matching files` | Build the frontend first: `wails3 build`, or `cd frontend && npm install && npm run build` |

## Disclaimer

For personal use only. Downloading copyrighted music may violate Spotify's Terms of Service and local laws. Use responsibly.

## License

[MIT](LICENSE)
