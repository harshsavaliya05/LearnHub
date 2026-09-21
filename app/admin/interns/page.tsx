import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { GlassCard } from "@/components/profile/cards";
import { DirectoryClient } from "@/components/profile/DirectoryClient";
import { listInternsDetailed } from "@/lib/supabase/profiles";

export default async function InternsDirectoryPage() {
  const rows = await listInternsDetailed();

  return (
    <div className="flex flex-col gap-6">
      <AttHeader
        kicker="CRM · Directory"
        title="Interns"
        sub="Every registered intern — search, filter and open full profiles."
      />
      <GlassCard>
        <DirectoryClient rows={rows} />
      </GlassCard>
    </div>
  );
}
