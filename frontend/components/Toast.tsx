"use client";

import { useEffect, useRef } from "react";

/** Spotify-style notification pill at the bottom of the window. */
export function Toast({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  });
  useEffect(() => {
    const id = setTimeout(() => dismiss.current(), 6000);
    return () => clearTimeout(id);
  }, []);

  return (
    <div
      role="alert"
      className="fixed bottom-8 left-1/2 z-30 flex max-w-[min(40rem,calc(100%-3rem))] items-center gap-4 rounded-lg bg-[#3d91f4] py-3 pl-4 pr-2 text-[15px] font-semibold text-ink shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
      style={{ animation: "toast-in 0.2s ease-out", transform: "translateX(-50%)" }}
    >
      <span className="line-clamp-3">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 rounded-full px-3 py-1 text-sm font-bold hover:bg-black/15"
      >
        Dismiss
      </button>
    </div>
  );
}
