import { ZohoSyncPanel } from "@/components/admin/ZohoSyncPanel";
import { HolidaysPanel } from "@/components/admin/HolidaysPanel";
import { PriceUpdatePanel } from "@/components/admin/PriceUpdatePanel";
import { requireStaff } from "@/lib/auth/require-staff";

export const metadata = { title: "Admin Settings | Cowork.lk" };

export default async function AdminSettingsPage() {
  const staff = await requireStaff();
  const isAdmin = "role" in staff && staff.role === "admin";

  return (
    <div className="space-y-4">
      <h1 className="mb-4 text-2xl font-bold text-brand-dark">Settings</h1>
      <ZohoSyncPanel />
      {isAdmin ? <PriceUpdatePanel /> : null}
      <HolidaysPanel />
    </div>
  );
}
