import { Suspense } from "react";
import { FarmerOrders } from "./FarmerOrders";

export default function FarmerOrdersPage() {
  return (
    <Suspense fallback={<div className="h-[60vh]" aria-busy="true" />}>
      <FarmerOrders />
    </Suspense>
  );
}
