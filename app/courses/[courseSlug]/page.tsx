import { notFound } from "next/navigation";

import { CourseMap } from "@/components/intern/CourseMap";
import { getCourseRoomBySlug } from "@/lib/supabase/courses";

type PageProps = {
  params: Promise<{ courseSlug: string }>;
};

/** Intern course page (server): outline + progress in one parallel fetch. */
export default async function CourseRoomPage({ params }: PageProps) {
  const { courseSlug } = await params;

  const room = await getCourseRoomBySlug(courseSlug);
  if (!room) notFound();

  return (
    <CourseMap course={room.course} outline={room.outline} progress={room.progress} />
  );
}
