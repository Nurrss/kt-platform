namespace KtPlatform.Domain.Users;

/// <summary>Роли пользователей платформы.</summary>
public static class Roles
{
    public const string Admin = "Admin";
    public const string Teacher = "Teacher";
    public const string Student = "Student";

    /// <summary>
    /// Владелец колледжа — учитель, который его создал (или кого назначили совладельцем).
    /// Даётся вместе с Teacher: приглашает коллег, отключает их, переименовывает колледж.
    /// </summary>
    public const string Owner = "Owner";

    public static readonly string[] All = [Admin, Teacher, Student, Owner];
}
