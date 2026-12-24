/** Small building blocks for the staff console. */

export function PageHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-4">
      <h1 className="text-3xl font-bold [font-stretch:110%]">{title}</h1>
      {children}
    </div>
  );
}

export function Pill({ tone, children }: { tone: "ok" | "warn" | "bad" | "neutral" | "info"; children: React.ReactNode }) {
  const tones = {
    ok: "bg-leaf text-limewash",
    warn: "bg-turmeric text-ink",
    bad: "bg-chilli text-limewash",
    neutral: "bg-slot text-ink",
    info: "bg-enamel text-limewash",
  };
  return <span className={`inline-block px-1.5 py-0.5 text-cap font-semibold whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

export function Tabs<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className="h-12 border-2 border-ink px-3 font-semibold not-first:-ml-0.5 aria-pressed:bg-ink aria-pressed:text-limewash"
        >
          {o.label}
          {o.count !== undefined ? <span className="rate ml-2 text-xl">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export const th = "border-b-2 border-ink px-3 py-2 text-left text-base font-semibold whitespace-nowrap";
export const td = "border-b border-rule px-3 py-2.5 align-top text-base";

export function ActionButton({
  children,
  onClick,
  tone = "line",
  disabled,
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  tone?: "primary" | "line" | "danger";
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  const tones = {
    primary: "bg-turmeric text-ink",
    line: "border-2 border-ink",
    danger: "border-2 border-chilli text-chilli",
  };
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={`h-12 px-3 font-semibold whitespace-nowrap disabled:opacity-50 ${tones[tone]}`}>
      {children}
    </button>
  );
}

export const input = "h-12 w-full border-2 border-ink bg-limewash px-3 text-base";

/** A labelled form control for the staff console. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
  className = "",
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="block font-semibold">{label}</label>
      <div className="mt-1">{children}</div>
      {hint ? <p className="mt-1 text-cap text-ink-soft">{hint}</p> : null}
    </div>
  );
}

/** Saved / failed line under a form or table. */
export function Notice({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return msg.ok ? (
    <p role="status" className="border-l-4 border-leaf pl-3 font-semibold text-leaf">{msg.text}</p>
  ) : (
    <p role="alert" className="border-l-4 border-chilli pl-3 font-semibold text-chilli">{msg.text}</p>
  );
}
