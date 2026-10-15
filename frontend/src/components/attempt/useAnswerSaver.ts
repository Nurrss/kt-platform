"use client";

import { useCallback, useRef, useState } from "react";
import { ApiError, api, unwrap } from "@/lib/api/client";

export type Answers = Record<string, string[]>;

/**
 * Сохраняет ответы на сервер сразу после каждого клика.
 *
 * - Запросы идут строго по очереди: если студент быстро переключил ответ, на сервер
 *   не придёт старое значение позже нового.
 * - Если сохранение не удалось (пропал интернет), вопрос остаётся «несохранённым»;
 *   retry() отправит все такие вопросы ещё раз.
 * - onTimeUp вызывается, если сервер ответил, что время вышло.
 */
export function useAnswerSaver(attemptId: string, onTimeUp: () => void) {
  const queue = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef<Answers>({}); // последнее выбранное значение по каждому вопросу
  const [pending, setPending] = useState(0);
  const [unsaved, setUnsaved] = useState<Set<string>>(new Set());
  const [sessionExpired, setSessionExpired] = useState(false);

  const send = useCallback(
    (questionId: string) => {
      setPending((n) => n + 1);
      queue.current = queue.current.then(async () => {
        const optionIds = latest.current[questionId] ?? [];
        try {
          await unwrap(
            api.PUT("/api/my/attempts/{id}/answers", {
              params: { path: { id: attemptId } },
              body: { questionId, optionIds },
            }),
          );
          // Сохранено — если за это время студент не поменял ответ ещё раз.
          if (latest.current[questionId] === optionIds)
            setUnsaved((s) => {
              const next = new Set(s);
              next.delete(questionId);
              return next;
            });
        } catch (error) {
          if (error instanceof ApiError && error.status === 400) {
            onTimeUp(); // время вышло или попытка уже завершена
          } else if (error instanceof ApiError && error.status === 401) {
            setSessionExpired(true); // нужно войти заново; ответ остаётся «несохранённым»
            setUnsaved((s) => new Set(s).add(questionId));
          } else {
            setUnsaved((s) => new Set(s).add(questionId));
          }
        } finally {
          setPending((n) => n - 1);
        }
      });
    },
    [attemptId, onTimeUp],
  );

  const save = useCallback(
    (questionId: string, optionIds: string[]) => {
      latest.current[questionId] = optionIds;
      setUnsaved((s) => new Set(s).add(questionId));
      send(questionId);
    },
    [send],
  );

  const retry = useCallback(() => unsaved.forEach(send), [unsaved, send]);

  /** Дождаться, пока все запросы уйдут (перед завершением экзамена). */
  const flush = useCallback(() => queue.current, []);

  return { save, retry, flush, saving: pending > 0, failed: unsaved.size > 0 && pending === 0, sessionExpired };
}
