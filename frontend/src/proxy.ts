import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, localeCookie, type Locale } from "./lib/i18n/config";

/**
 * Выполняется до рендера страницы:
 * 1) добавляет язык в адрес: /teacher → /ru/teacher;
 * 2) если нет cookie входа, сразу отправляет на страницу входа (быстрая «оптимистичная» проверка —
 *    настоящую проверку прав всё равно делает API).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const [, first, section] = pathname.split("/");

  if (!first || !isLocale(first)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${detectLocale(request)}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const isPrivate = section === "teacher" || section === "student" || section === "admin";
  if (isPrivate && !request.cookies.has("kt_auth")) {
    const url = request.nextUrl.clone();
    url.pathname = `/${first}/login`;
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

function detectLocale(request: NextRequest): Locale {
  const saved = request.cookies.get(localeCookie)?.value;
  if (saved && isLocale(saved)) return saved;

  const accept = request.headers.get("accept-language")?.toLowerCase() ?? "";
  if (accept.startsWith("kk")) return "kz";
  if (accept.startsWith("en")) return "en";
  return defaultLocale;
}

export const config = {
  // Не трогаем API, служебные файлы Next.js и файлы с расширением (favicon.ico и т.п.).
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
