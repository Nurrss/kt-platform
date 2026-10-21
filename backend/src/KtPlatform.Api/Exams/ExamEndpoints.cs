using KtPlatform.Application.Exams;
using KtPlatform.Application.Library;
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

        // Мастер «Новый экзамен»: банк/свои вопросы + группа + время одним запросом.
        group.MapPost("/quick", async (QuickExamRequest request, QuickExamService service, CancellationToken ct) =>
        {
            var result = await service.CreateAsync(request, ct);
            return TypedResults.Created($"/api/exams/{result.Exam.Id}", result);
        });

        group.MapGet("/library", (LibraryService service) => service.List());

        group.MapDelete("/{id:guid}", async (Guid id, ExamService service, CancellationToken ct) =>
        {
            await service.DeleteAsync(id, ct);
            return TypedResults.NoContent();
        });

        group.MapGet("/{id:guid}/results", (Guid id, ExamService service, CancellationToken ct) =>
            service.GetResultsAsync(id, ct));

        group.MapPost("/{id:guid}/attempts/{attemptId:guid}/allow", async (Guid id, Guid attemptId, ExamService service, CancellationToken ct) =>
        {
            await service.AllowAsync(id, attemptId, ct);
            return TypedResults.NoContent();
        });

        group.MapPost("/{id:guid}/attempts/{attemptId:guid}/expel", async (Guid id, Guid attemptId, ExamService service, CancellationToken ct) =>
        {
            await service.ExpelAsync(id, attemptId, ct);
            return TypedResults.NoContent();
        });

        group.MapGet("/{id:guid}/questions", (Guid id, ExamService service, CancellationToken ct) =>
            service.GetQuestionStatsAsync(id, ct));
    }
}
