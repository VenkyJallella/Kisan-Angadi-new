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

    # OTP. "console" logs the code instead of sending an SMS and accepts `dev_otp`;
    # it is refused when env=prod. "fast2sms" sends a real SMS (app/sms.py).
    otp_provider: Literal["console", "fast2sms"] = "console"
    dev_otp: str = "123456"
    otp_ttl_minutes: int = 10
    otp_max_attempts: int = 5
    otp_max_sends_per_hour: int = 5
    session_days: int = 30

    # Fast2SMS. route "otp": their OTP API (needs website verification in the Fast2SMS panel and an OTP
    # template id). route "dlt": a DLT-approved sender id and template, with the code as its one variable.
    fast2sms_api_key: str = ""
    fast2sms_route: Literal["otp", "dlt"] = "otp"
    fast2sms_otp_id: str = ""  # OTP API template id
    fast2sms_sender_id: str = ""  # DLT route
    fast2sms_template_id: str = ""  # DLT route: the approved message id

    # Business rules the company has not fixed yet. Shown as [PLACEHOLDERS] in the UI.
    commission_percent: float = 5.0  # platform commission on each sale, in percent
    payout_days: int = 3  # [PAYOUT DAYS]

    # Load the frontend's sample data on first start. Off in production.
    seed_sample_data: bool = True
    # Phones that may sign in after seeding, so the farmer app and staff console can be tried.
    seed_farmer_phone: str | None = None  # signs in as the sample farmer Lakshmamma
    seed_staff_phone: str | None = None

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
