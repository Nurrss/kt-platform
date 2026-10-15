using KtPlatform.Application.Common;

namespace KtPlatform.Application.Admin;

public record AdminStatsDto(
    int Organizations,
    int Teachers,
    int Students,
    int Questions,
    int ApprovedQuestions,
    int Tests,
    int Exams,
    int FinishedAttempts,
    int NewOrganizationsLast7Days,
    int NewUsersLast7Days,
    int AttemptsLast7Days);

public record AdminOrganizationDto(
    Guid Id,
    string Name,
    DateTimeOffset CreatedAt,
    int Teachers,
    int Students,
    int Questions,
    int Exams,
    int FinishedAttempts);

public record AdminUserDto(
    Guid Id,
    string FullName,
    string Login,
    string? Email,
    string Role,
    Guid? OrganizationId,
    string? OrganizationName,
    string? GroupName,
    DateTimeOffset CreatedAt,
    bool Blocked);

public record AdminGroupDto(Guid Id, string Name, int Students);

public record AdminExamDto(
    Guid Id,
    string Title,
    string GroupName,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    int QuestionCount,
    int MaxScore,
    int FinishedAttempts,
    int Passed,
    double? AverageScore);

public record AdminOrganizationDetailsDto(
    AdminOrganizationDto Organization,
    List<AdminUserDto> Teachers,
    List<AdminGroupDto> Groups,
    List<AdminExamDto> Exams);

/// <summary>Фильтр пользователей: GET /api/admin/users?search=...&amp;role=Teacher&amp;page=1</summary>
public record AdminUserFilter(string? Search, string? Role, Guid? OrganizationId, int Page = 1, int PageSize = 50);

/// <summary>
/// Админ-панель владельца платформы: видит данные ВСЕХ колледжей
/// (в отличие от учителей, у которых данные отфильтрованы по своему колледжу).
/// </summary>
public interface IAdminService
{
    Task<AdminStatsDto> GetStatsAsync(CancellationToken ct);
    Task<IReadOnlyList<AdminOrganizationDto>> ListOrganizationsAsync(string? search, CancellationToken ct);
    Task<AdminOrganizationDetailsDto> GetOrganizationAsync(Guid id, CancellationToken ct);
    Task<PagedResult<AdminUserDto>> ListUsersAsync(AdminUserFilter filter, CancellationToken ct);
    Task<AdminUserDto> SetBlockedAsync(Guid userId, bool blocked, CancellationToken ct);
}
