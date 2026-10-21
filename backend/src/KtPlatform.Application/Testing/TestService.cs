using KtPlatform.Application.Audit;
using KtPlatform.Application.Common;
using KtPlatform.Domain.Common;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Testing;
using Microsoft.EntityFrameworkCore;

namespace KtPlatform.Application.Testing;

/// <summary>Сборка тестов из банка вопросов.</summary>
public class TestService(IAppDbContext db, ICurrentUser currentUser, AuditLog audit)
{
    public IReadOnlyList<TestTemplate> ListTemplates() => TestTemplates.All;

    public async Task<IReadOnlyList<TestSummaryDto>> ListAsync(CancellationToken ct)
    {
        var tests = await db.Tests.AsNoTracking().OrderByDescending(t => t.CreatedAt).ToListAsync(ct);
        return tests.Select(ToSummary).ToList();
    }

    public async Task<TestDetailsDto> GetAsync(Guid id, CancellationToken ct) =>
        await ToDetailsAsync(await FindAsync(id, ct), ct);

    /// <summary>
    /// Собирает тест по шаблону: для каждого блока («10 вопросов multiple») берёт случайные
    /// одобренные вопросы нужного типа и языка из выбранного предмета.
    /// Если вопросов не хватает — сообщает, сколько и каких нужно добавить.
    /// </summary>
    public async Task<TestDetailsDto> CreateFromTemplateAsync(CreateFromTemplateRequest request, CancellationToken ct)
    {
        var template = TestTemplates.Find(request.TemplateKey)
            ?? throw new NotFoundException($"Шаблон «{request.TemplateKey}» не найден.");

        var sectionSubjects = (request.Sections ?? []).ToDictionary(s => s.Key, s => s.SubjectId);
        var errors = new Dictionary<string, string[]>();
        var sections = new List<TestSection>();
        var used = new HashSet<Guid>();

        foreach (var templateSection in template.Sections)
        {
            if (!sectionSubjects.TryGetValue(templateSection.Key, out var subjectId))
            {
                errors[templateSection.Key] = [$"Не выбран предмет для раздела «{templateSection.Title.Ru}»."];
                continue;
            }
            if (!await db.Subjects.AnyAsync(s => s.Id == subjectId, ct))
            {
                errors[templateSection.Key] = ["Предмет не найден."];
                continue;
            }

            var items = new List<TestItem>();
            var shortages = new List<string>();
            foreach (var block in templateSection.Blocks)
            {
                // Берём только Id — вопросы могут быть большими, а нам нужно лишь выбрать случайные.
                var candidates = await db.Questions
                    .Where(q => q.SubjectId == subjectId
                        && q.Type == block.Type
                        && q.Language == request.Language
                        && q.Status == QuestionStatus.Approved)
                    .Select(q => q.Id)
                    .ToListAsync(ct);
                candidates.RemoveAll(used.Contains);

                if (candidates.Count < block.Count)
                {
                    shortages.Add($"{block.Type.ToString().ToLowerInvariant()}: нужно {block.Count}, одобренных в банке {candidates.Count}");
                    continue;
                }

                var picked = candidates.ToArray();
                Random.Shared.Shuffle(picked);
                foreach (var id in picked.Take(block.Count))
                {
                    used.Add(id);
                    items.Add(new TestItem(id, block.Points));
                }
            }

            if (shortages.Count > 0)
                errors[templateSection.Key] = [$"Не хватает вопросов в разделе «{templateSection.Title.Ru}»: {string.Join("; ", shortages)}."];
            else
                // Название раздела — на языке теста: его увидят студенты.
                sections.Add(new TestSection(templateSection.Title.Get(request.Language), subjectId, items));
        }

        if (errors.Count > 0)
            throw new ValidationException(errors);

        var settings = new TestSettings(
            request.Title, request.Language, template.DurationMinutes,
            request.PassingScore ?? template.PassingScore, template.SectionMinScore, template.Key);

        var test = Test.Create(currentUser.RequireOrganizationId(), currentUser.RequireUserId(), settings, sections);
        db.Tests.Add(test);
        audit.Record(AuditActions.TestCreated, test.Title, test.Id);
        await db.SaveChangesAsync(ct);
        return await ToDetailsAsync(test, ct);
    }

