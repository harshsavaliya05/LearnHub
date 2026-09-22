import { redirect } from "next/navigation";

import { DoubtsPanel } from "@/components/doubts/DoubtsPanel";
import { listMyConversations } from "@/lib/supabase/doubts";
import { getUserRole } from "@/lib/supabase/roles";
import { getServerUser } from "@/lib/supabase/server";

type PageProps = {
  searchParams: Promise<{ topic?: string; course?: string; title?: string }>;
};

/** Intern 1:1 doubt inbox. Topic pages link here with prefill (?topic=&course=&title=). */
export default async function InternDoubtsPage({ searchParams }: PageProps) {
  if ((await getUserRole()) === "hr") redirect("/admin/doubts");
  const user = await getServerUser();
  const params = await searchParams;
  const [threads] = await Promise.all([listMyConversations()]);

  const prefill =
    params.topic || params.title
      ? {
          topicId: params.topic,
          courseSlug: params.course,
          topicTitle: params.title,
        }
      : undefined;

  return (
    <DoubtsPanel initial={threads} mode="intern" userId={user?.id ?? ""} prefill={prefill} />
  );
}
