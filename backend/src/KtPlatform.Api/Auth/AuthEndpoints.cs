using System.Security.Claims;
using KtPlatform.Api.Common;
using KtPlatform.Application.Audit;
using KtPlatform.Application.Organizations;
using KtPlatform.Domain.Audit;
using KtPlatform.Domain.Organizations;
using KtPlatform.Domain.Users;
using KtPlatform.Infrastructure.Identity;
using KtPlatform.Infrastructure.Organizations;
using KtPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace KtPlatform.Api.Auth;

/// <param name="OrganizationName">Необязательно: по умолчанию колледж называется по имени учителя
/// (учитель сам по себе — отдельная «организация»; переименовать можно позже).</param>
/// <param name="InviteToken">Из ссылки-приглашения: учитель присоединяется к существующему колледжу.</param>
public record RegisterTeacherRequest(
    string FullName, string Email, string Password, string? OrganizationName = null, string? InviteToken = null);

/// <summary>Login — email (учитель) или логин вида st123456 (студент).</summary>
public record LoginRequest(string Login, string Password);

public record AuthResponse(string AccessToken, UserResponse User);

public record UserResponse(Guid Id, string FullName, string Login, string? Email, Guid? OrganizationId, Guid? GroupId, IList<string> Roles);

/// <summary>Эндпоинты входа и регистрации: /api/auth/...</summary>
public static class AuthEndpoints
{
    /// <summary>
    /// Имя cookie с JWT. Cookie httpOnly — JavaScript страницы не может его прочитать,
    /// поэтому токен нельзя украсть через XSS. Браузер сам отправляет его с каждым запросом.
    /// </summary>
    public const string CookieName = "kt_auth";

    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/auth").WithTags("Auth");

