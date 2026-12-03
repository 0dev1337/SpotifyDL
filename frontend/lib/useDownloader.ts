"use client";

import { useCallback, useEffect, useReducer, useState } from "react";
import { Events } from "@wailsio/runtime";
import * as Downloader from "@/bindings/github.com/0dev1337/SpotifyDL/internal/app/downloader";
import type { Playlist, Settings, Track } from "@/bindings/github.com/0dev1337/SpotifyDL/internal/app/models";

export type { Playlist, Settings, Track };

// Event names emitted by internal/app/events.go. Payload types come from the
// generated bindings/…/eventdata.d.ts, which augments the runtime's Events API.
const AppEvents = {
  LoadProgress: "load:progress",
  LoadError: "load:error",
  PlaylistLoaded: "playlist:loaded",
  DownloadStarted: "download:started",
  TrackStarted: "track:started",
  TrackCompleted: "track:completed",
  DownloadFinished: "download:finished",
} as const;

export type TrackStatus = "idle" | "queued" | "active" | "done" | "failed";

export type RunState = "select" | "starting" | "downloading" | "done";

export interface Run {
  state: RunState;
  indices: number[];
  succeeded: number;
  failed: number;
  cancelled: boolean;
  startedAt: number;
  elapsedMs: number;
  outputDir: string;
}

export interface State {
  view: "home" | "loading" | "playlist";
  loadDetail: string;
  /** Shown as a toast; `at` makes repeated identical errors re-show. */
  notice: { message: string; at: number } | null;
  playlist: Playlist | null;
  selected: Set<number>;
  statuses: TrackStatus[];
  errors: Record<number, string>;
  run: Run;
}

const emptyRun: Run = {
  state: "select",
  indices: [],
  succeeded: 0,
  failed: 0,
  cancelled: false,
  startedAt: 0,
  elapsedMs: 0,
  outputDir: "",
};

const initialState: State = {
  view: "home",
  loadDetail: "",
  notice: null,
  playlist: null,
  selected: new Set(),
  statuses: [],
  errors: {},
  run: emptyRun,
};

type Action =
  | { type: "load" }
  | { type: "loadProgress"; detail: string }
  | { type: "loadFailed"; message: string; cancelled?: boolean }
  | { type: "loaded"; playlist: Playlist }
  | { type: "toggle"; index: number; range?: [number, number] }
  | { type: "selectAll"; on: boolean }
  | { type: "selectFailed" }
  | { type: "starting" }
  | { type: "startFailed"; message: string }
  | { type: "started"; indices: number[]; outputDir: string }
  | { type: "trackStarted"; index: number }
  | { type: "trackCompleted"; index: number; error?: string }
  | { type: "finished"; succeeded: number; failed: number; cancelled: boolean; elapsedMs: number }
  | { type: "backToSelect" }
  | { type: "goHome" }
  | { type: "notice"; message: string }
  | { type: "dismissNotice" };

