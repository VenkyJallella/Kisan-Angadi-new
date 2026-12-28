"""Sends sign-in codes: logged to the console in development, by email over SMTP when live.

Gmail works with KA_SMTP_USER=the address and KA_SMTP_PASSWORD=a Google "app password"
(Google Account, Security, 2-Step Verification, App passwords). Gmail allows about 500 emails a day.
"""

import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formatdate, make_msgid

from .config import get_settings
from .errors import ApiError

log = logging.getLogger("kisan_angadi.mail")


def mask(email: str) -> str:
    user, _, domain = email.partition("@")
    return f"{user[:2]}…@{domain}"


def send_code(email: str, code: str) -> None:
    s = get_settings()
    if s.otp_provider == "console":
        log.warning("MOCK sign-in code for %s: %s (no email sent)", mask(email), code)
        return
    if not (s.smtp_user and s.smtp_password):
        raise ApiError(503, "mail_off", "Sign-in by email isn't set up yet. Call us to sign in.")
    minutes = s.otp_ttl_minutes
    msg = EmailMessage()
    msg["Subject"] = f"{code} is your Kisan Angadi sign-in code"
    msg["From"] = f"Kisan Angadi <{s.mail_from or s.smtp_user}>"
    msg["To"] = email
    msg["Reply-To"] = s.mail_from or s.smtp_user
    # Standard headers some providers expect; without them mail is likelier to be filed as spam.
    msg["Date"] = formatdate(usegmt=True)
    msg["Message-ID"] = make_msgid(domain="kisanangadi.in")
    msg.set_content(
        f"Your Kisan Angadi sign-in code is {code}\n\n"
        f"It works for {minutes} minutes. If you didn't ask for it, ignore this email.\n\n"
        "Kisan Angadi Farmer Producer Company Limited\nhttps://kisanangadi.in\n"
    )
    try:
        with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=20) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            smtp.login(s.smtp_user, s.smtp_password)
            smtp.send_message(msg)
    except (OSError, smtplib.SMTPException) as e:
        # Never log the code. The error says what to fix (wrong app password, blocked, offline).
        log.error("Sign-in email to %s failed: %s", mask(email), e)
        raise ApiError(502, "mail_failed", "We couldn't email the code. Try again in a minute.") from e
    log.info("Sign-in code emailed to %s", mask(email))


def send_notice(to: str, subject: str, body: str) -> None:
    """A plain notice (new order and the like). Never raises: a failed notice mustn't fail the order."""
    s = get_settings()
    if s.otp_provider == "console" or not (s.smtp_user and s.smtp_password):
        log.info("Notice to %s not emailed (mail off): %s", mask(to), subject)
        return
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"Kisan Angadi <{s.mail_from or s.smtp_user}>"
    msg["To"] = to
    msg["Reply-To"] = s.mail_from or s.smtp_user
    msg["Date"] = formatdate(usegmt=True)
    msg["Message-ID"] = make_msgid(domain="kisanangadi.in")
    msg.set_content(body + "\n\nKisan Angadi Farmer Producer Company Limited\nhttps://kisanangadi.in\n")
    try:
        with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=20) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            smtp.login(s.smtp_user, s.smtp_password)
            smtp.send_message(msg)
        log.info("Notice emailed to %s: %s", mask(to), subject)
    except (OSError, smtplib.SMTPException) as e:
        log.error("Notice to %s failed: %s", mask(to), e)
