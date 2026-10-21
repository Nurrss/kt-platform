"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { cx } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";
import { useTheme, type ThemeChoice } from "@/lib/theme";

const options: { value: ThemeChoice; icon: typeof Sun }[] = [
  { value: "light", icon: Sun },
  { value: "dark", icon: Moon },
  { value: "system", icon: Monitor },
];

/** Светлая / тёмная / как в системе — три кнопки-иконки. */
export function ThemeToggle() {
  const t = useT();
  const { choice, setChoice } = useTheme();

  return (
    <div className="inline-flex rounded-lg border border-border bg-surface-muted p-0.5" role="radiogroup" aria-label={t("theme.label")}>
      {options.map(({ value, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={choice === value}
          aria-label={t(`theme.${value}`)}
          title={t(`theme.${value}`)}
          onClick={() => setChoice(value)}
          className={cx(
            "flex size-7 items-center justify-center rounded-md transition-colors",
            choice === value ? "bg-surface text-foreground shadow-card" : "text-muted hover:text-foreground",
          )}
        >
          <Icon className="size-4" aria-hidden />
        </button>
      ))}
    </div>
  );
}
