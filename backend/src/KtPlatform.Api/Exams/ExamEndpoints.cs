using KtPlatform.Application.Exams;
using KtPlatform.Domain.Users;

namespace KtPlatform.Api.Exams;

/// <summary>Экзамены (учитель): /api/exams</summary>
public static class ExamEndpoints
{
    public static void MapExamEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/exams")
            .WithTags("Exams")
            .RequireAuthorization(p => p.RequireRole(Roles.Teacher));

        group.MapGet("/", (ExamService service, CancellationToken ct) => service.ListAsync(ct));

        group.MapPost("/", async (CreateExamRequest request, ExamService service, CancellationToken ct) =>
        {
            var exam = await service.CreateAsync(request, ct);
            return TypedResults.Created($"/api/exams/{exam.Id}", exam);
        });

        group.MapDelete("/{id:guid}", async (Guid id, ExamService service, CancellationToken ct) =>
        {
            await service.DeleteAsync(id, ct);
            return TypedResults.NoContent();
        });

        group.MapGet("/{id:guid}/results", (Guid id, ExamService service, CancellationToken ct) =>
            service.GetResultsAsync(id, ct));
    }
}