function withStatus(statuses: TrackStatus[], index: number, status: TrackStatus) {
  const next = statuses.slice();
  next[index] = status;
  return next;
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "load":
      return { ...state, view: "loading", loadDetail: "Getting things ready…", notice: null };
    case "loadProgress":
      return state.view === "loading" ? { ...state, loadDetail: action.detail } : state;
    case "loadFailed":
      return {
        ...state,
        // Back (goHome) may already have left the loading screen.
        view: state.view === "loading" ? (state.playlist ? "playlist" : "home") : state.view,
        loadDetail: "",
        notice: action.cancelled ? null : { message: action.message, at: Date.now() },
      };
    case "loaded": {
      const n = action.playlist.tracks?.length ?? 0;
      return {
        ...state,
        view: "playlist",
        loadDetail: "",
        playlist: action.playlist,
        selected: new Set(Array.from({ length: n }, (_, i) => i)),
        statuses: Array(n).fill("idle"),
        errors: {},
        run: emptyRun,
      };
    }
    case "toggle": {
      if (state.run.state !== "select") return state;
      const selected = new Set(state.selected);
      const turnOn = !selected.has(action.index);
      const [from, to] = action.range ?? [action.index, action.index];
      for (let i = Math.min(from, to); i <= Math.max(from, to); i++) {
        if (turnOn) selected.add(i);
        else selected.delete(i);
      }
      return { ...state, selected };
    }
    case "selectAll": {
      if (state.run.state !== "select") return state;
      const n = state.playlist?.tracks?.length ?? 0;
      return { ...state, selected: action.on ? new Set(Array.from({ length: n }, (_, i) => i)) : new Set() };
    }
    case "selectFailed":
      return {
        ...state,
        run: { ...emptyRun },
        selected: new Set(state.statuses.flatMap((s, i) => (s === "failed" ? [i] : []))),
      };
    case "starting":
      return { ...state, run: { ...state.run, state: "starting" }, notice: null };
    case "startFailed":
      return { ...state, run: { ...state.run, state: "select" }, notice: { message: action.message, at: Date.now() } };
    case "started": {
      const statuses = state.statuses.map((s) => (s === "done" ? s : "idle")) as TrackStatus[];
      const errors = { ...state.errors };
      for (const i of action.indices) {
        statuses[i] = "queued";
        delete errors[i];
      }
      return {
        ...state,
        statuses,
        errors,
        run: { ...emptyRun, state: "downloading", indices: action.indices, outputDir: action.outputDir, startedAt: Date.now() },
      };
    }
    case "trackStarted":
      return { ...state, statuses: withStatus(state.statuses, action.index, "active") };
    case "trackCompleted": {
      const failed = Boolean(action.error);
      return {
        ...state,
        statuses: withStatus(state.statuses, action.index, failed ? "failed" : "done"),
        errors: failed ? { ...state.errors, [action.index]: action.error! } : state.errors,
        run: {
          ...state.run,
          succeeded: state.run.succeeded + (failed ? 0 : 1),
          failed: state.run.failed + (failed ? 1 : 0),
        },
      };
    }
    case "finished":
      return {
        ...state,
        statuses: state.statuses.map((s) => (s === "active" || s === "queued" ? "idle" : s)),
        run: {
          ...state.run,
          state: "done",
          succeeded: action.succeeded,
          failed: action.failed,
          cancelled: action.cancelled,
          elapsedMs: action.elapsedMs,
        },
      };
    case "backToSelect":
      return { ...state, run: { ...emptyRun } };
    case "goHome":
      if (state.run.state === "downloading" || state.run.state === "starting") return state;
      return { ...state, view: "home", loadDetail: "", notice: null };
    case "notice":
      return { ...state, notice: { message: action.message, at: Date.now() } };
    case "dismissNotice":
      return { ...state, notice: null };
  }
}

function messageOf(err: unknown) {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return "Something went wrong. Try again.";
}

export function useDownloader() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    Downloader.GetSettings().then(setSettings).catch(() => {});

    const offs = [
      Events.On(AppEvents.LoadProgress, (e) => dispatch({ type: "loadProgress", detail: e.data.detail })),
      Events.On(AppEvents.LoadError, (e) =>
        dispatch({ type: "loadFailed", message: e.data.message, cancelled: e.data.cancelled }),
      ),
      Events.On(AppEvents.PlaylistLoaded, (e) => dispatch({ type: "loaded", playlist: e.data })),
      Events.On(AppEvents.DownloadStarted, (e) =>
        dispatch({ type: "started", indices: e.data.indices ?? [], outputDir: e.data.outputDir }),
      ),
      Events.On(AppEvents.TrackStarted, (e) => dispatch({ type: "trackStarted", index: e.data.index })),
      Events.On(AppEvents.TrackCompleted, (e) =>
        dispatch({ type: "trackCompleted", index: e.data.index, error: e.data.error }),
      ),
      Events.On(AppEvents.DownloadFinished, (e) => dispatch({ type: "finished", ...e.data })),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  const load = useCallback(async (input: string) => {
    dispatch({ type: "load" });
    try {
      await Downloader.LoadPlaylist(input);
    } catch (err) {
      dispatch({ type: "loadFailed", message: messageOf(err) });
    }
  }, []);

  const download = useCallback(async (indices: number[]) => {
    dispatch({ type: "starting" });
    try {
      await Downloader.DownloadTracks(indices);
    } catch (err) {
      dispatch({ type: "startFailed", message: messageOf(err) });
    }
  }, []);

  const cancel = useCallback(() => {
    Downloader.Cancel().catch(() => {});
  }, []);

  const openFolder = useCallback(() => {
    Downloader.OpenOutputDir().catch((err) => dispatch({ type: "notice", message: messageOf(err) }));
  }, []);

  const setWorkers = useCallback(async (n: number) => {
    setSettings((s) => (s ? { ...s, workers: n } : s));
    try {
      setSettings(await Downloader.SetWorkers(n));
    } catch {
      /* keep optimistic value */
    }
  }, []);

  const chooseFolder = useCallback(async () => {
    try {
      setSettings(await Downloader.ChooseOutputDir());
    } catch {
      /* dialog failed or was dismissed */
    }
  }, []);

  return { state, dispatch, settings, load, download, cancel, openFolder, setWorkers, chooseFolder };
}
