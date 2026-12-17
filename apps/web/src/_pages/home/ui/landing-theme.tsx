"use client";

import { Moon, Sun } from "lucide-react";
import { useState, type ReactNode } from "react";

import { LandingHeader } from "./landing-header";

export function LandingTheme({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState(false);

  return (
    <div
      data-landing-theme={isDark ? "dark" : "light"}
      className="flex flex-1 flex-col bg-background text-foreground"
    >
      <LandingHeader
        themeToggle={
          <button
            type="button"
            aria-label={
              isDark ? "Включить светлую тему" : "Включить тёмную тему"
            }
            onClick={() => setIsDark((current) => !current)}
            className="group inline-grid size-11 shrink-0 place-items-center rounded-lg focus-visible:outline-none"
          >
            <span className="grid size-9 place-items-center rounded-lg border border-border bg-card group-focus-visible:border-ring group-focus-visible:ring-1 group-focus-visible:ring-ring group-focus-visible:ring-inset">
              {isDark ? (
                <Sun aria-hidden="true" className="size-5" />
              ) : (
                <Moon aria-hidden="true" className="size-5" />
              )}
            </span>
          </button>
        }
      />
      {children}
    </div>
  );
}
