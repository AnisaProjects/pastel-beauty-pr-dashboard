import Dashboard from "@/components/Dashboard";
import { requirePagePermission } from "@/lib/session";
import { canUse } from "@/lib/ui-permissions";

export default async function DashboardPage() {
  const user = await requirePagePermission("pr.read");
  if (!user) {
    return (
      <div className="wrap">
        <div className="panel placeholder-panel">You don&apos;t have access to this page</div>
      </div>
    );
  }
  return (
    <Dashboard
      canCreate={canUse(user.role, "pr.create")}
      canUpdate={canUse(user.role, "pr.update")}
      canDelete={canUse(user.role, "pr.delete")}
      canImport={canUse(user.role, "pr.import")}
      canRestore={canUse(user.role, "pr.restore")}
      canReadDeleted={canUse(user.role, "pr.read_deleted")}
      canExport={canUse(user.role, "pr.export")}
    />
  );
}
