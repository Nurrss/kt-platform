import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { notFound } from "next/navigation";
import { htmlLang, isLocale, locales } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { themeScript } from "@/lib/theme-script";
import { Providers } from "../providers";
import "katex/dist/katex.min.css";
import "../globals.css";

// cyrillic-ext содержит казахские буквы (ә, ғ, қ, ң, ө, ұ, ү, һ, і).
const inter = Inter({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "KT Platform",
  description: "Тесты и экзамены для колледжей",
};

/** Все языки известны заранее — Next.js может подготовить страницы для каждого. */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    // suppressHydrationWarning: скрипт темы ставит data-theme на <html> до гидрации — это ожидаемо.
    <html lang={htmlLang[locale]} className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <Providers locale={locale} messages={getMessages(locale)}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
