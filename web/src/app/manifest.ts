import type { MetadataRoute } from "next";

/** Install as an app ("Add to home screen"). One app for buyers and farmers; shortcuts jump to each side. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Kisan Angadi",
    short_name: "Kisan Angadi",
    description: "Buy straight from member farmers of Kisan Angadi Farmer Producer Company Limited.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3f6ec",
    theme_color: "#1a532b",
    lang: "en",
    categories: ["food", "shopping"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Browse produce", url: "/en/browse", icons: [{ src: "/icons/fav-96.png", sizes: "96x96" }] },
      { name: "Farmer app", url: "/en/farmer", icons: [{ src: "/icons/fav-96.png", sizes: "96x96" }] },
      { name: "Cart", url: "/en/cart", icons: [{ src: "/icons/fav-96.png", sizes: "96x96" }] },
    ],
  };
}
