import { Suspense } from "react";
import { getCrops } from "@/lib/api";
import { Listings } from "./Listings";

export const metadata = { title: "Listings" };

export default async function AdminListingsPage() {
  const crops = await getCrops();
  return (
    <Suspense fallback={<div aria-busy="true" className="h-96" />}>
      <Listings crops={crops.map((c) => ({ key: c.key, name: c.name.en, unit: c.defaultUnit })).sort((a, b) => a.name.localeCompare(b.name))} />
    </Suspense>
  );
}
