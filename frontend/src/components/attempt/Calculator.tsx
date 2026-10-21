"use client";

import { Calculator as CalculatorIcon, Delete, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { IconButton, cx } from "@/components/ui";
import { evaluate, formatNumber } from "@/lib/calc";
import { useT } from "@/lib/i18n/provider";

type Key = { label: string; insert?: string; action?: "clear" | "back" | "equals" | "sign"; tone?: "op" | "fn" | "eq" };

const KEYS: Key[] = [
  { label: "C", action: "clear", tone: "fn" },
  { label: "back", action: "back", tone: "fn" },
  { label: "(", insert: "(", tone: "fn" },
  { label: ")", insert: ")", tone: "fn" },
  { label: "√", insert: "√(", tone: "fn" },
  { label: "x²", insert: "^2", tone: "fn" },
  { label: "%", insert: "%", tone: "fn" },
  { label: "÷", insert: "÷", tone: "op" },
  { label: "7", insert: "7" },
  { label: "8", insert: "8" },
  { label: "9", insert: "9" },
  { label: "×", insert: "×", tone: "op" },
  { label: "4", insert: "4" },
  { label: "5", insert: "5" },
  { label: "6", insert: "6" },
  { label: "−", insert: "−", tone: "op" },
  { label: "1", insert: "1" },
  { label: "2", insert: "2" },
  { label: "3", insert: "3" },
  { label: "+", insert: "+", tone: "op" },
  { label: "±", action: "sign", tone: "fn" },
  { label: "0", insert: "0" },
  { label: ".", insert: "." },
  { label: "=", action: "equals", tone: "eq" },
];

/**
 * Калькулятор на экране экзамена (как на ЕНТ): плавающее окно поверх вопросов, работает и с клавиатуры.
 * Считает сам, без eval (см. lib/calc.ts). Это часть страницы, поэтому открытие калькулятора
 * не считается уходом с экзамена.
 */
export function Calculator({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [expr, setExpr] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const press = useCallback(
    (key: Key) => {
      setError(false);
      if (key.action === "clear") {
        setExpr("");
        setResult(null);
      } else if (key.action === "back") {
        setExpr((e) => e.slice(0, -1));
      } else if (key.action === "sign") {
        setExpr((e) => (e ? `−(${e})` : "−"));
      } else if (key.action === "equals") {
        if (!expr) return;
        try {
          const value = formatNumber(evaluate(expr));
          setResult(value);
          setExpr(value.replace("-", "−"));
        } catch {
          setError(true);
        }
      } else if (key.insert) {
        // После «=» цифра начинает новый пример, а оператор продолжает считать с результатом.
        setExpr((e) => (result !== null && /[0-9.(√]/.test(key.insert![0]!) && e === result.replace("-", "−") ? key.insert! : e + key.insert));
        setResult(null);
      }
    },
    [expr, result],
  );

  useEffect(() => {
    const map: Record<string, Key | undefined> = {
      Enter: KEYS.find((k) => k.action === "equals"),
      "=": KEYS.find((k) => k.action === "equals"),
      Backspace: KEYS.find((k) => k.action === "back"),
      Delete: KEYS.find((k) => k.action === "clear"),
      "*": KEYS.find((k) => k.insert === "×"),
      "/": KEYS.find((k) => k.insert === "÷"),
      "-": KEYS.find((k) => k.insert === "−"),
      ",": KEYS.find((k) => k.insert === "."),
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (e.key === "Escape") return onClose();
      const key = map[e.key] ?? KEYS.find((k) => k.insert === e.key);
      if (!key) return;
      e.preventDefault();
      press(key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press, onClose]);

  return (
    <div
      role="dialog"
      aria-label={t("calculator.title")}
      className="fixed right-4 bottom-24 z-40 w-[min(19rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-3 shadow-2xl lg:bottom-6"
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <CalculatorIcon className="size-4 text-muted" aria-hidden /> {t("calculator.title")}
        </span>
        <IconButton icon={X} label={t("common.close")} onClick={onClose} className="size-8" />
      </div>

      <div className="mb-3 rounded-xl bg-surface-muted px-3 py-2 text-right" aria-live="polite">
        <div className="min-h-5 truncate font-mono text-sm text-muted">{result !== null ? "=" : " "}</div>
        <div className={cx("truncate font-mono text-2xl font-semibold tabular-nums", error && "text-danger")}>
          {error ? t("calculator.error") : expr || "0"}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {KEYS.map((key) => (
          <button
            key={key.label}
            type="button"
            onClick={() => press(key)}
            aria-label={key.action === "back" ? t("calculator.backspace") : key.label}
            className={cx(
              "flex h-11 items-center justify-center rounded-lg text-base font-medium transition-colors select-none active:scale-95",
              key.tone === "eq"
                ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                : key.tone === "op"
                  ? "bg-primary/10 text-primary hover:bg-primary/15"
                  : key.tone === "fn"
                    ? "bg-surface-muted text-muted hover:text-foreground"
                    : "border border-border bg-surface hover:bg-surface-muted",
            )}
          >
            {key.action === "back" ? <Delete className="size-5" aria-hidden /> : key.label}
          </button>
        ))}
      </div>
    </div>
  );
}
