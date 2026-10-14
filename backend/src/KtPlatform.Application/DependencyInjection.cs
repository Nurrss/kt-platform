using KtPlatform.Application.Questions;
using KtPlatform.Application.Subjects;
using Microsoft.Extensions.DependencyInjection;

namespace KtPlatform.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        // Scoped — один экземпляр на HTTP-запрос.
        services.AddScoped<SubjectService>();
        services.AddScoped<QuestionService>();
        return services;
    }
}
