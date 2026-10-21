using System.Text.Json.Serialization;
using KtPlatform.Domain.Questions;

namespace KtPlatform.Domain.Exams;

// «Снимок» теста на момент назначения экзамена. Хранится целиком (JSON) в ExamSession,
// поэтому дальнейшие правки вопросов в банке не влияют на уже назначенный экзамен.

public record ExamOption(Guid Id, string Text, bool IsCorrect);

public record ExamQuestion(
    Guid Id,
    QuestionType Type,
    string? Context,
    string Text,
    string? Explanation,
    int Points,
    List<ExamOption> Options,
    string? Topic = null); // в экзаменах, назначенных до появления тем в снимке, — null

public record ExamSection(string Title, List<ExamQuestion> Questions)
{
    [JsonIgnore]
    public int MaxScore => Questions.Sum(q => q.Points);
}

public record ExamContent(List<ExamSection> Sections)
{
    [JsonIgnore]
    public int MaxScore => Sections.Sum(s => s.MaxScore);

    public ExamQuestion? FindQuestion(Guid id) =>
        Sections.SelectMany(s => s.Questions).FirstOrDefault(q => q.Id == id);
}
