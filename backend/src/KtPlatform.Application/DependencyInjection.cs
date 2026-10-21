using KtPlatform.Application.Audit;
using KtPlatform.Application.Exams;
using KtPlatform.Application.Groups;
using KtPlatform.Application.Library;
using KtPlatform.Application.Questions;
using KtPlatform.Application.Students;
using KtPlatform.Application.Subjects;
using KtPlatform.Application.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace KtPlatform.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        // Часы системы. В тестах можно подменить на «фальшивые» и управлять временем.
        services.TryAddSingleton(TimeProvider.System);

        // Scoped — один экземпляр на HTTP-запрос.
        services.AddScoped<AuditLog>();
        services.AddScoped<SubjectService>();
        services.AddScoped<QuestionService>();
        services.AddScoped<GroupService>();
        services.AddScoped<TestService>();
        services.AddScoped<ExamService>();
        services.AddScoped<StudentExamService>();
        services.AddScoped<LibraryService>();
        services.AddScoped<QuickExamService>();
        return services;
    }
}
