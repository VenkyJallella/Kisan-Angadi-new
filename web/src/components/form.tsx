import { ErrorNote } from "./states";

const inputBase =
  "h-14 w-full border-2 border-ink bg-limewash px-4 text-lg text-ink placeholder:text-ink-soft aria-[invalid=true]:border-chilli";

/** Label above, hint below label, error below input. Never placeholder-as-label. */
export function Field({
  id,
  label,
  hint,
  error,
  children,
  className = "",
  dark = false,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
  dark?: boolean;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-lg font-semibold">
        {label}
      </label>
      {hint ? <p id={`${id}-hint`} className={`text-base ${dark ? "text-limewash/85" : "text-ink-soft"}`}>{hint}</p> : null}
      <div className="mt-2">{children}</div>
      {error ? (
        <div className={dark ? "bg-limewash px-2 pb-2" : ""}>
          <ErrorNote id={`${id}-error`}>{error}</ErrorNote>
        </div>
      ) : null}
    </div>
  );
}

export function describedBy(id: string, opts: { hint?: boolean; error?: boolean }) {
  return [opts.hint ? `${id}-hint` : "", opts.error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const { invalid, className = "", ...rest } = props;
  return <input {...rest} aria-invalid={invalid || undefined} className={`${inputBase} ${className}`} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className = "", ...rest } = props;
  return <textarea {...rest} className={`min-h-28 w-full border-2 border-ink bg-limewash px-4 py-3 text-lg text-ink ${className}`} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  const { invalid, className = "", ...rest } = props;
  return <select {...rest} aria-invalid={invalid || undefined} className={`${inputBase} ${className}`} />;
}

/** A big radio card: whole row is the target. */
export function Choice({
  name,
  value,
  checked,
  onChange,
  children,
  className = "",
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (v: string) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label
      className={`flex min-h-14 cursor-pointer items-center gap-3 border-2 px-4 py-3 text-lg has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-turmeric ${
        checked ? "border-ink bg-ink text-limewash" : "border-ink bg-limewash text-ink"
      } ${className}`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="sr-only"
      />
      <span
        className={`grid h-6 w-6 shrink-0 place-items-center border-2 ${checked ? "border-turmeric" : "border-ink"}`}
        aria-hidden="true"
      >
        {checked ? <span className="h-3 w-3 bg-turmeric" /> : null}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </label>
  );
}

export const PHONE_RE = /^[6-9]\d{9}$/;
