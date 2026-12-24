import { useTranslations } from "next-intl";
import { ShelfSkeleton } from "@/components/states";

export default function Loading() {
  const t = useTranslations("common");
  return (
    <div className="mx-auto max-w-[90rem] px-4 py-10 sm:px-8">
      <div className="mb-8 h-12 w-1/2 bg-slot" aria-hidden="true" />
      <ShelfSkeleton label={t("loading")} />
    </div>
  );
}
