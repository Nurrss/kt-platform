import { redirect } from "next/navigation";

/** /teacher → /teacher/exams */
export default async function TeacherHome({ params }: PageProps<"/[locale]/teacher">) {
  const { locale } = await params;
  redirect(`/${locale}/teacher/exams`);
}
