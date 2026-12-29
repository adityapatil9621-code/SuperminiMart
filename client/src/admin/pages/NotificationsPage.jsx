
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Webhook,
  XCircle,
  CheckCheck,
  Filter,
  ChevronDown,
} from "lucide-react";
import api from "../../lib/api";
import "./NotificationsPage.css";

const STATUS_OPTIONS = [
  "ACCEPTED",
  "SENT",
  "DELIVERED",
  "READ",
  "FAILED",
  "RECEIVED",
];

function getArray(data, keys = []) {
  if (Array.isArray(data)) return data;

  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  return [];
}

function getCount(source, keys) {
  for (const key of keys) {
    const value = source?.[key];
    if (typeof value === "number") return value;
  }

  return 0;
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatusBadge({ status }) {
  const value = String(status || "UNKNOWN").toUpperCase();

  const className = {
    ACCEPTED: "smm-status-accepted",
    SENT: "smm-status-sent",
    DELIVERED: "smm-status-delivered",
    READ: "smm-status-read",
    FAILED: "smm-status-failed",
    RECEIVED: "smm-status-received",
  }[value] || "smm-status-unknown";

  return (
    <span className={`smm-status ${className}`}>
      <span className="smm-status-dot" />
      {value.replaceAll("_", " ")}
    </span>
  );
}

function MetricCard({ title, value, caption, icon: Icon, tone, loading }) {
  return (
    <article className={`smm-metric-card ${tone}`}>
      <div className="smm-metric-top">
        <span className="smm-metric-label">{title}</span>
        <span className="smm-metric-icon">
          <Icon size={19} />
        </span>
      </div>

      <div className="smm-metric-value">
        {loading ? <span className="smm-skeleton smm-number-skeleton" /> : value}
      </div>

      <div className="smm-metric-caption">{caption}</div>
    </article>
  );
}

function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="smm-empty-state">
      <div className="smm-empty-icon">
        <Icon size={25} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

export default function NotificationsPage() {
  const [summary, setSummary] = useState(null);
  const [messages, setMessages] = useState([]);
  const [events, setEvents] = useState([]);

  const [activeTab, setActiveTab] = useState("messages");
  const [status, setStatus] = useState("");
  const [direction, setDirection] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadDashboard = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const params = new URLSearchParams();

      if (status) params.set("status", status);
      if (direction) params.set("direction", direction);
      if (search.trim()) params.set("search", search.trim());

      const [summaryResponse, messagesResponse, eventsResponse] =
        await Promise.all([
          api.get("/admin/whatsapp/summary"),
          api.get(`/admin/whatsapp/messages?${params.toString()}`),
          api.get("/admin/whatsapp/events"),
        ]);

      const summaryData = summaryResponse.data?.data ?? summaryResponse.data;
      const messageData = messagesResponse.data?.data ?? messagesResponse.data;
      const eventData = eventsResponse.data?.data ?? eventsResponse.data;

      setSummary(summaryData);
      setMessages(getArray(messageData, ["messages", "items", "results"]));
      setEvents(getArray(eventData, ["events", "items", "results"]));
      setLastUpdated(new Date());
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load WhatsApp dashboard."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [status, direction, search]);

  useEffect(() => {
    const timer = setTimeout(() => loadDashboard(), 300);
    return () => clearTimeout(timer);
  }, [loadDashboard]);

  const counts = summary?.statuses || {};
  const total = getCount(summary, ["totalMessages"]);
  const outboundTotal = getCount(summary, ["outboundMessages"]);
  const sent =
    getCount(counts, ["accepted", "ACCEPTED"]) +
    getCount(counts, ["sent", "SENT"]);
  const delivered = getCount(counts, ["delivered", "DELIVERED"]);
  const read = getCount(counts, ["read", "READ"]);
  const failed = getCount(counts, ["failed", "FAILED"]);

  // READ is a later state than DELIVERED, so both count toward delivery rate.
  const deliveryRate = outboundTotal > 0
    ? Math.round(((delivered + read) / outboundTotal) * 100)
    : 0;

  const statusDistribution = useMemo(() => {
    const statuses = [
      { name: "Sent", value: sent, color: "sent" },
      { name: "Delivered", value: delivered, color: "delivered" },
      { name: "Read", value: read, color: "read" },
      { name: "Failed", value: failed, color: "failed" },
    ];

    return statuses.map((item) => ({
      ...item,
      percentage: outboundTotal > 0
        ? Math.min(100, (item.value / outboundTotal) * 100)
        : 0,
    }));
  }, [sent, delivered, read, failed, outboundTotal]);

  return (
    <main className="smm-notifications-page">
      {/* Page heading */}
      <header className="smm-notifications-header">
        <div>
          <div className="smm-eyebrow">
            <span className="smm-eyebrow-line" />
            COMMUNICATIONS
          </div>

          <h1>WhatsApp notifications</h1>

          <p>
            Monitor customer messages, delivery performance and webhook events.
          </p>
        </div>

        <div className="smm-header-actions">
          <div className="smm-update-label">
            <span className={`smm-live-dot ${error ? "is-error" : ""}`} />
            {lastUpdated
              ? `Updated ${lastUpdated.toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}`
              : "Waiting for data"}
          </div>

          <button
            className="smm-refresh-button"
            onClick={() => loadDashboard(true)}
            disabled={refreshing}
            type="button"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "smm-spin" : ""}
            />
            Refresh data
          </button>
        </div>
      </header>

      {/* Error banner */}
      {error && (
        <div className="smm-error-banner">
          <AlertCircle size={19} />
          <div>
            <strong>Dashboard data could not be loaded</strong>
            <p>{error}</p>
          </div>
          <button
            type="button"
            onClick={() => loadDashboard(true)}
            className="smm-error-retry"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI cards */}
      <section className="smm-metrics-grid">
        <MetricCard
          title="Total messages"
          value={total}
          caption="All recorded messages"
          icon={MessageCircle}
          tone="tone-neutral"
          loading={loading}
        />

        <MetricCard
          title="Sent"
          value={sent}
          caption="Accepted by WhatsApp"
          icon={Send}
          tone="tone-blue"
          loading={loading}
        />

        <MetricCard
          title="Delivered"
          value={delivered}
          caption="Reached customer devices"
          icon={CheckCircle2}
          tone="tone-green"
          loading={loading}
        />

        <MetricCard
          title="Read"
          value={read}
          caption="Read receipts received"
          icon={CheckCheck}
          tone="tone-purple"
          loading={loading}
        />

        <MetricCard
          title="Failed"
          value={failed}
          caption="Messages needing attention"
          icon={XCircle}
          tone="tone-red"
          loading={loading}
        />
      </section>

      {/* Performance and health */}
      <section className="smm-insights-grid">
        <article className="smm-panel smm-delivery-panel">
          <div className="smm-panel-heading">
            <div>
              <span className="smm-section-kicker">PERFORMANCE</span>
              <h2>Message delivery</h2>
              <p>Current message status distribution</p>
            </div>
            <div className="smm-heading-icon green">
              <Activity size={20} />
            </div>
          </div>

          <div className="smm-delivery-summary">
            <div>
              <span className="smm-delivery-number">
                {loading ? "—" : `${deliveryRate}%`}
              </span>
              <span className="smm-delivery-description">
                Delivery rate
              </span>
            </div>

            <div className="smm-delivery-total">
              <strong>{loading ? "—" : outboundTotal}</strong>
              <span>Outbound messages</span>
            </div>
          </div>

          <div className="smm-progress-track">
            <span
              className="smm-progress-fill"
              style={{ width: `${loading ? 0 : deliveryRate}%` }}
            />
          </div>

          <div className="smm-distribution-list">
            {statusDistribution.map((item) => (
              <div className="smm-distribution-item" key={item.name}>
                <div className="smm-distribution-label">
                  <span className={`smm-legend-dot ${item.color}`} />
                  <span>{item.name}</span>
                </div>

                <strong>{loading ? "—" : item.value}</strong>
              </div>
            ))}
          </div>

          <p className="smm-insight-note">
            Delivery rate is calculated using delivered messages divided by
            outbound messages.
          </p>
        </article>

        <article className="smm-panel smm-health-panel">
          <div className="smm-panel-heading">
            <div>
              <span className="smm-section-kicker">INTEGRATION</span>
              <h2>Webhook activity</h2>
              <p>Incoming events received from Meta</p>
            </div>
            <div className="smm-heading-icon orange">
              <Webhook size={20} />
            </div>
          </div>

          <div className="smm-webhook-stat">
            <div className="smm-webhook-icon">
              <Webhook size={21} />
            </div>
            <div>
              <strong>{summary?.webhookEvents?.total ?? events.length}</strong>
              <span>Total webhook events recorded</span>
            </div>
          </div>

          <div className="smm-webhook-status">
            <span className="smm-webhook-status-icon">
              <CheckCircle2 size={17} />
            </span>
            <div>
              <strong>Webhook endpoint</strong>
              <p>Event history is available from the backend.</p>
            </div>
          </div>

          <div className="smm-webhook-status">
            <span className="smm-webhook-status-icon warning">
              <Clock3 size={17} />
            </span>
            <div>
              <strong>Latest event</strong>
              <p>
                {events.length
                  ? formatDate(events[0]?.createdAt)
                  : "No events in the current response"}
              </p>
            </div>
          </div>

          <p className="smm-insight-note">
            This panel reports returned event records; it does not independently
            test Meta connectivity.
          </p>
        </article>
      </section>

      {/* Activity section */}
      <section className="smm-panel smm-activity-panel">
        <div className="smm-activity-header">
          <div>
            <span className="smm-section-kicker">MESSAGE CENTRE</span>
            <h2>Notification activity</h2>
            <p>Review outgoing messages and incoming customer messages.</p>
          </div>
        </div>

        <div className="smm-activity-toolbar">
          <div className="smm-tabs">
            <button
              type="button"
              className={activeTab === "messages" ? "active" : ""}
              onClick={() => setActiveTab("messages")}
            >
              <MessageCircle size={16} />
              Messages
              <span>{messages.length}</span>
            </button>

            <button
              type="button"
              className={activeTab === "events" ? "active" : ""}
              onClick={() => setActiveTab("events")}
            >
              <Webhook size={16} />
              Webhook events
              <span>{events.length}</span>
            </button>
          </div>

          {activeTab === "messages" && (
            <div className="smm-filters">
              <label className="smm-search-box">
                <Search size={16} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search phone, message ID..."
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                  >
                    ×
                  </button>
                )}
              </label>

              <label className="smm-select-box">
                <Filter size={15} />
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="">All statuses</option>
                  {STATUS_OPTIONS.map((item) => (
                    <option value={item} key={item}>
                      {item.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} />
              </label>

              <label className="smm-select-box">
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value)}
                >
                  <option value="">All directions</option>
                  <option value="OUTBOUND">Outbound</option>
                  <option value="INBOUND">Inbound</option>
                </select>
                <ChevronDown size={14} />
              </label>
            </div>
          )}
        </div>

        {activeTab === "messages" && (
          <div className="smm-table-wrap">
            <table className="smm-data-table">
              <thead>
                <tr>
                  <th>Message</th>
                  <th>Direction</th>
                  <th>Phone number</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Date & time</th>
                </tr>
              </thead>

              <tbody>
                {messages.map((message) => (
                  <tr key={message.id || message.waMessageId}>
                    <td>
                      <div className="smm-message-cell">
                        <span className="smm-message-avatar">
                          <MessageCircle size={16} />
                        </span>
                        <div>
                          <strong>
                            {message.templateName ||
                              message.text ||
                              message.messageType ||
                              "WhatsApp message"}
                          </strong>
                          <span>
                            {message.waMessageId
                              ? `${message.waMessageId.slice(0, 20)}…`
                              : message.orderId || "No message ID"}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className={`smm-direction ${
                        message.direction === "INBOUND"
                          ? "inbound"
                          : "outbound"
                      }`}>
                        {message.direction === "INBOUND" ? (
                          <ArrowDownLeft size={14} />
                        ) : (
                          <ArrowUpRight size={14} />
                        )}
                        {message.direction || "—"}
                      </span>
                    </td>

                    <td>
                      {message.fromPhone || message.toPhone || "—"}
                    </td>

                    <td>{message.messageType || "—"}</td>

                    <td><StatusBadge status={message.status} /></td>

                    <td className="smm-date-cell">
                      {formatDate(message.messageTimestamp || message.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {!loading && messages.length === 0 && (
              <EmptyState
                icon={MessageCircle}
                title="No messages found"
                description="Messages will appear here when WhatsApp activity is recorded. Try changing your filters."
              />
            )}

            {loading && (
              <div className="smm-table-loading">
                <span className="smm-spinner" />
                Loading messages...
              </div>
            )}
          </div>
        )}

        {activeTab === "events" && (
          <div className="smm-events-list">
            {events.map((event) => (
              <article className="smm-event-item" key={event.id}>
                <div className={`smm-event-icon ${
                  event.processingError ? "failed" : ""
                }`}>
                  {event.processingError
                    ? <AlertCircle size={18} />
                    : <Webhook size={18} />}
                </div>

                <div className="smm-event-content">
                  <div className="smm-event-title-row">
                    <strong>{event.eventType || "Unknown event"}</strong>
                    <span className={
                      event.processingError
                        ? "smm-event-error-label"
                        : "smm-event-ok-label"
                    }>
                      {event.processingError ? "Processing error" : "Recorded"}
                    </span>
                  </div>

                  <p>
                    Sender: {event.senderPhone || "—"}
                    {event.messageId ? ` · Message ID: ${event.messageId}` : ""}
                  </p>

                  {event.processingError && (
                    <div className="smm-event-error">
                      {event.processingError}
                    </div>
                  )}
                </div>

                <time>{formatDate(event.createdAt)}</time>
              </article>
            ))}

            {!loading && events.length === 0 && (
              <EmptyState
                icon={Webhook}
                title="No webhook events found"
                description="Webhook events will appear here when Meta sends activity to your configured endpoint."
              />
            )}

            {loading && (
              <div className="smm-table-loading">
                <span className="smm-spinner" />
                Loading webhook events...
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
