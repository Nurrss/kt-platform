"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Card, EmptyState, ErrorAlert, Input, Loading, PageHeader } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { useFormatDate, useHref, useT } from "@/lib/i18n/provider";

export default function AdminOrganizationsPage() {
  const t = useT();
  const href = useHref();
  const formatDate = useFormatDate();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const organizations = useQuery({
    queryKey: ["admin", "organizations", debouncedSearch],
    queryFn: () =>
      unwrap(api.GET("/api/admin/organizations", { params: { query: { search: debouncedSearch || undefined } } })),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader title={t("admin.organizations")} />
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t("admin.searchOrganizations")}
        className="mb-4"
      />
      {organizations.isPending ? (
        <Loading />
      ) : organizations.error ? (
        <ErrorAlert error={organizations.error} />
      ) : organizations.data.length === 0 ? (
        <EmptyState icon={Inbox}>{t("admin.empty")}</EmptyState>
      ) : (
        <div className="space-y-3">
          {organizations.data.map((o) => (
            <Link key={o.id} href={href(`/admin/organizations/${o.id}`)} className="block">
              <Card className="p-4 transition hover:border-primary">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">{o.name}</span>
                  <span className="text-xs text-muted">
                    {t("admin.created")} {formatDate(o.createdAt, false)}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-5 gap-2 text-center">
                  {[
                    [t("admin.statTeachers"), o.teachers],
                    [t("admin.statStudents"), o.students],
                    [t("admin.statQuestions"), o.questions],
                    [t("admin.statExams"), o.exams],
                    [t("admin.statAttempts"), o.finishedAttempts],
                  ].map(([label, value]) => (
                    <div key={String(label)}>
                      <div className="truncate text-xs text-muted">{label}</div>
                      <div className="font-semibold">{value}</div>
                    </div>
                  ))}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
