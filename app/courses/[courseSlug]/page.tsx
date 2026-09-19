import { notFound } from "next/navigation";

import { LearningRoom } from "@/components/intern/LearningRoom";
import { getCourseTreeBySlug } from "@/lib/supabase/courses";

type PageProps = {
  params: Promise<{ courseSlug: string }>;
  searchParams: Promise<{ topic?: string }>;
};

/** Intern learning room (server): course + full tree by slug, topic via ?topic=. */
export default async function CourseRoomPage({ params, searchParams }: PageProps) {
  const { courseSlug } = await params;
  const { topic } = await searchParams;

  const result = await getCourseTreeBySlug(courseSlug);
  if (!result) notFound();

  return (
    <LearningRoom
      course={result.course}
      tree={result.tree}
      initialTopicId={typeof topic === "string" ? topic : null}
    />
  );
}
