import { Leaderboard } from "@/components/leaderboard/Leaderboard";
import { getLeaderboard, getMyXp } from "@/lib/supabase/gamification";
import { isHr } from "@/lib/supabase/roles";
import { getServerUser } from "@/lib/supabase/server";

/**
 * Shared XP board: both scopes prefetched server-side, tab switch is instant.
 * HR accounts view the intern board read-only — they never participate.
 */
export default async function LeaderboardPage() {
  const user = await getServerUser();
  const [boardAll, boardWeek, mine, hr] = await Promise.all([
    getLeaderboard("all"),
    getLeaderboard("week"),
    getMyXp(),
    isHr(),
  ]);
  return (
    <Leaderboard
      initialBoard={boardAll}
      initialWeekBoard={boardWeek}
      initialMine={mine}
      userId={user?.id ?? ""}
      readOnly={hr}
    />
  );
}
