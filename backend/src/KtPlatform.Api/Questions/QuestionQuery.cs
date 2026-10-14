using KtPlatform.Application.Common;
using KtPlatform.Application.Questions;
using KtPlatform.Domain.Questions;

namespace KtPlatform.Api.Questions;

/// <summary>
/// Параметры query string для списка вопросов.
/// Enum принимаем строкой и разбираем без учёта регистра: ASP.NET по умолчанию
/// понимает только "Draft", а фронт получает и отправляет "draft".
/// </summary>
public record QuestionQuery(
    Guid? SubjectId,
    string? Type,
    string? Status,
    string? Language,
    string? Difficulty,
    string? Search,
    int? Page,
    int? PageSize)
{
    public QuestionFilter ToFilter()
    {
        var errors = new Dictionary<string, string[]>();
        var filter = new QuestionFilter(
            SubjectId,
            Parse<QuestionType>(Type, "type", errors),
            Parse<QuestionStatus>(Status, "status", errors),
            Parse<Language>(Language, "language", errors),
            Parse<Difficulty>(Difficulty, "difficulty", errors),
            Search,
            Page ?? 1,
            PageSize ?? 20);

        if (errors.Count > 0)
            throw new ValidationException(errors);
        return filter;
    }

    private static T? Parse<T>(string? value, string name, Dictionary<string, string[]> errors)
        where T : struct, Enum
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;
        // Enum.IsDefined отсекает числа вроде "42", которые TryParse тоже принимает.
        if (Enum.TryParse<T>(value, ignoreCase: true, out var result) && Enum.IsDefined(result))
            return result;

        var allowed = string.Join(", ", Enum.GetNames<T>().Select(n => n.ToLowerInvariant()));
        errors[name] = [$"Недопустимое значение «{value}». Возможные: {allowed}."];
        return null;
    }
}
