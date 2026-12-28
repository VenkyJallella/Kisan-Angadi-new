/** Simple square-cut line icons for the farmer app tab bar. No emoji, no clip art. */
const base = { width: 28, height: 28, viewBox: "0 0 28 28", fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "square" as const, "aria-hidden": true };

export const IconHome = () => (
  <svg {...base}><path d="M4 13L14 4l10 9M7 11v13h14V11" /><path d="M12 24v-7h4v7" /></svg>
);
export const IconSack = () => (
  <svg {...base}><path d="M9 4h10l-2 4H11z" /><path d="M11 8c-5 3-6 8-6 12 0 2 1 4 4 4h10c3 0 4-2 4-4 0-4-1-9-6-12" /></svg>
);
export const IconPlus = () => (
  <svg {...base}><path d="M14 5v18M5 14h18" /></svg>
);
export const IconRupee = () => (
  <svg {...base}><path d="M8 5h13M8 10h13M8 5c8 0 8 10 0 10h-1l11 9" /></svg>
);
export const IconShop = () => (
  <svg {...base}><path d="M4 11l2-6h16l2 6M4 11h20M5 11v13h18V11" /><path d="M11 24v-7h6v7" /></svg>
);
export const IconBack = () => (
  <svg {...base}><path d="M17 5l-9 9 9 9" /></svg>
);
export const IconCamera = () => (
  <svg {...base} width={40} height={40}><path d="M3 9h5l2-3h8l2 3h5v14H3z" /><circle cx="14" cy="15" r="4.5" /></svg>
);
