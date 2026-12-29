
import { useEffect, useState } from "react";

import api from "../lib/api";
import { useAuthStore } from "../store/authStore";
import "./ProfilePage.css";
import { Link, useNavigate } from "react-router-dom";
import {
  getPushSupport,
  enablePushNotifications,
  disablePushNotifications,
} from "../lib/pushNotifications";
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

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");

  const [pushSupported, setPushSupported] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushLoading, setPushLoading] = useState(true);
  const [pushSaving, setPushSaving] = useState(false);
  const [pushMessage, setPushMessage] = useState("");
  const [pushError, setPushError] = useState("");

  const [whatsappEnabled, setWhatsappEnabled] = useState(false);
  const [whatsappLoading, setWhatsappLoading] = useState(true);
  const [whatsappSaving, setWhatsappSaving] = useState(false);
  const [whatsappMessage, setWhatsappMessage] = useState("");
  const [whatsappError, setWhatsappError] = useState("");

  useEffect(() => {
    setName(user?.name || "");
    setEmail(user?.email || "");
  }, [user]);

  useEffect(() => {
    async function loadWhatsAppPreference() {
      try {
        const response = await api.get("/notifications/whatsapp-preference");
        setWhatsappEnabled(Boolean(response.data?.data?.whatsappOptIn));
      } catch (err) {
        setWhatsappError(
          err.response?.data?.message ||
            "Unable to load WhatsApp notification preference."
        );
      } finally {
        setWhatsappLoading(false);
      }
    }

    loadWhatsAppPreference();
  }, []);

  useEffect(() => {
    async function loadOrders() {
      try {
        setOrdersLoading(true);
        setOrdersError("");

        const response = await api.get("/checkout/orders");
        setOrders(response.data.orders ?? []);
      } catch (err) {
        setOrdersError(
          err.response?.data?.message ||
            "Unable to load your orders. Please try again."
        );
      } finally {
        setOrdersLoading(false);
      }
    }

    loadOrders();
  }, []);

  useEffect(() => {
    async function checkPushStatus() {
      try {
        const supported = await getPushSupport();
        setPushSupported(supported);

        if (!supported) return;

        const registration =
          await navigator.serviceWorker.getRegistration("/");

        const subscription =
          await registration?.pushManager.getSubscription();

        setPushEnabled(Boolean(subscription));
      } catch (err) {
        console.error("Unable to check push notification status:", err);
        setPushError("Unable to check notification settings.");
      } finally {
        setPushLoading(false);
      }
    }

    checkPushStatus();
  }, []);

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

  async function handleEnablePush() {
    setPushMessage("");
    setPushError("");

    try {
      setPushSaving(true);

      await enablePushNotifications();

      setPushEnabled(true);
      setPushMessage("Push notifications have been enabled successfully.");
    } catch (err) {
      console.error("Enable push notifications failed:", err);

      setPushError(
        err.response?.data?.message ||
          err.message ||
           "Unable to enable notifications. Please try again."
      );
    } finally {
      setPushSaving(false);
    }
  }

  async function handleDisablePush() {
    setPushMessage("");
    setPushError("");

    try {
      setPushSaving(true);

      await disablePushNotifications();

      setPushEnabled(false);
      setPushMessage("Push notifications have been disabled.");
    } catch (err) {
      console.error("Disable push notifications failed:", err);

      setPushError(
        err.response?.data?.message ||
          err.message ||
          "Unable to disable notifications. Please try again."
      );
    } finally {
      setPushSaving(false);
    }
  }

  async function handleWhatsAppPreference(enabled) {
    setWhatsappMessage("");
    setWhatsappError("");

    try {
      setWhatsappSaving(true);
      const response = await api.put("/notifications/whatsapp-preference", {
        enabled,
      });
      setWhatsappEnabled(Boolean(response.data?.data?.whatsappOptIn));
      setWhatsappMessage(
        enabled
          ? "WhatsApp order updates have been enabled."
          : "WhatsApp order updates have been disabled."
      );
    } catch (err) {
      setWhatsappError(
        err.response?.data?.message ||
          "Unable to update WhatsApp notification preference."
      );
    } finally {
      setWhatsappSaving(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  function scrollToOrders() {
    document.getElementById("my-orders")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function formatPrice(amountPaise) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format((amountPaise || 0) / 100);
  }

  function formatDate(date) {
    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function formatStatus(status) {
    return (status || "PENDING").replaceAll("_", " ");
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
            <p>
              Manage your personal information, orders and account details.
            </p>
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
              onClick={() =>
                document.getElementById("personal-information")?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                })
              }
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
              onClick={scrollToOrders}
            >
              <span>📦</span>
              My Orders
              <span className="profile-order-count">{orders.length}</span>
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
            {/* Personal information */}
            <div className="profile-card" id="personal-information">
              <div className="profile-card-heading">
                <div>
                  <h2>Personal information</h2>
                  <p>Update the details associated with your account.</p>
                </div>

                <span className="profile-edit-label">EDIT PROFILE</span>
              </div>

              {message && (
                <div className="profile-message success">{message}</div>
              )}

              {error && (
                <div className="profile-message error">{error}</div>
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

            {/* Account security */}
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
            {/* Push notification settings */}
            <div className="profile-card profile-notifications-card">
              <div className="profile-card-heading">
                <div>
                  <h2>Notifications</h2>
                  <p>Receive updates about your grocery orders.</p>
                </div>

                <span className="profile-edit-label">PUSH ALERTS</span>
              </div>

              {pushMessage && (
                <div className="profile-message success">
                  {pushMessage}
                </div>
              )}

              {pushError && (
                <div className="profile-message error">
                  {pushError}
                </div>
              )}

              {pushLoading ? (
                <div className="profile-notification-status">
                  Checking notification support...
                </div>
              ) : !pushSupported ? (
                <div className="profile-notification-status">
                  Push notifications are not supported by this browser.
                </div>
              ) : (
                <div className="profile-notification-content">
                  <div className="profile-notification-info">
                    <div className="profile-notification-icon">🔔</div>

                    <div>
                      <h3>
                        {pushEnabled
                        ? "Notifications enabled"
                        : "Notifications disabled"}
                      </h3>

                      <p>
                        {pushEnabled
                          ? "You can receive order status updates on this device."
                          : "Enable notifications to receive order updates on this device."}
                      </p>
                    </div>
                  </div>

                  {pushEnabled ? (
                    <button
                      type="button"
                      className="profile-notification-disable"
                      onClick={handleDisablePush}
                      disabled={pushSaving}
                    >
                      {pushSaving ? "Disabling..." : "Disable notifications"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="profile-save-button"
                      onClick={handleEnablePush}
                      disabled={pushSaving}
                    >
                      {pushSaving ? "Enabling..." : "Enable notifications"}
                    </button>
                  )}
                </div>
              )}
              </div>

            {/* WhatsApp notification preferences */}
            <div className="profile-card profile-notifications-card">
              <div className="profile-card-heading">
                <div>
                  <h2>WhatsApp order updates</h2>
                  <p>
                    Receive order confirmations and delivery status updates on WhatsApp.
                    You can change this preference at any time.
                  </p>
                </div>
                <span className="profile-edit-label">WHATSAPP</span>
              </div>

              {whatsappMessage && (
                <div className="profile-message success">{whatsappMessage}</div>
              )}
              {whatsappError && (
                <div className="profile-message error">{whatsappError}</div>
              )}

              {whatsappLoading ? (
                <div className="profile-notification-status">
                  Loading WhatsApp preference...
                </div>
              ) : (
                <div className="profile-notification-content">
                  <div className="profile-notification-info">
                    <div className="profile-notification-icon">WA</div>
                    <div>
                      <h3>
                        {whatsappEnabled
                          ? "WhatsApp updates enabled"
                          : "WhatsApp updates disabled"}
                      </h3>
                      <p>
                        {whatsappEnabled
                          ? "Super Mini Mart can send you transactional order updates."
                          : "Enable this to receive transactional updates about your orders."}
                      </p>
                    </div>
                  </div>

                  {whatsappEnabled ? (
                    <button
                      type="button"
                      className="profile-notification-disable"
                      onClick={() => handleWhatsAppPreference(false)}
                      disabled={whatsappSaving}
                    >
                      {whatsappSaving ? "Saving..." : "Disable WhatsApp"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="profile-save-button"
                      onClick={() => handleWhatsAppPreference(true)}
                      disabled={whatsappSaving}
                    >
                      {whatsappSaving ? "Saving..." : "Enable WhatsApp"}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* My Orders */}
            <div className="profile-card profile-orders-card" id="my-orders">
              <div className="profile-card-heading">
                <div>
                  <h2>My Orders</h2>
                  <p>View your previous purchases and order status.</p>
                </div>

                <span className="profile-edit-label">
                  {orders.length} ORDERS
                </span>
              </div>

              {ordersLoading ? (
                <div className="profile-orders-message">
                  Loading your orders...
                </div>
              ) : ordersError ? (
                <div className="profile-message error">
                  {ordersError}
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="profile-retry-button"
                  >
                    Retry
                  </button>
                </div>
              ) : orders.length === 0 ? (
                <div className="profile-orders-empty">
                  <div className="profile-orders-empty-icon">📦</div>
                  <h3>No orders yet</h3>
                  <p>
                    Your placed orders will appear here.
                    Start shopping to place your first order.
                  </p>

                  <button
                    type="button"
                    className="profile-save-button"
                    onClick={() => navigate("/")}
                  >
                    Start shopping
                  </button>
                </div>
              ) : (
                <div className="profile-orders-list">
                  {orders.map((order) => (
                    <article
                      className="profile-order-item"
                      key={order.id}
                    >
                      <div className="profile-order-top">
                        <div>
                          <strong>{order.orderNumber}</strong>
                          <span>{formatDate(order.createdAt)}</span>
                        </div>

                        <span
                          className={`profile-order-status status-${(
                            order.status || "pending"
                          ).toLowerCase()}`}
                        >
                          {formatStatus(order.status)}
                        </span>
                      </div>

                      <div className="profile-order-products">
                        {order.items?.map((item) => (
                          <div key={item.id}>
                            <span>
                              {item.productName} ({item.variantName}) ×{" "}
                              {item.quantity}
                            </span>

                            <strong>
                              {formatPrice(item.totalPaise)}
                            </strong>
                          </div>
                        ))}
                      </div>

                      <div className="profile-order-bottom">
                        <div>
                          <span>
                            {order.fulfillmentType === "PICKUP"
                              ? "Store pickup"
                              : "Home delivery"}
                          </span>

                          <span>
                            {order.paymentMethod === "COD"
                              ? "Cash on Delivery"
                              : "UPI"}
                          </span>
                        </div>

                        <strong>{formatPrice(order.totalPaise)}</strong>
                      </div>

                      <div className="profile-order-payment">
                        <span>Payment status: 
                        <strong>
                          {formatStatus(order.paymentStatus)}
                        </strong> </span>

                        <Link to={`/orders/${order.id}`} className="profile-order-details-link">
                          View Details →
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
