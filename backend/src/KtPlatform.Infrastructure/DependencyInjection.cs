using KtPlatform.Application.Admin;
using KtPlatform.Application.Common;
using KtPlatform.Application.Organizations;
using KtPlatform.Infrastructure.Admin;
using KtPlatform.Infrastructure.Organizations;
using KtPlatform.Infrastructure.Identity;
using KtPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace KtPlatform.Infrastructure;

/// <summary>
/// Регистрация всех сервисов инфраструктуры (база, Identity) в DI-контейнере.
/// Api вызывает один метод — и не знает деталей.
/// </summary>
public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration config)
    {
        var connectionString = config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("Не задана строка подключения ConnectionStrings:Default.");

        services.AddDbContext<AppDbContext>(o => o
            .UseNpgsql(connectionString)
            .UseSnakeCaseNamingConvention());

        // Сервисы Application просят IAppDbContext — отдаём тот же AppDbContext.
        services.AddScoped<IAppDbContext>(sp => sp.GetRequiredService<AppDbContext>());

        services.AddIdentityCore<AppUser>(o =>
            {
                o.Password.RequiredLength = 8;
                o.Password.RequireNonAlphanumeric = false;
                // У студентов нет email (вход по логину), поэтому уникальность email
                // проверяем сами при регистрации учителя.
                o.User.RequireUniqueEmail = false;
                // Защита от подбора пароля: 5 неверных попыток подряд → пауза 5 минут.
                o.Lockout.MaxFailedAccessAttempts = 5;
                o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
                o.Lockout.AllowedForNewUsers = true;
            })
            .AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<AppDbContext>();

        services.AddScoped<IIdentityService, IdentityService>();
        services.AddScoped<IAdminService, AdminService>();
        services.AddScoped<IOrganizationService, OrganizationService>();

        return services;
    }
}
