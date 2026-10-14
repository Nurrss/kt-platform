namespace KtPlatform.Domain.Common;

/// <summary>
/// Нарушение бизнес-правила (например, «у вопроса single должен быть ровно один верный ответ»).
/// API превращает это исключение в ответ 400 Bad Request.
/// </summary>
public class DomainException(string message) : Exception(message);
