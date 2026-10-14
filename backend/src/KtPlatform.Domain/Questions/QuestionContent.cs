namespace KtPlatform.Domain.Questions;

/// <summary>
/// Всё «содержимое» вопроса, которое задаёт учитель (или ИИ).
/// Используется и при создании, и при редактировании.
/// </summary>
public record QuestionContent(
    QuestionType Type,
    Language Language,
    Difficulty Difficulty,
    string Text,
    IReadOnlyList<OptionContent> Options,
    string? Context = null,
    string? Explanation = null,
    string? Topic = null);

public record OptionContent(string Text, bool IsCorrect);
