"use client";

// Небольшой набор UI-компонентов на Tailwind. Все страницы собираются из них,
// поэтому внешний вид меняется в одном месте. Иконки — lucide-react (смайлики в интерфейсе не используем).

import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Eye, EyeOff, Info, Loader2, XCircle, type LucideIcon } from "lucide-react";
import Link from "next/link";
import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { errorText } from "@/lib/api/client";
import { useT } from "@/lib/i18n/provider";

function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

/**
 * Есть ли в className свой базовый отступ (p-0, px-3; без префиксов вроде sm: или print:).
 * Tailwind выбирает класс по порядку в CSS, а не в атрибуте, поэтому стандартный отступ
 * компонента надо не добавлять, а не «перебивать».
 */
function hasPadding(className: string | undefined, axis: "p" | "px" = "p") {
  return new RegExp(`(^|\\s)${axis}-`).test(className ?? "");
}

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost" | "subtle";
type ButtonSize = "sm" | "md" | "lg";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground shadow-card hover:bg-primary-hover",
  secondary: "border border-border bg-surface text-foreground shadow-card hover:border-border-strong hover:bg-surface-muted",
  // В тёмной теме --danger светлее (для текста) — у кнопки с белым текстом фон темнее.
  danger: "bg-danger text-white shadow-card hover:opacity-90 dark:bg-red-600",
  ghost: "text-muted hover:bg-surface-muted hover:text-foreground",
  subtle: "bg-primary/10 text-primary hover:bg-primary/15",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-3 text-sm",
  md: "h-10 gap-2 px-4 text-sm",
  lg: "h-12 gap-2 px-6 text-base",
};

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors",
        "focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none",
        "disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
        buttonVariants[variant],
        hasPadding(className, "px") || hasPadding(className) ? buttonSizes[size].replace(/\bpx-\d+\b/, "") : buttonSizes[size],
        className,
      )}
    >
      {loading && <Loader2 className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/** Квадратная кнопка с одной иконкой (обязательна подпись для экранного диктора). */
export function IconButton({
  icon: Icon,
  label,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      {...props}
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground",
        "focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none",
        className,
      )}
    >
      <Icon className="size-[18px]" aria-hidden />
    </button>
  );
}

/**
 * Кнопка с подтверждением: первый клик меняет текст на «Точно?», второй — выполняет действие.
 * Без всплывающих окон браузера.
 */
export function ConfirmButton({
  onConfirm,
  children,
  confirmText,
  variant = "danger",
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  onConfirm: () => void;
  confirmText?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}) {
  const t = useT();
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <Button
      {...props}
      variant={armed ? variant : "ghost"}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else setArmed(true);
      }}
    >
      {armed ? (confirmText ?? t("common.confirm")) : children}
    </Button>
  );
}

const fieldClass = cx(
  // text-base на телефоне: при шрифте меньше 16px iPhone приближает страницу при фокусе на поле.
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-base text-foreground shadow-card outline-none transition-colors sm:text-sm",
  "placeholder:text-muted/70 hover:border-border-strong focus:border-primary focus:ring-3 focus:ring-primary/15",
  "disabled:cursor-not-allowed disabled:opacity-60",
);

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(fieldClass, "h-10", props.className)} />;
}

/** Поле пароля с кнопкой «показать / скрыть». */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={visible ? "text" : "password"} className={cx(fieldClass, "h-10 pr-10", props.className)} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? t("auth.hidePassword") : t("auth.showPassword")}
        title={visible ? t("auth.hidePassword") : t("auth.showPassword")}
        className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-foreground"
      >
        {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(fieldClass, "min-h-24", props.className)} />;
}

/** className применяется к обёртке (ширина, место в сетке) — сам select всегда на всю ширину. */
export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cx("relative", className)}>
      <select {...props} className={cx(fieldClass, "h-10 appearance-none pr-9")} />
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <input
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[var(--primary)]"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        {label}
        {hint && <span className="mt-0.5 block text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("rounded-xl border border-border bg-surface shadow-card", !hasPadding(className) && "p-5", className)}>{children}</div>;
}

/** Заголовок блока внутри карточки: иконка + название + действия справа. */
export function CardTitle({ icon: Icon, children, actions }: { icon?: LucideIcon; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-2">
      {Icon && <Icon className="size-[18px] text-muted" aria-hidden />}
      <h2 className="flex-1 font-semibold">{children}</h2>
      {actions}
    </div>
  );
}

type Tone = "neutral" | "success" | "danger" | "warning" | "primary";

