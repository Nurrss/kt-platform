"use client";

import { useQuery } from "@tanstack/react-query";
import { ClipboardList, GraduationCap, Inbox, Library, UserCheck, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { UserRow } from "@/components/admin/UserRow";
import { Button, Card, EmptyState, ErrorAlert, Loading, PageHeader, Stat } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useFormatDate, useHref, useT } from "@/lib/i18n/provider";

export default function AdminOrganizationPage() {
  const t = useT();
  const href = useHref();
  const formatDate = useFormatDate();
  const { id } = useParams<{ id: string }>();
  const details = useQuery({
    queryKey: ["admin", "organizations", id],
    queryFn: () => unwrap(api.GET("/api/admin/organizations/{id}", { params: { path: { id } } })),
  });

  if (details.isPending) return <Loading />;
  if (details.error) return <ErrorAlert error={details.error} />;
  const { organization: o, teachers, groups, exams } = details.data;

  return (
    <>
      <PageHeader
        back={{ href: href("/admin/organizations"), label: t("admin.organizations") }}
        title={o.name}
        subtitle={`${t("admin.created")} ${formatDate(o.createdAt)}`}
        actions={
          <Link href={href(`/admin/users?organizationId=${o.id}`)}>
            <Button variant="secondary">
              <Users aria-hidden /> {t("admin.allUsers")}
            </Button>
          </Link>
        }
      />
      <div className="mb-8 grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-3">
        <Stat icon={UserRound} label={t("admin.statTeachers")} value={o.teachers} />
        <Stat icon={GraduationCap} label={t("admin.statStudents")} value={o.students} />
        <Stat icon={Library} label={t("admin.statQuestions")} value={o.questions} />
        <Stat icon={ClipboardList} label={t("admin.statExams")} value={o.exams} />
        <Stat icon={UserCheck} label={t("admin.statAttempts")} value={o.finishedAttempts} />
      </div>

      <h2 className="mb-3 font-semibold">{t("admin.teachers")}</h2>
      <div className="mb-8 space-y-2">
        {teachers.map((u) => (
          <UserRow key={u.id} user={u} showOrganization={false} />
        ))}
      </div>

      <h2 className="mb-3 font-semibold">{t("admin.groups")}</h2>
      {groups.length === 0 ? (
        <EmptyState icon={Inbox}>{t("admin.empty")}</EmptyState>
      ) : (
        <div className="mb-8 flex flex-wrap gap-2">
          {groups.map((g) => (
            <Card key={g.id} className="px-4 py-2">
              <span className="font-medium">{g.name}</span>
              <span className="ml-2 text-sm text-muted">{t("groups.studentCount", { n: g.students })}</span>
            </Card>
          ))}
        </div>
      )}

      <h2 className="mb-3 mt-8 font-semibold">{t("admin.exams")}</h2>
      {exams.length === 0 ? (
        <EmptyState icon={Inbox}>{t("admin.empty")}</EmptyState>
      ) : (
        <div className="space-y-2">
          {exams.map((e) => (
            <Card key={e.id} className="flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-0 flex-1 basis-60">
                <div className="font-medium">{e.title}</div>
                <div className="text-xs text-muted">
                  {e.groupName} · {formatDate(e.startsAt)} — {formatDate(e.endsAt)}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4 text-center text-sm">
                <div>
                  <div className="text-xs text-muted">{t("admin.finished")}</div>
                  <div className="font-semibold">{e.finishedAttempts}</div>
                </div>
                <div>
                  <div className="text-xs text-muted">{t("admin.passed")}</div>
                  <div className="font-semibold">{e.passed}</div>
                </div>
                <div>
                  <div className="text-xs text-muted">{t("admin.average")}</div>
                  <div className="font-semibold">{e.averageScore != null ? `${e.averageScore} / ${e.maxScore}` : "—"}</div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
