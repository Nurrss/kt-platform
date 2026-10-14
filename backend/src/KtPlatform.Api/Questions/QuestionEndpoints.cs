using KtPlatform.Application.Questions;
using KtPlatform.Domain.Users;

namespace KtPlatform.Api.Questions;

/// <summary>Банк вопросов: /api/questions</summary>
public static class QuestionEndpoints
{
    public static void MapQuestionEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/questions")
            .WithTags("Questions")
            .RequireAuthorization(p => p.RequireRole(Roles.Teacher));

        // [AsParameters] — поля QuestionQuery берутся из query string (?subjectId=...&status=draft&page=2).
        group.MapGet("/", ([AsParameters] QuestionQuery query, QuestionService service, CancellationToken ct) =>
            service.ListAsync(query.ToFilter(), ct));

        group.MapGet("/{id:guid}", (Guid id, QuestionService service, CancellationToken ct) =>
            service.GetAsync(id, ct));

        group.MapPost("/", async (SaveQuestionRequest request, QuestionService service, CancellationToken ct) =>
        {
            var question = await service.CreateAsync(request, ct);
            return TypedResults.Created($"/api/questions/{question.Id}", question);
        });

        group.MapPut("/{id:guid}", (Guid id, SaveQuestionRequest request, QuestionService service, CancellationToken ct) =>
            service.UpdateAsync(id, request, ct));

        group.MapPost("/{id:guid}/approve", (Guid id, QuestionService service, CancellationToken ct) =>
            service.ApproveAsync(id, ct));

        group.MapDelete("/{id:guid}", async (Guid id, QuestionService service, CancellationToken ct) =>
        {
            await service.DeleteAsync(id, ct);
            return TypedResults.NoContent();
        });

        group.MapPost("/import", (ImportQuestionsRequest request, QuestionService service, CancellationToken ct) =>
            service.ImportAsync(request, ct));
    }
}
