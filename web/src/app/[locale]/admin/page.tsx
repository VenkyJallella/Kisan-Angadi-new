import { getPublicSettings } from "@/lib/api";
import { Overview } from "./Overview";

export const metadata = { title: "Overview" };

export default async function AdminIndex() {
  const settings = await getPublicSettings();
  return <Overview commissionPercent={settings.commissionPercent} />;
}
