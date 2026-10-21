using KtPlatform.Application.Audit;
using KtPlatform.Application.Common;
using KtPlatform.Domain.Common;
using KtPlatform.Domain.Questions;
using Microsoft.EntityFrameworkCore;

namespace KtPlatform.Application.Questions;

/// <summary>Сценарии работы с банком вопросов.</summary>
public class QuestionService(IAppDbContext db, ICurrentUser currentUser, AuditLog audit)
{
    public const int MaxPageSize = 100;
    public const int MaxImportSize = 200;

    public async Task<PagedResult<QuestionDto>> ListAsync(QuestionFilter filter, CancellationToken ct)
    {
        var page = Math.Max(1, filter.Page);
        var pageSize = Math.Clamp(filter.PageSize, 1, MaxPageSize);

        // IQueryable — запрос ещё не выполнен, мы только «собираем» SQL.
        var query = db.Questions.AsNoTracking().AsQueryable();
        if (filter.SubjectId is { } subjectId) query = query.Where(q => q.SubjectId == subjectId);
        if (filter.Type is { } type) query = query.Where(q => q.Type == type);
        if (filter.Status is { } status) query = query.Where(q => q.Status == status);
        if (filter.Language is { } language) query = query.Where(q => q.Language == language);
        if (filter.Difficulty is { } difficulty) query = query.Where(q => q.Difficulty == difficulty);
        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim().ToLower();
            query = query.Where(q => q.Text.ToLower().Contains(search)
                || (q.Topic != null && q.Topic.ToLower().Contains(search)));
        }

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderByDescending(q => q.CreatedAt)
            .ThenBy(q => q.Id) // второй ключ: при одинаковой дате порядок страниц стабилен
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct); // ← здесь SQL уходит в базу

        return new PagedResult<QuestionDto>(items.Select(QuestionDto.From).ToList(), total, page, pageSize);
    }

    public async Task<QuestionDto> GetAsync(Guid id, CancellationToken ct) =>
        QuestionDto.From(await FindAsync(id, ct));

    public async Task<QuestionDto> CreateAsync(SaveQuestionRequest request, CancellationToken ct)
    {
        await EnsureSubjectExistsAsync(request.SubjectId, ct);

        var question = Question.Create(
            currentUser.RequireOrganizationId(), request.SubjectId, currentUser.RequireUserId(),
            QuestionSource.Manual, request.Question.ToDomain());

        db.Questions.Add(question);
        audit.Record(AuditActions.QuestionCreated, Short(question.Text), question.Id);
        await db.SaveChangesAsync(ct);
        return QuestionDto.From(question);
    }

    public async Task<QuestionDto> UpdateAsync(Guid id, SaveQuestionRequest request, CancellationToken ct)
    {
        var question = await FindAsync(id, ct);
        await EnsureSubjectExistsAsync(request.SubjectId, ct);

        question.Update(request.SubjectId, request.Question.ToDomain());
        audit.Record(AuditActions.QuestionUpdated, Short(question.Text), question.Id);
        await db.SaveChangesAsync(ct);
        return QuestionDto.From(question);
    }

    public async Task<QuestionDto> ApproveAsync(Guid id, CancellationToken ct)
    {
        var question = await FindAsync(id, ct);
        question.Approve();
        audit.Record(AuditActions.QuestionApproved, Short(question.Text), question.Id);
        await db.SaveChangesAsync(ct);
        return QuestionDto.From(question);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var question = await FindAsync(id, ct);
        db.Questions.Remove(question);
        audit.Record(AuditActions.QuestionDeleted, Short(question.Text), question.Id);
        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Импорт пачки вопросов (например, JSON, который сгенерировал ИИ).
    /// Всё или ничего: если хоть один вопрос некорректен — ничего не сохраняем
    /// и возвращаем ошибки с номерами вопросов.
    /// </summary>
    public async Task<ImportQuestionsResult> ImportAsync(ImportQuestionsRequest request, CancellationToken ct)
    {
        var items = request.Questions ?? [];
        if (items.Count == 0)
            throw new DomainException("Список вопросов пуст.");
        if (items.Count > MaxImportSize)
            throw new DomainException($"За один раз можно импортировать не больше {MaxImportSize} вопросов.");

        await EnsureSubjectExistsAsync(request.SubjectId, ct);
        var organizationId = currentUser.RequireOrganizationId();
        var authorId = currentUser.RequireUserId();

        var questions = new List<Question>();
        var errors = new Dictionary<string, string[]>();
        for (var i = 0; i < items.Count; i++)
        {
            try
            {
                questions.Add(Question.Create(
                    organizationId, request.SubjectId, authorId, QuestionSource.Import, items[i].ToDomain()));
            }
            catch (DomainException ex)
            {
                errors[$"questions[{i}]"] = [ex.Message];
            }
        }

        if (errors.Count > 0)
            throw new ValidationException(errors);

        db.Questions.AddRange(questions);
        audit.Record(AuditActions.QuestionsImported, questions.Count.ToString(), request.SubjectId);
        await db.SaveChangesAsync(ct);
        return new ImportQuestionsResult(questions.Count, questions.Select(q => q.Id).ToList());
    }

    private static string Short(string text) => text.Length <= 80 ? text : text[..80] + "…";

    private async Task<Question> FindAsync(Guid id, CancellationToken ct) =>
        await db.Questions.FirstOrDefaultAsync(q => q.Id == id, ct)
        ?? throw new NotFoundException("Вопрос не найден.");

    private async Task EnsureSubjectExistsAsync(Guid subjectId, CancellationToken ct)
    {
        if (!await db.Subjects.AnyAsync(s => s.Id == subjectId, ct))
            throw new NotFoundException("Предмет не найден.");
    }
}
