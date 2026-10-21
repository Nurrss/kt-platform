"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Plus, Users } from "lucide-react";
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
        className="mb-6 flex max-w-xl gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("groups.namePlaceholder")} required />
        <Button type="submit" loading={create.isPending}>
          <Plus aria-hidden /> {t("common.add")}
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
        <EmptyState icon={Users}>{t("groups.empty")}</EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {groups.data.map((g) => (
            <Link key={g.id} href={href(`/teacher/groups/${g.id}`)} className="group">
              <Card className="flex items-center gap-4 p-4 transition-colors group-hover:border-border-strong">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Users className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{g.name}</div>
                  <div className="text-sm text-muted">{t("groups.studentCount", { n: g.studentCount })}</div>
                </div>
                <ChevronRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
