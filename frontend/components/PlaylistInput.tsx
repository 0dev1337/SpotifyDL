"use client";

import { useState, type FormEvent } from "react";
import { LinkIcon } from "./icons";

interface Props {
  onSubmit: (value: string) => void;
  disabled?: boolean;
  size?: "large" | "compact";
  autoFocus?: boolean;
}

/** Spotify-style search pill that takes a playlist link. */
export function PlaylistInput({ onSubmit, disabled, size = "compact", autoFocus }: Props) {
  const [value, setValue] = useState("");
  const large = size === "large";

  function submit(e: FormEvent) {
    e.preventDefault();
    if (value.trim() && !disabled) onSubmit(value);
  }

  return (
    <form onSubmit={submit} className={large ? "w-full" : "w-full max-w-[29rem]"}>
      <label
        className={`group flex items-center gap-3 rounded-full bg-elevated text-muted ring-ink transition-[background-color,box-shadow] hover:bg-highlight focus-within:bg-highlight focus-within:ring-2 ${
          large ? "h-16 pl-6 pr-2" : "h-12 pl-4 pr-1.5"
        }`}
      >
        <LinkIcon className={`${large ? "size-6" : "size-5"} shrink-0 transition-colors group-focus-within:text-ink`} />
        <span className="sr-only">Spotify playlist link</span>
        <input
          type="text"
          autoFocus={autoFocus}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste a Spotify playlist link"
          className={`min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted focus-visible:outline-none disabled:opacity-50 ${
            large ? "text-lg" : "text-[15px]"
          }`}
        />
        <button
          type="submit"
          disabled={disabled || !value.trim()}
          className={`shrink-0 rounded-full bg-ink font-bold text-black transition-[transform,background-color] hover:scale-[1.04] active:scale-100 disabled:scale-100 disabled:bg-press disabled:text-subtle ${
            large ? "h-12 px-7 text-base" : "h-9 px-4 text-sm"
          }`}
        >
          Get songs
        </button>
      </label>
    </form>
  );
}
