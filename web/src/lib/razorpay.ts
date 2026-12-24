"use client";

import type { CheckoutStart, PaymentProof } from "./api/client";

/** The parts of Razorpay Checkout (checkout.razorpay.com/v1/checkout.js) this app uses. */
interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}
interface RazorpayInstance {
  open(): void;
  on(event: "payment.failed", cb: (e: { error: { description?: string } }) => void): void;
}
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

const SRC = "https://checkout.razorpay.com/v1/checkout.js";
let loading: Promise<void> | null = null;

function load(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error("razorpay_load"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export type PayResult = { ok: true; proof: PaymentProof } | { ok: false; reason: "dismissed" | "failed"; message?: string };

/** Opens Razorpay Checkout for an order and resolves when the buyer pays, closes it, or the payment fails. */
export async function pay(start: CheckoutStart, buyer: { name: string; phone: string }): Promise<PayResult> {
  await load();
  return new Promise<PayResult>((resolve) => {
    let failed: string | undefined;
    const rzp = new window.Razorpay!({
      key: start.keyId,
      amount: start.amount,
      currency: start.currency,
      order_id: start.razorpayOrderId,
      name: "Kisan Angadi",
      description: `Order ${start.order.id}`,
      prefill: { name: buyer.name, contact: `+91${buyer.phone}` },
      notes: { order: start.order.id },
      theme: { color: "#1F3FA8" },
      handler: (r: RazorpayResponse) =>
        resolve({
          ok: true,
          proof: { razorpayOrderId: r.razorpay_order_id, razorpayPaymentId: r.razorpay_payment_id, razorpaySignature: r.razorpay_signature },
        }),
      modal: { ondismiss: () => resolve(failed ? { ok: false, reason: "failed", message: failed } : { ok: false, reason: "dismissed" }) },
    });
    // Razorpay lets the buyer retry inside the window after a failure; remember it for when they close it.
    rzp.on("payment.failed", (e) => {
      failed = e.error.description;
    });
    rzp.open();
  });
}
