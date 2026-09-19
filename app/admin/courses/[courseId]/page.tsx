import { notFound } from "next/navigation";

import { CourseWorkspace } from "@/components/admin/CourseWorkspace";
import { getCourse, getCourseTree } from "@/lib/supabase/courses";

type PageProps = {
  params: Promise<{ courseId: string }>;
};

/** HR course workspace (server): course header + chapter → topic → tasks tree. */
export default async function AdminCourseDetailPage({ params }: PageProps) {
  const { courseId } = await params;
  const course = await getCourse(courseId);
  if (!course) notFound();

  const tree = await getCourseTree(courseId);
  return <CourseWorkspace course={course} initialTree={tree} />;
}
