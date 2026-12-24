# Kisan Angadi — Platform Plan

**Kisan Angadi Farmer Producer Company Limited**: a marketplace owned by farmers, where member farmers list what they harvest and buyers purchase from them directly.

---

## 1. Who uses it

| Role | What they do | Device reality |
|---|---|---|
| **Farmer (member)** | Register, list produce with photos, accept orders, track payments | Low-cost Android phone, patchy 3G/4G, may prefer Kannada/Telugu/Hindi, may not type well |
| **Buyer** | Households, restaurants, retailers, bulk traders. Browse, order, pay, rate | Phone and desktop |
| **FPO staff / admin** | Verify farmers, approve listings, handle quality, disputes, logistics, payouts | Desktop |
| **Field coordinator** (optional, phase 2) | Registers and lists produce *on behalf of* farmers who can't use the app | Phone |

The farmer side has to be usable by someone who has never filled in a web form, so it gets the most design attention.

---

## 2. Features by phase

### Phase 1: MVP (about 8–10 weeks)
**Marketing site**
- Homepage, How it works (farmers), How it works (buyers), About the company (FPO, directors, registration details), Contact
- Public produce catalogue that search engines can index, so buyers find you on Google

**Farmers**
- Sign up with a **phone number and OTP**, no password
- Profile: name, village, taluk, district, land size, crops grown, bank account / UPI ID, Aadhaar-based KYC (verified by FPO staff)
- **Add produce in 4 taps**: pick the crop from a picture grid, then quantity, price, and a photo. Harvest date and grade are optional
- Get order alerts by SMS and WhatsApp; accept or decline
- Earnings and payout history

**Buyers**
- Browse and filter by crop, district, organic/natural, price, harvest date
- Product page showing who grew it (farmer story, village, photo)
- Cart and checkout, Razorpay (UPI first), order tracking, ratings

**Admin**
- Approve farmers (KYC) and listings
- Orders dashboard, set the commission, record payouts
- Content management for the marketing pages

### Phase 2 (after launch)
- Voice listing: the farmer speaks "50 kilo ragi, 38 rupees", which becomes a draft listing (speech-to-text in Kannada and Hindi)
- Bulk/B2B inquiries and quotations (tonnes, not kg)
- Market price reference: show the nearby APMC mandi price next to the listing price
- Logistics: collection-centre pickup slots, delivery partner integration
- Pre-orders for crops still in the field ("harvest in 3 weeks")
- Android app (wrapped PWA first, native only if needed)

### Phase 3
- Input store: seeds, fertiliser and tools sold *to* farmers through the FPO
- Shareholder portal for FPO members (shares, dividends, AGM notices)
- Crop advisory and weather alerts
- Analytics on crop demand by district

---

## 3. Recommended tech stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | **Next.js (React) + TypeScript**, built as a PWA | Server-rendered pages for SEO on the marketing site and catalogue; one codebase for site and app; installable on Android without the Play Store |
| Styling | Tailwind CSS with the design tokens below | Fast to build, keeps the visual system consistent |
| Backend API | **Django + Django REST Framework** (Python) | Admin panel built in (saves weeks of FPO dashboard work), mature, easy to hire for in India |
| Database | **PostgreSQL** | Relational data (orders, payouts) and PostGIS for "near me" later |
| Files/images | Cloudinary or AWS S3 + CloudFront | Automatic image compression matters a lot on slow networks |
| Auth | Phone + OTP via **MSG91** or Twilio | Farmers don't remember passwords |
| Payments | **Razorpay** (UPI, cards, netbanking) + Razorpay Route for split payouts to farmers | Commission and the farmer's share are split automatically |
| Notifications | WhatsApp Business API (Gupshup / Interakt) + SMS | WhatsApp is what farmers actually read |
| Languages | `next-intl`: English, ಕನ್ನಡ, తెలుగు, हिन्दी | Pick languages based on where your members are |
| Hosting | Vercel (frontend) + AWS Mumbai / DigitalOcean Bangalore (API + DB) | Low latency in India |

Simpler option for a very small team: Next.js with **Supabase** (Postgres, auth and storage in one), with no separate Django backend. The cost is building the admin panel yourself.

