import { notFound } from "next/navigation";

import { TopicPage } from "@/components/intern/TopicPage";
import { getInternTopicDetail } from "@/lib/supabase/courses";

type PageProps = {
  params: Promise<{ courseSlug: string; topicId: string }>;
};

/** Intern single-topic detail page (server): one topic's full details. */
export default async function CourseTopicPage({ params }: PageProps) {
  const { courseSlug, topicId } = await params;

  const detail = await getInternTopicDetail(courseSlug, topicId);
  if (!detail) notFound();

  return (
    <TopicPage
      course={detail.course}
      chapter={detail.chapter}
      topic={detail.topic}
      prev={detail.prev}
      next={detail.next}
      ci={detail.ci}
      ti={detail.ti}
    />
  );
}