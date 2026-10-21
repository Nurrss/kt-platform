using KtPlatform.Application.Common;
using KtPlatform.Domain.Audit;

namespace KtPlatform.Application.Audit;

/// <summary>Коды действий журнала. Перевод — в интерфейсе (audit.action.*).</summary>
public static class AuditActions
{
    public const string QuestionCreated = "question.created";
    public const string QuestionUpdated = "question.updated";
    public const string QuestionDeleted = "question.deleted";
    public const string QuestionApproved = "question.approved";
    public const string QuestionsImported = "questions.imported";
    public const string SubjectCreated = "subject.created";
    public const string SubjectRenamed = "subject.renamed";
    public const string SubjectDeleted = "subject.deleted";
    public const string GroupCreated = "group.created";
    public const string GroupRenamed = "group.renamed";
    public const string GroupDeleted = "group.deleted";
    public const string StudentsAdded = "students.added";
    public const string StudentPasswordReset = "student.passwordReset";
    public const string TestCreated = "test.created";
    public const string TestUpdated = "test.updated";
    public const string TestDeleted = "test.deleted";
    public const string ExamCreated = "exam.created";
    public const string ExamDeleted = "exam.deleted";
    public const string AttemptAllowed = "attempt.allowed";
    public const string AttemptExpelled = "attempt.expelled";
    public const string LibraryImported = "library.imported";
    public const string OrganizationRenamed = "organization.renamed";
    public const string InviteCreated = "invite.created";
    public const string InviteRevoked = "invite.revoked";
    public const string TeacherJoined = "teacher.joined";
    public const string TeacherDisabled = "teacher.disabled";
    public const string TeacherEnabled = "teacher.enabled";
    public const string TeacherMadeOwner = "teacher.madeOwner";
}

/// <summary>
/// Пишет в журнал от имени текущего пользователя. Запись только добавляется в контекст —
/// сохраняется тем же SaveChanges, что и само действие: либо оба, либо ничего.
/// </summary>
public class AuditLog(IAppDbContext db, ICurrentUser currentUser, TimeProvider clock)
{
    public void Record(string action, string? target = null, Guid? entityId = null)
    {
        if (currentUser.OrganizationId is not { } organizationId || currentUser.UserId is not { } userId)
            return; // админ платформы вне колледжа — его действия здесь не журналируются
        db.AuditEntries.Add(new AuditEntry(organizationId, userId, currentUser.FullName ?? "?", action, target, entityId, clock.GetUtcNow()));
    }
}
