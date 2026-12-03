"use client";

import { memo, useEffect, useState } from "react";
import type { State, Track, TrackStatus, useDownloader } from "@/lib/useDownloader";
import {
  AlertIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  DownloadIcon,
  Equalizer,
  FolderIcon,
  SpotifyLogo,
  Spinner,
  StopIcon,
} from "./icons";
import { prettyPath } from "./DownloaderApp";

type DispatchFn = ReturnType<typeof useDownloader>["dispatch"];

interface Props {
  state: State;
  dispatch: DispatchFn;
  onDownload: (indices: number[]) => void;
  onCancel: () => void;
  onOpenFolder: () => void;
}

const FALLBACK_COLOR = "#535353";
const GRID =
  "grid grid-cols-[2.5rem_minmax(0,1fr)_4.5rem] min-[900px]:grid-cols-[2.5rem_minmax(0,4fr)_minmax(0,3fr)_4.5rem] items-center gap-4";

export function PlaylistView({ state, dispatch, onDownload, onCancel, onOpenFolder }: Props) {
  const playlist = state.playlist!;
  const tracks = playlist.tracks ?? [];
  const color = playlist.color || FALLBACK_COLOR;
  const selecting = state.run.state === "select";
  const runSet = new Set(state.run.indices);

  return (
    <div>
      <Header state={state} color={color} />

      <div
        className="min-h-[60vh] pb-16"
        style={{ background: `linear-gradient(color-mix(in srgb, ${color} 32%, #121212), #121212 15rem)` }}
      >
        <ActionBar
          state={state}
          dispatch={dispatch}
          onDownload={onDownload}
          onCancel={onCancel}
          onOpenFolder={onOpenFolder}
        />

        <div className="px-6" role="table" aria-label={`Songs in ${playlist.name}`}>
          <TableHeader state={state} dispatch={dispatch} />
          <div role="rowgroup" className="pt-2">
            {tracks.map((t) => (
              <Row
                key={t.index}
                track={t}
                selecting={selecting}
                selected={state.selected.has(t.index)}
                inRun={runSet.has(t.index)}
                status={state.statuses[t.index] ?? "idle"}
                error={state.errors[t.index]}
                dispatch={dispatch}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Header({ state, color }: { state: State; color: string }) {
  const p = state.playlist!;
  const count = p.tracks?.length ?? 0;
  const fromSpotify = p.owner.toLowerCase() === "spotify";

  return (
    <section
      className="flex items-end gap-7 px-8 pb-7 pt-24"
      style={{ background: `linear-gradient(${color}, color-mix(in srgb, ${color} 55%, #121212))` }}
    >
      {p.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={p.coverUrl}
          alt=""
          draggable={false}
          className="size-[clamp(9rem,22vw,14.5rem)] shrink-0 rounded-md object-cover shadow-[0_8px_48px_rgb(0_0_0/0.5)]"
        />
      ) : (
        <div className="grid size-[clamp(9rem,22vw,14.5rem)] shrink-0 place-items-center rounded-md bg-highlight shadow-[0_8px_48px_rgb(0_0_0/0.5)]">
          <SpotifyLogo className="size-16 text-subtle" />
        </div>
      )}

      <div className="min-w-0 pb-1">
        <p className="text-sm font-semibold">Playlist</p>
        <h1
          className="mt-1 line-clamp-2 break-words pb-[0.08em] font-black leading-[0.98] tracking-[-0.04em]"
          style={{ fontSize: titleSize(p.name) }}
        >
          {p.name}
        </h1>
        {p.description && <p className="mt-3 line-clamp-2 max-w-3xl text-sm text-ink/70">{p.description}</p>}
        <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm">
          {fromSpotify && <SpotifyLogo className="size-5 text-ink" />}
          {p.owner && <span className="font-bold">{p.owner}</span>}
          {p.followers > 0 && (
            <span className="text-ink/70">• {new Intl.NumberFormat().format(p.followers)} saves</span>
          )}
          <span className="text-ink/70">
            • {count} {count === 1 ? "song" : "songs"}, {formatTotal(p.totalDurationMs)}
          </span>
        </p>
      </div>
    </section>
  );
}

function titleSize(name: string) {
  if (name.length > 40) return "clamp(2rem, 4.5vw, 3rem)";
  if (name.length > 18) return "clamp(2.5rem, 6vw, 4.5rem)";
  return "clamp(3rem, 8vw, 6rem)";
}

function ActionBar({ state, dispatch, onDownload, onCancel, onOpenFolder }: Omit<Props, "state"> & { state: State }) {
  const { run } = state;
  const total = state.playlist?.tracks?.length ?? 0;
  const selectedCount = state.selected.size;
  const elapsed = useElapsed(run.state === "downloading" ? run.startedAt : 0, run.elapsedMs);
  const runTotal = run.indices.length;
  const completed = run.succeeded + run.failed;

  const bigButton =
    "grid size-14 shrink-0 place-items-center rounded-full bg-accent text-black shadow-[0_8px_16px_rgb(0_0_0/0.3)] transition-[transform,background-color] hover:scale-[1.04] hover:bg-accent-bright active:scale-100 disabled:scale-100 disabled:bg-press disabled:text-subtle disabled:shadow-none";
  const pill =
    "flex h-10 items-center gap-2 rounded-full px-5 text-sm font-bold transition-[transform,border-color] hover:scale-[1.04] active:scale-100";

  return (
    <div className="px-8 py-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        {run.state === "select" && (
          <>
            <button
              type="button"
              className={bigButton}
              disabled={selectedCount === 0}
              onClick={() => onDownload([...state.selected].sort((a, b) => a - b))}
              aria-label={`Download ${selectedCount} ${selectedCount === 1 ? "song" : "songs"}`}
              title={selectedCount === 0 ? "Select songs to download" : "Download selected songs"}
            >
              <DownloadIcon />
            </button>
            <div className="min-w-0">
              <p className="font-bold">
                {selectedCount === 0
                  ? "No songs selected"
                  : selectedCount === total
                    ? `Download all ${total} ${total === 1 ? "song" : "songs"}`
                    : `Download ${selectedCount} of ${total} songs`}
              </p>
              <p className="text-sm text-muted">Click songs to choose. Shift-click selects a range.</p>
            </div>
            <div className="ml-auto flex gap-1">
              <TextButton onClick={() => dispatch({ type: "selectAll", on: true })} disabled={selectedCount === total}>
                Select all
              </TextButton>
              <TextButton onClick={() => dispatch({ type: "selectAll", on: false })} disabled={selectedCount === 0}>
                Clear
              </TextButton>
            </div>
          </>
        )}

        {run.state === "starting" && (
          <>
            <span className={bigButton} aria-hidden>
              <Spinner className="size-6" />
            </span>
            <p className="font-bold">Starting…</p>
          </>
        )}

        {run.state === "downloading" && (
          <>
            <button type="button" className={bigButton} onClick={onCancel} aria-label="Cancel download" title="Cancel">
              <StopIcon />
            </button>
            <div className="min-w-0" aria-live="polite">
              <p className="font-bold">
                Downloading {completed} of {runTotal}
              </p>
              <p className="flex gap-3 text-sm text-muted">
                <span>{formatClock(elapsed)}</span>
                {run.failed > 0 && <span className="text-danger">{run.failed} failed</span>}
              </p>
            </div>
          </>
        )}

        {run.state === "done" && (
          <>
            <button
              type="button"
              onClick={onOpenFolder}
              className="flex h-14 items-center gap-2.5 rounded-full bg-accent px-7 font-bold text-black shadow-[0_8px_16px_rgb(0_0_0/0.3)] transition-[transform,background-color] hover:scale-[1.04] hover:bg-accent-bright active:scale-100"
            >
              <FolderIcon className="size-5" />
              Open folder
            </button>
            <div className="min-w-0" aria-live="polite">
              <p className="font-bold">
                {run.cancelled
                  ? `Stopped after ${completed} of ${runTotal} songs`
                  : `Downloaded ${run.succeeded} of ${runTotal} ${runTotal === 1 ? "song" : "songs"}`}
              </p>
              <p className="flex gap-3 text-sm text-muted">
                <span className="truncate" title={run.outputDir}>
                  {prettyPath(run.outputDir)}
                </span>
                {run.failed > 0 && <span className="shrink-0 text-danger">{run.failed} failed</span>}
              </p>
            </div>
            <div className="ml-auto flex gap-2">
              {run.failed > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const failed = state.statuses.flatMap((s, i) => (s === "failed" ? [i] : []));
                    dispatch({ type: "selectFailed" });
                    onDownload(failed);
                  }}
                  className={`${pill} border border-subtle hover:border-ink`}
                >
                  Retry {run.failed} failed
                </button>
              )}
              <button
                type="button"
                onClick={() => dispatch({ type: "backToSelect" })}
                className={`${pill} border border-subtle hover:border-ink`}
              >
                Choose more songs
              </button>
            </div>
          </>
        )}
      </div>

      {(run.state === "downloading" || run.state === "done") && runTotal > 0 && (
        <div
          className="mt-5 h-1 overflow-hidden rounded-full bg-ink/20"
          role="progressbar"
          aria-label="Download progress"
          aria-valuemin={0}
          aria-valuemax={runTotal}
          aria-valuenow={completed}
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
            style={{ width: `${(completed / runTotal) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}

function TextButton({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className="rounded-full px-3 py-2 text-sm font-bold text-muted transition-colors hover:text-ink disabled:text-subtle disabled:hover:text-subtle"
    >
      {children}
    </button>
  );
}

function TableHeader({ state, dispatch }: { state: State; dispatch: DispatchFn }) {
  const total = state.playlist?.tracks?.length ?? 0;
  const selecting = state.run.state === "select";
  const all = state.selected.size === total && total > 0;
  const some = state.selected.size > 0 && !all;

  return (
    <div
      role="row"
      className={`${GRID} sticky top-16 z-10 -mx-6 h-9 border-b border-ink/10 bg-canvas px-10 text-sm text-muted`}
    >
      <span role="columnheader" className="flex justify-end">
        {selecting ? (
          <label className="relative flex cursor-pointer" title={all ? "Clear selection" : "Select all"}>
            <input
              type="checkbox"
              className="peer sr-only"
              checked={all}
              ref={(el) => {
                if (el) el.indeterminate = some;
              }}
              onChange={() => dispatch({ type: "selectAll", on: !all })}
              aria-label="Select all songs"
            />
            <Box checked={all} mixed={some} />
          </label>
        ) : (
          "#"
        )}
      </span>
      <span role="columnheader">Title</span>
      <span role="columnheader" className="hidden min-[900px]:block">
        Album
      </span>
      <span role="columnheader" className="flex justify-end pr-2" aria-label="Duration">
        <ClockIcon />
      </span>
    </div>
  );
}

function Box({ checked, mixed }: { checked: boolean; mixed?: boolean }) {
  return (
    <span
      className={`grid size-4 place-items-center rounded-[3px] border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink ${
        checked || mixed ? "border-accent bg-accent text-black" : "border-muted bg-transparent"
      }`}
      aria-hidden
    >
      {checked && <CheckIcon className="size-3" />}
      {mixed && <span className="h-0.5 w-2 rounded bg-black" />}
    </span>
  );
}

// Shift state of the most recent row click, read by the checkbox's onChange.
const lastClick = { shift: false, index: -1 };

interface RowProps {
  track: Track;
  selecting: boolean;
  selected: boolean;
  inRun: boolean;
  status: TrackStatus;
  error?: string;
  dispatch: DispatchFn;
}

const Row = memo(function Row({ track: t, selecting, selected, inRun, status, error, dispatch }: RowProps) {
  const active = status === "active";
  const dimmed = selecting ? !selected : !inRun && status !== "done";

  const content = (
    <>
      <span className="flex justify-end tabular-nums text-muted">
        <LeadCell selecting={selecting} selected={selected} status={status} number={t.index + 1} />
      </span>

      <span className="flex min-w-0 items-center gap-3">
        {t.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={t.coverUrl} alt="" loading="lazy" draggable={false} className="size-10 shrink-0 rounded object-cover" />
        ) : (
          <span className="size-10 shrink-0 rounded bg-highlight" />
        )}
        <span className="min-w-0">
          <span className={`block truncate text-base ${active ? "text-accent" : "text-ink"}`}>{t.name}</span>
          {status === "failed" && error ? (
            <span className="block truncate text-sm text-danger" title={error}>
              {shortError(error)}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-sm text-muted">
              {t.explicit && (
                <span
                  className="grid h-4 min-w-4 place-items-center rounded-[2px] bg-muted px-1 text-[9px] font-bold text-black"
                  title="Explicit"
                >
                  E
                </span>
              )}
              <span className="truncate">{t.artists}</span>
            </span>
          )}
        </span>
      </span>

      <span className="hidden truncate text-sm text-muted min-[900px]:block">{t.album}</span>
      <span className="pr-2 text-right text-sm tabular-nums text-muted">{t.durationMs ? formatClock(t.durationMs) : ""}</span>
    </>
  );

  const rowClass = `${GRID} group relative h-14 rounded-md px-4 transition-opacity ${dimmed ? "opacity-45" : ""}`;

  if (!selecting) {
    return (
      <div role="row" data-index={t.index} className={`${rowClass} ${active ? "bg-ink/[0.07]" : ""}`}>
        {content}
      </div>
    );
  }

  return (
    <label
      role="row"
      data-index={t.index}
      className={`${rowClass} cursor-pointer hover:bg-ink/10 has-[:focus-visible]:bg-ink/10 ${selected ? "bg-ink/[0.04]" : ""}`}
      onClickCapture={(e) => {
        // Ignore the click the label forwards to its checkbox: it may not
        // carry the modifier keys of the user's original click.
        if (e.target instanceof HTMLInputElement) return;
        lastClick.shift = e.shiftKey;
      }}
    >
      <input
        type="checkbox"
        className="peer sr-only"
        checked={selected}
        onChange={() => {
          const range: [number, number] | undefined =
            lastClick.shift && lastClick.index >= 0 ? [lastClick.index, t.index] : undefined;
          lastClick.index = t.index;
          lastClick.shift = false;
          dispatch({ type: "toggle", index: t.index, range });
        }}
        aria-label={`${t.name} by ${t.artists}`}
      />
      {content}
    </label>
  );
});

function LeadCell({
  selecting,
  selected,
  status,
  number,
}: {
  selecting: boolean;
  selected: boolean;
  status: TrackStatus;
  number: number;
}) {
  if (selecting) {
    if (status === "done" && !selected) {
      return (
        <span className="text-accent group-hover:hidden" title="Already downloaded">
          <CheckCircleIcon />
        </span>
      );
    }
    return selected ? (
      <Box checked />
    ) : (
      <>
        <span className="group-hover:hidden">{number}</span>
        <span className="hidden group-hover:block">
          <Box checked={false} />
        </span>
      </>
    );
  }
  switch (status) {
    case "active":
      return <Equalizer />;
    case "done":
      return (
        <span className="text-accent" title="Downloaded">
          <CheckCircleIcon />
        </span>
      );
    case "failed":
      return (
        <span className="text-danger" title="Failed">
          <AlertIcon />
        </span>
      );
    default:
      return <span>{number}</span>;
  }
}

/** yt-dlp errors are long; keep the useful tail for the row, full text in the tooltip. */
function shortError(error: string) {
  const m = error.match(/^download failed for ".*?":\s*([\s\S]*)$/);
  return (m?.[1] || error).replace(/^ERROR:\s*/, "");
}

function useElapsed(startedAt: number, fixedMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);
  return startedAt ? Math.max(0, now - startedAt) : fixedMs;
}

function formatClock(ms: number) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

function formatTotal(ms: number) {
  const totalMin = Math.round(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0) return `about ${h} hr ${m} min`;
  const sec = Math.floor((ms % 60000) / 1000);
  return `${Math.floor(ms / 60000)} min ${sec} sec`;
}
