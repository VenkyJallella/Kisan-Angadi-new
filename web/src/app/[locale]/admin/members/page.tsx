import { Suspense } from "react";
import { getCrops } from "@/lib/api";
import { Members } from "./Members";

export const metadata = { title: "Members" };

export default async function AdminMembersPage() {
  const crops = await getCrops();
  return (
    <Suspense fallback={<div aria-busy="true" className="h-96" />}>
      <Members crops={crops.map((c) => ({ key: c.key, name: c.name.en }))} />
    </Suspense>
  );
}
