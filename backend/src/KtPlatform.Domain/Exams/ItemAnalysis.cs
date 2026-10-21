using KtPlatform.Domain.Questions;

namespace KtPlatform.Domain.Exams;

/// <summary>Почему вопрос стоит проверить.</summary>
public enum ItemFlag
{
    /// <summary>Почти никто не ответил верно (меньше 20%): слишком сложный или неверный ключ.</summary>
    TooHard,

    /// <summary>Почти все ответили верно (больше 95%): вопрос ничего не проверяет.</summary>
    TooEasy,

    /// <summary>Сильные студенты ошибаются чаще слабых — частый признак неверного ключа.</summary>
    NegativeDiscrimination,

    /// <summary>Неверный вариант выбирают чаще верного — возможно, ключ перепутан.</summary>
    PopularDistractor,
}

public record OptionStat(Guid OptionId, string Text, bool IsCorrect, int Chosen);

/// <param name="Difficulty">Средний балл за вопрос, делённый на максимум (0…1): доля «верности».</param>
/// <param name="Discrimination">
/// Индекс различения: доля верности у лучших 27% студентов минус у худших 27% (−1…1).
/// null — мало попыток, чтобы считать.
/// </param>
public record ItemStat(
    Guid QuestionId,
    string Section,
    QuestionType Type,
    string? Topic,
    string Text,
    int Points,
    double Difficulty,
    double? Discrimination,
    List<OptionStat> Options,
    List<ItemFlag> Flags);

/// <summary>
/// Анализ вопросов экзамена по завершённым попыткам (классическая теория тестов).
/// Главная цель — найти вопросы с ошибкой в ключе до того, как студенты пожалуются.
/// </summary>
public static class ItemAnalysis
{
    /// <summary>Меньше попыток — статистика случайна, флаги не ставим.</summary>
    public const int MinAttemptsForFlags = 5;

    private const double ExtremeGroupShare = 0.27;

    /// <param name="attempts">Ответы каждой завершённой попытки: вопрос → выбранные варианты.</param>
    public static List<ItemStat> Analyze(
        ExamContent content, IReadOnlyList<IReadOnlyDictionary<Guid, IReadOnlyCollection<Guid>>> attempts)
    {
        var scores = attempts.Select(a => AttemptReview.ScoreQuestions(content, a).ToDictionary(s => s.QuestionId, s => s.Score)).ToList();
        var totals = scores.Select(s => s.Values.Sum()).ToList();

        // Лучшие и худшие 27% по общему баллу.
        var groupSize = attempts.Count >= 2 ? Math.Max(1, (int)Math.Round(attempts.Count * ExtremeGroupShare)) : 0;
        var ranked = Enumerable.Range(0, attempts.Count).OrderByDescending(i => totals[i]).ToList();
        var top = ranked.Take(groupSize).ToList();
        var bottom = ranked.TakeLast(groupSize).ToList();
        var enough = attempts.Count >= MinAttemptsForFlags;

        var result = new List<ItemStat>();
        foreach (var section in content.Sections)
        {
            foreach (var q in section.Questions)
            {
                double Share(IEnumerable<int> indexes) =>
                    indexes.Select(i => (double)scores[i][q.Id] / q.Points).DefaultIfEmpty(0).Average();

                var difficulty = attempts.Count > 0 ? Share(Enumerable.Range(0, attempts.Count)) : 0;
                double? discrimination = groupSize > 0 && enough ? Share(top) - Share(bottom) : null;

                var options = q.Options.Select(o => new OptionStat(o.Id, o.Text, o.IsCorrect,
                    attempts.Count(a => a.TryGetValue(q.Id, out var chosen) && chosen.Contains(o.Id)))).ToList();

                var flags = new List<ItemFlag>();
                if (enough)
                {
                    if (difficulty < 0.2) flags.Add(ItemFlag.TooHard);
                    if (difficulty > 0.95) flags.Add(ItemFlag.TooEasy);
                    if (discrimination < 0) flags.Add(ItemFlag.NegativeDiscrimination);
                    var weakestKey = options.Where(o => o.IsCorrect).Min(o => o.Chosen);
                    if (options.Any(o => !o.IsCorrect && o.Chosen > weakestKey)) flags.Add(ItemFlag.PopularDistractor);
                }

                result.Add(new ItemStat(q.Id, section.Title, q.Type, q.Topic, q.Text, q.Points,
                    Math.Round(difficulty, 3), discrimination is null ? null : Math.Round(discrimination.Value, 3), options, flags));
            }
        }
        return result;
    }
}
