"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Play, ShieldAlert, UserX } from "lucide-react";
import { Button, Card, ConfirmButton, ErrorAlert } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useFormatDate, useT } from "@/lib/i18n/provider";

type Row = Schemas["ExamResultRowDto"];

/**
 * Ученики, которые ушли со страницы экзамена и ждут решения: разрешить продолжить или удалить с экзамена.
 * Показывается сверху страницы результатов, пока есть хоть один такой ученик.
 */
export function WaitingStudents({ examId, rows }: { examId: string; rows: Row[] }) {
  const t = useT();
  const waiting = rows.filter((r) => r.isLocked);
  if (waiting.length === 0) return null;

  return (
    <Card className="mb-6 border-2 border-danger p-0">
      <div className="flex items-center gap-2 border-b border-danger/30 bg-danger/10 px-5 py-3 font-semibold text-danger">
        <ShieldAlert className="size-5" aria-hidden />
        {t("lock.teacherTitle", { n: waiting.length })}
      </div>
      <ul className="divide-y divide-border">
        {waiting.map((row) => (
          <WaitingRow key={row.studentId} examId={examId} row={row} />
        ))}
      </ul>
    </Card>
  );
}

function WaitingRow({ examId, row }: { examId: string; row: Row }) {
  const t = useT();
  const formatDate = useFormatDate();
  const queryClient = useQueryClient();
  const decide = useMutation({
    mutationFn: (decision: "allow" | "expel") =>
      unwrap(
        decision === "allow"
          ? api.POST("/api/exams/{id}/attempts/{attemptId}/allow", { params: { path: { id: examId, attemptId: row.attemptId! } } })
          : api.POST("/api/exams/{id}/attempts/{attemptId}/expel", { params: { path: { id: examId, attemptId: row.attemptId! } } }),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exams", examId, "results"] });
      queryClient.invalidateQueries({ queryKey: ["exams"] });
    },
  });

  return (
    <li className="flex flex-wrap items-start gap-4 px-5 py-4">
      <div className="min-w-0 flex-1 basis-64">
        <div className="font-medium">{row.fullName}</div>
        <div className="text-xs text-muted">
          {row.lockedAt && t("lock.leftAt", { date: formatDate(row.lockedAt) })} · {t("lock.leaveCount", { n: row.leaveCount })}
        </div>
        <div className="mt-2 rounded-lg bg-surface-muted p-3 text-sm whitespace-pre-wrap">
          {row.studentNote ? row.studentNote : <span className="text-muted italic">{t("lock.noNoteYet")}</span>}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button onClick={() => decide.mutate("allow")} loading={decide.isPending && decide.variables === "allow"}>
          <Play aria-hidden /> {t("lock.allow")}
        </Button>
        <ConfirmButton variant="danger" onConfirm={() => decide.mutate("expel")} loading={decide.isPending && decide.variables === "expel"}>
          <UserX aria-hidden /> {t("lock.expel")}
        </ConfirmButton>
      </div>
      <div className="w-full empty:hidden">
        <ErrorAlert error={decide.error} />
      </div>
    </li>
  );
}
