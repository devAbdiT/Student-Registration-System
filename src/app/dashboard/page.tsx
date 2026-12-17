import { redirect } from "next/navigation";
import { getRoleDashboardPath, getServerSession } from "@/lib/session";

export default async function DashboardIndexPage() {
  const user = await getServerSession();
  if (!user) {
    redirect("/login");
  }
  redirect(getRoleDashboardPath(user.role));
}
