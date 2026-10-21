using System.Text.Json;
using System.Text.Json.Serialization;
using KtPlatform.Application.Questions;
using KtPlatform.Domain.Questions;
using KtPlatform.Domain.Testing;

namespace KtPlatform.Application.Library;

/// <summary>Раздел банка: какие вопросы идут в раздел шаблона и как назвать предмет у учителя.</summary>
public record LibraryPackSection(string TemplateSectionKey, LocalizedText SubjectName, string Resource);

/// <summary>
/// Готовый банк вопросов платформы под шаблон теста. Учителю не нужно ничего создавать:
/// при первом использовании банк копируется в его колледж (см. LibraryService).
/// </summary>
public record LibraryPack(
    string Key,
    LocalizedText Title,
    Language Language,
    string TemplateKey,
    IReadOnlyList<LibraryPackSection> Sections);

/// <summary>
/// Каталог готовых банков. Вопросы лежат JSON-файлами в Library/Packs (формат — как у импорта)
/// и вшиты в сборку, поэтому всегда едут вместе с кодом.
/// </summary>
public static class QuestionLibrary
{
    public static readonly LibraryPack EntKzMathIt = new(
        Key: "ent-kz-math-it",
        Title: new(
            "ҰБТ: Математика + Алгоритмдеу және бағдарламалау негіздері",
            "ЕНТ: Математика + Основы алгоритмизации и программирования",
            "UNT: Mathematics + Algorithms and programming basics"),
        Language: Language.Kz,
        TemplateKey: TestTemplates.EntShortened.Key,
        Sections:
        [
            new("general-professional", new("ҰБТ: Математика", "ЕНТ: Математика", "UNT: Mathematics"),
                "Packs/ent-kz/matematika.json"),
            new("special", new(
                    "ҰБТ: Алгоритмдеу және бағдарламалау негіздері",
                    "ЕНТ: Основы алгоритмизации и программирования",
                    "UNT: Algorithms and programming basics"),
                "Packs/ent-kz/informatika.json"),
        ]);

    public static readonly IReadOnlyList<LibraryPack> All = [EntKzMathIt];

    public static LibraryPack? Find(string key) => All.FirstOrDefault(p => p.Key == key);

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
    };

    private static readonly Dictionary<string, IReadOnlyList<QuestionContent>> Cache = [];

    /// <summary>Вопросы раздела банка (читаются из ресурсов один раз).</summary>
    public static IReadOnlyList<QuestionContent> Load(LibraryPackSection section)
    {
        lock (Cache)
        {
            if (Cache.TryGetValue(section.Resource, out var cached))
                return cached;

            using var stream = typeof(QuestionLibrary).Assembly.GetManifestResourceStream(section.Resource)
                ?? throw new InvalidOperationException($"Ресурс банка «{section.Resource}» не найден в сборке.");
            var items = JsonSerializer.Deserialize<List<QuestionContentDto>>(stream, Json)
                ?? throw new InvalidOperationException($"Ресурс банка «{section.Resource}» пуст.");
            return Cache[section.Resource] = items.Select(i => i.ToDomain()).ToList();
        }
    }

    /// <summary>Ключ предмета у учителя, по которому банк не копируется второй раз.</summary>
    public static string SubjectKey(LibraryPack pack, LibraryPackSection section) => $"{pack.Key}/{section.TemplateSectionKey}";
}
