namespace KtPlatform.Application.Common;

/// <summary>Страница результатов для списков (вопросов может быть тысячи).</summary>
public record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);
