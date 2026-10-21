using KtPlatform.Application.Audit;
using KtPlatform.Application.Common;
using KtPlatform.Domain.Subjects;
using Microsoft.EntityFrameworkCore;

namespace KtPlatform.Application.Subjects;

public class SubjectService(IAppDbContext db, ICurrentUser currentUser, AuditLog audit)
{
    public async Task<IReadOnlyList<SubjectDto>> ListAsync(CancellationToken ct)
    {
        // Фильтр по организации добавляется автоматически (см. AppDbContext).
        return await db.Subjects
            .OrderBy(s => s.Name)
            .Select(s => new SubjectDto(s.Id, s.Name, db.Questions.Count(q => q.SubjectId == s.Id)))
            .ToListAsync(ct);
    }

    public async Task<SubjectDto> CreateAsync(SaveSubjectRequest request, CancellationToken ct)
    {
        var subject = new Subject(currentUser.RequireOrganizationId(), request.Name);
        await EnsureNameIsFreeAsync(subject.Name, exceptId: null, ct);

        db.Subjects.Add(subject);
        audit.Record(AuditActions.SubjectCreated, subject.Name, subject.Id);
        await db.SaveChangesAsync(ct);
        return new SubjectDto(subject.Id, subject.Name, 0);
    }

    public async Task<SubjectDto> RenameAsync(Guid id, SaveSubjectRequest request, CancellationToken ct)
    {
        var subject = await GetAsync(id, ct);
        subject.Rename(request.Name);
        await EnsureNameIsFreeAsync(subject.Name, exceptId: id, ct);

        audit.Record(AuditActions.SubjectRenamed, subject.Name, subject.Id);
        await db.SaveChangesAsync(ct);
        var count = await db.Questions.CountAsync(q => q.SubjectId == id, ct);
        return new SubjectDto(subject.Id, subject.Name, count);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var subject = await GetAsync(id, ct);
        if (await db.Questions.AnyAsync(q => q.SubjectId == id, ct))
            throw new ConflictException("Нельзя удалить предмет, в котором есть вопросы.");

        db.Subjects.Remove(subject);
        audit.Record(AuditActions.SubjectDeleted, subject.Name, subject.Id);
        await db.SaveChangesAsync(ct);
    }

    private async Task<Subject> GetAsync(Guid id, CancellationToken ct) =>
        await db.Subjects.FirstOrDefaultAsync(s => s.Id == id, ct)
        ?? throw new NotFoundException("Предмет не найден.");

    private async Task EnsureNameIsFreeAsync(string name, Guid? exceptId, CancellationToken ct)
    {
        var lower = name.ToLower();
        var exists = await db.Subjects.AnyAsync(s => s.Name.ToLower() == lower && s.Id != exceptId, ct);
        if (exists)
            throw new ConflictException($"Предмет «{name}» уже существует.");
    }
}
