using KtPlatform.Application.Admin;
using KtPlatform.Domain.Users;

namespace KtPlatform.Api.Admin;

/// <summary>Админ-панель владельца платформы: /api/admin/... (только роль Admin).</summary>
public static class AdminEndpoints
{
    public static void MapAdminEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/admin")
            .WithTags("Admin")
            .RequireAuthorization(p => p.RequireRole(Roles.Admin));

        group.MapGet("/stats", (IAdminService admin, CancellationToken ct) => admin.GetStatsAsync(ct));

        group.MapGet("/organizations", (string? search, IAdminService admin, CancellationToken ct) =>
            admin.ListOrganizationsAsync(search, ct));

        group.MapGet("/organizations/{id:guid}", (Guid id, IAdminService admin, CancellationToken ct) =>
            admin.GetOrganizationAsync(id, ct));

        group.MapGet("/users", (string? search, string? role, Guid? organizationId, int? page, int? pageSize,
                IAdminService admin, CancellationToken ct) =>
            admin.ListUsersAsync(new AdminUserFilter(search, role, organizationId, page ?? 1, pageSize ?? 50), ct));

        group.MapPost("/users/{id:guid}/block", (Guid id, IAdminService admin, CancellationToken ct) =>
            admin.SetBlockedAsync(id, blocked: true, ct));

        group.MapPost("/users/{id:guid}/unblock", (Guid id, IAdminService admin, CancellationToken ct) =>
            admin.SetBlockedAsync(id, blocked: false, ct));
    }
}
