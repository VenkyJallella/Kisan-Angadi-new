"use client";

import { adminApplications, adminFarmers, adminListings, adminOrders, adminPayouts } from "@/lib/api/client";
import { useResource } from "@/lib/api/store";
import { staffError } from "@/components/admin/AdminGate";
import { formatRupees } from "@/lib/api/format";
import { Link } from "@/i18n/navigation";
import { PageHead } from "@/components/admin/ui";
import { ErrorNote } from "@/components/states";

const PAID = new Set(["paid", "partially_refunded", "refunded"]);

/** What needs staff now, and the money so far. Real records only: sample data never counts here. */
export function Overview({ commissionPercent }: { commissionPercent: number }) {
  const apps = useResource("admin:applications", adminApplications);
  const farmers = useResource("admin:farmers", adminFarmers);
  const listings = useResource("admin:listings", adminListings);
  const orders = useResource("admin:orders", adminOrders);
  const payouts = useResource("admin:payouts", adminPayouts);
  const all = [apps, farmers, listings, orders, payouts];

  if (all.some((r) => r.loading)) return <div aria-busy="true" className="h-96" />;
  const failed = all.find((r) => r.error && !r.data);
  if (failed) return <ErrorNote>{staffError(failed.error)}</ErrorNote>;

  const A = (apps.data ?? []).filter((a) => !a.sample);
  const F = (farmers.data ?? []).filter((f) => !f.sample);
  const L = (listings.data ?? []).filter((l) => !l.sample);
  const O = (orders.data ?? []).filter((o) => !o.sample);
  const P = (payouts.data ?? []).filter((p) => O.some((o) => o.id === p.orderId));

  const waitingLots = L.filter((l) => l.status === "pending");
  const needsPrice = waitingLots.filter((l) => l.price <= 0 || l.quantity <= 0);
  const paid = O.filter((o) => PAID.has(o.paymentStatus));
  const toAnswer = paid.filter((o) => o.status === "placed");
  const inMotion = paid.filter((o) => ["accepted", "packed", "out_for_delivery"].includes(o.status));
  const refundDue = O.filter((o) => o.refundDue > 0);
  const payoutsDue = P.filter((p) => p.status !== "paid");
  const unlocated = F.filter((f) => f.lat == null);

  const todo: { n: number; label: string; detail?: string; href: string }[] = [
    { n: A.filter((a) => a.status === "waiting").length, label: "Farmer applications to check", href: "/admin/farmers" },
    {
      n: waitingLots.length,
      label: "Lots waiting for approval",
      detail: needsPrice.length ? `${needsPrice.length} still need a price or quantity` : undefined,
      href: "/admin/listings",
    },
    { n: toAnswer.length, label: "Paid orders waiting for farmers to answer", href: "/admin/orders" },
    { n: inMotion.length, label: "Orders being packed or delivered", href: "/admin/orders" },
    {
      n: refundDue.length,
      label: "Refunds to retry",
      detail: refundDue.length ? `₹${formatRupees(refundDue.reduce((s, o) => s + o.refundDue, 0))} owed to buyers` : undefined,
      href: "/admin/orders",
    },
    {
      n: payoutsDue.length,
      label: "Farmer payouts to make",
      detail: payoutsDue.length ? `₹${formatRupees(payoutsDue.reduce((s, p) => s + p.amount, 0))} in all` : undefined,
      href: "/admin/orders",
    },
    {
      n: unlocated.length,
      label: "Members not on the map",
      detail: unlocated.length ? "Buyers can't see how far away they are. Check the village or pincode." : undefined,
      href: "/admin/members",
    },
  ];

  const takings = paid.reduce((s, o) => s + o.paidAmount - o.refunded, 0);
  const delivered = O.filter((o) => o.status === "delivered");
  const deliveredValue = delivered.reduce((s, o) => s + o.total - (o.deliveryFee ?? 0), 0); // produce only
  const owedToFarmers = P.filter((p) => delivered.some((o) => o.id === p.orderId)).reduce((s, p) => s + p.amount, 0);
  const paidOut = P.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0);

  const money: [string, string, string?][] = [
    ["Taken from buyers", `₹${formatRupees(takings)}`, "Paid orders, less refunds"],
    ["Delivered", `₹${formatRupees(deliveredValue)}`, `${delivered.length} ${delivered.length === 1 ? "order" : "orders"}`],
    ["Company commission", `₹${formatRupees(Math.max(0, deliveredValue - owedToFarmers))}`, `${commissionPercent}% of delivered sales`],
    ["Paid out to farmers", `₹${formatRupees(paidOut)}`],
    ["Delivery charges", `₹${formatRupees(paid.reduce((s, o) => s + (o.deliveryFee ?? 0), 0))}`, "For the courier; not paid to farmers"],
  ];
  const shelf: [string, number][] = [
    ["Members", F.length],
    ["Verified", F.filter((f) => f.verified).length],
    ["Lots on the shelf", L.filter((l) => l.status === "live").length],
    ["Paused or sold out", L.filter((l) => l.status === "paused" || l.status === "sold_out").length],
  ];

  return (
    <div>
      <PageHead title="Overview">
        <Link href="/admin/members?add=1" className="grid h-12 place-items-center bg-turmeric px-4 font-semibold text-ink">Add a member</Link>
      </PageHead>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="todo">
          <h2 id="todo" className="text-2xl font-bold">Needs you now</h2>
          <ul className="mt-3 border-t-2 border-ink">
            {todo.map((x) => (
              <li key={x.label} className="border-b border-rule">
                <Link href={x.href} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-3 py-3 hover:bg-slot/60">
                  <span className={`rate text-right text-4xl ${x.n ? "text-enamel" : "text-ink-soft"}`}>{x.n}</span>
                  <span>
                    <span className={`block text-lg ${x.n ? "font-semibold" : "text-ink-soft"}`}>{x.label}</span>
                    {x.detail ? <span className="block text-base text-ink-soft">{x.detail}</span> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <div className="space-y-10">
          <section aria-labelledby="money">
            <h2 id="money" className="text-2xl font-bold">Money so far</h2>
            <dl className="mt-3 border-t-2 border-ink">
              {money.map(([k, v, note]) => (
                <div key={k} className="flex items-baseline justify-between gap-4 border-b border-rule py-3">
                  <dt>
                    <span className="block font-semibold">{k}</span>
                    {note ? <span className="block text-base text-ink-soft">{note}</span> : null}
                  </dt>
                  <dd className="rate text-3xl">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section aria-labelledby="shelf">
            <h2 id="shelf" className="text-2xl font-bold">Members and shelf</h2>
            <dl className="mt-3 grid grid-cols-2 border-t-2 border-ink">
              {shelf.map(([k, v]) => (
                <div key={k} className="border-b border-rule py-3 pr-4">
                  <dt className="text-base text-ink-soft">{k}</dt>
                  <dd className="rate text-3xl">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
