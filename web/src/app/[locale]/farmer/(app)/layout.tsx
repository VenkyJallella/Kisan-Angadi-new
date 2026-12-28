import { TabBar } from "@/components/farmer/TabBar";
import { FarmerGate } from "@/components/farmer/FarmerGate";

/** Signed-in farmer screens with the bottom tab bar. Signed-out visitors see the sign-in. */
export default function FarmerAppLayout({ children }: LayoutProps<"/[locale]/farmer">) {
  return (
    <FarmerGate>
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 lg:px-6 lg:pt-8">
        <TabBar />
        <div className="px-4 pt-6 pb-32 sm:px-6 lg:px-0 lg:pt-0 lg:pb-16">{children}</div>
      </div>
    </FarmerGate>
  );
}
