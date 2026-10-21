using KtPlatform.Application.Students;
using KtPlatform.Domain.Users;

namespace KtPlatform.Api.Students;

/// <summary>Кабинет студента: /api/my/...</summary>
public static class StudentEndpoints
{
    public static void MapStudentEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/my")
            .WithTags("Student")
            .RequireAuthorization(p => p.RequireRole(Roles.Student));

        group.MapGet("/exams", (StudentExamService service, CancellationToken ct) => service.ListAsync(ct));

        group.MapPost("/exams/{examId:guid}/start", (Guid examId, StudentExamService service, CancellationToken ct) =>
            service.StartAsync(examId, ct));

        group.MapGet("/attempts/{id:guid}", (Guid id, StudentExamService service, CancellationToken ct) =>
            service.GetAttemptAsync(id, ct));

        // Фронт вызывает при каждом клике по варианту ответа.
        group.MapPut("/attempts/{id:guid}/answers",
            (Guid id, SaveAnswerRequest request, StudentExamService service, CancellationToken ct) =>
                service.SaveAnswerAsync(id, request, ct));

        // Студент ушёл со страницы экзамена (вкладка, окно) — фронт сообщает сразу.
        group.MapPost("/attempts/{id:guid}/leave",
            (Guid id, ReportLeaveRequest request, StudentExamService service, CancellationToken ct) =>
                service.ReportLeaveAsync(id, request, ct));

        group.MapPost("/attempts/{id:guid}/explain",
            (Guid id, ExplainRequest request, StudentExamService service, CancellationToken ct) =>
                service.ExplainAsync(id, request, ct));

        group.MapPost("/attempts/{id:guid}/finish", (Guid id, StudentExamService service, CancellationToken ct) =>
            service.FinishAsync(id, ct));
    }
}
