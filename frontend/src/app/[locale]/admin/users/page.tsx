"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { UserRow } from "@/components/admin/UserRow";
import { Button, Card, EmptyState, ErrorAlert, Input, Loading, PageHeader, Select } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useT } from "@/lib/i18n/provider";

const PAGE_SIZE = 50;
const roles = ["Teacher", "Student", "Admin"] as const;

export default function AdminUsersPage() {
  const t = useT();
  // ?organizationId=... — переход со страницы колледжа «Все пользователи колледжа».
  const organizationId = useSearchParams().get("organizationId") ?? undefined;
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);

  const users = useQuery({
    queryKey: ["admin", "users", organizationId, search, role, page],
    queryFn: () =>
      unwrap(
        api.GET("/api/admin/users", {
          params: { query: { search: search || undefined, role: role || undefined, organizationId, page, pageSize: PAGE_SIZE } },
        }),
      ),
    placeholderData: keepPreviousData,
  });

  const totalPages = users.data ? Math.max(1, Math.ceil(users.data.total / PAGE_SIZE)) : 1;
  const organizationName = organizationId ? users.data?.items[0]?.organizationName : undefined;

  return (
    <>
      <PageHeader title={t("admin.users")} subtitle={organizationName ?? undefined} />
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_200px]">
        <Input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={t("admin.searchUsers")}
        />
        <Select
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
          aria-label={t("admin.role")}
        >
          <option value="">
            {t("admin.role")}: {t("common.all")}
          </option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {t(`admin.roles.${r}`)}
            </option>
          ))}
        </Select>
      </Card>

      {users.isPending ? (
        <Loading />
      ) : users.error ? (
        <ErrorAlert error={users.error} />
      ) : users.data.items.length === 0 ? (
        <EmptyState>{t("admin.empty")}</EmptyState>
      ) : (
        <>
          <div className="mb-3 text-sm text-muted">{t("common.total", { n: users.data.total })}</div>
          <div className="space-y-2">
            {users.data.items.map((u) => (
              <UserRow key={u.id} user={u} showOrganization={!organizationId} />
            ))}
          </div>
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                {t("common.prev")}
              </Button>
              <span className="text-sm text-muted">{t("common.of", { a: page, b: totalPages })}</span>
              <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                {t("common.next")}
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
