import ReportsList from "@/components/ReportsList";
import { requirePagePermission } from "@/lib/session";

export default async function ReportsPage() {
  const user = await requirePagePermission("reports.read");
  if (!user) {
    return (
      <div className="wrap">
        <div className="panel placeholder-panel">You don&apos;t have access to this page</div>
      </div>
    );
  }
  return <ReportsList canDelete={user.role === "admin"} />;
}
