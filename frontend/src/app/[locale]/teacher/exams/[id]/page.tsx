"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { ExamStateBadge } from "@/components/exams/ExamStateBadge";
import { Badge, Button, Card, ErrorAlert, Loading, PageHeader, Stat } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useFormatDate, useT } from "@/lib/i18n/provider";

export default function ExamResultsPage() {
  const t = useT();
  const formatDate = useFormatDate();
  const { id } = useParams<{ id: string }>();
  const results = useQuery({
    queryKey: ["exams", id, "results"],
    queryFn: () => unwrap(api.GET("/api/exams/{id}/results", { params: { path: { id } } })),
    // Пока экзамен идёт — обновляем таблицу каждые 15 секунд.
    refetchInterval: (query) => (query.state.data?.exam.state === "open" ? 15_000 : false),
  });

  if (results.isPending) return <Loading />;
  if (results.error) return <ErrorAlert error={results.error} />;
  const { exam, summary, rows } = results.data;

  return (
    <>
      <PageHeader
        title={exam.title}
        subtitle={`${exam.groupName} · ${formatDate(exam.startsAt)} — ${formatDate(exam.endsAt)}`}
        actions={
          <>
            <ExamStateBadge state={exam.state} />
            <Button variant="secondary" onClick={() => window.print()}>
              🖨 {t("common.print")}
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label={t("exams.summaryStudents")} value={summary.students} />
        <Stat label={t("exams.summaryStarted")} value={summary.started} />
        <Stat label={t("exams.summaryFinished")} value={summary.finished} />
        <Stat label={t("exams.summaryPassed")} value={summary.passed} />
        <Stat label={t("exams.summaryAverage")} value={summary.averageScore ?? "—"} />
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-background text-left text-muted">
            <tr>
              <th className="px-4 py-3">{t("exams.student")}</th>
              <th className="px-4 py-3">{t("exams.status")}</th>
              <th className="px-4 py-3">{t("exams.score")}</th>
              <th className="px-4 py-3">{t("attempt.sectionsTitle")}</th>
              <th className="px-4 py-3">{t("exams.result")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <ResultRow key={row.studentId} row={row} maxScore={exam.maxScore} />
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

function ResultRow({ row, maxScore }: { row: Schemas["ExamResultRowDto"]; maxScore: number }) {
  const t = useT();
  const status = row.attemptStatus ?? "notStarted";
  const statusTone = status === "finished" ? "neutral" : status === "inProgress" ? "primary" : "warning";

  return (
    <tr className="border-t border-border">
      <td className="px-4 py-3">
        <div className="font-medium">{row.fullName}</div>
        <div className="font-mono text-xs text-muted">{row.login}</div>
      </td>
      <td className="px-4 py-3">
        <Badge tone={statusTone}>{t(`enums.attemptStatus.${status}`)}</Badge>
      </td>
      <td className="px-4 py-3 font-semibold">{row.score != null ? `${row.score} / ${maxScore}` : "—"}</td>
      <td className="px-4 py-3 text-xs">
        {row.sections?.map((s) => (
          <div key={s.title} className={s.passed ? "text-muted" : "text-danger"}>
            {s.title}: {s.score}/{s.maxScore}
          </div>
        ))}
      </td>
      <td className="px-4 py-3">
        {row.passed != null && (
          <Badge tone={row.passed ? "success" : "danger"}>{row.passed ? t("exams.passed") : t("exams.failed")}</Badge>
        )}
      </td>
    </tr>
  );
}
