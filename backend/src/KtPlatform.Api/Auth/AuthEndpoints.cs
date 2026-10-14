using System.Security.Claims;
using KtPlatform.Domain.Organizations;
using KtPlatform.Domain.Users;
using KtPlatform.Infrastructure.Identity;
using KtPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;

namespace KtPlatform.Api.Auth;

public record RegisterTeacherRequest(string FullName, string Email, string Password, string OrganizationName);
/// <summary>Login — email (учитель) или логин вида st123456 (студент).</summary>
public record LoginRequest(string Login, string Password);
public record AuthResponse(string AccessToken, UserResponse User);
public record UserResponse(Guid Id, string FullName, string Login, string? Email, Guid? OrganizationId, Guid? GroupId, IList<string> Roles);

/// <summary>Эндпоинты входа и регистрации: /api/auth/...</summary>
public static class AuthEndpoints
{
    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/auth").WithTags("Auth");

        group.MapPost("/register-teacher", RegisterTeacher).AllowAnonymous();
        group.MapPost("/login", Login).AllowAnonymous();
        group.MapGet("/me", Me).RequireAuthorization();
    }

    /// <summary>
    /// Регистрация учителя. Пока (MVP) учитель создаёт свою организацию сам.
    /// Позже: админ колледжа будет приглашать учителей в существующую организацию.
    /// </summary>
    private static async Task<IResult> RegisterTeacher(
        RegisterTeacherRequest request,
        AppDbContext db,
        UserManager<AppUser> userManager,
        JwtTokenService tokens)
    {
        if (string.IsNullOrWhiteSpace(request.FullName) || string.IsNullOrWhiteSpace(request.OrganizationName))
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["request"] = ["ФИО и название организации обязательны."],
            });

        // Email у учителей должен быть уникальным (у студентов email нет — см. настройки Identity).
        if (await userManager.FindByEmailAsync(request.Email) is not null)
            return Results.Conflict(new { title = "Пользователь с таким email уже существует." });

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
            return Results.ValidationProblem(result.Errors
                .GroupBy(e => e.Code)
                .ToDictionary(g => g.Key, g => g.Select(e => e.Description).ToArray()));

        await userManager.AddToRoleAsync(user, Roles.Teacher);
        await transaction.CommitAsync();

        var roles = await userManager.GetRolesAsync(user);
        return Results.Ok(new AuthResponse(tokens.CreateToken(user, roles), ToResponse(user, roles)));
    }

    private static async Task<IResult> Login(
        LoginRequest request,
        UserManager<AppUser> userManager,
        JwtTokenService tokens)
    {
        var login = request.Login?.Trim() ?? "";
        var user = await userManager.FindByNameAsync(login) ?? await userManager.FindByEmailAsync(login);

        // Одинаковый ответ для «нет пользователя» и «неверный пароль» — чтобы нельзя было угадывать логины.
        if (user is null || !await userManager.CheckPasswordAsync(user, request.Password))
            return Results.Unauthorized();

        var roles = await userManager.GetRolesAsync(user);
        return Results.Ok(new AuthResponse(tokens.CreateToken(user, roles), ToResponse(user, roles)));
    }

    private static async Task<IResult> Me(ClaimsPrincipal principal, UserManager<AppUser> userManager)
    {
        var user = await userManager.GetUserAsync(principal);
        if (user is null)
            return Results.Unauthorized();

        var roles = await userManager.GetRolesAsync(user);
        return Results.Ok(ToResponse(user, roles));
    }

    private static UserResponse ToResponse(AppUser user, IList<string> roles) =>
        new(user.Id, user.FullName, user.UserName!, user.Email, user.OrganizationId, user.GroupId, roles);
}