const badgeTones: Record<Tone, string> = {
  neutral: "bg-surface-muted text-muted border-border",
  success: "bg-success/10 text-success border-success/25",
  danger: "bg-danger/10 text-danger border-danger/25",
  warning: "bg-warning/10 text-warning border-warning/25",
  primary: "bg-primary/10 text-primary border-primary/25",
};

export function Badge({ tone = "neutral", icon: Icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        badgeTones[tone],
      )}
    >
      {Icon && <Icon className="size-3" aria-hidden />}
      {children}
    </span>
  );
}

/** Горизонтальная полоса заполнения (баллы, прогресс). */
export function ProgressBar({ value, max, tone = "primary", className }: { value: number; max: number; tone?: Tone; className?: string }) {
  const color = { neutral: "bg-muted", success: "bg-success", danger: "bg-danger", warning: "bg-warning", primary: "bg-primary" }[tone];
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={cx("h-2 overflow-hidden rounded-full bg-surface-muted", className)} role="presentation">
      <div className={cx("h-full rounded-full transition-[width]", color)} style={{ width: `${percent}%` }} />
    </div>
  );
}

export function Spinner({ small }: { small?: boolean }) {
  return <Loader2 className={cx("animate-spin", small ? "size-4" : "size-6")} aria-hidden />;
}

export function Loading() {
  const t = useT();
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-muted">
      <Spinner /> {t("common.loading")}
    </div>
  );
}

const alertStyles = {
  danger: { className: "border-danger/30 bg-danger/10 text-danger", icon: XCircle },
  success: { className: "border-success/30 bg-success/10 text-success", icon: CheckCircle2 },
  warning: { className: "border-warning/30 bg-warning/10 text-warning", icon: AlertTriangle },
  info: { className: "border-primary/25 bg-primary/10 text-foreground", icon: Info },
};

export function Alert({ tone = "danger", children }: { tone?: keyof typeof alertStyles; children: ReactNode }) {
  const { className, icon: Icon } = alertStyles[tone];
  return (
    <div className={cx("flex gap-3 rounded-lg border px-4 py-3 text-sm", className)} role={tone === "danger" ? "alert" : "status"}>
      <Icon className={cx("mt-0.5 size-4 shrink-0", tone === "info" && "text-primary")} aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Показывает ошибку API (или ничего, если ошибки нет). */
export function ErrorAlert({ error }: { error: unknown }) {
  if (!error) return null;
  return <Alert>{errorText(error)}</Alert>;
}

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-6">
      {back && (
        <Link href={back.href} className="no-print mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon?: LucideIcon;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border-strong px-6 py-12 text-center">
      {Icon && (
        <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icon className="size-6" aria-hidden />
        </div>
      )}
      {title && <div className="font-semibold">{title}</div>}
      {children && <div className={cx("max-w-md text-sm text-muted", title && "mt-1")}>{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, icon: Icon, hint }: { label: string; value: ReactNode; icon?: LucideIcon; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-xs text-muted">
        {Icon && <Icon className="size-4" aria-hidden />}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 truncate text-xs text-muted">{hint}</div>}
    </Card>
  );
}

/** Вкладки-переключатель (состояние хранит родитель). */
export function Tabs<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (value: T) => void;
  items: { value: T; label: string; icon?: LucideIcon; count?: number }[];
}) {
  return (
    <div className="no-print mb-4 flex gap-1 overflow-x-auto border-b border-border" role="tablist">
      {items.map(({ value: v, label, icon: Icon, count }) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={value === v}
          onClick={() => onChange(v)}
          className={cx(
            "-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
            value === v ? "border-primary text-foreground" : "border-transparent text-muted hover:text-foreground",
          )}
        >
          {Icon && <Icon className="size-4" aria-hidden />}
          {label}
          {count != null && <span className="rounded-full bg-surface-muted px-1.5 text-xs text-muted">{count}</span>}
        </button>
      ))}
    </div>
  );
}

/**
 * Переключатель страниц. Показывается, если страниц больше одной ИЛИ мы не на первой странице
 * (например, удалили последний элемент на последней странице — нужна кнопка «Назад»).
 */
export function Pager({
  page,
  total,
  pageSize,
  onChange,
}: {
  page: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
}) {
  const t = useT();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1 && page <= 1) return null;
  return (
    <div className="mt-6 flex items-center justify-center gap-3">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(Math.min(page - 1, totalPages))}>
        <ChevronLeft aria-hidden /> {t("common.prev")}
      </Button>
      <span className="text-sm text-muted tabular-nums">{t("common.of", { a: page, b: totalPages })}</span>
      <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        {t("common.next")} <ChevronRight aria-hidden />
      </Button>
    </div>
  );
}

export { cx };
