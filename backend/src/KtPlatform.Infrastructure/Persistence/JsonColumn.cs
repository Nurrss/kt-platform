using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KtPlatform.Infrastructure.Persistence;

/// <summary>
/// Хранит свойство как JSON в колонке jsonb PostgreSQL.
/// Подходит для данных, которые всегда читаются/пишутся целиком вместе с сущностью
/// (разделы теста, снимок экзамена, баллы по разделам).
/// </summary>
public static class JsonColumn
{
    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
    };

    public static PropertyBuilder<T> HasJsonConversion<T>(this PropertyBuilder<T> property) where T : class
    {
        // ValueComparer нужен, чтобы EF замечал изменения внутри объекта:
        // сравниваем по JSON и делаем «снимок» глубоким копированием.
        var comparer = new ValueComparer<T>(
            (a, b) => Serialize(a) == Serialize(b),
            v => Serialize(v).GetHashCode(),
            v => Deserialize<T>(Serialize(v)));

        property
            .HasConversion(v => Serialize(v), s => Deserialize<T>(s), comparer)
            .HasColumnType("jsonb");
        return property;
    }

    private static string Serialize<T>(T? value) => JsonSerializer.Serialize(value, Options);

    private static T Deserialize<T>(string json) =>
        JsonSerializer.Deserialize<T>(json, Options) ?? throw new InvalidOperationException("Пустой JSON в колонке.");
}
