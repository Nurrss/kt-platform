"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loading } from "@/components/ui";
import { ApiError, api, unwrap, type Schemas } from "@/lib/api/client";
import { useHref } from "@/lib/i18n/provider";

export type Role = "Teacher" | "Student" | "Admin";
export type Me = Schemas["UserResponse"];

/** Текущий пользователь. Если не вошёл — запрос вернёт 401 (ApiError). */
export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => unwrap(api.GET("/api/auth/me")),
    retry: false,
    staleTime: 5 * 60_000,
  });
}

/** Куда отправить пользователя после входа. */
export function homePath(me: Me): string {
  if (me.roles.includes("Admin")) return "/admin";
  if (me.roles.includes("Teacher")) return "/teacher/exams";
  if (me.roles.includes("Student")) return "/student";
  return "/login";
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const href = useHref();
  return useMutation({
    mutationFn: () => unwrap(api.POST("/api/auth/logout")),
    onSettled: () => {
      queryClient.clear();
      router.replace(href("/login"));
    },
  });
}

/**
 * Пропускает только пользователей с нужной ролью.
 * Не вошёл → на страницу входа; другая роль → в свой кабинет.
 *
 * Пока пользователь загружается, страница уже рендерится: её данные и данные пользователя
 * грузятся параллельно, а Next.js может заранее подготовить страницу (instant navigation).
 * Это безопасно: без cookie proxy не пустит сюда, а права в любом случае проверяет API.
 */
export function RoleGate({ role, children }: { role: Role; children: React.ReactNode }) {
  const { data: me, error } = useMe();
  const router = useRouter();
  const href = useHref();

  const unauthorized = error instanceof ApiError && error.status === 401;
  const wrongRole = me !== undefined && !me.roles.includes(role);

  useEffect(() => {
    if (unauthorized) router.replace(href("/login"));
    else if (wrongRole && me) router.replace(href(homePath(me)));
  }, [unauthorized, wrongRole, me, router, href]);

  if (unauthorized || wrongRole) return <Loading />;
  return <>{children}</>;
}
