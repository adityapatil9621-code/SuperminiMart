
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import { useAuthStore } from "../store/authStore";
import "./ProfilePage.css";

export default function ProfilePage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);

  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setName(user?.name || "");
    setEmail(user?.email || "");
  }, [user]);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    try {
      setSaving(true);

      const response = await api.patch("/auth/me", {
        name,
        email,
      });

      setUser(response.data.user);
      setMessage("Your profile has been updated.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to update your profile. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const initials = (user?.name || user?.phone || "U")
    .trim()
    .slice(0, 1)
    .toUpperCase();

  return (
    <main className="profile-page">
      <div className="profile-container">
        <div className="profile-heading">
          <div>
            <p className="profile-eyebrow">MY ACCOUNT</p>
            <h1>My Profile</h1>
            <p>Manage your personal information and account details.</p>
          </div>
          <button
            className="profile-back-button"
            onClick={() => navigate("/")}
            type="button"
          >
            Back to store
          </button>
        </div>

        <div className="profile-layout">
          <aside className="profile-sidebar">
            <div className="profile-avatar">{initials}</div>
            <h2>{user?.name || "Welcome!"}</h2>
            <p>{user?.phone}</p>

            <div className="profile-status">
              <span className="profile-status-dot" />
              Account active
            </div>

            <div className="profile-sidebar-divider" />

            <button
              className="profile-nav-item active"
              type="button"
              onClick={() => navigate("/addresses")}

            >
              <span>👤</span>
              Personal information
            </button>


            <button
               className="profile-nav-item"
               type="button"
               onClick={() => navigate("/addresses")}
            >
               <span>📍</span>
               Manage addresses
            </button>


            <button
              className="profile-nav-item"
              type="button"
              onClick={() => navigate("/")}
            >
              <span>🛍️</span>
              Continue shopping
            </button>

            <button
              className="profile-logout"
              type="button"
              onClick={handleLogout}
            >
              Sign out
            </button>
          </aside>

          <section className="profile-content">
            <div className="profile-card">
              <div className="profile-card-heading">
                <div>
                  <h2>Personal information</h2>
                  <p>Update the details associated with your account.</p>
                </div>
                <span className="profile-edit-label">EDIT PROFILE</span>
              </div>

              {message && (
                <div className="profile-message success">
                  {message}
                </div>
              )}

              {error && (
                <div className="profile-message error">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="profile-form-grid">
                  <div className="profile-field">
                    <label htmlFor="profile-name">Full name</label>
                    <input
                      id="profile-name"
                      type="text"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Enter your full name"
                      minLength={2}
                      maxLength={80}
                      required
                    />
                  </div>

                  <div className="profile-field">
                    <label htmlFor="profile-email">Email address</label>
                    <input
                      id="profile-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="Enter your email address"
                      maxLength={254}
                    />
                  </div>

                  <div className="profile-field">
                    <label htmlFor="profile-phone">Mobile number</label>
                    <input
                      id="profile-phone"
                      type="text"
                      
                      value={user?.phone || ""}
                      readOnly
                    />
                    <small>Verified phone number used for login.</small>
                  </div>

                  <div className="profile-field">
                    <label htmlFor="profile-role">Account type</label>
                    <input
                      id="profile-role"
                      type="text"
                      value={user?.role || "CUSTOMER"}
                      readOnly
                    />
                  </div>
                </div>

                <div className="profile-form-actions">
                  <button
                    className="profile-save-button"
                    type="submit"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            </div>

            <div className="profile-info-card">
              <div className="profile-info-icon">🔒</div>
              <div>
                <h3>Your account security</h3>
                <p>
                  Your phone number is your login identity.
                  Changes to your personal information do not
                  change your authentication credentials.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
