"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Hourglass, Send, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, ErrorAlert, Textarea } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useT } from "@/lib/i18n/provider";

/**
 * Студент ушёл со страницы экзамена: всё затемнено, по центру красное окно.
 * Продолжить можно только после решения учителя; студент может написать, зачем выходил.
 * Раз в 4 секунды спрашиваем сервер: разрешили — окно исчезает, удалили — показываем результат.
 *
 * Снимаем блокировку, только если сервер в этот раз уже подтвердил её: первый опрос может
 * опередить само сообщение «ушёл», а старый ответ из кэша — остаться от прошлой блокировки.
 */
export function LockOverlay({
  attemptId,
  initialNote,
  onUnlocked,
  onFinished,
}: {
  attemptId: string;
  initialNote: string | null;
  onUnlocked: () => void;
  onFinished: () => void;
}) {
  const t = useT();
  const [note, setNote] = useState("");
  const [sentNote, setSentNote] = useState(initialNote);
  const [session] = useState(() => Date.now()); // своя запись в кэше на каждую блокировку
  const confirmed = useRef(false);

  const status = useQuery({
    queryKey: ["attempt", attemptId, "lock", session],
    queryFn: () => unwrap(api.GET("/api/my/attempts/{id}", { params: { path: { id: attemptId } } })),
    refetchInterval: 4000,
    gcTime: 0,
  });
  const view: Schemas["AttemptViewDto"] | undefined = status.data;

  useEffect(() => {
    if (!view) return;
    if (view.status === "finished") onFinished();
    else if (view.isLocked) confirmed.current = true;
    else if (confirmed.current) onUnlocked();
  }, [view, onFinished, onUnlocked]);

  const explain = useMutation({
    mutationFn: () => unwrap(api.POST("/api/my/attempts/{id}/explain", { params: { path: { id: attemptId } }, body: { note } })),
    onSuccess: (v) => {
      setSentNote(v.studentNote);
      setNote("");
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="lock-title">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border-2 border-red-600 bg-surface shadow-2xl">
        <div className="flex items-center gap-3 bg-red-600 px-5 py-4 text-white">
          <ShieldAlert className="size-7 shrink-0" aria-hidden />
          <h2 id="lock-title" className="text-lg leading-tight font-semibold">
            {t("lock.title")}
          </h2>
        </div>
        <div className="space-y-4 p-5">
          <p className="text-sm">{t("lock.text")}</p>

          {sentNote ? (
            <div className="space-y-3">
              <div className="rounded-lg bg-surface-muted p-3 text-sm">
                <div className="mb-1 text-xs text-muted">{t("lock.yourNote")}</div>
                <div className="whitespace-pre-wrap">{sentNote}</div>
              </div>
              <div className="flex items-center gap-2 text-sm font-medium text-warning">
                <Hourglass className="size-4 animate-pulse" aria-hidden /> {t("lock.waiting")}
              </div>
            </div>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                explain.mutate();
              }}
            >
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">{t("lock.noteLabel")}</span>
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t("lock.notePlaceholder")}
                  maxLength={500}
                  required
                  autoFocus
                />
              </label>
              <ErrorAlert error={explain.error} />
              <Button type="submit" variant="danger" className="w-full" loading={explain.isPending}>
                <Send aria-hidden /> {t("lock.send")}
              </Button>
            </form>
          )}
          <p className="text-xs text-muted">{t("lock.timerHint")}</p>
        </div>
      </div>
    </div>
  );
}
