import { useEffect, useRef, useState } from "react";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
} from "firebase/auth";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import { auth } from "../config/firebase";
import api from "../lib/api";
import { useAuthStore } from "../store/authStore";

export default function LoginPage() {
  const navigate = useNavigate();
  const setUser = useAuthStore((state) => state.setUser);

  const [phone, setPhone] = useState("+91");
  const [otp, setOtp] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const verifierRef = useRef(null);

  useEffect(() => {
    return () => {
      verifierRef.current?.clear();
      verifierRef.current = null;
    };
  }, []);

  function getVerifier() {
    if (!verifierRef.current) {
      verifierRef.current = new RecaptchaVerifier(
        auth,
        "recaptcha-container",
        {
          size: "normal",
          callback: () => setError(""),
          "expired-callback": () => {
            setError("Verification expired. Please try again.");
          },
        }
      );
    }

    return verifierRef.current;
  }

  async function sendOtp(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    const normalizedPhone = phone.replace(/\s+/g, "");

    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setError("Enter a valid phone number with country code.");
      return;
    }

    setLoading(true);

    try {
      const verifier = getVerifier();
      const result = await signInWithPhoneNumber(
        auth,
        normalizedPhone,
        verifier
      );

      setConfirmation(result);
      setMessage("OTP sent successfully. Check your phone.");
    } catch (err) {
      verifierRef.current?.clear();
      verifierRef.current = null;

      setError(
        err.code === "auth/too-many-requests"
          ? "Too many attempts. Try again later."
          : err.message || "Unable to send OTP."
      );
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (!confirmation) {
        throw new Error("Request an OTP first.");
      }

      const result = await confirmation.confirm(otp);
      const idToken = await result.user.getIdToken(true);

      const response = await api.post("/auth/session", {
        idToken,
      });

      setUser(response.data.user);

      navigate(
        response.data.user.role === "ADMIN" ? "/admin" : "/",
        { replace: true }
      );
    } catch (err) {
      try {
        await signOut(auth);
      } catch {
        // Ignore cleanup errors.
      }

      setError(
        err.response?.data?.message ||
          err.message ||
          "OTP verification failed."
      );
    } finally {
      setLoading(false);
    }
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

        <h1>{confirmation ? "Verify your number" : "Welcome back"}</h1>

        <p className="auth-description">
          {confirmation
            ? `Enter the OTP sent to ${phone}.`
            : "Sign in securely using your mobile number."}
        </p>

        {!confirmation ? (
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

            <div id="recaptcha-container" />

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
              onClick={() => {
                setConfirmation(null);
                setOtp("");
                setError("");
                setMessage("");
                verifierRef.current?.clear();
                verifierRef.current = null;
              }}
            >
              <ArrowLeft size={15} /> Change phone number
            </button>
          </form>
        )}

        {error && <p className="auth-error">{error}</p>}
        {message && <p className="auth-success">{message}</p>}

        <p className="auth-footnote">
          Your number is verified securely using Firebase.
        </p>
      </section>
    </main>
  );
}