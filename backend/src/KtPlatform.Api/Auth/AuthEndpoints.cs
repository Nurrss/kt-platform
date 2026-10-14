using System.Security.Claims;
using KtPlatform.Domain.Organizations;
using KtPlatform.Domain.Users;
using KtPlatform.Infrastructure.Identity;
using KtPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;

namespace KtPlatform.Api.Auth;

public record RegisterTeacherRequest(string FullName, string Email, string Password, string OrganizationName);
public record LoginRequest(string Email, string Password);
public record AuthResponse(string AccessToken, UserResponse User);
public record UserResponse(Guid Id, string FullName, string Email, Guid? OrganizationId, IList<string> Roles);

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
        var user = await userManager.FindByEmailAsync(request.Email);

        // Одинаковый ответ для «нет пользователя» и «неверный пароль» — чтобы нельзя было угадывать email.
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
        new(user.Id, user.FullName, user.Email!, user.OrganizationId, roles);
}
