"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthCard } from "@/components/layout/AuthCard";
import { Alert, Button, ErrorAlert, Field, Input, PasswordInput } from "@/components/ui";
import { ApiError, api, unwrap } from "@/lib/api/client";
import { homePath, useMe } from "@/lib/auth";
import { useHref, useT } from "@/lib/i18n/provider";

export default function LoginPage() {
  const t = useT();
  const href = useHref();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const [login, setLogin] = useState("");

  // Уже вошёл (например, открыл ссылку на /login) — сразу в свой кабинет.
  useEffect(() => {
    if (me) router.replace(href(homePath(me)));
  }, [me, router, href]);
  const [password, setPassword] = useState("");

  const signIn = useMutation({
    mutationFn: () => unwrap(api.POST("/api/auth/login", { body: { login, password } })),
    onSuccess: (data) => {
      // Сервер положил токен в httpOnly-cookie; нам остаётся запомнить пользователя.
      queryClient.setQueryData(["me"], data.user);
      router.replace(href(homePath(data.user)));
    },
  });

  const wrongCredentials = signIn.error instanceof ApiError && signIn.error.status === 401;
  const blocked = signIn.error instanceof ApiError && signIn.error.status === 403;
  const tooMany = signIn.error instanceof ApiError && signIn.error.status === 429;

  return (
    <AuthCard
      title={t("auth.loginTitle")}
      footer={
        <>
          {t("auth.noAccount")}{" "}
          <Link href={href("/register")} className="font-medium text-primary hover:underline">
            {t("auth.registerLink")}
          </Link>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          signIn.mutate();
        }}
      >
        <Field label={t("auth.loginLabel")} hint={t("auth.loginHint")}>
          <Input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" required autoFocus />
        </Field>
        <Field label={t("auth.password")}>
          <PasswordInput
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </Field>
        {wrongCredentials ? (
          <Alert>{t("auth.invalidCredentials")}</Alert>
        ) : blocked ? (
          <Alert>{t("auth.blocked")}</Alert>
        ) : tooMany ? (
          <Alert>{t("auth.tooManyAttempts")}</Alert>
        ) : (
          <ErrorAlert error={signIn.error} />
        )}
        <Button type="submit" size="lg" className="w-full" loading={signIn.isPending}>
          {t("auth.loginButton")}
        </Button>
      </form>
    </AuthCard>
  );
}
