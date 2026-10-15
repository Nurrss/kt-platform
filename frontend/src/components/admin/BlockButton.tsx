"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, ConfirmButton } from "@/components/ui";
import { api, errorText, unwrap, type Schemas } from "@/lib/api/client";
import { useT } from "@/lib/i18n/provider";

/** Заблокировать (с подтверждением) / разблокировать пользователя. Админов не трогаем. */
export function BlockButton({ user }: { user: Schemas["AdminUserDto"] }) {
  const t = useT();
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: () =>
      unwrap(
        user.blocked
          ? api.POST("/api/admin/users/{id}/unblock", { params: { path: { id: user.id } } })
          : api.POST("/api/admin/users/{id}/block", { params: { path: { id: user.id } } }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });

  if (user.role === "Admin") return null;
  return (
    <span className="inline-flex flex-col items-end gap-1">
      {user.blocked ? (
        <Button variant="secondary" onClick={() => toggle.mutate()} loading={toggle.isPending}>
          {t("admin.unblock")}
        </Button>
      ) : (
        <ConfirmButton onConfirm={() => toggle.mutate()} loading={toggle.isPending}>
          {t("admin.block")}
        </ConfirmButton>
      )}
      {toggle.error && <span className="text-xs text-danger">{errorText(toggle.error)}</span>}
    </span>
  );
}
