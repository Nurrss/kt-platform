using System.Collections.Concurrent;

namespace KtPlatform.Api.Common;

/// <summary>
/// Уведомления об ошибках сервера в Telegram. Включаются, если заданы
/// Alerts__TelegramBotToken и Alerts__TelegramChatId; иначе ничего не делают.
/// Одинаковые ошибки (тип + адрес) отправляются не чаще раза в 10 минут — чтобы не завалить чат.
/// </summary>
public class TelegramAlerts(IHttpClientFactory http, IConfiguration config, ILogger<TelegramAlerts> logger, TimeProvider clock)
{
    private static readonly TimeSpan Throttle = TimeSpan.FromMinutes(10);
    private readonly ConcurrentDictionary<string, DateTimeOffset> _lastSent = new();

    private string? Token => config["Alerts:TelegramBotToken"];
    private string? ChatId => config["Alerts:TelegramChatId"];

    public bool Enabled => !string.IsNullOrWhiteSpace(Token) && !string.IsNullOrWhiteSpace(ChatId);

    /// <summary>Отправляет в фоне — ответ пользователю не ждёт Telegram.</summary>
    public void ServerError(HttpContext context, Exception exception)
    {
        if (!Enabled)
            return;

        var path = context.Request.Path.Value ?? "";
        var key = $"{exception.GetType().FullName} {context.Request.Method} {path}";
        var now = clock.GetUtcNow();
        if (_lastSent.TryGetValue(key, out var last) && now - last < Throttle)
            return;
        _lastSent[key] = now;

        var text = $"Ошибка 500 на KT Platform\n{context.Request.Method} {path}\n{exception.GetType().Name}: {exception.Message}";
        _ = SendAsync(text.Length > 3500 ? text[..3500] : text);
    }

    private async Task SendAsync(string text)
    {
        try
        {
            using var response = await http.CreateClient().PostAsJsonAsync(
                $"https://api.telegram.org/bot{Token}/sendMessage", new { chat_id = ChatId, text });
            if (!response.IsSuccessStatusCode)
                logger.LogWarning("Telegram alert failed: {Status}", response.StatusCode);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Telegram alert failed");
        }
    }
}
