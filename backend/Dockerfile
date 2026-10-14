# Сборка .NET API. Контекст сборки — папка backend/.

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Сначала только файлы проектов: пока они не меняются, Docker берёт restore из кэша.
COPY src/KtPlatform.Domain/KtPlatform.Domain.csproj src/KtPlatform.Domain/
COPY src/KtPlatform.Application/KtPlatform.Application.csproj src/KtPlatform.Application/
COPY src/KtPlatform.Infrastructure/KtPlatform.Infrastructure.csproj src/KtPlatform.Infrastructure/
COPY src/KtPlatform.Api/KtPlatform.Api.csproj src/KtPlatform.Api/
RUN dotnet restore src/KtPlatform.Api/KtPlatform.Api.csproj

COPY src/ src/
RUN dotnet publish src/KtPlatform.Api/KtPlatform.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080
# Не root: в образах .NET уже есть пользователь app.
USER $APP_UID
ENTRYPOINT ["dotnet", "KtPlatform.Api.dll"]
