import TeamManagement from "@/components/TeamManagement";
import PriceListManager from "@/components/PriceListManager";
import { requirePagePermission } from "@/lib/session";
import { canUse } from "@/lib/ui-permissions";

// AppLayout already renders this inside the authenticated shell, but the
// nav link to /team is hidden for non-admins — this is the defense-in-depth
// check for anyone who navigates here directly by URL.
export default async function TeamPage() {
  const user = await requirePagePermission("users.manage");
  if (!user) {
    return (
      <div className="wrap">
        <div className="panel placeholder-panel">You don&apos;t have access to this page</div>
      </div>
    );
  }

  return (
    <>
      {canUse(user.role, "users.manage") && <TeamManagement currentUserId={user.id} />}
      {canUse(user.role, "catalog.manage") && <PriceListManager />}
    </>
  );
}
