"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Tags } from "lucide-react";
import { useState } from "react";
import { Button, Card, ConfirmButton, EmptyState, ErrorAlert, Input, Loading, PageHeader } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useSubjects } from "@/lib/hooks/useSubjects";
import { useHref, useT } from "@/lib/i18n/provider";

export default function SubjectsPage() {
  const t = useT();
  const href = useHref();
  const queryClient = useQueryClient();
  const subjects = useSubjects();
  const [name, setName] = useState("");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["subjects"] });

  const create = useMutation({
    mutationFn: () => unwrap(api.POST("/api/subjects", { body: { name } })),
    onSuccess: () => {
      setName("");
      refresh();
    },
  });

  return (
    <>
      <PageHeader
        back={{ href: href("/teacher/questions"), label: t("nav.questions") }}
        title={t("subjects.title")}
        subtitle={t("subjects.subtitle")}
      />

      <form
        className="mb-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("subjects.namePlaceholder")} required />
        <Button type="submit" loading={create.isPending}>
          {t("common.add")}
        </Button>
      </form>
      <div className="mb-4">
        <ErrorAlert error={create.error} />
      </div>

      {subjects.isPending ? (
        <Loading />
      ) : subjects.error ? (
        <ErrorAlert error={subjects.error} />
      ) : subjects.data.length === 0 ? (
        <EmptyState icon={Tags}>{t("subjects.empty")}</EmptyState>
      ) : (
        <div className="space-y-2">
          {subjects.data.map((s) => (
            <SubjectRow key={s.id} subject={s} onChanged={refresh} />
          ))}
        </div>
      )}
    </>
  );
}

function SubjectRow({ subject, onChanged }: { subject: Schemas["SubjectDto"]; onChanged: () => void }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(subject.name);

  const rename = useMutation({
    mutationFn: () => unwrap(api.PUT("/api/subjects/{id}", { params: { path: { id: subject.id } }, body: { name } })),
    onSuccess: () => {
      setEditing(false);
      onChanged();
    },
  });
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE("/api/subjects/{id}", { params: { path: { id: subject.id } } })),
    onSuccess: onChanged,
  });

  return (
    <Card className="flex flex-wrap items-center gap-3 p-4">
      {editing ? (
        <form
          className="flex flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            rename.mutate();
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
          <Button type="submit" loading={rename.isPending}>
            {t("common.save")}
          </Button>
          <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
            {t("common.cancel")}
          </Button>
        </form>
      ) : (
        <>
          <div className="flex-1">
            <div className="font-medium">{subject.name}</div>
            <div className="text-xs text-muted">{t("subjects.questionCount", { n: subject.questionCount })}</div>
          </div>
          <Button variant="ghost" onClick={() => setEditing(true)}>
            {t("common.edit")}
          </Button>
          <ConfirmButton onConfirm={() => remove.mutate()} loading={remove.isPending}>
            {t("common.delete")}
          </ConfirmButton>
        </>
      )}
      <div className="w-full empty:hidden">
        <ErrorAlert error={rename.error ?? remove.error} />
      </div>
    </Card>
  );
}
