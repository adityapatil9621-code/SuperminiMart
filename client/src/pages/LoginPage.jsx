
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import api from "../lib/api";
import { useAuthStore } from "../store/authStore";
import "./WhatsAppConsent.css";

export default function LoginPage() {
  const navigate = useNavigate();
  const setUser = useAuthStore((state) => state.setUser);

  const [phone, setPhone] = useState("+91");
  const [otp, setOtp] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (resendSeconds <= 0) return undefined;
    const timer = window.setInterval(() => {
      setResendSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds > 0]);

  // Profile completion
  const [pendingUser, setPendingUser] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");

  // WhatsApp consent
  const [consentOpen, setConsentOpen] = useState(false);
  const [consentSaving, setConsentSaving] = useState(false);
  const [consentError, setConsentError] = useState("");

  function normalizePhone(value) {
    return value.replace(/[\s-]/g, "");
  }

  // STEP 1: Request or resend OTP
  async function requestOtp() {
    setError("");
    setMessage("");

    const normalizedPhone = normalizePhone(phone);
    if (!/^\\+91[6-9]\\d{9}$/.test(normalizedPhone)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    setLoading(true);
    try {
      const response = await api.post("/auth/otp/request", {
        phone: normalizedPhone,
      });
      setPhone(normalizedPhone);
      setOtpRequested(true);
      setOtp("");
      setResendSeconds(response.data?.resendAfterSeconds ?? 60);
      setMessage("Verification code sent to your WhatsApp number.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to request OTP. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function sendOtp(event) {
    event.preventDefault();
    await requestOtp();
  }

  // STEP 2: Verify OTP
  async function verifyOtp(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter a valid 6-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post("/auth/otp/verify", {
        phone: normalizePhone(phone),
        otp,
      });

      const authenticatedUser = response.data.user;

      // Admin accounts skip customer onboarding.
      if (authenticatedUser.role === "ADMIN") {
        setUser(authenticatedUser);
        navigate("/admin", { replace: true });
        return;
      }

      setPendingUser(authenticatedUser);

      // Check whether name and email are already available.
      if (
        !authenticatedUser.name?.trim() ||
        !authenticatedUser.email?.trim()
      ) {
        setFullName(authenticatedUser.name || "");
        setEmail(authenticatedUser.email || "");

        setProfileOpen(true);
        return;
      }

      // Existing customers with complete profiles continue.
      await continueAfterProfile(authenticatedUser);

    } catch (err) {
      setError(
        err.response?.data?.message ||
          "OTP verification failed. Try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // STEP 3: Check WhatsApp consent
  async function continueAfterProfile(user) {
    try {
      const preference = await api.get(
        "/notifications/whatsapp-preference"
      );

      const promptedAt =
        preference.data?.data?.whatsappConsentPromptedAt;

      if (!promptedAt) {
        setConsentOpen(true);
        return;
      }
    } catch (err) {
      console.error(
        "WhatsApp preference check failed:",
        err
      );
    }

    // Preference check completed or unavailable.
    setUser(user);
    setPendingUser(null);

    navigate("/", { replace: true });
  }

  // STEP 4: Save customer profile
  async function handleProfileSubmit(event) {
    event.preventDefault();

    setProfileError("");

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setProfileError(
        "Name must contain between 2 and 80 characters."
      );
      return;
    }

    if (
      trimmedEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
    ) {
      setProfileError("Please enter a valid email address.");
      return;
    }

    try {
      setProfileSaving(true);

      const response = await api.patch("/auth/me", {
        name: trimmedName,
        email: trimmedEmail,
      });

      const updatedUser = response.data.user;

      setPendingUser(updatedUser);
      setProfileOpen(false);

      // After profile completion, proceed to WhatsApp consent.
      await continueAfterProfile(updatedUser);

    } catch (err) {
      setProfileError(
        err.response?.data?.message ||
          "Unable to save your information. Please try again."
      );
    } finally {
      setProfileSaving(false);
    }
  }

  // STEP 5: Save WhatsApp preference
  async function handleWhatsAppConsent(enabled) {
    setConsentSaving(true);
    setConsentError("");

    try {
      await api.put("/notifications/whatsapp-preference", {
        enabled,
      });

      if (pendingUser) {
        setUser(pendingUser);
      }

      setConsentOpen(false);
      setPendingUser(null);

      navigate("/", { replace: true });

    } catch (err) {
      setConsentError(
        err.response?.data?.message ||
          "Unable to save your preference. Please try again."
      );
    } finally {
      setConsentSaving(false);
    }
  }

  function changePhone() {
    setOtpRequested(false);
    setOtp("");
    setError("");
    setMessage("");
  }

  return (
    <main className="auth-page">
      {/* LOGIN CARD */}
      <section className="auth-card">
        <a href="/" className="auth-brand">
          <span className="brand-mark">S</span>
          <span>Super Mini Mart</span>
        </a>

        <div className="auth-icon">
          <ShieldCheck size={28} />
        </div>

        <h1>
          {otpRequested
            ? "Verify your number"
            : "Welcome back"}
        </h1>

        <p className="auth-description">
          {otpRequested
            ? `Enter the 6-digit OTP for ${phone}.`
            : "Sign in securely using your mobile number."}
        </p>

        {!otpRequested ? (
          <form onSubmit={sendOtp}>
            <label htmlFor="phone">
              Mobile number
            </label>

            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(event) =>
                setPhone(event.target.value)
              }
              placeholder="+919876543210"
              autoComplete="tel"
              required
            />

            <button
              className="auth-submit"
              type="submit"
              disabled={loading}
            >
              {loading ? "Sending OTP..." : "Send OTP"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOtp}>
            <label htmlFor="otp">
              6-digit OTP
            </label>

            <input
              id="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(event) =>
                setOtp(
                  event.target.value.replace(/\D/g, "")
                )
              }
              placeholder="Enter OTP"
              required
            />

            <button
              className="auth-submit"
              type="submit"
              disabled={loading || otp.length !== 6}
            >
              {loading
                ? "Verifying..."
                : "Verify and continue"}
            </button>

            <button
              type="button"
              className="auth-back"
              onClick={requestOtp}
              disabled={loading || resendSeconds > 0}
            >
              {loading
                ? "Sending..."
                : resendSeconds > 0
                  ? `Resend OTP in ${resendSeconds}s`
                  : "Resend OTP"}
            </button>

            <button
              type="button"
              className="auth-back"
              onClick={changePhone}
              disabled={loading}
            >
              <ArrowLeft size={15} />
              Change phone number
            </button>
          </form>
        )}

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        {message && (
          <p className="auth-success">
            {message}
          </p>
        )}

        <p className="auth-footnote">
          Your phone number is verified securely using our
          OTP authentication.
        </p>
      </section>

      {/* PROFILE COMPLETION DIALOG */}
      {profileOpen && (
        <div className="whatsapp-consent-overlay">
          <section
            className="whatsapp-consent-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-completion-title"
          >
            <div className="whatsapp-consent-icon">
              <span>SM</span>
            </div>

            <p className="whatsapp-consent-eyebrow">
              SUPER MINI MART
            </p>

            <h2 id="profile-completion-title">
              Complete your profile
            </h2>

            <p className="whatsapp-consent-description">
              Just a few details to finish setting up
              your account.
            </p>

            <form onSubmit={handleProfileSubmit}>
              <div className="onboarding-field">
                <label htmlFor="onboarding-name">
                  Full name
                </label>

                <input
                  id="onboarding-name"
                  type="text"
                  value={fullName}
                  onChange={(event) =>
                    setFullName(event.target.value)
                  }
                  placeholder="Enter your full name"
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  required
                />
              </div>

              <div className="onboarding-field">
                <label htmlFor="onboarding-email">
                  Email address
                </label>

                <input
                  id="onboarding-email"
                  type="email"
                  value={email}
                  onChange={(event) =>
                    setEmail(event.target.value)
                  }
                  placeholder="Enter your email address"
                  maxLength={254}
                  autoComplete="email"
                  required
                />
              </div>

              {profileError && (
                <p
                  className="whatsapp-consent-error"
                  role="alert"
                >
                  {profileError}
                </p>
              )}

              <button
                type="submit"
                className="whatsapp-consent-allow"
                disabled={profileSaving}
              >
                {profileSaving
                  ? "Saving profile..."
                  : "Save and continue"}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* WHATSAPP CONSENT DIALOG */}
      {consentOpen && (
        <div className="whatsapp-consent-overlay">
          <section
            className="whatsapp-consent-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="whatsapp-consent-title"
          >
            <div className="whatsapp-consent-icon">
              <span>WA</span>
            </div>

            <p className="whatsapp-consent-eyebrow">
              SUPER MINI MART
            </p>

            <h2 id="whatsapp-consent-title">
              Stay updated on WhatsApp
            </h2>

            <p className="whatsapp-consent-description">
              Receive important updates about your grocery
              orders directly on your WhatsApp number.
            </p>

            <div className="whatsapp-consent-benefits">
              <div>
                <span>✓</span>
                Order confirmation
              </div>

              <div>
                <span>✓</span>
                Order preparation updates
              </div>

              <div>
                <span>✓</span>
                Delivery and pickup notifications
              </div>

              <div>
                <span>✓</span>
                Order cancellation updates
              </div>
            </div>

            <p className="whatsapp-consent-legal">
              By allowing, you agree to receive transactional
              WhatsApp notifications from Super Mini Mart on
              your verified phone number. You can withdraw
              consent later. You can continue shopping if
              you decline.
            </p>

            {consentError && (
              <p
                className="whatsapp-consent-error"
                role="alert"
              >
                {consentError}
              </p>
            )}

            <button
              type="button"
              className="whatsapp-consent-allow"
              onClick={() => handleWhatsAppConsent(true)}
              disabled={consentSaving}
            >
              {consentSaving
                ? "Saving..."
                : "Allow WhatsApp updates"}
            </button>

            <button
              type="button"
              className="whatsapp-consent-decline"
              onClick={() => handleWhatsAppConsent(false)}
              disabled={consentSaving}
            >
              {consentSaving ? "Saving..." : "Not now"}
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
