import type { Metadata, Viewport } from "next";
import { Anek_Latin, Anek_Kannada, Anek_Devanagari, Anek_Telugu } from "next/font/google";
import { locale as rootLocale } from "next/root-params";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { CartProvider } from "@/components/cart/CartProvider";
import { OfflineBanner } from "@/components/OfflineBanner";
import { ServiceWorker } from "@/components/ServiceWorker";
import "../globals.css";

const anekLatin = Anek_Latin({ variable: "--font-anek-latin", subsets: ["latin"], axes: ["wdth"] });
const anekKannada = Anek_Kannada({ variable: "--font-anek-kannada", subsets: ["kannada"], axes: ["wdth"], preload: false });
const anekDevanagari = Anek_Devanagari({ variable: "--font-anek-devanagari", subsets: ["devanagari"], axes: ["wdth"], preload: false });
const anekTelugu = Anek_Telugu({ variable: "--font-anek-telugu", subsets: ["telugu"], axes: ["wdth"], preload: false });

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home");
  const c = await getTranslations("common");
  return {
    title: { default: `${c("brand")} | ${t("title")}`, template: `%s | ${c("brand")}` },
    description: t("lede"),
    applicationName: c("brand"),
    appleWebApp: { capable: true, title: c("brand"), statusBarStyle: "default" },
    icons: { apple: "/icons/apple-touch-icon.png" },
  };
}

export const viewport: Viewport = { themeColor: "#1a532b" };

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations("common");

  return (
    <html
      lang={locale}
      className={`${anekLatin.variable} ${anekKannada.variable} ${anekDevanagari.variable} ${anekTelugu.variable} antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-limewash text-ink">
        <a
          href="#main"
          className="sr-only z-[60] bg-turmeric px-4 py-3 font-bold text-ink focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          {t("skip")}
        </a>
        <NextIntlClientProvider>
          <CartProvider>
            <OfflineBanner />
            <ServiceWorker />
            {children}
          </CartProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
