namespace KtPlatform.Application.Groups;

public record GroupDto(Guid Id, string Name, int StudentCount);

public record SaveGroupRequest(string Name);

public record StudentDto(Guid Id, string FullName, string Login);

public record AddStudentsRequest(List<string> FullNames);

public record StudentCredentialsDto(Guid Id, string FullName, string Login, string Password);
