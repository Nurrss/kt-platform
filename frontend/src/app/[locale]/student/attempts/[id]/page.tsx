"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useCallback } from "react";
import { AttemptResult } from "@/components/attempt/AttemptResult";
import { ExamRunner } from "@/components/attempt/ExamRunner";
import { ErrorAlert, Loading } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";

export default function AttemptPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const attempt = useQuery({
    queryKey: ["attempt", id],
    queryFn: async () => {
      const view = await unwrap(api.GET("/api/my/attempts/{id}", { params: { path: { id } } }));
      // Насколько часы сервера впереди (или позади) часов компьютера.
      return { view, clockOffset: new Date(view.serverNow).getTime() - Date.now() };
    },
    staleTime: Infinity, // данные меняет только сам студент — лишние запросы не нужны
  });

  const reload = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["attempt", id] });
    queryClient.invalidateQueries({ queryKey: ["my-exams"] });
  }, [queryClient, id]);

  if (attempt.isPending) return <Loading />;
  if (attempt.error) return <ErrorAlert error={attempt.error} />;

  const { view, clockOffset } = attempt.data;
  if (view.status === "finished" && view.result) return <AttemptResult title={view.examTitle} result={view.result} />;

  return <ExamRunner view={view} clockOffset={clockOffset} onFinished={reload} />;
}
