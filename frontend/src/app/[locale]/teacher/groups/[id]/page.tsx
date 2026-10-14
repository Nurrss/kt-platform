"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Card, EmptyState, ErrorAlert, Field, Loading, PageHeader, Textarea } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useGroups } from "@/lib/hooks/useLists";
import { useT } from "@/lib/i18n/provider";

type Credentials = Schemas["StudentCredentialsDto"];

export default function GroupPage() {
  const t = useT();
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
        title={group?.name ?? ""}
        subtitle={group ? t("groups.studentCount", { n: group.studentCount }) : undefined}
      />

      {credentials.length > 0 && (
        <Card className="mb-6 border-primary">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold">
                {t("groups.credentialsTitle")} — {group?.name}
              </div>
              <div className="no-print text-sm text-warning">{t("groups.credentialsHint")}</div>
            </div>
            <div className="no-print flex gap-2">
              <Button variant="secondary" onClick={() => window.print()}>
                🖨 {t("common.print")}
              </Button>
              <Button variant="ghost" onClick={() => setCredentials([])}>
                ✕
              </Button>
            </div>
          </div>
          <table className="w-full text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-2">{t("auth.fullName")}</th>
                <th>{t("groups.login")}</th>
                <th>{t("groups.password")}</th>
              </tr>
            </thead>
            <tbody>
              {credentials.map((c) => (
                <tr key={c.id} className="border-t border-border">
                  <td className="py-2">{c.fullName}</td>
                  <td className="font-mono">{c.login}</td>
                  <td className="font-mono">{c.password}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <div className="no-print grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <div className="mb-3 font-semibold">{t("groups.students")}</div>
          {students.isPending ? (
            <Loading />
          ) : students.error ? (
            <ErrorAlert error={students.error} />
          ) : students.data.length === 0 ? (
            <EmptyState>{t("groups.noStudents")}</EmptyState>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {students.data.map((s, i) => (
                  <tr key={s.id} className="border-t border-border first:border-0">
                    <td className="w-8 py-2 text-muted">{i + 1}</td>
                    <td>{s.fullName}</td>
                    <td className="font-mono text-muted">{s.login}</td>
                    <td className="text-right">
                      <Button
                        variant="ghost"
                        onClick={() => reset.mutate(s.id)}
                        loading={reset.isPending && reset.variables === s.id}
                      >
                        {t("groups.resetPassword")}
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
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              add.mutate();
            }}
          >
            <Field label={t("groups.addStudents")} hint={t("groups.namesHint")}>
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
              {t("groups.addButton")}
            </Button>
          </form>
        </Card>
      </div>
      {add.isSuccess && credentials.length === 0 && <Alert tone="success">✓</Alert>}
    </>
  );
}
