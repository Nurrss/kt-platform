"use client";

import { useEffect, useState } from "react";
import { cx } from "@/components/ui";

function format(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/**
 * Обратный отсчёт до дедлайна.
 * clockOffset — разница между часами сервера и компьютера студента: даже если часы
 * на компьютере неверные, таймер показывает время сервера.
 */
export function Timer({ deadline, clockOffset, onExpire }: { deadline: string; clockOffset: number; onExpire: () => void }) {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const end = new Date(deadline).getTime();
    const tick = () => {
      const value = end - (Date.now() + clockOffset);
      setLeft(value);
      if (value <= 0) {
        clearInterval(id);
        onExpire();
      }
    };
    const id = setInterval(tick, 1000);
    tick();
    return () => clearInterval(id);
  }, [deadline, clockOffset, onExpire]);

  const warning = left !== null && left < 5 * 60 * 1000;
  return (
    <span className={cx("font-mono text-xl font-semibold tabular-nums", warning ? "text-danger" : "text-foreground")}>
      {left === null ? "--:--" : format(left)}
    </span>
  );
}
