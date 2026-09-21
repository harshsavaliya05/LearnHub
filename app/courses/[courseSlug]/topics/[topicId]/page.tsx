import { notFound } from "next/navigation";

import { TopicPage } from "@/components/intern/TopicPage";
import {
  getInternTopicDetail,
  getMySubmissions,
  getQuizLocks,
  getTopicProgress,
} from "@/lib/supabase/courses";

type PageProps = {
  params: Promise<{ courseSlug: string; topicId: string }>;
};

/** Intern single-topic detail page (server): one topic's full details. */
export default async function CourseTopicPage({ params }: PageProps) {
  const { courseSlug, topicId } = await params;

  const detail = await getInternTopicDetail(courseSlug, topicId);
  if (!detail) notFound();

  // Learning state (own rows only, RLS-enforced): completion, quiz locks, PDFs.
  const [progress, locks, submissions] = await Promise.all([
    getTopicProgress(detail.course.id),
    getQuizLocks(topicId),
    getMySubmissions(topicId),
  ]);

  return (
    <TopicPage
      course={detail.course}
      chapter={detail.chapter}
      topic={detail.topic}
      prev={detail.prev}
      next={detail.next}
      ci={detail.ci}
      ti={detail.ti}
      initialDone={progress.completedIds.includes(topicId)}
      initialProgress={progress}
      initialLocks={locks}
      initialSubmissions={submissions}
    />
  );
}