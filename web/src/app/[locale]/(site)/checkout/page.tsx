import { getTranslations } from "next-intl/server";
import { getAllListings, getDistricts } from "@/lib/api";
import { CheckoutForm } from "./CheckoutForm";

export async function generateMetadata() {
  const t = await getTranslations("checkout");
  return { title: t("title") };
}

export default async function CheckoutPage() {
  const t = await getTranslations("checkout");
  const [all, districts] = await Promise.all([getAllListings(), getDistricts()]);
  return (
    <div className="mx-auto max-w-[90rem] px-4 py-10 sm:px-8">
      <h1 className="sign text-[clamp(1.875rem,4vw,3.25rem)]">{t("title")}</h1>
      <CheckoutForm all={all} centres={districts.map((d) => `${d} collection centre`)} />
    </div>
  );
}
