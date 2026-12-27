"use client";

import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/hooks/useTheme";

/** A tasteful sliding sun/moon switch for light ↔ dark (or a round icon button). */
export function ThemeToggle({
  className = "",
  variant = "switch",
}: {
  className?: string;
  variant?: "switch" | "icon";
}) {
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        title={dark ? "Light mode" : "Dark mode"}
        className={`icon-btn ${className}`}
      >
        {dark ? <Sun size={17} /> : <Moon size={17} />}
      </button>
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggle}
      className={`relative inline-flex h-8 w-[58px] shrink-0 items-center rounded-full border transition-colors ${className}`}
      style={{
        background: "var(--color-surface-2)",
        borderColor: "var(--color-line-strong)",
      }}
    >
      {/* track icons */}
      <Sun
        size={14}
        className="absolute left-1.5"
        style={{ color: dark ? "var(--color-faint)" : "var(--color-amber)" }}
      />
      <Moon
        size={13}
        className="absolute right-1.5"
        style={{ color: dark ? "var(--color-ink)" : "var(--color-faint)" }}
      />
      {/* knob */}
      <span
        className="relative z-10 grid h-6 w-6 place-items-center rounded-full transition-transform duration-200"
        style={{
          background: "var(--color-surface)",
          boxShadow: "var(--shadow-sm)",
          transform: dark ? "translateX(29px)" : "translateX(3px)",
        }}
      >
        {dark ? (
          <Moon size={13} style={{ color: "var(--color-ink)" }} />
        ) : (
          <Sun size={14} style={{ color: "var(--color-amber)" }} />
        )}
      </span>
    </button>
  );
}
