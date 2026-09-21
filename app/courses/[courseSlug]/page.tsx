import { notFound } from "next/navigation";

import { CourseMap } from "@/components/intern/CourseMap";
import { getCourseOutlineBySlug, getTopicProgress } from "@/lib/supabase/courses";

type PageProps = {
  params: Promise<{ courseSlug: string }>;
};

/** Intern course page (server): chapter file-browser accordion by slug. */
export default async function CourseRoomPage({ params }: PageProps) {
  const { courseSlug } = await params;

  const result = await getCourseOutlineBySlug(courseSlug);
  if (!result) notFound();

  const progress = await getTopicProgress(result.course.id);

  return (
    <CourseMap course={result.course} outline={result.outline} progress={progress} />
  );
}
