using KtPlatform.Application.Subjects;
using KtPlatform.Domain.Users;

namespace KtPlatform.Api.Subjects;

/// <summary>Предметы колледжа: /api/subjects</summary>
public static class SubjectEndpoints
{
    public static void MapSubjectEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/subjects")
            .WithTags("Subjects")
            .RequireAuthorization(p => p.RequireRole(Roles.Teacher));

        group.MapGet("/", (SubjectService service, CancellationToken ct) => service.ListAsync(ct));

        group.MapPost("/", async (SaveSubjectRequest request, SubjectService service, CancellationToken ct) =>
        {
            var subject = await service.CreateAsync(request, ct);
            return TypedResults.Created($"/api/subjects/{subject.Id}", subject);
        });

        group.MapPut("/{id:guid}", (Guid id, SaveSubjectRequest request, SubjectService service, CancellationToken ct) =>
            service.RenameAsync(id, request, ct));

        group.MapDelete("/{id:guid}", async (Guid id, SubjectService service, CancellationToken ct) =>
        {
            await service.DeleteAsync(id, ct);
            return TypedResults.NoContent();
        });
    }
}
