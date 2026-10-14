using KtPlatform.Application.Groups;
using KtPlatform.Domain.Users;

namespace KtPlatform.Api.Groups;

/// <summary>Группы и студенты: /api/groups</summary>
public static class GroupEndpoints
{
    public static void MapGroupEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/groups")
            .WithTags("Groups")
            .RequireAuthorization(p => p.RequireRole(Roles.Teacher));

        group.MapGet("/", (GroupService service, CancellationToken ct) => service.ListAsync(ct));

        group.MapPost("/", async (SaveGroupRequest request, GroupService service, CancellationToken ct) =>
        {
            var created = await service.CreateAsync(request, ct);
            return TypedResults.Created($"/api/groups/{created.Id}", created);
        });

        group.MapPut("/{id:guid}", (Guid id, SaveGroupRequest request, GroupService service, CancellationToken ct) =>
            service.RenameAsync(id, request, ct));

        group.MapDelete("/{id:guid}", async (Guid id, GroupService service, CancellationToken ct) =>
        {
            await service.DeleteAsync(id, ct);
            return TypedResults.NoContent();
        });

        group.MapGet("/{id:guid}/students", (Guid id, GroupService service, CancellationToken ct) =>
            service.ListStudentsAsync(id, ct));

        // Возвращает логины и пароли — показываются учителю только один раз.
        group.MapPost("/{id:guid}/students", (Guid id, AddStudentsRequest request, GroupService service, CancellationToken ct) =>
            service.AddStudentsAsync(id, request, ct));

        group.MapPost("/{id:guid}/students/{studentId:guid}/reset-password",
            (Guid id, Guid studentId, GroupService service, CancellationToken ct) =>
                service.ResetPasswordAsync(id, studentId, ct));
    }
}
