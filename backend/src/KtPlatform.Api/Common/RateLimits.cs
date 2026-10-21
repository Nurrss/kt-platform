using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace KtPlatform.Api.Common;

/// <summary>
/// Ограничение частоты запросов по IP для входа и регистрации.
/// Вход: щедрый лимит — весь класс колледжа обычно выходит в интернет с одного IP,
/// и 30 студентов входят одновременно. От подбора пароля к одному аккаунту защищает
/// блокировка Identity (5 неверных попыток → 5 минут), а этот лимит — от перебора многих аккаунтов.
/// </summary>
public static class RateLimits
{
    public const string Login = "login";
    public const string Register = "register";

    /// <summary>Лимиты из настроек (секция RateLimits); в разработке регистраций разрешено больше — для e2e.</summary>
    public static IServiceCollection AddAuthRateLimits(this IServiceCollection services, IConfiguration config)
    {
        var loginPerMinute = config.GetValue("RateLimits:LoginPerMinute", 100);
        var registerPerHour = config.GetValue("RateLimits:RegisterPerHour", 10);
        return services.AddRateLimiter(o =>
        {
            o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            o.OnRejected = async (context, ct) =>
            {
                context.HttpContext.Response.ContentType = "application/problem+json";
                await context.HttpContext.Response.WriteAsJsonAsync(new
                {
                    status = StatusCodes.Status429TooManyRequests,
                    title = "Слишком много попыток. Подождите минуту и попробуйте снова.",
                }, ct);
            };

            o.AddPolicy(Login, ctx => RateLimitPartition.GetFixedWindowLimiter(ClientIp(ctx),
                _ => new FixedWindowRateLimiterOptions { PermitLimit = loginPerMinute, Window = TimeSpan.FromMinutes(1) }));
            o.AddPolicy(Register, ctx => RateLimitPartition.GetFixedWindowLimiter(ClientIp(ctx),
                _ => new FixedWindowRateLimiterOptions { PermitLimit = registerPerHour, Window = TimeSpan.FromHours(1) }));
        });
    }

    /// <summary>
    /// IP пользователя. API стоит за прокси (Caddy на сервере, Vercel → Render в демо), поэтому берём
    /// первый адрес из X-Forwarded-For. Его можно подделать, чтобы обойти лимит, — но не чтобы
    /// подобрать пароль: блокировка аккаунта от этого заголовка не зависит.
    /// </summary>
    public static string ClientIp(HttpContext ctx)
    {
        var forwarded = ctx.Request.Headers["X-Forwarded-For"].ToString();
        var first = forwarded.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries).FirstOrDefault();
        return first ?? ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    }
}
