"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { System } from "@wailsio/runtime";
import { useDownloader } from "@/lib/useDownloader";
import { PlaylistInput } from "./PlaylistInput";
import { PlaylistView } from "./PlaylistView";
import { SettingsDialog } from "./SettingsDialog";
import { Toast } from "./Toast";
import { ChevronLeftIcon, GearIcon, SpotifyLogo } from "./icons";

export function DownloaderApp() {
  const dl = useDownloader();
  const { state } = dl;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isMac = useSyncExternalStore(subscribeRuntimeConfig, detectMac, () => false);
  const [scrolled, setScrolled] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const running = state.run.state === "downloading" || state.run.state === "starting";
  const busy = state.view === "loading" || running;

  const canGoBack = state.view !== "home" && !running;
  const goBack = useCallback(() => {
    if (state.view === "loading") dl.cancel();
    dl.dispatch({ type: "goHome" });
  }, [state.view, dl]);

  // Cmd+[ (macOS) or Alt+Left goes back, as in Spotify and browsers.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const back = (e.metaKey && e.key === "[") || (e.altKey && e.key === "ArrowLeft");
      if (back && canGoBack && !settingsOpen) {
        e.preventDefault();
        goBack();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canGoBack, goBack, settingsOpen]);

  // A fresh playlist starts at the top.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [state.playlist]);

  const onPlaylist = state.view === "playlist" && state.playlist;
  const barColor = onPlaylist ? state.playlist!.color || "#535353" : "transparent";
  const barOpacity = onPlaylist ? Math.min(1, Math.max(0, (scrolled - 180) / 120)) : 0;

  return (
    <div className="relative h-full">
      <header
        className={`titlebar absolute inset-x-0 top-0 z-20 flex h-16 items-center gap-4 pr-4 ${isMac ? "pl-22" : "pl-5"}`}
      >
        <div
          className="pointer-events-none absolute inset-0 -z-10 transition-opacity duration-200"
          style={{
            background: `linear-gradient(rgb(0 0 0 / 0.5), rgb(0 0 0 / 0.5)), ${barColor}`,
            opacity: barOpacity,
          }}
        />
        {state.view !== "home" && (
          <button
            type="button"
            onClick={goBack}
            disabled={!canGoBack}
            aria-label="Back"
            title={canGoBack ? "Back" : "Cancel the download to go back"}
            className="grid size-8 shrink-0 place-items-center rounded-full bg-black/60 text-ink transition-[transform,opacity] hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
          >
            <ChevronLeftIcon />
          </button>
        )}
        <div className="flex shrink-0 items-center gap-2.5">
          <SpotifyLogo className="size-8 text-ink" />
          <span className="text-lg font-extrabold tracking-[-0.02em]">SpotifyDL</span>
        </div>

        <div className="flex min-w-0 flex-1 justify-center">
          {state.view !== "home" && (
            <PlaylistInput key={state.playlist?.id ?? "none"} onSubmit={dl.load} disabled={busy} />
          )}
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          disabled={busy}
          aria-label="Settings"
          title={busy ? "Settings are available when nothing is downloading" : "Settings"}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-black/40 text-muted transition-[color,transform] hover:scale-105 hover:text-ink disabled:opacity-40 disabled:hover:scale-100 disabled:hover:text-muted"
        >
          <GearIcon />
        </button>
      </header>

      <div
        ref={scrollRef}
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop)}
        className="scroll-area h-full overflow-y-auto"
      >
        {state.view === "home" && <HomeView onSubmit={dl.load} settings={dl.settings} />}
        {state.view === "loading" && <LoadingView detail={state.loadDetail} onCancel={dl.cancel} />}
        {onPlaylist && (
          <PlaylistView
            state={state}
            dispatch={dl.dispatch}
            onDownload={dl.download}
            onCancel={dl.cancel}
            onOpenFolder={dl.openFolder}
          />
        )}
      </div>

      {state.notice && (
        <Toast key={state.notice.at} message={state.notice.message} onDismiss={() => dl.dispatch({ type: "dismissNotice" })} />
      )}

      {settingsOpen && dl.settings && (
        <SettingsDialog
          settings={dl.settings}
          onWorkers={dl.setWorkers}
          onChooseFolder={dl.chooseFolder}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

function HomeView({
  onSubmit,
  settings,
}: {
  onSubmit: (v: string) => void;
  settings: ReturnType<typeof useDownloader>["settings"];
}) {
  return (
    <div
      className="flex min-h-full flex-col items-center justify-center px-8 pb-16 pt-24"
      style={{ background: "radial-gradient(120% 70% at 50% 0%, rgb(29 185 84 / 0.22), transparent 70%)" }}
    >
      <SpotifyLogo className="size-20 text-accent" />
      <h1 className="mt-8 max-w-xl text-center text-5xl font-black leading-[1.05] tracking-[-0.035em]">
        Your playlists, saved as MP3s.
      </h1>
      <p className="mt-4 max-w-md text-center text-lg leading-relaxed text-muted">
        Paste a playlist link, pick the songs you want, and each one is saved with its title, artist and album art.
      </p>
      <div className="mt-10 w-full max-w-xl">
        <PlaylistInput size="large" autoFocus onSubmit={onSubmit} />
      </div>
      <p className="mt-5 text-sm text-subtle">
        In Spotify, open a playlist and choose Share, then Copy link to playlist.
      </p>
      {settings && (
        <p className="mt-16 text-sm text-subtle">
          Songs are saved to <span className="text-muted">{prettyPath(settings.outputDir)}</span>
        </p>
      )}
    </div>
  );
}

function LoadingView({ detail, onCancel }: { detail: string; onCancel: () => void }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-6 px-8 pt-16" aria-live="polite">
      <span className="eq inline-flex h-10 items-end gap-1.5 [&>span]:w-2" aria-hidden>
        <span />
        <span />
        <span />
        <span />
      </span>
      <p className="text-lg font-semibold">{detail || "Getting things ready…"}</p>
      <button
        type="button"
        onClick={onCancel}
        className="rounded-full px-5 py-2 text-sm font-bold text-muted transition-colors hover:text-ink"
      >
        Cancel
      </button>
    </div>
  );
}

// Wails injects window._wails.environment by script and then fires this event.
function subscribeRuntimeConfig(onChange: () => void) {
  window.addEventListener("wails:runtime-config-ready", onChange);
  return () => window.removeEventListener("wails:runtime-config-ready", onChange);
}

function detectMac() {
  const env = (window as { _wails?: { environment?: unknown } })._wails?.environment;
  if (env) return System.IsMac();
  return /Mac/.test(navigator.platform);
}

export function prettyPath(path: string) {
  return path.replace(/^\/Users\/[^/]+/, "~").replace(/^\/home\/[^/]+/, "~");
}
