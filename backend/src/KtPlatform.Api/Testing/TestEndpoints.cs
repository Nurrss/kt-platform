using KtPlatform.Application.Testing;
using KtPlatform.Domain.Users;

namespace KtPlatform.Api.Testing;

/// <summary>Шаблоны и тесты: /api/test-templates, /api/tests</summary>
public static class TestEndpoints
{
    public static void MapTestEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/test-templates", (TestService service) => service.ListTemplates())
            .WithTags("Tests")
            .RequireAuthorization(p => p.RequireRole(Roles.Teacher));

        var group = app.MapGroup("/api/tests")
            .WithTags("Tests")
            .RequireAuthorization(p => p.RequireRole(Roles.Teacher));

        group.MapGet("/", (TestService service, CancellationToken ct) => service.ListAsync(ct));

        group.MapGet("/{id:guid}", (Guid id, TestService service, CancellationToken ct) => service.GetAsync(id, ct));

        group.MapPost("/from-template", async (CreateFromTemplateRequest request, TestService service, CancellationToken ct) =>
        {
            var test = await service.CreateFromTemplateAsync(request, ct);
            return TypedResults.Created($"/api/tests/{test.Id}", test);
        });

        group.MapPost("/", async (SaveTestRequest request, TestService service, CancellationToken ct) =>
        {
            var test = await service.CreateAsync(request, ct);
            return TypedResults.Created($"/api/tests/{test.Id}", test);
        });

        group.MapPut("/{id:guid}", (Guid id, SaveTestRequest request, TestService service, CancellationToken ct) =>
            service.UpdateAsync(id, request, ct));

        group.MapDelete("/{id:guid}", async (Guid id, TestService service, CancellationToken ct) =>
        {
            await service.DeleteAsync(id, ct);
            return TypedResults.NoContent();
        });
    }
}
