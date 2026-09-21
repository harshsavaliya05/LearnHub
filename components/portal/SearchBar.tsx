"use client";

import { useRef, useState } from "react";

/**
 * 3D animated search bar (lottie-style, pure CSS): magnifier draws in on
 * mount, lens glows + bounces on focus, clear button pops when typing.
 */
export function SearchBar({
  value,
  onChange,
  placeholder,
  label,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className={`sb${focused ? " sb-focus" : ""}${value ? " sb-dirty" : ""} ${className}`}
      onClick={() => inputRef.current?.focus()}
    >
      <span className="sb-icon" aria-hidden="true">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <circle className="sb-lens" cx="9" cy="9" r="5.5" />
          <path className="sb-handle" d="m13.5 13.5 3.5 3.5" />
        </svg>
        <span className="sb-spark" />
      </span>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        aria-label={label}
        className="sb-input"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          className="sb-clear"
          onClick={(e) => {
            e.stopPropagation();
            onChange("");
            inputRef.current?.focus();
          }}
        >
          ×
        </button>
      ) : null}
    </div>
  );
}
