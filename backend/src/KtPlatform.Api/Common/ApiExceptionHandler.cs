using KtPlatform.Application.Common;
using KtPlatform.Domain.Common;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace KtPlatform.Api.Common;

/// <summary>
/// Превращает наши исключения в понятные HTTP-ответы (формат ProblemDetails).
/// Благодаря этому в эндпоинтах не нужен try/catch.
/// </summary>
public class ApiExceptionHandler(IProblemDetailsService problemDetails) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken ct)
    {
        ProblemDetails? problem = exception switch
        {
            ValidationException ex => new ValidationProblemDetails(ex.Errors)
            {
                Status = StatusCodes.Status400BadRequest,
                Title = ex.Message,
            },
            DomainException ex => Problem(StatusCodes.Status400BadRequest, ex.Message),
            NotFoundException ex => Problem(StatusCodes.Status404NotFound, ex.Message),
            ForbiddenException ex => Problem(StatusCodes.Status403Forbidden, ex.Message),
            ConflictException ex => Problem(StatusCodes.Status409Conflict, ex.Message),
            BadHttpRequestException => Problem(StatusCodes.Status400BadRequest, "Некорректный запрос."),
            _ => null, // неизвестная ошибка → стандартный 500
        };
        if (problem is null)
            return false;

        context.Response.StatusCode = problem.Status!.Value;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            ProblemDetails = problem,
            Exception = exception,
        });
    }

    private static ProblemDetails Problem(int status, string title) => new() { Status = status, Title = title };
}
