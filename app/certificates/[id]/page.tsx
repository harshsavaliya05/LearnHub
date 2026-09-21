import { notFound } from "next/navigation";

import { CertificateToolbar } from "@/components/profile/CertificateToolbar";
import { CertificateView } from "@/components/profile/CertificateView";
import { getCertificateById } from "@/lib/supabase/profiles";
import { isHr } from "@/lib/supabase/roles";

type PageProps = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";

/**
 * Standalone printable certificate (no portal shell — clean full page).
 * RLS: owner reads own, HR reads all; everyone else → 404.
 */
export default async function CertificatePage({ params }: PageProps) {
  const { id } = await params;
  const cert = await getCertificateById(id);
  if (!cert) notFound();

  const backHref = (await isHr()) ? `/admin/interns/${cert.user_id}` : "/profile";

  return (
    <div className="cert-wrap">
      <CertificateToolbar backHref={backHref} />
      <CertificateView cert={cert} />
    </div>
  );
}
