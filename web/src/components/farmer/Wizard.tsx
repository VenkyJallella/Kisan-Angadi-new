"use client";

import { useEffect, useRef } from "react";
import { IconBack } from "./icons";

/**
 * One question per screen. Segmented progress, a back button, the question as
 * the heading, and one big action pinned to the bottom of the thumb's reach.
 */
export function WizardFrame({
  step,
  total,
  progressLabel,
  question,
  help,
  onBack,
  backLabel,
  children,
  action,
}: {
  step: number;
  total: number;
  progressLabel: string;
  question: string;
  help?: React.ReactNode;
  onBack?: () => void;
  backLabel: string;
  children: React.ReactNode;
  action: React.ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  // Move focus to the new question so screen readers announce it (not on first load).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col">
      <div className="flex items-center gap-3 px-4 pt-4">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label={backLabel} className="grid h-12 w-12 shrink-0 place-items-center border-2 border-ink">
            <IconBack />
          </button>
        ) : (
          <span className="h-12 w-12 shrink-0" />
        )}
        <div className="flex-1">
          <p className="text-base font-semibold">{progressLabel}</p>
          <div className="mt-1 flex gap-1" aria-hidden="true">
            {Array.from({ length: total }).map((_, i) => (
              <span key={i} className={`h-2 flex-1 ${i < step ? "bg-ink" : i === step ? "bg-turmeric" : "bg-rule"}`} />
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 px-4 pt-8">
        <h1 ref={heading} tabIndex={-1} className="text-3xl leading-tight font-bold outline-none [font-stretch:105%]">
          {question}
        </h1>
        {help ? <div className="mt-2 text-farm text-ink-soft">{help}</div> : null}
        <div className="mt-6">{children}</div>
      </div>

      <div className="sticky bottom-0 border-t-2 border-ink bg-limewash px-4 py-4">{action}</div>
    </div>
  );
}

export function BigButton({
  children,
  disabled,
  type = "submit",
  onClick,
  tone = "turmeric",
  form,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  type?: "submit" | "button";
  onClick?: () => void;
  tone?: "turmeric" | "ink" | "line";
  form?: string;
}) {
  const tones = {
    turmeric: "bg-turmeric text-ink",
    ink: "bg-ink text-limewash",
    line: "border-2 border-ink text-ink",
  };
  return (
    <button
      type={type}
      form={form}
      disabled={disabled}
      onClick={onClick}
      className={`h-16 w-full px-6 text-xl font-bold disabled:opacity-60 ${tones[tone]}`}
    >
      {children}
    </button>
  );
}

/** Large input for farmer screens. */
export function FarmInput(props: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const { invalid, className = "", ...rest } = props;
  return (
    <input
      {...rest}
      aria-invalid={invalid || undefined}
      className={`h-16 w-full border-2 bg-limewash px-4 text-2xl text-ink ${invalid ? "border-chilli" : "border-ink"} ${className}`}
    />
  );
}
