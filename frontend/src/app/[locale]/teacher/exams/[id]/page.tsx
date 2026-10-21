"use client";

import { useQuery } from "@tanstack/react-query";
import { BarChart3, CheckCircle2, Hourglass, Printer, ShieldAlert, Trophy, UserCheck, UserX, Users } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ExamStateBadge } from "@/components/exams/ExamStateBadge";
import { QuestionStats } from "@/components/exams/QuestionStats";
import { WaitingStudents } from "@/components/exams/WaitingStudents";
import { Badge, Button, Card, ErrorAlert, Loading, PageHeader, Stat, Tabs } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useFormatDate, useHref, useT } from "@/lib/i18n/provider";

type Tab = "students" | "questions";

export default function ExamResultsPage() {
  const t = useT();
  const href = useHref();
  const formatDate = useFormatDate();
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>("students");
  const results = useQuery({
    queryKey: ["exams", id, "results"],
    queryFn: () => unwrap(api.GET("/api/exams/{id}/results", { params: { path: { id } } })),
    // Пока экзамен идёт — обновляем каждые 5 секунд: ученик мог уйти со страницы и ждёт решения.
    refetchInterval: (query) => (query.state.data?.exam.state === "open" ? 5_000 : false),
  });

  if (results.isPending) return <Loading />;
  if (results.error) return <ErrorAlert error={results.error} />;
  const { exam, summary, rows } = results.data;

  return (
    <>
      <PageHeader
        back={{ href: href("/teacher/exams"), label: t("exams.title") }}
        title={exam.title}
        subtitle={`${exam.groupName} · ${formatDate(exam.startsAt)} — ${formatDate(exam.endsAt)}`}
        actions={
          <>
            <ExamStateBadge state={exam.state} />
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer aria-hidden /> {t("common.print")}
            </Button>
          </>
        }
      />

      <WaitingStudents examId={id} rows={rows} />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat icon={Users} label={t("exams.summaryStudents")} value={summary.students} />
        <Stat icon={Hourglass} label={t("exams.summaryStarted")} value={summary.started} />
        <Stat icon={UserCheck} label={t("exams.summaryFinished")} value={summary.finished} />
        <Stat icon={CheckCircle2} label={t("exams.summaryPassed")} value={summary.passed} />
        <Stat icon={Trophy} label={t("exams.summaryAverage")} value={summary.averageScore ?? "—"} hint={`/ ${exam.maxScore}`} />
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "students", label: t("exams.tabStudents"), icon: Users, count: rows.length },
          { value: "questions", label: t("exams.tabQuestions"), icon: BarChart3, count: exam.questionCount },
        ]}
      />

      {tab === "questions" ? (
        <QuestionStats examId={id} />
      ) : (
        <>
          {/* На телефоне — карточки вместо таблицы */}
          <div className="space-y-3 sm:hidden">
            {rows.map((row) => (
              <ResultCard key={row.studentId} row={row} maxScore={exam.maxScore} />
            ))}
          </div>

          <Card className="hidden overflow-x-auto p-0 sm:block">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-surface-muted text-left text-xs font-medium tracking-wide text-muted uppercase">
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
      )}
    </>
  );
}

function rowStatus(row: Schemas["ExamResultRowDto"]) {
  const status = row.attemptStatus ?? "notStarted";
  const tone = status === "finished" ? "neutral" : status === "inProgress" ? "primary" : "warning";
  return { status, tone } as const;
}

/** Статус + пометки контроля выхода (ждёт решения, удалён, сколько раз уходил). */
function StatusBadges({ row }: { row: Schemas["ExamResultRowDto"] }) {
  const t = useT();
  const { status, tone } = rowStatus(row);
  return (
    <div className="flex flex-wrap items-center gap-1">
      {row.isLocked ? (
        <Badge tone="danger" icon={ShieldAlert}>
          {t("lock.waitingBadge")}
        </Badge>
      ) : row.expelled ? (
        <Badge tone="danger" icon={UserX}>
          {t("lock.expelledBadge")}
        </Badge>
      ) : (
        <Badge tone={tone}>{t(`enums.attemptStatus.${status}`)}</Badge>
      )}
      {row.leaveCount > 0 && <span className="text-xs text-muted">{t("lock.leaveCount", { n: row.leaveCount })}</span>}
    </div>
  );
}

function ResultBadge({ passed }: { passed: boolean | null }) {
  const t = useT();
  if (passed == null) return null;
  return <Badge tone={passed ? "success" : "danger"}>{passed ? t("exams.passed") : t("exams.failed")}</Badge>;
}

function ResultCard({ row, maxScore }: { row: Schemas["ExamResultRowDto"]; maxScore: number }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-medium">{row.fullName}</div>
          <div className="font-mono text-xs text-muted">{row.login}</div>
        </div>
        <div className="text-right">
          <div className="font-semibold tabular-nums">{row.score != null ? `${row.score} / ${maxScore}` : "—"}</div>
          <div className="mt-1 flex flex-wrap justify-end gap-1">
            <StatusBadges row={row} />
            <ResultBadge passed={row.passed} />
          </div>
        </div>
      </div>
      {row.sections && (
        <div className="mt-3 space-y-0.5 border-t border-border pt-2 text-xs">
          {row.sections.map((s) => (
            <div key={s.title} className={s.passed ? "text-muted" : "text-danger"}>
              {s.title}: {s.score}/{s.maxScore}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function ResultRow({ row, maxScore }: { row: Schemas["ExamResultRowDto"]; maxScore: number }) {
  return (
    <tr className="border-b border-border last:border-0 hover:bg-surface-muted/60">
      <td className="px-4 py-3">
        <div className="font-medium">{row.fullName}</div>
        <div className="font-mono text-xs text-muted">{row.login}</div>
      </td>
      <td className="px-4 py-3">
        <StatusBadges row={row} />
      </td>
      <td className="px-4 py-3 font-semibold tabular-nums">{row.score != null ? `${row.score} / ${maxScore}` : "—"}</td>
      <td className="px-4 py-3 text-xs">
        {row.sections?.map((s) => (
          <div key={s.title} className={s.passed ? "text-muted" : "text-danger"}>
            {s.title}: {s.score}/{s.maxScore}
          </div>
        ))}
      </td>
      <td className="px-4 py-3">
        <ResultBadge passed={row.passed} />
      </td>
    </tr>
  );
}
