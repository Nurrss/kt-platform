using KtPlatform.Application.Organizations;
using KtPlatform.Domain.Users;

namespace KtPlatform.Api.Organizations;

/// <summary>
/// Колледж текущего учителя: /api/organization. Изменения — только владельцу; это проверяет сервис
/// по базе, а не по роли в токене: у тех, кто вошёл до назначения владельцем, роли в токене ещё нет.
/// </summary>
public static class OrganizationEndpoints
{
    public static void MapOrganizationEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/organization")
            .WithTags("Organization")
            .RequireAuthorization(p => p.RequireRole(Roles.Teacher));

        group.MapGet("/", (IOrganizationService service, CancellationToken ct) => service.GetAsync(ct));

        group.MapPut("/", (RenameOrganizationRequest request, IOrganizationService service, CancellationToken ct) =>
            service.RenameAsync(request, ct));

        group.MapPost("/invite", (IOrganizationService service, CancellationToken ct) => service.CreateInviteAsync(ct));

        group.MapDelete("/invite", async (IOrganizationService service, CancellationToken ct) =>
        {
            await service.RevokeInviteAsync(ct);
            return TypedResults.NoContent();
        });

        group.MapPost("/teachers/{id:guid}/disable", (Guid id, IOrganizationService service, CancellationToken ct) =>
            service.SetTeacherDisabledAsync(id, disabled: true, ct));

        group.MapPost("/teachers/{id:guid}/enable", (Guid id, IOrganizationService service, CancellationToken ct) =>
            service.SetTeacherDisabledAsync(id, disabled: false, ct));

        group.MapGet("/audit", (int? page, int? pageSize, IOrganizationService service, CancellationToken ct) =>
            service.GetAuditAsync(page ?? 1, pageSize ?? 50, ct));

        group.MapPost("/teachers/{id:guid}/owner", (Guid id, IOrganizationService service, CancellationToken ct) =>
            service.MakeOwnerAsync(id, ct));
    }
}
