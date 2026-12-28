"use client";

import { useTranslations } from "next-intl";
import { ApiError, OfflineError, ValidationError } from "@/lib/api/http";

/** Turns any thrown error into a message for the person, in their language. */
export function useErrorText() {
  const c = useTranslations("common");
  const r = useTranslations("farmer.register");
  return (e: unknown): string => {
    if (e instanceof OfflineError) return c("offlineAction");
    if (e instanceof ValidationError) return e.message === "email" ? r("emailInvalid") : e.message === "phone" ? r("phoneInvalid") : r("required");
    if (e instanceof ApiError) {
      if (e.code === "mail_failed" || e.code === "mail_off") return r("mailFailed");
      if (e.code === "unreachable" || e.status >= 500) return c("apiDown");
      if (e.code === "otp_wrong" || e.code === "otp_expired") return r("otpWrong");
      if (e.code === "otp_locked" || e.code === "otp_rate_limited") return r("otpLimit");
      if (e.code === "bad_type") return r("fileType");
      if (e.code === "too_large") return r("fileTooBig");
      return e.message;
    }
    return c("apiDown");
  };
}
