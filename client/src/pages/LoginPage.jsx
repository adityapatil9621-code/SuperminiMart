import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import api from "../lib/api";
import { useAuthStore } from "../store/authStore";

export default function LoginPage() {
  const navigate = useNavigate();
  const setUser = useAuthStore((state) => state.setUser);

  const [phone, setPhone] = useState("+91");
  const [otp, setOtp] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function normalizePhone(value) {
    return value.replace(/[\s-]/g, "");
  }

  async function sendOtp(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    const normalizedPhone = normalizePhone(phone);

    if (!/^\+91[6-9]\d{9}$/.test(normalizedPhone)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    setLoading(true);

    try {
      await api.post("/auth/otp/request", {
        phone: normalizedPhone,
      });

      setPhone(normalizedPhone);
      setOtpRequested(true);
      setMessage(
        "OTP generated successfully. Check the backend terminal for your development OTP."
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to request OTP. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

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

      setUser(response.data.user);

      navigate(
        response.data.user.role === "ADMIN" ? "/admin" : "/",
        { replace: true }
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "OTP verification failed. Try again."
      );
    } finally {
      setLoading(false);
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
      <section className="auth-card">
        <a href="/" className="auth-brand">
          <span className="brand-mark">S</span>
          <span>Super Mini Mart</span>
        </a>

        <div className="auth-icon">
          <ShieldCheck size={28} />
        </div>

        <h1>{otpRequested ? "Verify your number" : "Welcome back"}</h1>

        <p className="auth-description">
          {otpRequested
            ? `Enter the 6-digit OTP for ${phone}.`
            : "Sign in securely using your mobile number."}
        </p>

        {!otpRequested ? (
          <form onSubmit={sendOtp}>
            <label htmlFor="phone">Mobile number</label>

            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+919876543210"
              autoComplete="tel"
              required
            />

            <button className="auth-submit" disabled={loading}>
              {loading ? "Sending OTP..." : "Send OTP"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOtp}>
            <label htmlFor="otp">6-digit OTP</label>

            <input
              id="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, ""))
              }
              placeholder="Enter OTP"
              required
            />

            <button
              className="auth-submit"
              disabled={loading || otp.length !== 6}
            >
              {loading ? "Verifying..." : "Verify and continue"}
            </button>

            <button
              type="button"
              className="auth-back"
              onClick={changePhone}
              disabled={loading}
            >
              <ArrowLeft size={15} /> Change phone number
            </button>
          </form>
        )}

        {error && <p className="auth-error">{error}</p>}
        {message && <p className="auth-success">{message}</p>}

        <p className="auth-footnote">
          Your phone number is verified securely using our OTP authentication.
        </p>
      </section>
    </main>
  );
}