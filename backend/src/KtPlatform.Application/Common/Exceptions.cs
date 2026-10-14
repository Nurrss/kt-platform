namespace KtPlatform.Application.Common;

/// <summary>Сущность не найдена (или принадлежит другой организации) → 404.</summary>
public class NotFoundException(string message) : Exception(message);

/// <summary>Нет прав на действие → 403.</summary>
public class ForbiddenException(string message) : Exception(message);

/// <summary>Конфликт с текущим состоянием (например, такое имя уже есть) → 409.</summary>
public class ConflictException(string message) : Exception(message);

/// <summary>Ошибки валидации нескольких элементов сразу (например, при импорте) → 400.</summary>
public class ValidationException(IDictionary<string, string[]> errors)
    : Exception("Ошибка валидации.")
{
    public IDictionary<string, string[]> Errors { get; } = errors;
}
