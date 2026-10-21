using KtPlatform.Domain.Audit;
using KtPlatform.Domain.Exams;
using KtPlatform.Domain.Groups;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Subjects;
using KtPlatform.Domain.Testing;
using Microsoft.EntityFrameworkCore;

namespace KtPlatform.Application.Common;

/// <summary>
/// Доступ к базе для сценариев Application. Реализация — AppDbContext в Infrastructure.
/// Важно: запросы к этим таблицам автоматически фильтруются по организации текущего пользователя.
/// </summary>
public interface IAppDbContext
{
    DbSet<Subject> Subjects { get; }
    DbSet<Question> Questions { get; }
    DbSet<Group> Groups { get; }
    DbSet<Test> Tests { get; }
    DbSet<ExamSession> ExamSessions { get; }
    DbSet<Attempt> Attempts { get; }
    DbSet<AuditEntry> AuditEntries { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
