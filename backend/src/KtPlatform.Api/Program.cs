using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using KtPlatform.Api.Admin;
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
using KtPlatform.Infrastructure.Identity;
using KtPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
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
// Короткий ключ HMAC-SHA256 небезопасен — лучше не запуститься, чем работать со слабым ключом.
if (string.IsNullOrEmpty(jwt.Key) || jwt.Key.Length < 32)
    throw new InvalidOperationException("Jwt:Key должен быть не короче 32 символов (в продакшене — переменная Jwt__Key).");
builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.Section));
builder.Services.AddSingleton<JwtTokenService>();

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        // Не переименовывать claims ("sub" остаётся "sub").
        o.MapInboundClaims = false;

        // Браузер присылает токен в httpOnly-cookie, внешние клиенты (Scalar, curl) — в заголовке.
        o.Events = new JwtBearerEvents
        {
            OnMessageReceived = ctx =>
            {
                if (string.IsNullOrEmpty(ctx.Token) && ctx.Request.Cookies.TryGetValue(AuthEndpoints.CookieName, out var token))
                    ctx.Token = token;
                return Task.CompletedTask;
            },
            // Токен действует 8 часов. Чтобы блокировка (и удаление) пользователя срабатывали сразу,
            // на каждом запросе проверяем, что пользователь существует и не заблокирован.
            OnTokenValidated = async ctx =>
            {
                var userManager = ctx.HttpContext.RequestServices.GetRequiredService<UserManager<AppUser>>();
                var id = ctx.Principal?.FindFirst("sub")?.Value;
                var user = id is null ? null : await userManager.FindByIdAsync(id);
                if (user is null || await userManager.IsLockedOutAsync(user))
                    ctx.Fail("Пользователь не найден или заблокирован.");
            },
        };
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
builder.Services.Configure<IdentityOptions>(o =>
    o.ClaimsIdentity.UserIdClaimType = "sub");

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();

// Enum в JSON — строками в camelCase: "single", "kz", "approved" (а не 0, 1, 2).
// NumberHandling.Strict: числа только числами ("5", а не "\"5\"") — тогда OpenAPI описывает их как number.
builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
    o.SerializerOptions.NumberHandling = JsonNumberHandling.Strict;
});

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
app.MapAdminEndpoints();

await DbSeeder.SeedAsync(app.Services);

app.Run();

// Нужен для интеграционных тестов (WebApplicationFactory).
public partial class Program;
