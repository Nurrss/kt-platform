"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, ClipboardList, FileStack, GraduationCap, Library, TrendingUp, UserCheck, UserRound } from "lucide-react";
import { Card, ErrorAlert, Loading, PageHeader, Stat } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useT } from "@/lib/i18n/provider";

export default function AdminOverviewPage() {
  const t = useT();
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: () => unwrap(api.GET("/api/admin/stats")) });

  if (stats.isPending) return <Loading />;
  if (stats.error) return <ErrorAlert error={stats.error} />;
  const s = stats.data;

  return (
    <>
      <PageHeader title={t("admin.title")} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={Building2} label={t("admin.statOrganizations")} value={s.organizations} />
        <Stat icon={UserRound} label={t("admin.statTeachers")} value={s.teachers} />
        <Stat icon={GraduationCap} label={t("admin.statStudents")} value={s.students} />
        <Stat
          icon={Library}
          label={t("admin.statQuestions")}
          value={
            <>
              {s.questions}
              <span className="ml-2 text-xs font-normal text-muted">{t("admin.statApproved", { n: s.approvedQuestions })}</span>
            </>
          }
        />
        <Stat icon={FileStack} label={t("admin.statTests")} value={s.tests} />
        <Stat icon={ClipboardList} label={t("admin.statExams")} value={s.exams} />
        <Stat icon={UserCheck} label={t("admin.statAttempts")} value={s.finishedAttempts} />
      </div>

      <h2 className="mt-8 mb-3 flex items-center gap-2 font-semibold">
        <TrendingUp className="size-[18px] text-muted" aria-hidden /> {t("admin.last7")}
      </h2>
      <Card className="grid grid-cols-3 divide-x divide-border p-0">
        {[
          [t("admin.newOrganizations"), s.newOrganizationsLast7Days],
          [t("admin.newUsers"), s.newUsersLast7Days],
          [t("admin.newAttempts"), s.attemptsLast7Days],
        ].map(([label, value]) => (
          <div key={String(label)} className="p-4">
            <div className="text-xs text-muted">{label}</div>
            <div className="mt-1 text-2xl font-semibold text-success tabular-nums">+{value}</div>
          </div>
        ))}
      </Card>
    </>
  );
}
