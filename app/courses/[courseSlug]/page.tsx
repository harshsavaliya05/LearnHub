import { notFound } from "next/navigation";

import { CourseMap } from "@/components/intern/CourseMap";
import { getCourseTreeBySlug } from "@/lib/supabase/courses";

type PageProps = {
  params: Promise<{ courseSlug: string }>;
};

/** Intern course page (server): chapter file-browser accordion by slug. */
export default async function CourseRoomPage({ params }: PageProps) {
  const { courseSlug } = await params;

  const result = await getCourseTreeBySlug(courseSlug);
  if (!result) notFound();

  return <CourseMap course={result.course} tree={result.tree} />;
}
