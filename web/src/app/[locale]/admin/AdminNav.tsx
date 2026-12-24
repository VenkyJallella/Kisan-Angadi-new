"use client";

import { Link, usePathname } from "@/i18n/navigation";

const items = [
  ["Overview", "/admin"],
  ["Farmer applications", "/admin/farmers"],
  ["Members", "/admin/members"],
  ["Listings", "/admin/listings"],
  ["Orders and payouts", "/admin/orders"],
] as const;

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Staff console">
      <ul className="flex overflow-x-auto lg:block">
        {items.map(([label, href]) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={path === href ? "page" : undefined}
              className="block min-h-12 border-l-4 border-transparent px-5 py-3 font-semibold whitespace-nowrap hover:bg-limewash/10 aria-[current=page]:border-turmeric aria-[current=page]:bg-limewash/10"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
