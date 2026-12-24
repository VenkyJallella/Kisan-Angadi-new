import { getCrops } from "@/lib/api";
import { VerificationQueue } from "./VerificationQueue";

export const metadata = { title: "Farmer applications" };

export default async function AdminFarmersPage() {
  const crops = await getCrops();
  return <VerificationQueue cropNames={Object.fromEntries(crops.map((c) => [c.key, c.name.en]))} />;
}
