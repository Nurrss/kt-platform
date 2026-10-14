namespace KtPlatform.Application.Subjects;

public record SubjectDto(Guid Id, string Name, int QuestionCount);

public record SaveSubjectRequest(string Name);
