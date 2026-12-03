<div align="center">

<img src="docs/logo.png" alt="SpotifyDL logo" width="128" height="128">

# SpotifyDL

**Download Spotify playlists as tagged MP3s, from a desktop app.**

Paste a playlist link, choose the songs you want, and each one is saved with its title, artist, album and cover art.

[![Go](https://img.shields.io/badge/Go-1.26+-00ADD8?logo=go&logoColor=white)](https://go.dev)
[![Wails](https://img.shields.io/badge/Wails-v3-DF0000)](https://v3.wails.io)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![Platforms](https://img.shields.io/badge/platforms-macOS%20·%20Windows%20·%20Linux-1DB954)](#building-for-distribution)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[Features](#features) · [Getting started](#getting-started) · [Using the app](#using-the-app) · [Building for distribution](#building-for-distribution) · [Troubleshooting](#troubleshooting)

<br>

<img src="docs/screenshots/done.png" alt="A downloaded playlist in SpotifyDL, with the playlist header, an Open folder button and a list of songs marked as downloaded" width="880">

</div>

<br>

## Features

- **Pick exactly what you want.** Every song starts selected. Click to toggle, Shift-click for a range, or select all.
- **Fast, parallel downloads.** Up to 50 songs at once, with live progress for each song.
- **Properly tagged files.** Title, artists, album and cover art are written into every MP3.
- **Retry what failed.** Each failed song shows the reason, and one click retries only those songs.
- **Nothing to install by hand.** `ffmpeg` and `yt-dlp` are downloaded and kept up to date automatically.
- **Feels at home.** A dark, Spotify-style interface with each playlist's own colours.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/home.png" alt="Start screen with a field for a playlist link"></td>
    <td width="50%"><img src="docs/screenshots/select.png" alt="Song list with checkboxes; four songs are deselected"></td>
  </tr>
  <tr>
    <td align="center"><b>Paste a link</b></td>
    <td align="center"><b>Choose your songs</b></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/downloading.png" alt="Songs downloading, with checks for finished songs and an error on one"></td>
    <td width="50%"><img src="docs/screenshots/settings.png" alt="Settings dialog with a downloads-at-a-time slider and a download folder"></td>
  </tr>
  <tr>
    <td align="center"><b>Watch them download</b></td>
    <td align="center"><b>Tune the settings</b></td>
  </tr>
</table>

## Getting started

You'll need [Go 1.26+](https://go.dev/dl/), [Node.js 20+](https://nodejs.org/) and the Wails CLI:

```bash
go install github.com/wailsapp/wails/v3/cmd/wails3@v3.1.0
wails3 doctor        # checks your platform's dependencies
```

Then clone and run the app in development mode (the UI hot-reloads as you edit):

```bash
git clone https://github.com/0dev1337/SpotifyDL.git
cd SpotifyDL
wails3 dev
```

To make an app you can install or share, see [Building for distribution](#building-for-distribution).

## Using the app

1. **Paste a playlist link** and press **Get songs**. In Spotify, open the playlist and choose **Share → Copy link to playlist**. On the first run, `ffmpeg` and `yt-dlp` are installed while you wait.
2. **Choose songs.** Every song starts selected. Click a song to toggle it, **Shift-click** to select a range, or use **Select all**, **Clear** or the checkbox in the table header.
3. **Download.** Press the green button. A song shows animated bars while it downloads, then a green check, or a red alert with the reason if it failed. The stop button cancels.
4. **Finish up.** **Open folder** shows your files, **Retry failed** downloads only the songs that failed, and **Choose more songs** returns to the selection.

Paste another link in the top bar to switch playlists. The back button (**⌘[** or **Alt+←**) returns to the start screen.

### Settings

Open the gear icon in the top-right corner.

| Setting | What it does |
|---|---|
| **Downloads at a time** | How many songs download in parallel, 1–50 (default 4). Higher is faster but uses more bandwidth and CPU. |
| **Download folder** | Where songs are saved (default `~/Music/SpotifyDL`). Each playlist gets its own folder: `<folder>/<Playlist>/Artist - Title.mp3` |

Settings are saved to `settings.json` and kept between launches.

### Where things live

| What | Location |
|---|---|
| Your MP3s | `~/Music/SpotifyDL/<Playlist>/`, or the folder chosen in Settings |
| `ffmpeg`, `yt-dlp` and `settings.json` | macOS: `~/Library/Application Support/SpotifyDL`<br>Windows: `%AppData%\SpotifyDL`<br>Linux: `~/.config/SpotifyDL`<br>While developing, the tools go in `tools/` in the repo instead. |

## Building for distribution

Build each platform on that platform; output goes to `bin/` unless noted. The app icon, DMG artwork and installer icons are already set up from the logo in `build/`.

<details open>
<summary><b>macOS: .app and .dmg</b></summary>

<br>

```bash
wails3 task darwin:package:dmg          # bin/SpotifyDL.dmg for this Mac's architecture
```

For one build that runs on both Apple Silicon and Intel:

```bash
wails3 task darwin:package:universal    # bin/SpotifyDL.app (universal)
wails3 task darwin:create:dmg           # bin/SpotifyDL.dmg from that .app
```

**Signing and notarization.** Other Macs block apps that aren't notarized. You need an Apple Developer account and a *Developer ID Application* certificate:

```bash
wails3 setup                            # once: choose the signing identity, store notarization credentials
wails3 task darwin:package:universal
wails3 task darwin:sign:notarize        # signs bin/SpotifyDL.app and submits it to Apple
wails3 task darwin:create:dmg           # make the .dmg after signing
```

> [!IMPORTANT]
> After signing, use `darwin:create:dmg`, not `darwin:package:dmg`. `darwin:package:dmg` rebuilds the `.app` and discards the signature.

Unsigned builds still work for personal use. Right-click the app, choose **Open**, and confirm, or run `xattr -cr /Applications/SpotifyDL.app`.

</details>

<details>
<summary><b>macOS: .pkg installer</b></summary>

<br>

Wails doesn't build `.pkg` files, but Apple's `pkgbuild` and `productbuild` do:

```bash
wails3 task darwin:package:universal

rm -rf bin/pkgroot && mkdir -p bin/pkgroot/Applications
cp -R bin/SpotifyDL.app bin/pkgroot/Applications/

# Install to /Applications even if a copy of the app exists elsewhere
pkgbuild --analyze --root bin/pkgroot bin/component.plist
plutil -replace 0.BundleIsRelocatable -bool NO bin/component.plist

pkgbuild --root bin/pkgroot --component-plist bin/component.plist --install-location / \
  --identifier io.github.0dev1337.spotifydl --version 1.0.0 bin/SpotifyDL-component.pkg
productbuild --package bin/SpotifyDL-component.pkg bin/SpotifyDL.pkg
```

To sign it, add `--sign "Developer ID Installer: Your Name (TEAMID)"` to `productbuild`. That needs a *Developer ID Installer* certificate, which is separate from the Application certificate. Then notarize it:

```bash
xcrun notarytool submit bin/SpotifyDL.pkg --keychain-profile "<profile>" --wait
xcrun stapler staple bin/SpotifyDL.pkg
```

</details>

<details>
<summary><b>Windows: installer</b></summary>

<br>

On Windows, with [NSIS](https://nsis.sourceforge.io/) installed (`winget install NSIS.NSIS`):

```bash
wails3 task windows:package                  # build/windows/nsis/SpotifyDL-installer.exe
wails3 task windows:package FORMAT=msix      # or an MSIX package
```

The installer includes a WebView2 bootstrapper for PCs that don't have it yet. Unsigned installers show a SmartScreen warning. To sign one:

```bash
wails3 task windows:sign:installer SIGN_CERTIFICATE=path/to/cert.pfx
```

</details>

<details>
<summary><b>Linux: AppImage, .deb, .rpm</b></summary>

<br>

```bash
wails3 task linux:package                    # AppImage, .deb and .rpm in bin/
wails3 task linux:sign:packages PGP_KEY=…    # optional: sign the .deb and .rpm
```

</details>

<details>
<summary><b>Cross-compiling and CI</b></summary>

<br>

From one machine you can cross-build with Docker: run `wails3 task setup:docker` once, then `wails3 build GOOS=windows` or `wails3 build GOOS=linux`. Native builds are faster and more reliable. For regular releases, use a CI matrix (`macos-latest`, `windows-latest`, `ubuntu-latest`) that installs Go, Node.js and `wails3` and runs each platform's package task.

</details>

<details>
<summary><b>Changing the icon, version or DMG artwork</b></summary>

<br>

| To change | Edit | Then run |
|---|---|---|
| App icon | `build/appicon.png` (1024×1024, rounded, used for `.icns`, `.ico` and Linux)<br>`build/appicon.icon/Assets/logo.png` (1024×1024 full-bleed square, used by macOS 26+) | `wails3 task common:generate:icons` |
| DMG file icon | `build/darwin/dmg-file-icon.png` | `wails3 task common:generate:icons` |
| DMG background | `build/darwin/dmg-background.tiff` (540×380 with a 2× version; make it with `tiffutil -cathidpicheck bg.png bg@2x.png -out dmg-background.tiff`) | none |
| Version, company, copyright | `build/config.yml` | `wails3 task common:update:build-assets` |

</details>

**What users need:** nothing beyond the app. `ffmpeg` and `yt-dlp` download on first use. Installing [Deno](https://deno.com/) or [Node.js](https://nodejs.org/) makes YouTube downloads more reliable.

## Project layout

```
SpotifyDL/
├── main.go               Wails entry point; embeds the built frontend
├── internal/app/         Service the UI calls: settings, playlist loading, downloads, progress events
├── internal/tools/       Finds, installs and updates ffmpeg and yt-dlp
├── pkg/spotify/          Fetches playlists from Spotify
├── pkg/youtube/          Finds, downloads and tags each song
├── frontend/             Next.js app (static export)
│   └── bindings/         Generated by `wails3 generate bindings`
├── build/                Wails config, icons and packaging for each platform
└── docs/                 Logo and screenshots for this README
```

## Troubleshooting

| Problem | What to try |
|---|---|
| Downloads fail with YouTube errors | Install [Deno](https://deno.com/) or [Node.js](https://nodejs.org/) so `yt-dlp` can solve YouTube's challenges. |
| "Sign in to confirm your age" on a song | YouTube age-restricts some videos; those songs can't be downloaded without an account. |
| Tools missing or broken | Delete the `tools/` folder inside the app data folder ([Where things live](#where-things-live)) and start a download again. |
| macOS says the app "can't be opened" | It isn't notarized. Right-click → **Open**, or run `xattr -cr /Applications/SpotifyDL.app`. |
| `go build` says `pattern all:frontend/out: no matching files` | Build the frontend first: `wails3 build`, or `cd frontend && npm install && npm run build`. |

## Disclaimer

SpotifyDL is an independent project and is not affiliated with, endorsed by or sponsored by Spotify. It's for personal use only. Downloading copyrighted music may break Spotify's Terms of Service and the law where you live, so use it responsibly.

## License

[MIT](LICENSE)
