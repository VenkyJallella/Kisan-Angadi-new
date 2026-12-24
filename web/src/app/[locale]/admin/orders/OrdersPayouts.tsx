"use client";

import { useState } from "react";
import { adminOrders, adminPayouts, markPayout, retryRefund, setOrderStatus } from "@/lib/api/client";
import { useResource } from "@/lib/api/store";
import { staffError } from "@/components/admin/AdminGate";
import { formatDate, formatRupees } from "@/lib/api/format";
import { orderSteps, type Order, type OrderStatus, type PaymentStatus, type PayoutStatus } from "@/lib/types";
import { ActionButton, PageHead, Pill, Tabs, td, th } from "@/components/admin/ui";
import { EmptyState, ErrorNote } from "@/components/states";
import { SampleTag } from "@/components/SampleTag";

const statusLabel: Record<OrderStatus, string> = {
  placed: "Placed",
  accepted: "Accepted",
  packed: "Packed",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
const payTone: Record<PayoutStatus, "warn" | "info" | "ok"> = { due: "warn", processing: "info", paid: "ok" };
const paymentLabel: Record<PaymentStatus, string> = {
  pending: "Awaiting payment",
  paid: "Paid",
  partially_refunded: "Part refunded",
  refunded: "Refunded",
  expired: "Not paid",
};
const paymentTone: Record<PaymentStatus, "warn" | "info" | "ok" | "bad"> = {
  pending: "warn",
  paid: "ok",
  partially_refunded: "info",
  refunded: "info",
  expired: "bad",
};
const isPaid = (o: Order) => o.paymentStatus === "paid" || o.paymentStatus === "partially_refunded" || o.paymentStatus === "refunded";

/** The current status, the next step and cancel: the API refuses anything else. Unpaid orders can only be cancelled. */
function choices(o: Order): OrderStatus[] {
  const s = o.status;
  if (s === "delivered" || s === "cancelled") return [s];
  if (!isPaid(o)) return [s, "cancelled"];
  const next = orderSteps[orderSteps.indexOf(s) + 1];
  return [s, ...(next ? [next] : []), "cancelled"];
}

export function OrdersPayouts() {
  const ordersRes = useResource("admin:orders", adminOrders);
  const payoutsRes = useResource("admin:payouts", adminPayouts);
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (ordersRes.loading || payoutsRes.loading) return <div aria-busy="true" className="h-96" />;
  const loadError = (ordersRes.error && !ordersRes.data) ? ordersRes.error : (payoutsRes.error && !payoutsRes.data) ? payoutsRes.error : null;
  if (loadError) return <ErrorNote>{staffError(loadError)}</ErrorNote>;

  const allOrders = ordersRes.data ?? [];
  // "Open" leaves out finished orders and unpaid ones that expired, but keeps any with a refund to retry.
  const orders = allOrders.filter(
    (o) => filter === "all" || o.refundDue > 0 || (o.status !== "delivered" && o.status !== "cancelled"),
  );
  const payouts = payoutsRes.data ?? [];
  const dueTotal = payouts.filter((p) => p.status !== "paid").reduce((s, p) => s + p.amount, 0);

  async function run(fn: () => Promise<unknown>) {
    setErr("");
    setBusy(true);
    try {
      await fn();
    } catch (x) {
      setErr(staffError(x));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHead title="Orders and payouts">
        {allOrders.some((o) => o.sample) ? <SampleTag className="text-ink-soft" /> : null}
      </PageHead>
      {err ? <div className="mb-4"><ErrorNote>{err}</ErrorNote></div> : null}

      <section aria-labelledby="orders">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
          <h2 id="orders" className="text-2xl font-bold">Orders</h2>
          <Tabs label="Filter orders" value={filter} onChange={setFilter} options={[{ value: "open", label: "Open" }, { value: "all", label: "All" }]} />
        </div>
        {orders.length === 0 ? (
          <EmptyState title="No open orders. New orders appear here as buyers place them." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] border-collapse">
              <thead>
                <tr>
                  <th className={th}>Order</th>
                  <th className={th}>Buyer</th>
                  <th className={th}>Items</th>
                  <th className={`${th} text-right`}>Total</th>
                  <th className={th}>Payment</th>
                  <th className={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  return (
                    <tr key={o.id} className="hover:bg-slot/60">
                      <td className={td}>
                        <span className="stencil block">{o.id}</span>
                        <span className="text-ink-soft">{formatDate(o.placedAt, "en", { hour: "numeric", minute: "2-digit" })}</span>
                      </td>
                      <td className={td}>
                        {o.buyerName}
                        <br />
                        <span className="text-ink-soft">{o.delivery === "pickup" ? "Pickup: " : ""}{o.deliverTo}</span>
                      </td>
                      <td className={td}>
                        {o.lines.map((l) => (
                          <span key={l.listingId} className={`block ${l.state === "declined" ? "line-through text-ink-soft" : ""}`}>{l.cropName} {l.qty} {l.unit}, <span className="text-ink-soft">{l.farmerName}{l.state === "pending" ? ", not answered" : l.state === "declined" ? ", declined" : ""}</span></span>
                        ))}
                      </td>
                      <td className={`${td} rate text-right text-xl`}>₹{formatRupees(o.total)}</td>
                      <td className={td}>
                        <Pill tone={paymentTone[o.paymentStatus]}>{paymentLabel[o.paymentStatus]}</Pill>
                        {isPaid(o) ? <span className="mt-1 block text-ink-soft">{o.payment === "online" ? "Online" : o.payment.toUpperCase()}, ₹{formatRupees(o.paidAmount)}</span> : null}
                        {o.refunded > 0 ? <span className="block text-ink-soft">Refunded ₹{formatRupees(o.refunded)}</span> : null}
                        {o.refundDue > 0 ? (
                          <span className="mt-1 block">
                            <span className="block font-semibold text-chilli">Refund failed: ₹{formatRupees(o.refundDue)}</span>
                            <ActionButton disabled={busy} onClick={() => run(() => retryRefund(o.id))}>Retry refund</ActionButton>
                          </span>
                        ) : null}
                      </td>
                      <td className={td}>
                        <label className="sr-only" htmlFor={`st-${o.id}`}>Status of {o.id}</label>
                        <select
                          id={`st-${o.id}`}
                          value={o.status}
                          disabled={busy || choices(o).length === 1}
                          onChange={(e) => run(() => setOrderStatus(o.id, e.target.value as OrderStatus))}
                          className="h-12 border-2 border-ink bg-limewash px-2"
                        >
                          {choices(o).map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="payouts" className="mt-12">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-4">
          <h2 id="payouts" className="text-2xl font-bold">Payouts to farmers</h2>
          <p className="text-lg">Not yet paid: <span className="rate text-3xl text-enamel">₹{formatRupees(dueTotal)}</span></p>
        </div>
        <p className="mb-3 border-l-4 border-ink bg-slot px-3 py-2 font-semibold">Payouts are mocked. Marking one paid moves no money.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse">
            <thead>
              <tr>
                <th className={th}>Farmer</th>
                <th className={th}>For order</th>
                <th className={`${th} text-right`}>Amount</th>
                <th className={th}>Due</th>
                <th className={th}>Status</th>
                <th className={th}><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody>
              {payouts.map((p) => (
                <tr key={p.id} className="hover:bg-slot/60">
                  <td className={td}>{p.farmerName}</td>
                  <td className={`${td} stencil`}>{p.orderId}</td>
                  <td className={`${td} rate text-right text-xl`}>₹{formatRupees(p.amount)}</td>
                  <td className={td}>{formatDate(p.dueOn, "en")}</td>
                  <td className={td}><Pill tone={payTone[p.status]}>{p.status}</Pill></td>
                  <td className={td}>
                    {p.status === "due" ? (
                      <ActionButton disabled={busy} onClick={() => run(() => markPayout(p.id, "processing"))}>Send</ActionButton>
                    ) : p.status === "processing" ? (
                      <ActionButton tone="primary" disabled={busy} onClick={() => run(() => markPayout(p.id, "paid"))}>Mark paid</ActionButton>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