        group.MapPost("/register-teacher", RegisterTeacher).AllowAnonymous().RequireRateLimiting(RateLimits.Register);
        group.MapPost("/login", Login).AllowAnonymous().RequireRateLimiting(RateLimits.Login);
        group.MapPost("/logout", Logout).AllowAnonymous();
        group.MapGet("/me", Me).RequireAuthorization();
        group.MapGet("/invites/{token}", async (string token, IOrganizationService organizations, CancellationToken ct) =>
                await organizations.FindInviteAsync(token, ct) is { } info ? Results.Ok(info) : Results.NotFound())
            .AllowAnonymous()
            .RequireRateLimiting(RateLimits.Login)
            .Produces<InviteInfoDto>();
    }

    /// <summary>
    /// Регистрация учителя. Без приглашения — создаёт свой колледж и становится его владельцем;
    /// по ссылке-приглашению — присоединяется к колледжу коллеги (общие группы, вопросы, экзамены).
    /// </summary>
    private static async Task<Results<Ok<AuthResponse>, ValidationProblem, Conflict<string>>> RegisterTeacher(
        RegisterTeacherRequest request,
        HttpContext http,
        AppDbContext db,
        UserManager<AppUser> userManager,
        JwtTokenService tokens,
        IOptions<JwtOptions> jwtOptions,
        TimeProvider clock)
    {
        if (string.IsNullOrWhiteSpace(request.FullName))
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["request"] = ["ФИО обязательно."],
            });

        // Email у учителей должен быть уникальным (у студентов email нет — см. настройки Identity).
        if (await userManager.FindByEmailAsync(request.Email) is not null)
            return TypedResults.Conflict("Пользователь с таким email уже существует.");

        Organization? invitedTo = null;
        if (request.InviteToken is not null)
        {
            invitedTo = await OrganizationService.FindByInviteAsync(db, request.InviteToken, clock.GetUtcNow(), CancellationToken.None);
            if (invitedTo is null)
                return TypedResults.ValidationProblem(new Dictionary<string, string[]>
                {
                    ["inviteToken"] = ["Ссылка-приглашение недействительна или истекла. Попросите коллегу прислать новую."],
                });
        }

        // Организация и пользователь создаются в одной транзакции: либо оба, либо никто.
        await using var transaction = await db.Database.BeginTransactionAsync();

        var organization = invitedTo;
        if (organization is null)
        {
            var organizationName = string.IsNullOrWhiteSpace(request.OrganizationName) ? request.FullName : request.OrganizationName;
            organization = new Organization(organizationName);
            db.Organizations.Add(organization);
            await db.SaveChangesAsync();
        }

        var user = new AppUser
        {
            UserName = request.Email,
            Email = request.Email,
            FullName = request.FullName.Trim(),
            OrganizationId = organization.Id,
        };

        var result = await userManager.CreateAsync(user, request.Password);
        if (!result.Succeeded)
            return TypedResults.ValidationProblem(result.Errors
                .GroupBy(e => e.Code)
                .ToDictionary(g => g.Key, g => g.Select(e => e.Description).ToArray()));

        await userManager.AddToRoleAsync(user, Roles.Teacher);
        if (invitedTo is null)
            await userManager.AddToRoleAsync(user, Roles.Owner); // создал колледж — значит, владелец
        else
        {
            // Вошёл по приглашению — видно в журнале колледжа (пользователь ещё не вошёл, поэтому пишем напрямую).
            db.AuditEntries.Add(new AuditEntry(organization.Id, user.Id, user.FullName, AuditActions.TeacherJoined, user.Email, user.Id, clock.GetUtcNow()));
            await db.SaveChangesAsync();
        }
        await transaction.CommitAsync();

        return TypedResults.Ok(await SignInAsync(http, user, userManager, tokens, jwtOptions.Value));
    }

    private static async Task<Results<Ok<AuthResponse>, UnauthorizedHttpResult, ProblemHttpResult>> Login(
        LoginRequest request,
        HttpContext http,
        UserManager<AppUser> userManager,
        JwtTokenService tokens,
        IOptions<JwtOptions> jwtOptions,
        TimeProvider clock)
    {
        var login = request.Login?.Trim() ?? "";
        var user = await userManager.FindByNameAsync(login) ?? await userManager.FindByEmailAsync(login);
        if (user is null)
            return TypedResults.Unauthorized();

        var blocked = UserStatus.IsBlocked(user, clock.GetUtcNow());

        // Защита от подбора пароля: после 5 неверных паролей подряд — пауза 5 минут
        // (настройки Lockout в Identity). Проверяем ДО пароля, иначе перебор продолжится.
        if (!blocked && await userManager.IsLockedOutAsync(user))
            return TypedResults.Problem(statusCode: StatusCodes.Status429TooManyRequests,
                title: "Слишком много неверных попыток. Попробуйте через несколько минут.");

        if (!await userManager.CheckPasswordAsync(user, request.Password))
        {
            // Для заблокированного админом счётчик не трогаем: Identity перезаписал бы
            // «вечную» блокировку на 5 минут — фактически разблокировал бы пользователя.
            if (!blocked)
                await userManager.AccessFailedAsync(user);
            // Одинаковый ответ для «нет пользователя» и «неверный пароль» — чтобы нельзя было угадывать логины.
            return TypedResults.Unauthorized();
        }

        // Блокировку сообщаем только после верного пароля — чтобы по ней нельзя было проверять логины.
        if (blocked)
            return TypedResults.Problem(statusCode: StatusCodes.Status403Forbidden, title: "Аккаунт заблокирован.");

        await userManager.ResetAccessFailedCountAsync(user);
        return TypedResults.Ok(await SignInAsync(http, user, userManager, tokens, jwtOptions.Value));
    }

    private static NoContent Logout(HttpContext http)
    {
        http.Response.Cookies.Delete(CookieName);
        return TypedResults.NoContent();
    }

    private static async Task<Results<Ok<UserResponse>, UnauthorizedHttpResult>> Me(
        ClaimsPrincipal principal, UserManager<AppUser> userManager)
    {
        var user = await userManager.GetUserAsync(principal);
        if (user is null)
            return TypedResults.Unauthorized();

        var roles = await userManager.GetRolesAsync(user);
        return TypedResults.Ok(ToResponse(user, roles));
    }

    /// <summary>Создаёт токен, кладёт его в httpOnly-cookie и возвращает (для Scalar/внешних клиентов).</summary>
    private static async Task<AuthResponse> SignInAsync(
        HttpContext http, AppUser user, UserManager<AppUser> userManager, JwtTokenService tokens, JwtOptions options)
    {
        var roles = await userManager.GetRolesAsync(user);
        var token = tokens.CreateToken(user, roles);

        AppendAuthCookie(http, token, options);

        return new AuthResponse(token, ToResponse(user, roles));
    }

    /// <summary>
    /// Кладёт токен в httpOnly-cookie.
    /// SameSite=Lax: cookie отправляется при переходе по ссылке с другого сайта (WhatsApp, Telegram, почта),
    /// но НЕ отправляется с чужих сайтов в POST/PUT/DELETE — этого достаточно для защиты от CSRF,
    /// потому что все изменения в API идут только этими методами.
    /// </summary>
    public static void AppendAuthCookie(HttpContext http, string token, JwtOptions options) =>
        http.Response.Cookies.Append(CookieName, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = options.SecureCookie || http.Request.IsHttps,
            SameSite = SameSiteMode.Lax,
            Expires = DateTimeOffset.UtcNow.AddMinutes(options.ExpiresMinutes),
        });

    private static UserResponse ToResponse(AppUser user, IList<string> roles) =>
        new(user.Id, user.FullName, user.UserName!, user.Email, user.OrganizationId, user.GroupId, roles);
}
