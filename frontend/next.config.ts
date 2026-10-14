import type { NextConfig } from "next";

// Адрес .NET API. Браузер ходит на /api/... этого же сайта, а Next.js пересылает
// запросы в бэкенд. Так cookie с токеном «живёт» на нашем домене и не нужен CORS.
// Важно: rewrites вычисляются при сборке (next build). В продакшене /api/* обычно
// сразу отправляет в API Caddy, а это правило — запасной путь.
const apiUrl = process.env.API_URL ?? "http://localhost:5231";

const nextConfig: NextConfig = {
  // Для Docker: .next/standalone — минимальный сервер без полного node_modules.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
