using KtPlatform.Domain.Users;
using KtPlatform.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace KtPlatform.Infrastructure.Persistence;

/// <summary>
/// Применяет миграции и создаёт начальные данные: роли и админа платформы.
/// </summary>
public static class DbSeeder
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.MigrateAsync();

        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        foreach (var role in Roles.All)
        {
            if (!await roleManager.RoleExistsAsync(role))
                await roleManager.CreateAsync(new IdentityRole<Guid>(role));
        }

        await EnsureOrganizationOwnersAsync(db);

        // Админ берётся из настроек (Seed:AdminEmail / Seed:AdminPassword).
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var adminEmail = config["Seed:AdminEmail"];
        var adminPassword = config["Seed:AdminPassword"];
        if (string.IsNullOrEmpty(adminEmail) || string.IsNullOrEmpty(adminPassword))
            return;

        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger(nameof(DbSeeder));

        var existing = await userManager.FindByEmailAsync(adminEmail);
        if (existing is not null)
        {
            // Аккаунт с этим email уже есть, но это не админ (например, зарегистрирован как учитель).
            // Роль сами не меняем — сообщаем, чтобы было понятно, почему /admin недоступна.
            if (!await userManager.IsInRoleAsync(existing, Roles.Admin))
                logger.LogWarning("Seed: пользователь {Email} уже существует, но не является админом. Укажите другой ADMIN_EMAIL.", adminEmail);
            return;
        }

        var admin = new AppUser { UserName = adminEmail, Email = adminEmail, FullName = "Platform Admin" };
        var result = await userManager.CreateAsync(admin, adminPassword);
        if (!result.Succeeded)
        {
            logger.LogError("Seed: не удалось создать админа {Email}: {Errors}", adminEmail,
                string.Join(" ", result.Errors.Select(e => e.Description)));
            return;
        }
        await userManager.AddToRoleAsync(admin, Roles.Admin);
        logger.LogInformation("Seed: создан админ платформы {Email}.", adminEmail);
    }

    /// <summary>
    /// У каждого колледжа должен быть владелец. Колледжам, созданным до появления роли Owner,
    /// назначаем владельцем первого зарегистрированного учителя. Повторный запуск ничего не меняет.
    /// </summary>
    private static async Task EnsureOrganizationOwnersAsync(AppDbContext db)
    {
        var teacherRole = await db.Roles.SingleAsync(r => r.Name == Roles.Teacher);
        var ownerRole = await db.Roles.SingleAsync(r => r.Name == Roles.Owner);

        var withOwner = db.Users
            .Where(u => db.UserRoles.Any(ur => ur.UserId == u.Id && ur.RoleId == ownerRole.Id))
            .Select(u => u.OrganizationId);
        var firstTeachers = await db.Users
            .Where(u => u.OrganizationId != null && !withOwner.Contains(u.OrganizationId)
                && db.UserRoles.Any(ur => ur.UserId == u.Id && ur.RoleId == teacherRole.Id))
            .GroupBy(u => u.OrganizationId)
            .Select(g => g.OrderBy(u => u.CreatedAt).First().Id)
            .ToListAsync();

        if (firstTeachers.Count == 0)
            return;
        db.UserRoles.AddRange(firstTeachers.Select(id => new IdentityUserRole<Guid> { UserId = id, RoleId = ownerRole.Id }));
        await db.SaveChangesAsync();
    }
}
