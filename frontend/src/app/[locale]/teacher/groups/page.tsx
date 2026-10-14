"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, EmptyState, ErrorAlert, Input, Loading, PageHeader } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useGroups } from "@/lib/hooks/useLists";
import { useHref, useT } from "@/lib/i18n/provider";

export default function GroupsPage() {
  const t = useT();
  const href = useHref();
  const queryClient = useQueryClient();
  const groups = useGroups();
  const [name, setName] = useState("");

  const create = useMutation({
    mutationFn: () => unwrap(api.POST("/api/groups", { body: { name } })),
    onSuccess: () => {
      setName("");
      queryClient.invalidateQueries({ queryKey: ["groups"] });
    },
  });

  return (
    <>
      <PageHeader title={t("groups.title")} subtitle={t("groups.subtitle")} />
      <form
        className="mb-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("groups.namePlaceholder")} required />
        <Button type="submit" loading={create.isPending}>
          {t("common.add")}
        </Button>
      </form>
      <div className="mb-4">
        <ErrorAlert error={create.error} />
      </div>

      {groups.isPending ? (
        <Loading />
      ) : groups.error ? (
        <ErrorAlert error={groups.error} />
      ) : groups.data.length === 0 ? (
        <EmptyState>{t("groups.empty")}</EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {groups.data.map((g) => (
            <Link key={g.id} href={href(`/teacher/groups/${g.id}`)}>
              <Card className="transition hover:border-primary">
                <div className="text-lg font-semibold">{g.name}</div>
                <div className="text-sm text-muted">{t("groups.studentCount", { n: g.studentCount })}</div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
