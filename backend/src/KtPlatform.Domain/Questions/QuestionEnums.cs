namespace KtPlatform.Domain.Questions;

/// <summary>Тип вопроса — как в формате ЕНТ.</summary>
public enum QuestionType
{
    /// <summary>Один верный ответ из нескольких (обычно из 4).</summary>
    Single,

    /// <summary>Один или несколько верных ответов.</summary>
    Multiple,

    /// <summary>Ситуационная задача: текст кейса + вопрос с одним верным ответом.</summary>
    Situational,
}

public enum Language
{
    Kz,
    Ru,
    En,
}

public enum Difficulty
{
    Easy,
    Medium,
    Hard,
}

/// <summary>
/// Draft — черновик (например, сгенерирован ИИ и ещё не проверен учителем).
/// Approved — проверен, можно использовать в тестах.
/// </summary>
public enum QuestionStatus
{
    Draft,
    Approved,
}

/// <summary>Откуда появился вопрос.</summary>
public enum QuestionSource
{
    Manual,
    Import,
    Ai,

    /// <summary>Скопирован из готового банка платформы (см. QuestionLibrary).</summary>
    Library,
}
