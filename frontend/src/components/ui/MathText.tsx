"use client";

import katex from "katex";
import { useMemo } from "react";

type Part = { kind: "text"; value: string } | { kind: "math"; value: string; display: boolean };

// $$…$$ — формула отдельной строкой, $…$ — внутри текста; \$ — обычный знак доллара.
const MATH = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
const ESCAPED = "\u0000"; // временная замена \$, чтобы он не считался границей формулы

export function splitMath(text: string): Part[] {
  const source = text.replace(/\\\$/g, ESCAPED);
  const restore = (value: string, inMath: boolean) => value.replaceAll(ESCAPED, inMath ? "\\$" : "$");
  const parts: Part[] = [];
  let last = 0;
  for (const m of source.matchAll(MATH)) {
    if (m.index > last) parts.push({ kind: "text", value: restore(source.slice(last, m.index), false) });
    parts.push({ kind: "math", value: restore((m[1] ?? m[2])!, true), display: m[1] !== undefined });
    last = m.index + m[0].length;
  }
  if (last < source.length) parts.push({ kind: "text", value: restore(source.slice(last), false) });
  return parts;
}

/**
 * Текст с формулами LaTeX: «Теңдеуді шешіңіз $\sin x = \frac{\sqrt{3}}{2}$» → настоящая дробь и корень.
 * Ошибка в формуле не ломает страницу: KaTeX покажет её исходный текст красным.
 * HTML строит сам KaTeX из разобранной формулы (trust: false — без ссылок и HTML из текста),
 * поэтому вставлять его через dangerouslySetInnerHTML безопасно.
 */
export function MathText({ text, className }: { text: string; className?: string }) {
  const parts = useMemo(() => splitMath(text), [text]);

  // Без формул — обычный текст (и никакой лишней работы).
  if (parts.length === 1 && parts[0]!.kind === "text") return <span className={className}>{parts[0]!.value}</span>;

  return (
    <span className={className}>
      {parts.map((p, i) =>
        p.kind === "text" ? (
          <span key={i}>{p.value}</span>
        ) : (
          <span
            key={i}
            className={p.display ? "my-2 block overflow-x-auto overflow-y-hidden" : undefined}
            dangerouslySetInnerHTML={{
              // \displaystyle — дроби и интегралы полного размера даже внутри строки, как в бланках ЕНТ.
              __html: katex.renderToString(p.display ? p.value : `\\displaystyle ${p.value}`, {
                displayMode: p.display,
                throwOnError: false,
                trust: false,
                strict: "ignore",
              }),
            }}
          />
        ),
      )}
    </span>
  );
}
