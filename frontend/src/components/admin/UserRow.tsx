"use client";

import { Badge, Card } from "@/components/ui";
import type { Schemas } from "@/lib/api/client";
import { useFormatDate, useT } from "@/lib/i18n/provider";
import { BlockButton } from "./BlockButton";

/** Пользователь в списке админки: карточка, удобная и на телефоне, и на компьютере. */
export function UserRow({ user, showOrganization = true }: { user: Schemas["AdminUserDto"]; showOrganization?: boolean }) {
  const t = useT();
  const formatDate = useFormatDate();
  const roleTone = user.role === "Admin" ? "danger" : user.role === "Teacher" ? "primary" : "neutral";

  return (
    <Card className="flex flex-wrap items-center gap-3 p-4">
      <div className="min-w-0 flex-1 basis-60">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{user.fullName}</span>
          <Badge tone={roleTone}>{t(`admin.roles.${user.role}`)}</Badge>
          {user.blocked && <Badge tone="danger">{t("admin.blocked")}</Badge>}
        </div>
        <div className="mt-0.5 truncate text-xs text-muted">
          <span className="font-mono">{user.login}</span>
          {showOrganization && user.organizationName && ` · ${user.organizationName}`}
          {user.groupName && ` · ${user.groupName}`}
          {` · ${t("admin.created")} ${formatDate(user.createdAt, false)}`}
        </div>
      </div>
      <BlockButton user={user} />
    </Card>
  );
}
