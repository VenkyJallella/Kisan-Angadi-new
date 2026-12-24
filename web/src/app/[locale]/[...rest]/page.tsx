import { notFound } from "next/navigation";

/** Any unknown path under a locale renders the not-found page with the site chrome. */
export default function CatchAll() {
  notFound();
}
