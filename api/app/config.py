"""Settings, read from environment variables or api/.env. See .env.example."""

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="KA_", extra="ignore")

    # preview: a password-protected deployment that still uses the mocked OTP.
    env: Literal["dev", "test", "preview", "prod"] = "dev"
    database_url: str = "sqlite:///./kisan_angadi.db"

    # Browser origins allowed to call the API (the Next.js app).
    cors_origins: list[str] = ["http://localhost:3000", "http://localhost:3100"]

    # Sign-in codes. "console" logs the code instead of sending it and accepts `dev_otp`;
    # it is refused when env=prod. "email" sends the code by email over SMTP (app/mailer.py).
    otp_provider: Literal["console", "email"] = "console"
    dev_otp: str = "123456"
    otp_ttl_minutes: int = 10
    otp_max_attempts: int = 5
    otp_max_sends_per_hour: int = 5
    otp_max_sends_per_ip_hour: int = 10  # one visitor, any addresses
    otp_max_sends_per_day: int = 400  # whole site; Gmail allows about 500 a day
    session_days: int = 30

    # Email for sign-in codes. Gmail: smtp.gmail.com, port 587, the address and a Google "app password".
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    mail_from: str = ""  # defaults to smtp_user

    # Business rules the company has not fixed yet. Shown as [PLACEHOLDERS] in the UI.
    delivery_min_fee: int = 40  # rupees: the least any order pays for delivery
    commission_percent: float = 5.0  # platform commission on each sale, in percent
    payout_days: int = 3  # [PAYOUT DAYS]

    # Load the frontend's sample data on first start. Off in production.
    seed_sample_data: bool = True
    # Emails that may sign in after seeding, so the farmer app and staff console can be tried.
    seed_farmer_email: str | None = None  # signs in as the sample farmer Lakshmamma
    seed_staff_email: str | None = None  # always a staff account (checked on every start)

    timezone: str = "Asia/Kolkata"

    # Razorpay. Online payment is off (checkout answers 503) until the key id and secret are set.
    # Test keys (rzp_test_...) work before Razorpay activates the account.
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    razorpay_webhook_secret: str = ""
    # Stock is held this long for an unpaid order, then released.
    payment_hold_minutes: int = 30

    # Uploaded photos and documents.
    upload_dir: str = "./uploads"
    max_upload_mb: int = 10


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    if s.env == "prod" and s.otp_provider == "console":
        raise RuntimeError("KA_OTP_PROVIDER=console is not allowed in production")
    return s
