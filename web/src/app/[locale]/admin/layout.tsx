import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AdminNav } from "./AdminNav";
import { AdminGate } from "@/components/admin/AdminGate";
import { StaffSignOut } from "./StaffSignOut";

export const metadata = { title: "Staff console" };

/** Staff console. Desktop first, dense and calm; English only (internal tool). */
export default async function AdminLayout({ children }: LayoutProps<"/[locale]/admin">) {
  const c = await getTranslations("common");
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="bg-ink text-limewash lg:min-h-dvh">
        <div className="px-5 py-4">
          <Link href="/" className="sign text-lg text-turmeric">{c("brand")}</Link>
          <p className="text-base text-limewash/80">Staff console</p>
        </div>
        <AdminNav />
        <p className="hidden px-5 py-6 text-cap text-limewash/70 lg:block">
          Changes here are saved to the API. In development the sign-in code is mocked (123456) and payouts move no money.
        </p>
        <StaffSignOut />
      </aside>
      <div id="main" className="min-w-0 px-4 py-6 sm:px-8">
        <AdminGate>{children}</AdminGate>
      </div>
    </div>
  );
}
