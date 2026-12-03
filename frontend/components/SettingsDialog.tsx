"use client";

import { useEffect, useRef, useState } from "react";
import type { Settings } from "@/lib/useDownloader";
import { prettyPath } from "./DownloaderApp";

const MIN_WORKERS = 1;
const MAX_WORKERS = 50;

interface Props {
  settings: Settings;
  onWorkers: (n: number) => void;
  onChooseFolder: () => void;
  onClose: () => void;
}

export function SettingsDialog({ settings, onWorkers, onChooseFolder, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [workers, setWorkers] = useState(settings.workers);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  // Save the worker count shortly after the slider stops moving.
  useEffect(() => {
    if (workers === settings.workers) return;
    const id = setTimeout(() => onWorkers(workers), 250);
    return () => clearTimeout(id);
  }, [workers, settings.workers, onWorkers]);

  return (
    <dialog
      ref={ref}
      onClose={() => {
        if (workers !== settings.workers) onWorkers(workers);
        onClose();
      }}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      aria-labelledby="settings-title"
      className="m-auto w-[min(32rem,calc(100%-3rem))] rounded-xl bg-elevated shadow-[0_16px_48px_rgb(0_0_0/0.6)] p-0 text-ink backdrop:bg-black/60"
    >
      <div className="p-8">
        <h2 id="settings-title" className="text-2xl font-extrabold tracking-[-0.02em]">
          Settings
        </h2>

        <div className="mt-8">
          <div className="flex items-baseline justify-between">
            <label htmlFor="workers" className="font-medium">
              Downloads at a time
            </label>
            <output htmlFor="workers" className="text-2xl font-extrabold tabular-nums text-accent">
              {workers}
            </output>
          </div>
          <input
            id="workers"
            type="range"
            min={MIN_WORKERS}
            max={MAX_WORKERS}
            value={workers}
            onChange={(e) => setWorkers(Number(e.target.value))}
            className="mt-3 w-full accent-accent"
          />
          <p className="mt-2 text-sm leading-relaxed text-muted">
            More at once finishes sooner but uses more bandwidth and CPU. 4 suits most connections.
          </p>
        </div>

        <div className="mt-8">
          <div className="font-medium">Download folder</div>
          <div className="mt-3 flex items-center gap-3">
            <span
              className="min-w-0 flex-1 truncate rounded-md bg-highlight px-4 py-2.5 text-sm text-muted"
              title={settings.outputDir}
            >
              {prettyPath(settings.outputDir)}
            </span>
            <button
              type="button"
              onClick={onChooseFolder}
              className="shrink-0 rounded-full border border-subtle px-4 py-2.5 text-sm font-bold transition-[transform,border-color] hover:scale-[1.04] hover:border-ink"
            >
              Change folder
            </button>
          </div>
          <p className="mt-2 text-sm text-muted">Each playlist gets its own folder inside it.</p>
        </div>

        <div className="mt-10 flex justify-end">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="rounded-full bg-ink px-7 py-3 font-bold text-black transition-transform hover:scale-[1.04]"
          >
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
