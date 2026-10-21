"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, UserPlus, Users } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Button, Card, CardTitle, EmptyState, ErrorAlert, Field, Loading, PageHeader, Textarea } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useGroups } from "@/lib/hooks/useLists";
import { CredentialsCard } from "@/components/groups/CredentialsCard";
import { useHref, useT } from "@/lib/i18n/provider";

type Credentials = Schemas["StudentCredentialsDto"];

export default function GroupPage() {
  const t = useT();
  const href = useHref();
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const groups = useGroups();
  const group = groups.data?.find((g) => g.id === id);

  const students = useQuery({
    queryKey: ["groups", id, "students"],
    queryFn: () => unwrap(api.GET("/api/groups/{id}/students", { params: { path: { id } } })),
  });

  const [names, setNames] = useState("");
  // Свежие логины/пароли (после добавления или сброса) — показываем, пока учитель не закроет.
  const [credentials, setCredentials] = useState<Credentials[]>([]);

  const add = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/groups/{id}/students", {
          params: { path: { id } },
          body: { fullNames: names.split("\n").map((n) => n.trim()).filter(Boolean) },
        }),
      ),
    onSuccess: (created) => {
      setNames("");
      setCredentials(created);
      queryClient.invalidateQueries({ queryKey: ["groups"] });
    },
  });

  const reset = useMutation({
    mutationFn: (studentId: string) =>
      unwrap(
        api.POST("/api/groups/{id}/students/{studentId}/reset-password", { params: { path: { id, studentId } } }),
      ),
    onSuccess: (c) => setCredentials([c]),
  });

  return (
    <>
      <PageHeader
        back={{ href: href("/teacher/groups"), label: t("groups.title") }}
        title={group?.name ?? ""}
        subtitle={group ? t("groups.studentCount", { n: group.studentCount }) : undefined}
      />

      {credentials.length > 0 && (
        <CredentialsCard credentials={credentials} groupName={group?.name} onClose={() => setCredentials([])} />
      )}

      <div className="no-print grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardTitle icon={Users}>{t("groups.students")}</CardTitle>
          {students.isPending ? (
            <Loading />
          ) : students.error ? (
            <ErrorAlert error={students.error} />
          ) : students.data.length === 0 ? (
            <EmptyState icon={UserPlus}>{t("groups.noStudents")}</EmptyState>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {students.data.map((s, i) => (
                  <tr key={s.id} className="border-t border-border first:border-0">
                    <td className="w-8 py-2.5 text-muted tabular-nums">{i + 1}</td>
                    <td className="font-medium">{s.fullName}</td>
                    <td className="font-mono text-muted">{s.login}</td>
                    <td className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => reset.mutate(s.id)}
                        loading={reset.isPending && reset.variables === s.id}
                      >
                        <KeyRound aria-hidden /> <span className="hidden sm:inline">{t("groups.resetPassword")}</span>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="mt-2 empty:hidden">
            <ErrorAlert error={reset.error} />
          </div>
        </Card>

        <Card className="h-fit">
          <CardTitle icon={UserPlus}>{t("groups.addStudents")}</CardTitle>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              add.mutate();
            }}
          >
            <Field label={t("wizard.studentNames")} hint={t("groups.namesHint")}>
              <Textarea
                value={names}
                onChange={(e) => setNames(e.target.value)}
                className="min-h-48"
                placeholder={"Айбек Сериков\nДана Нурланова"}
                required
              />
            </Field>
            <ErrorAlert error={add.error} />
            <Button type="submit" loading={add.isPending} className="w-full">
              <UserPlus aria-hidden /> {t("groups.addButton")}
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
