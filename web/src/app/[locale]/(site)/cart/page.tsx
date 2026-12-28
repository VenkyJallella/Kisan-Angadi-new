import { getTranslations } from "next-intl/server";
import { getAllListings } from "@/lib/api";
import { CartView } from "./CartView";

export async function generateMetadata() {
  const t = await getTranslations("cart");
  return { title: t("title") };
}

export default async function CartPage() {
  const t = await getTranslations("cart");
  const all = await getAllListings();
  return (
    <div className="mx-auto max-w-[90rem] px-4 py-10 sm:px-8">
      <h1 className="sign text-[clamp(1.625rem,3.2vw,2.625rem)]">{t("title")}</h1>
      <CartView all={all} />
    </div>
  );
}
