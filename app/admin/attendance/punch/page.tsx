import { redirect } from "next/navigation";

// HR punch removed — HR views intern data from the Live Board.
// Keep the old route alive as a redirect so no bookmark breaks.
export default function AdminPunchPage() {
  redirect("/admin/attendance");
}