    public async Task<TestDetailsDto> CreateAsync(SaveTestRequest request, CancellationToken ct)
    {
        var (settings, sections) = await ToDomainAsync(request, templateKey: null, ct);
        var test = Test.Create(currentUser.RequireOrganizationId(), currentUser.RequireUserId(), settings, sections);

        db.Tests.Add(test);
        audit.Record(AuditActions.TestCreated, test.Title, test.Id);
        await db.SaveChangesAsync(ct);
        return await ToDetailsAsync(test, ct);
    }

    public async Task<TestDetailsDto> UpdateAsync(Guid id, SaveTestRequest request, CancellationToken ct)
    {
        var test = await FindAsync(id, ct);
        var (settings, sections) = await ToDomainAsync(request, test.TemplateKey, ct);
        test.Update(settings, sections);

        audit.Record(AuditActions.TestUpdated, test.Title, test.Id);
        await db.SaveChangesAsync(ct);
        return await ToDetailsAsync(test, ct);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var test = await FindAsync(id, ct);
        if (await db.ExamSessions.AnyAsync(e => e.TestId == id, ct))
            throw new ConflictException("Нельзя удалить тест, по которому назначены экзамены.");

        db.Tests.Remove(test);
        audit.Record(AuditActions.TestDeleted, test.Title, test.Id);
        await db.SaveChangesAsync(ct);
    }

    private async Task<(TestSettings, List<TestSection>)> ToDomainAsync(
        SaveTestRequest request, string? templateKey, CancellationToken ct)
    {
        var sections = (request.Sections ?? [])
            .Select(s => new TestSection(s.Title ?? "", s.SubjectId,
                (s.Items ?? []).Select(i => new TestItem(i.QuestionId, i.Points)).ToList()))
            .ToList();

        // Все вопросы и предметы должны существовать в банке этого колледжа.
        var questionIds = sections.SelectMany(s => s.Items).Select(i => i.QuestionId).Distinct().ToList();
        var found = await db.Questions.Where(q => questionIds.Contains(q.Id)).Select(q => q.Id).ToListAsync(ct);
        var missing = questionIds.Except(found).ToList();
        if (missing.Count > 0)
            throw new NotFoundException($"Вопросы не найдены: {string.Join(", ", missing)}.");

        var subjectIds = sections.Select(s => s.SubjectId).Distinct().ToList();
        var foundSubjects = await db.Subjects.CountAsync(s => subjectIds.Contains(s.Id), ct);
        if (foundSubjects != subjectIds.Count)
            throw new NotFoundException("Один из предметов не найден.");

        var settings = new TestSettings(request.Title ?? "", request.Language, request.DurationMinutes,
            request.PassingScore, request.SectionMinScore, templateKey);
        return (settings, sections);
    }

    private async Task<Test> FindAsync(Guid id, CancellationToken ct) =>
        await db.Tests.FirstOrDefaultAsync(t => t.Id == id, ct)
        ?? throw new NotFoundException("Тест не найден.");

    private static TestSummaryDto ToSummary(Test t) => new(
        t.Id, t.Title, t.Language, t.TemplateKey, t.QuestionCount, t.MaxScore, t.DurationMinutes, t.PassingScore, t.CreatedAt);

    private async Task<TestDetailsDto> ToDetailsAsync(Test test, CancellationToken ct)
    {
        var ids = test.Sections.SelectMany(s => s.Items).Select(i => i.QuestionId).ToList();
        var questions = await db.Questions.AsNoTracking()
            .Where(q => ids.Contains(q.Id))
            .Select(q => new { q.Id, q.Type, q.Text, q.Status })
            .ToDictionaryAsync(q => q.Id, ct);

        var sections = test.Sections.Select(s => new TestSectionDetailsDto(s.Title, s.SubjectId,
            s.Items.Select(i => questions.TryGetValue(i.QuestionId, out var q)
                ? new TestItemDetailsDto(i.QuestionId, i.Points, q.Type, q.Text, q.Status)
                : new TestItemDetailsDto(i.QuestionId, i.Points, null, null, null)) // вопрос удалён из банка
            .ToList())).ToList();

        return new TestDetailsDto(test.Id, test.Title, test.Language, test.TemplateKey, test.DurationMinutes,
            test.PassingScore, test.SectionMinScore, test.MaxScore, sections, test.CreatedAt, test.UpdatedAt);
    }
}
