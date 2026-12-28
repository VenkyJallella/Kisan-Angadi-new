"use client";

import { signOut } from "@/lib/api/client";
import { useSession } from "@/lib/api/session";

export function StaffSignOut() {
  const session = useSession();
  if (session?.role !== "staff") return null;
  return (
    <div className="px-5 pb-6">
      <p className="text-cap text-limewash/70">Signed in as {session.email ?? "staff"}</p>
      <button type="button" onClick={() => signOut()} className="mt-1 h-12 font-semibold underline underline-offset-4">Sign out</button>
    </div>
  );
}
