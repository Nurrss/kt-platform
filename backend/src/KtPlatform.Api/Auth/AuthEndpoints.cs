using System.Security.Claims;
using KtPlatform.Domain.Organizations;
using KtPlatform.Domain.Users;
using KtPlatform.Infrastructure.Identity;
using KtPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace KtPlatform.Api.Auth;

public record RegisterTeacherRequest(string FullName, string Email, string Password, string OrganizationName);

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

        group.MapPost("/register-teacher", RegisterTeacher).AllowAnonymous();
        group.MapPost("/login", Login).AllowAnonymous();
        group.MapPost("/logout", Logout).AllowAnonymous();
        group.MapGet("/me", Me).RequireAuthorization();
    }

    /// <summary>
    /// Регистрация учителя. Пока (MVP) учитель создаёт свою организацию сам.
    /// Позже: админ колледжа будет приглашать учителей в существующую организацию.
    /// </summary>
    private static async Task<Results<Ok<AuthResponse>, ValidationProblem, Conflict<string>>> RegisterTeacher(
        RegisterTeacherRequest request,
        HttpContext http,
        AppDbContext db,
        UserManager<AppUser> userManager,
        JwtTokenService tokens,
        IOptions<JwtOptions> jwtOptions)
    {
        if (string.IsNullOrWhiteSpace(request.FullName) || string.IsNullOrWhiteSpace(request.OrganizationName))
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["request"] = ["ФИО и название организации обязательны."],
            });

        // Email у учителей должен быть уникальным (у студентов email нет — см. настройки Identity).
        if (await userManager.FindByEmailAsync(request.Email) is not null)
            return TypedResults.Conflict("Пользователь с таким email уже существует.");

        // Организация и пользователь создаются в одной транзакции: либо оба, либо никто.
        await using var transaction = await db.Database.BeginTransactionAsync();

        var organization = new Organization(request.OrganizationName);
        db.Organizations.Add(organization);
        await db.SaveChangesAsync();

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
        await transaction.CommitAsync();

        return TypedResults.Ok(await SignInAsync(http, user, userManager, tokens, jwtOptions.Value));
    }

    private static async Task<Results<Ok<AuthResponse>, UnauthorizedHttpResult, ProblemHttpResult>> Login(
        LoginRequest request,
        HttpContext http,
        UserManager<AppUser> userManager,
        JwtTokenService tokens,
        IOptions<JwtOptions> jwtOptions)
    {
        var login = request.Login?.Trim() ?? "";
        var user = await userManager.FindByNameAsync(login) ?? await userManager.FindByEmailAsync(login);

        // Одинаковый ответ для «нет пользователя» и «неверный пароль» — чтобы нельзя было угадывать логины.
        if (user is null || !await userManager.CheckPasswordAsync(user, request.Password))
            return TypedResults.Unauthorized();

        // Блокировку сообщаем только после верного пароля — чтобы по ней нельзя было проверять логины.
        if (await userManager.IsLockedOutAsync(user))
            return TypedResults.Problem(statusCode: StatusCodes.Status403Forbidden, title: "Аккаунт заблокирован.");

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

        http.Response.Cookies.Append(CookieName, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = options.SecureCookie || http.Request.IsHttps,
            // Strict: браузер не отправит cookie с чужого сайта — защита от CSRF.
            SameSite = SameSiteMode.Strict,
            Expires = DateTimeOffset.UtcNow.AddMinutes(options.ExpiresMinutes),
        });

        return new AuthResponse(token, ToResponse(user, roles));
    }

    private static UserResponse ToResponse(AppUser user, IList<string> roles) =>
        new(user.Id, user.FullName, user.UserName!, user.Email, user.OrganizationId, user.GroupId, roles);
}
