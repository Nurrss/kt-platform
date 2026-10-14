namespace KtPlatform.Domain.Questions;

/// <summary>Вариант ответа. Существует только внутри вопроса (не отдельно).</summary>
public class AnswerOption
{
    public Guid Id { get; private set; }
    public string Text { get; private set; } = null!;
    public bool IsCorrect { get; private set; }

    /// <summary>Порядок, в котором учитель расставил варианты (A, B, C, D...).</summary>
    public int Order { get; private set; }

    private AnswerOption() { }

    internal AnswerOption(string text, bool isCorrect, int order)
    {
        Id = Guid.CreateVersion7();
        Text = text;
        IsCorrect = isCorrect;
        Order = order;
    }
}
