import { notFound } from "next/navigation";

import { CourseWorkspace } from "@/components/admin/CourseWorkspace";
import { getAdminCourseOutline } from "@/lib/supabase/courses";

type PageProps = {
  params: Promise<{ courseId: string }>;
};

/** HR course workspace (server): light chapter → topic outline, opens instantly. */
export default async function AdminCourseDetailPage({ params }: PageProps) {
  const { courseId } = await params;
  const result = await getAdminCourseOutline(courseId);
  if (!result) notFound();

  return <CourseWorkspace course={result.course} initialTree={result.outline} />;
}