---

## 4. Core data model

```
User (id, phone, role[farmer|buyer|admin|coordinator], language, created_at)
FarmerProfile (user, name, village, taluk, district, state, land_acres,
               kyc_status, bank_account, upi_id, member_share_no, photo, story)
BuyerProfile  (user, name, type[household|restaurant|retailer|trader], addresses[])
Crop          (id, name_en, name_kn, name_hi, category, unit, image)   ← master list
Listing       (id, farmer, crop, variety, quantity, unit, price_per_unit, min_order,
               harvest_date, grade, is_organic, photos[], status[draft|pending|live|sold_out])
Order         (id, buyer, status, total, delivery_address, payment_id, created_at)
OrderItem     (order, listing, qty, price, farmer_payout, commission)
Payout        (farmer, amount, order_items[], razorpay_transfer_id, status)
Review        (order_item, rating, comment)
```

---

## 5. Design direction (marketing site and app)

The look comes from the places produce actually passes through: **jute sacks with stencilled stamps, hand-painted shop boards, indigo and turmeric**. Most agri-tech sites use stock photos of a smiling farmer on a green gradient; this direction avoids that.

**Colours**
| Name | Hex | Use |
|---|---|---|
| Neel (indigo) | `#1E2761` | Main brand colour, headers, the produce board |
| Arishina (turmeric) | `#E8A317` | Prices, main buttons, highlights |
| Gunny (jute) | `#CDB283` | Sack-stamp elements, warm surfaces |
| Hola (leaf) | `#2E6B3F` | "Available", organic badges, success |
| Menasu (chilli) | `#B3261E` | Low stock / sold out only |
| Field white | `#F3F5EF` | Page background |

**Type**
- **Anybody** (variable width): headlines, stretched or condensed like signboard lettering
- **Hanken Grotesk**: body text and UI
- **Stardos Stencil**: only for sack-stamp labels (crop / weight / origin)
- **Baloo Tamma 2**: Kannada brand name and Kannada UI text

**Signature elements**
1. The **sack-stamp card**: every listing can be shown as a stencilled jute tag with crop, weight, village and the farmer's name.
2. The **Today's produce board**: live listings shown as a painted indigo board with turmeric prices, like a mandi rate board.
3. **"Where your ₹100 goes"**: a bar comparing the traditional middleman chain with Kisan Angadi. Fill it with your company's real figures before launch.

**Farmer-app rules**: big touch targets (at least 48px), icons and crop pictures beside every label, one task per screen, works offline with drafts saved, images compressed before upload, every screen available in the regional language.

The homepage prototype is in [`site/index.html`](site/index.html). Open it in a browser.

---

## 6. Legal and business checklist
- [ ] FSSAI registration for selling food (the FPO's licence covers member produce sold under the FPO)
- [ ] GST registration and invoicing (fresh produce is mostly GST-exempt, but processed goods and commission are not)
- [ ] Privacy policy, terms, refund policy (needed for Razorpay approval)
- [ ] Farmer consent for KYC data storage (DPDP Act 2023)
- [ ] Company CIN, registered address and director names on the About page (builds trust)
- [ ] Domain such as kisanangadi.in / .com, and a WhatsApp Business number

---

## 7. Suggested build order
1. Finalise design system and homepage (prototype done, refine with real photos and figures)
2. Backend: auth (OTP), farmer profile, crop master, listings, admin approvals
3. Farmer PWA: register, then add produce, then my listings
4. Public catalogue and product pages (SEO)
5. Buyer cart, checkout, Razorpay, orders
6. Order alerts (WhatsApp/SMS), farmer payouts
7. Regional languages, testing with 10–20 real member farmers, then fixes
8. Launch in one district, then expand

---

## 8. Open decisions for the company
- Which districts and languages to launch with?
- Who handles delivery: the FPO, the buyer collecting, or a partner (Porter, Shadowfax)?
- Commission model: a % per order, a flat fee, or free for members?
- Retail (households), bulk (traders and restaurants), or both at launch?
- Who checks produce quality before dispatch?
