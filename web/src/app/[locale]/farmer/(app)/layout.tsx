import { TabBar } from "@/components/farmer/TabBar";
import { FarmerGate } from "@/components/farmer/FarmerGate";

/** Signed-in farmer screens with the bottom tab bar. Signed-out visitors see the sign-in. */
export default function FarmerAppLayout({ children }: LayoutProps<"/[locale]/farmer">) {
  return (
    <FarmerGate>
      <div className="px-4 pt-6 pb-32">{children}</div>
      <TabBar />
    </FarmerGate>
  );
}
