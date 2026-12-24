import { SiteFooter } from "@/components/site/SiteFooter";

export default function HomeLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <>
      {children}
      <SiteFooter />
    </>
  );
}
