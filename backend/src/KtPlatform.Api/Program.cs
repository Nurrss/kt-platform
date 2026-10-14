using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using KtPlatform.Api.Auth;
using KtPlatform.Api.Common;
using KtPlatform.Api.Exams;
using KtPlatform.Api.Groups;
using KtPlatform.Api.Questions;
using KtPlatform.Api.Students;
using KtPlatform.Api.Subjects;
using KtPlatform.Api.Testing;
using KtPlatform.Application;
using KtPlatform.Application.Common;
using KtPlatform.Infrastructure;
using KtPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// --- Сервисы ---
builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, CurrentUser>();

var jwt = builder.Configuration.GetSection(JwtOptions.Section).Get<JwtOptions>()
    ?? throw new InvalidOperationException("Не задана секция Jwt в настройках.");
builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.Section));
builder.Services.AddSingleton<JwtTokenService>();

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        // Не переименовывать claims ("sub" остаётся "sub").
        o.MapInboundClaims = false;
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = jwt.Issuer,
            ValidAudience = jwt.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
            NameClaimType = "sub",
            RoleClaimType = System.Security.Claims.ClaimTypes.Role,
        };
    });
builder.Services.AddAuthorization();

// UserManager.GetUserAsync ищет id пользователя в claim "sub".
builder.Services.Configure<Microsoft.AspNetCore.Identity.IdentityOptions>(o =>
    o.ClaimsIdentity.UserIdClaimType = "sub");

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();

// Enum в JSON — строками в camelCase: "single", "kz", "approved" (а не 0, 1, 2).
builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase)));

// Разрешаем фронту (Next.js на :3000) обращаться к API.
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [])
    .AllowAnyHeader()
    .AllowAnyMethod()));

var app = builder.Build();

// --- Конвейер обработки запросов ---
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();           // /openapi/v1.json — описание API (из него сгенерируем клиент для фронта)
    app.MapScalarApiReference(); // /scalar — удобный UI для проверки API
}

app.UseExceptionHandler();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", () => Results.Ok(new { status = "ok" })).WithTags("System");
app.MapAuthEndpoints();
app.MapSubjectEndpoints();
app.MapQuestionEndpoints();
app.MapGroupEndpoints();
app.MapTestEndpoints();
app.MapExamEndpoints();
app.MapStudentEndpoints();

await DbSeeder.SeedAsync(app.Services);

app.Run();

// Нужен для интеграционных тестов (WebApplicationFactory).
public partial class Program;
