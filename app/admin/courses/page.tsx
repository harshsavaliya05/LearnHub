import { CoursesManager } from "@/components/admin/CoursesManager";
import { listCourses } from "@/lib/supabase/courses";

/** HR language grid (server): reads courses, hands them to the CRUD manager. */
export default async function AdminCoursesPage() {
  const courses = await listCourses();
  return <CoursesManager initialCourses={courses} />;
}
