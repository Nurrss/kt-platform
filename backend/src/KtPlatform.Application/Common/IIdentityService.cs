namespace KtPlatform.Application.Common;

public record StudentInfo(Guid Id, string FullName, string Login, Guid? GroupId);

/// <summary>Логин и пароль нового студента. Пароль показывается учителю один раз.</summary>
public record StudentCredentials(Guid Id, string FullName, string Login, string Password);

/// <summary>
/// Работа с пользователями (Identity). Application не знает про ASP.NET Identity —
/// реализация в Infrastructure.
/// </summary>
public interface IIdentityService
{
    Task<IReadOnlyList<StudentInfo>> ListStudentsAsync(Guid organizationId, Guid groupId, CancellationToken ct);
    Task<IReadOnlyDictionary<Guid, int>> CountStudentsByGroupAsync(Guid organizationId, CancellationToken ct);
    Task<StudentCredentials> CreateStudentAsync(Guid organizationId, Guid groupId, string fullName, CancellationToken ct);
    Task<string> ResetStudentPasswordAsync(Guid organizationId, Guid studentId, CancellationToken ct);
    Task<StudentInfo?> FindStudentAsync(Guid organizationId, Guid studentId, CancellationToken ct);
}
