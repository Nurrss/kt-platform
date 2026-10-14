import createClient from "openapi-fetch";
import type { components, paths } from "./schema";

/** Типы из бэкенда: Schemas["QuestionDto"] и т.д. Генерируются командой `npm run api:types`. */
export type Schemas = components["schemas"];

/**
 * Типизированный клиент API. Пути и тела запросов проверяет TypeScript:
 * api.GET("/api/questions/{id}", { params: { path: { id } } }).
 * Cookie с токеном браузер отправляет сам (тот же домен).
 */
export const api = createClient<paths>({ baseUrl: "" });

/** Ошибка API в формате ProblemDetails: title + (иногда) ошибки по полям. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

type FetchResult<T> = { data?: T; error?: unknown; response: Response };

/**
 * Разворачивает ответ openapi-fetch: возвращает data или бросает ApiError.
 * Использование: const q = await unwrap(api.GET(...));
 */
export async function unwrap<T>(request: Promise<FetchResult<T>>): Promise<T> {
  const { data, error, response } = await request;
  if (response.ok) return data as T;

  const problem = (typeof error === "object" && error !== null ? error : {}) as {
    title?: string;
    errors?: Record<string, string[]>;
  };
  const message = problem.title ?? (typeof error === "string" ? error : `HTTP ${response.status}`);
  throw new ApiError(response.status, message, problem.errors);
}

/** Текст ошибки для показа пользователю (включая ошибки по полям). */
export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    const details = error.errors ? Object.values(error.errors).flat() : [];
    return [error.message, ...details].join(" ");
  }
  return error instanceof Error ? error.message : String(error);
}
