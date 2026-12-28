/**
 * Store policies (English only, like most Indian legal pages).
 * DRAFTS: every [BRACKETED] value is a decision the company has not made yet. Have the company's
 * CA or lawyer review the final text. Keep the content true to how the app works.
 */

export type PolicySection = { heading: string; body: (string | string[])[] };
export type Policy = { slug: PolicySlug; title: string; summary: string; sections: PolicySection[] };
export type PolicySlug = "terms" | "privacy" | "refunds" | "shipping";

const COMPANY = "Kisan Angadi Farmer Producer Company Limited (CIN U01611AP2026PTC127231)";
const CONTACT = [
  "Phone: +91 99635 59936",
  "Email: kisanangadi8@gmail.com",
  "Office: [OPERATING ADDRESS]",
  "Hours: Monday to Saturday, 9 am to 6 pm",
];

export const policies: Policy[] = [
  {
    slug: "terms",
    title: "Terms and conditions",
    summary: "The rules for buying on kisanangadi.in and for selling as a member farmer.",
    sections: [
      {
        heading: "Who we are",
        body: [
          `kisanangadi.in is run by ${COMPANY}, a producer company owned by its member farmers. In these terms "we" and "us" mean the company, and "you" means anyone using the site.`,
        ],
      },
      {
        heading: "What is sold here",
        body: [
          "Member farmers list their own produce and set their own price per kg, quintal, dozen or piece. Our staff check each listing before it appears on the shelves. Every listing shows who grew it, where, and when it was harvested.",
          "Produce is natural: size, colour and moisture vary from lot to lot. Weights are measured at packing. A difference of up to [WEIGHT TOLERANCE %] is normal and is not a short delivery.",
        ],
      },
      {
        heading: "Placing an order",
        body: [
          "When you place an order we send it to each farmer whose produce is in it. Each farmer accepts or declines their part. An order is confirmed only for the lines the farmers accept; you are never charged for a declined line.",
          "Prices are in Indian rupees and include [TAX POSITION]. Delivery charges, if any, are shown at checkout before you pay. See the shipping and delivery policy.",
          "We may refuse or cancel an order if the produce is no longer available, the price shown was clearly wrong, or the order looks fraudulent. If you have already paid, we refund you in full.",
        ],
      },
      {
        heading: "Payment",
        body: [
          "You pay online when you place the order, by UPI, debit or credit card, netbanking or wallet. Payments are processed by Razorpay; we never see or store your card details. Cash on delivery is not offered.",
          "Your order goes to the farmers only after it is paid. If it is not paid within 30 minutes, it is cancelled and the produce is released.",
          "We collect payment on behalf of member farmers and pay them after delivery, less a commission of {commission}%.",
        ],
      },
      {
        heading: "Selling as a member farmer",
        body: [
          "Only verified members of the company can sell. Registration needs your ID, land record and bank details; staff check them before approval. You must list only produce you grew, describe it honestly, and accept or decline orders promptly.",
          "Payouts go to the UPI ID or bank account you registered, {payoutDays} days after delivery.",
        ],
      },
      {
        heading: "Your account",
        body: [
          "You sign in with your mobile number and a one-time code. Keep your phone secure. Tell us at once if you think someone else has used your account.",
        ],
      },
      {
        heading: "Liability",
        body: [
          "We take care that listings are accurate and produce is handled well. Our liability for any order is limited to the amount you paid for it. Nothing in these terms limits rights you have under the Consumer Protection Act, 2019.",
        ],
      },
      {
        heading: "Law and disputes",
        body: [
          "These terms are governed by the laws of India. Courts at [JURISDICTION CITY] have jurisdiction. Please contact us first; most problems are solved with a phone call.",
        ],
      },
      { heading: "Contact", body: [CONTACT] },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy policy",
    summary: "What personal data we collect, why, who sees it, and how to ask us to change or delete it.",
    sections: [
      {
        heading: "Who is responsible",
        body: [`${COMPANY} decides how your personal data on kisanangadi.in is used.`],
      },
      {
        heading: "What we collect",
        body: [
          [
            "Buyers: your name, mobile number, delivery address and your orders.",
            "Farmers: your name, mobile number, village, district, state, preferred language, crops, ID and land documents, and the UPI ID or bank account for payouts.",
            "Messages and bulk enquiries you send us, with the contact details you give.",
            "Technical data needed to run the site, such as a sign-in token and your cart, stored in your own browser.",
          ],
          "We do not use advertising trackers, and we do not sell personal data.",
        ],
      },
      {
        heading: "Why we use it",
        body: [
          [
            "To deliver your order and tell you about it.",
            "To verify farmers before they can sell, and to pay them.",
            "To answer your messages and enquiries.",
            "To keep accounts secure and to meet legal and tax duties.",
          ],
        ],
      },
      {
        heading: "Who sees it",
        body: [
          [
            "The farmers in your order see your name and the delivery details needed to fulfil it.",
            "Our staff, to check registrations, listings and orders.",
            "Service providers that work for us: Razorpay for payments, and Hostinger, which hosts this website. When sign-in codes are sent by SMS, the SMS provider receives your mobile number.",
            "Authorities, when the law requires it.",
          ],
          "A farmer's public profile shows their name, village, district and crops. It never shows their phone number, documents or bank details.",
        ],
      },
      {
        heading: "How long we keep it",
        body: [
          "We keep order records for [RETENTION PERIOD] for accounting and tax purposes, and other personal data only as long as your account is active or the law requires.",
        ],
      },
      {
        heading: "Your choices",
        body: [
          "You can ask to see, correct or delete your personal data, or withdraw consent, by contacting the grievance officer below. We reply within [RESPONSE DAYS] days.",
        ],
      },
      {
        heading: "Grievance officer",
        body: [["Name: [GRIEVANCE OFFICER NAME]", "Email: kisanangadi8@gmail.com", "Phone: +91 99635 59936", "Office: [OPERATING ADDRESS]"]],
      },
    ],
  },
  {
    slug: "refunds",
    title: "Refund and cancellation policy",
    summary: "How to cancel an order, what happens if produce arrives damaged or wrong, and when you get your money back.",
    sections: [
      {
        heading: "Cancelling an order",
        body: [
          "You can cancel free of charge until the farmer accepts your order. Call +91 99635 59936 with your order number.",
          "After the farmer accepts, cancellation is [CANCELLATION AFTER ACCEPTANCE], because the produce may already be harvested or packed for you.",
          "If a farmer declines part of your order, that part is cancelled automatically and you are not charged for it.",
        ],
      },
      {
        heading: "Damaged, wrong or missing produce",
        body: [
          "Check your order when it arrives. If anything is damaged, spoiled, wrong or missing, tell us within [REPORT WINDOW HOURS] hours of delivery, with your order number and a photo.",
          "After checking, we replace the produce or refund the affected lines. Natural variation in size and colour, and weight differences within the tolerance in our terms, are not grounds for a refund.",
        ],
      },
      {
        heading: "When you get your money",
        body: [
          "Refunds go back to the account or card you paid from, through Razorpay. When a farmer declines or we cancel, the refund starts at once; for damaged or missing produce, it starts when we approve your report. Banks usually take 5 to 7 working days to show it.",
        ],
      },
      { heading: "Contact", body: [CONTACT] },
    ],
  },
  {
    slug: "shipping",
    title: "Shipping and delivery policy",
    summary: "Where we deliver, how long it takes and what it costs.",
    sections: [
      {
        heading: "Where we deliver",
        body: [
          "We deliver to addresses anywhere in India. There is no pickup option.",
        ],
      },
      {
        heading: "How long it takes",
        body: [
          "Most orders are delivered within [DELIVERY DAYS] days of the farmer accepting them. Produce is harvested or packed after acceptance, so timing can change with weather and season. You can follow every step on the order tracking page.",
        ],
      },
      {
        heading: "Delivery charges",
        body: ["Delivery is charged by weight and item: each lot shows its delivery rate, and every order pays at least ₹40. The charge is shown in your cart and at checkout before you pay. If a farmer declines your whole order, the delivery charge is refunded with it."],
      },
      {
        heading: "If you are not home",
        body: [
          "Our delivery partner calls the number on the order. If nobody can receive it, we [MISSED DELIVERY RULE]. Fresh produce cannot wait long, so please keep your phone on.",
        ],
      },
      {
        heading: "Bulk orders",
        body: ["Delivery terms for bulk and business orders are agreed separately. Send an enquiry from the bulk orders page."],
      },
      { heading: "Contact", body: [CONTACT] },
    ],
  },
];

export const policySlugs = policies.map((p) => p.slug);
export const getPolicy = (slug: string) => policies.find((p) => p.slug === slug) ?? null;
