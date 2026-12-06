import Dashboard from "@/components/Dashboard";
import { requirePagePermission } from "@/lib/session";

export default async function DashboardPage() {
  const user = await requirePagePermission("pr.read");
  if (!user) {
    return (
      <div className="wrap">
        <div className="panel placeholder-panel">You don&apos;t have access to this page</div>
      </div>
    );
  }
  return <Dashboard />;
}
