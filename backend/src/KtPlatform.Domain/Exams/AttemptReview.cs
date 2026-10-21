namespace KtPlatform.Domain.Exams;

/// <summary>Сколько баллов студент получил за один вопрос.</summary>
public record QuestionScore(Guid QuestionId, int Score, int MaxScore);

/// <summary>Итог по одной теме раздела (как «Тақырыптың статистикасы» в отчёте ЕНТ).</summary>
public record TopicScore(string Section, string? Topic, int Questions, int Score, int MaxScore);

/// <summary>
/// Разбор завершённой попытки: баллы по каждому вопросу и по темам.
/// Считается по тем же правилам, что и итог (ExamScoring), поэтому суммы всегда сходятся.
/// </summary>
public static class AttemptReview
{
    public static IReadOnlyList<QuestionScore> ScoreQuestions(
        ExamContent content, IReadOnlyDictionary<Guid, IReadOnlyCollection<Guid>> answers) =>
        content.Sections.SelectMany(s => s.Questions).Select(q => new QuestionScore(
            q.Id,
            answers.TryGetValue(q.Id, out var selected) ? ExamScoring.ScoreQuestion(q, selected) : 0,
            q.Points)).ToList();

    /// <summary>Темы в порядке первого появления в разделе; вопросы без темы — отдельной строкой (Topic = null).</summary>
    public static IReadOnlyList<TopicScore> ScoreTopics(ExamContent content, IReadOnlyList<QuestionScore> scores)
    {
        var byQuestion = scores.ToDictionary(s => s.QuestionId);
        return content.Sections.SelectMany(section => section.Questions
            .GroupBy(q => string.IsNullOrWhiteSpace(q.Topic) ? null : q.Topic.Trim())
            .Select(g => new TopicScore(
                section.Title,
                g.Key,
                g.Count(),
                g.Sum(q => byQuestion[q.Id].Score),
                g.Sum(q => q.Points))))
            .ToList();
    }
}
