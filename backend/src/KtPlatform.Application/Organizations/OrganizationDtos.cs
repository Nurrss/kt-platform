using KtPlatform.Application.Common;

namespace KtPlatform.Application.Organizations;

public record OrganizationMemberDto(
    Guid Id,
    string FullName,
    string Email,
    bool IsOwner,
    bool IsDisabled,
    bool IsMe,
    DateTimeOffset CreatedAt);

/// <param name="IsOwner">Текущий пользователь — владелец (может управлять колледжем).</param>
/// <param name="InviteExpiresAt">До какого времени действует ссылка-приглашение (только для владельца; null — ссылки нет).</param>
public record OrganizationDto(
    Guid Id,
    string Name,
    bool IsOwner,
    List<OrganizationMemberDto> Teachers,
    DateTimeOffset? InviteExpiresAt);

public record RenameOrganizationRequest(string Name);

/// <summary>Новая ссылка-приглашение. Token виден только сейчас — в базе хранится лишь его хеш.</summary>
public record InviteDto(string Token, DateTimeOffset ExpiresAt);

/// <summary>Что показать на странице регистрации по ссылке-приглашению.</summary>
public record InviteInfoDto(string OrganizationName);

/// <summary>Запись журнала действий. Action — код (exam.created и т.п.), перевод — в интерфейсе.</summary>
public record AuditEntryDto(Guid Id, DateTimeOffset CreatedAt, string UserName, string Action, string? Target);

/// <summary>
/// Колледж глазами учителя: коллеги, приглашения, роли. Реализация — в Infrastructure (нужен Identity).
/// Действия, меняющие колледж, и журнал — только владельцу (проверяет реализация, по базе).
/// </summary>
public interface IOrganizationService
{
    Task<OrganizationDto> GetAsync(CancellationToken ct);
    Task<OrganizationDto> RenameAsync(RenameOrganizationRequest request, CancellationToken ct);
    Task<InviteDto> CreateInviteAsync(CancellationToken ct);
    Task RevokeInviteAsync(CancellationToken ct);
    Task<OrganizationDto> SetTeacherDisabledAsync(Guid userId, bool disabled, CancellationToken ct);
    Task<OrganizationDto> MakeOwnerAsync(Guid userId, CancellationToken ct);

    /// <summary>Журнал действий колледжа, свежие сверху (только владельцу).</summary>
    Task<PagedResult<AuditEntryDto>> GetAuditAsync(int page, int pageSize, CancellationToken ct);

    /// <summary>Колледж по действующей ссылке-приглашению (для страницы регистрации); null — ссылка неверна или истекла.</summary>
    Task<InviteInfoDto?> FindInviteAsync(string token, CancellationToken ct);
}
