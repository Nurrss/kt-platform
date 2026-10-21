"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { UserRow } from "@/components/admin/UserRow";
import { Card, EmptyState, ErrorAlert, Input, Loading, PageHeader, Pager, Select } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { useT } from "@/lib/i18n/provider";

const PAGE_SIZE = 50;
const roles = ["Teacher", "Student", "Admin"] as const;

export default function AdminUsersPage() {
  // ?organizationId=... — переход со страницы колледжа «Все пользователи колледжа».
  // key: при смене колледжа (или переходе на «всех») фильтры и номер страницы сбрасываются.
  const organizationId = useSearchParams().get("organizationId") ?? undefined;
  return <UsersList key={organizationId ?? "all"} organizationId={organizationId} />;
}

function UsersList({ organizationId }: { organizationId?: string }) {
  const t = useT();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);

  const users = useQuery({
    queryKey: ["admin", "users", organizationId, debouncedSearch, role, page],
    queryFn: () =>
      unwrap(
        api.GET("/api/admin/users", {
          params: {
            query: { search: debouncedSearch || undefined, role: role || undefined, organizationId, page, pageSize: PAGE_SIZE },
          },
        }),
      ),
    placeholderData: keepPreviousData,
  });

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
        <>
          <EmptyState icon={Inbox}>{t("admin.empty")}</EmptyState>
          <Pager page={page} total={users.data.total} pageSize={PAGE_SIZE} onChange={setPage} />
        </>
      ) : (
        <>
          <div className="mb-3 text-sm text-muted">{t("common.total", { n: users.data.total })}</div>
          <div className="space-y-2">
            {users.data.items.map((u) => (
              <UserRow key={u.id} user={u} showOrganization={!organizationId} />
            ))}
          </div>
          <Pager page={page} total={users.data.total} pageSize={PAGE_SIZE} onChange={setPage} />
        </>
      )}
    </>
  );
}
