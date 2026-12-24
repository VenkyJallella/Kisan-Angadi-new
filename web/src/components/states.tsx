import { Tick } from "./Verified";

/** Loading: empty shelves with the plank already in place, so layout doesn't jump. */
export function ShelfSkeleton({ rows = 2, label }: { rows?: number; label: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-10">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} aria-hidden="true">
          <div className="grid grid-cols-4 gap-4">
            {[3, 5, 2, 4].map((w, i) => (
              <div key={i} className="h-44 bg-slot" style={{ gridColumn: `span ${w > 3 ? 1 : 1}` }} />
            ))}
          </div>
          <div className="h-3 bg-ink" />
          <div className="mt-4 grid grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-5 w-2/3 bg-slot" />
                <div className="h-4 w-1/2 bg-slot" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Empty: says what's missing and what to do next. */
export function EmptyState({
  title,
  body,
  action,
  className = "",
}: {
  title: string;
  body?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`border-2 border-dashed border-ink-soft px-5 py-10 sm:px-10 ${className}`}>
      <p className="text-2xl font-bold [font-stretch:110%]">{title}</p>
      {body ? <p className="measure mt-2 text-lg text-ink-soft">{body}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

/** Success: leaf green, tick, and the next step. */
export function SuccessPanel({
  title,
  body,
  children,
}: {
  title: string;
  body?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div role="status" className="border-l-8 border-leaf bg-limewash py-2 pl-5">
      <p className="flex items-center gap-2 text-2xl font-bold text-leaf [font-stretch:110%]">
        <Tick size={24} />
        {title}
      </p>
      {body ? <div className="measure mt-2 text-lg">{body}</div> : null}
      {children ? <div className="mt-6 flex flex-wrap gap-3">{children}</div> : null}
    </div>
  );
}

/** Error: chilli rule, plain cause, how to fix. */
export function ErrorNote({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <p id={id} role="alert" className="mt-2 border-l-4 border-chilli pl-3 text-base font-semibold text-chilli">
      {children}
    </p>
  );
}
