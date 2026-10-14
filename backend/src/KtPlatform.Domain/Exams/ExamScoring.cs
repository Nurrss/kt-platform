using KtPlatform.Domain.Questions;

namespace KtPlatform.Domain.Exams;

public record SectionScore(string Title, int Score, int MaxScore, bool Passed);

public record ExamResult(int Score, int MaxScore, bool Passed, List<SectionScore> Sections);

/// <summary>
/// Подсчёт баллов. Самая ответственная часть системы — покрыта тестами.
/// </summary>
public static class ExamScoring
{
    /// <summary>
    /// Баллы за один вопрос.
    /// single / situational: всё или ничего.
    /// multiple: каждая ошибка (лишний выбранный или пропущенный верный) снимает 1 балл.
    ///   Для вопроса на 2 балла: без ошибок — 2, одна ошибка — 1, две и больше — 0
    ///   (как принято в ЕНТ; точное правило для сокращённого формата нужно сверить с НЦТ).
    /// </summary>
    public static int ScoreQuestion(ExamQuestion question, IReadOnlyCollection<Guid> selected)
    {
        if (selected.Count == 0)
            return 0;

        var correct = question.Options.Where(o => o.IsCorrect).Select(o => o.Id).ToHashSet();

        if (question.Type is QuestionType.Single or QuestionType.Situational)
            return selected.Count == 1 && correct.Contains(selected.First()) ? question.Points : 0;

        var selectedSet = selected.ToHashSet();
        var mistakes = selectedSet.Count(id => !correct.Contains(id)) + correct.Count(id => !selectedSet.Contains(id));
        return Math.Max(0, question.Points - mistakes);
    }

    /// <summary>
    /// Итог экзамена. Сдал, если набрал порог И по каждому разделу не меньше минимума
    /// (если раздел меньше минимума по максимуму — требуем максимум раздела).
    /// </summary>
    public static ExamResult Score(
        ExamContent content,
        IReadOnlyDictionary<Guid, IReadOnlyCollection<Guid>> answers,
        int passingScore,
        int sectionMinScore)
    {
        var sections = content.Sections.Select(section =>
        {
            var score = section.Questions.Sum(q =>
                answers.TryGetValue(q.Id, out var selected) ? ScoreQuestion(q, selected) : 0);
            var required = Math.Min(sectionMinScore, section.MaxScore);
            return new SectionScore(section.Title, score, section.MaxScore, score >= required);
        }).ToList();

        var total = sections.Sum(s => s.Score);
        var passed = total >= passingScore && sections.All(s => s.Passed);
        return new ExamResult(total, content.MaxScore, passed, sections);
    }
}
