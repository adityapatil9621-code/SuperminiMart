
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getAdminOrders,
  updateAdminOrderStatus,
} from "../services/adminApi";

const money = (paise) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format((paise || 0) / 100);

const statusLabel = (status) => status?.replaceAll("_", " ") || "UNKNOWN";

const transitions = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["OUT_FOR_DELIVERY", "READY_FOR_PICKUP", "CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  READY_FOR_PICKUP: ["PICKED_UP"],
  DELIVERED: [],
  PICKED_UP: [],
  CANCELLED: [],
};

function getNextStatuses(order) {
  let next = transitions[order.status] || [];

  if (order.fulfillmentType === "DELIVERY") {
    next = next.filter((s) => s !== "READY_FOR_PICKUP" && s !== "PICKED_UP");
  } else if (order.fulfillmentType === "PICKUP") {
    next = next.filter((s) => s !== "OUT_FOR_DELIVERY" && s !== "DELIVERED");
  }

  if (order.paymentMethod === "UPI" && order.paymentStatus !== "PAID") {
    next = next.filter((s) => s === "CANCELLED");
  }

  return next;
}

function statusClass(status) {
  if (status === "CANCELLED") return "order-status-cancelled";
  if (["DELIVERED", "PICKED_UP"].includes(status)) return "order-status-complete";
  if (["OUT_FOR_DELIVERY", "READY_FOR_PICKUP"].includes(status)) return "order-status-progress";
  return "order-status-pending";
}

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [fulfillmentFilter, setFulfillmentFilter] = useState("ALL");
  const [note, setNote] = useState("");
  const [paymentCollected, setPaymentCollected] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadOrders = useCallback(async () => {
    try {
      setError("");
      const response = await getAdminOrders();
      setOrders(response.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const selectedOrder = orders.find((o) => o.id === selectedId) || null;

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();

    return orders.filter((order) => {
      const customer = [
        order.user?.name,
        order.user?.phone,
        order.orderNumber,
      ].filter(Boolean).join(" ").toLowerCase();

      const matchesSearch = !term || customer.includes(term);
      const matchesStatus =
        statusFilter === "ALL" || order.status === statusFilter;
      const matchesFulfillment =
        fulfillmentFilter === "ALL" ||
        order.fulfillmentType === fulfillmentFilter;

      return matchesSearch && matchesStatus && matchesFulfillment;
    });
  }, [orders, search, statusFilter, fulfillmentFilter]);

  const requiresCashConfirmation = (order, nextStatus) =>
    order.paymentMethod === "COD" &&
    ["DELIVERED", "PICKED_UP"].includes(nextStatus) &&
    order.paymentStatus !== "PAID";

  async function handleStatusUpdate(nextStatus) {
    if (!selectedOrder || busy) return;

    const isCancellation = nextStatus === "CANCELLED";
    const requiresCollection = requiresCashConfirmation(
      selectedOrder,
      nextStatus
    );

    if (isCancellation && !window.confirm(
      `Cancel order ${selectedOrder.orderNumber}? Any active stock reservation will be released.`
    )) return;

    if (requiresCollection && !paymentCollected) {
      setActionError("Confirm that cash has actually been collected before completing this order.");
      return;
    }

    if (!window.confirm(
      `Change ${selectedOrder.orderNumber} to ${statusLabel(nextStatus)}?`
    )) return;

    try {
      setBusy(true);
      setActionError("");

      await updateAdminOrderStatus(selectedOrder.id, {
        status: nextStatus,
        note: note.trim(),
        paymentCollected,
      });

      setNote("");
      setPaymentCollected(false);
      await loadOrders();
      setSelectedId(selectedOrder.id);
    } catch (err) {
      setActionError(
        err.response?.data?.message || "Could not update order status."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">FULFILMENT</span>
          <h1>Orders</h1>
          <p>Review incoming orders, payment state and fulfilment method.</p>
        </div>
      </div>

      {error && <p className="admin-error">{error}</p>}

      <div className="admin-panel-card" style={{ marginBottom: 20, padding: 18 }}>
        <div style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          alignItems: "center",
        }}>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order number, customer or phone"
            aria-label="Search orders"
            style={{
              flex: "1 1 260px",
              minWidth: 200,
              padding: "12px 14px",
              border: "1px solid #dce5df",
              borderRadius: 10,
              font: "inherit",
            }}
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by order status"
            style={filterStyle}
          >
            <option value="ALL">All statuses</option>
            {Object.keys(transitions).map((status) => (
              <option key={status} value={status}>{statusLabel(status)}</option>
            ))}
          </select>

          <select
            value={fulfillmentFilter}
            onChange={(e) => setFulfillmentFilter(e.target.value)}
            aria-label="Filter by fulfilment"
            style={filterStyle}
          >
            <option value="ALL">All fulfilment</option>
            <option value="DELIVERY">Delivery</option>
            <option value="PICKUP">Pickup</option>
          </select>

          <button
            type="button"
            onClick={loadOrders}
            disabled={loading || busy}
            style={secondaryButtonStyle}
          >
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="admin-loading">Loading orders…</div>
      ) : (
        <div className="admin-panel-card admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ORDER</th>
                <th>CUSTOMER</th>
                <th>FULFILMENT</th>
                <th>PAYMENT</th>
                <th>TOTAL</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <b>{order.orderNumber}</b>
                  </td>
                  <td>
                    {order.user?.name || order.user?.phone || "Customer"}
                  </td>
                  <td>{order.fulfillmentType}</td>
                  <td>
                    {order.paymentMethod} · {order.paymentStatus}
                  </td>
                  <td>{money(order.totalPaise)}</td>
                  <td>
                    <span className={`admin-pill ${statusClass(order.status)}`}>
                      {statusLabel(order.status)}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(
                          selectedId === order.id ? null : order.id
                        );
                        setActionError("");
                        setNote("");
                        setPaymentCollected(false);
                      }}
                      style={secondaryButtonStyle}
                    >
                      {selectedId === order.id ? "Close" : "Manage"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!filteredOrders.length && (
            <p className="admin-empty">No matching orders found.</p>
          )}
        </div>
      )}

      {selectedOrder && (
        <section
          className="admin-panel-card"
          style={{ marginTop: 22, padding: 24 }}
        >
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 16,
            flexWrap: "wrap",
          }}>
            <div>
              <span className="admin-eyebrow">ORDER MANAGEMENT</span>
              <h2 style={{ margin: "8px 0" }}>
                {selectedOrder.orderNumber}
              </h2>
              <p style={{ margin: 0, color: "#718078" }}>
                {selectedOrder.user?.name || "Customer"} ·{" "}
                {selectedOrder.user?.phone || "No phone available"}
              </p>
            </div>
            <span className={`admin-pill ${statusClass(selectedOrder.status)}`}>
              {statusLabel(selectedOrder.status)}
            </span>
          </div>

          <hr style={dividerStyle} />

          <div style={detailGridStyle}>
            <Detail label="Fulfilment" value={selectedOrder.fulfillmentType} />
            <Detail label="Payment method" value={selectedOrder.paymentMethod} />
            <Detail label="Payment status" value={selectedOrder.paymentStatus} />
            <Detail label="Order total" value={money(selectedOrder.totalPaise)} />
          </div>

          {selectedOrder.addressSnapshot && (
            <div style={{ marginTop: 20 }}>
              <h3 style={sectionHeadingStyle}>Delivery address</h3>
              <p style={{ color: "#64736b", lineHeight: 1.6 }}>
                {formatAddress(selectedOrder.addressSnapshot)}
              </p>
            </div>
          )}

          <div style={{ marginTop: 20 }}>
            <h3 style={sectionHeadingStyle}>Items</h3>
            {selectedOrder.items?.length ? (
              <div style={{ overflowX: "auto" }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>PRODUCT</th>
                      <th>SKU</th>
                      <th>QUANTITY</th>
                      <th>UNIT PRICE</th>
                      <th>SUBTOTAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <b>{item.productName}</b>
                          {item.variantName ? ` · ${item.variantName}` : ""}
                        </td>
                        <td>{item.sku || "—"}</td>
                        <td>{item.quantity}</td>
                        <td>{money(item.unitPricePaise)}</td>
                        <td>{money(item.totalPaise)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ color: "#718078" }}>
                No item details were returned for this order.
              </p>
            )}
          </div>

          <hr style={dividerStyle} />

          <div>
            <h3 style={sectionHeadingStyle}>Update order status</h3>
            <p style={{ color: "#718078", fontSize: 14 }}>
              Only valid next steps for this order are shown.
            </p>

            {actionError && (
              <p className="admin-error" role="alert">{actionError}</p>
            )}

            {getNextStatuses(selectedOrder).length ? (
              <>
                <label style={labelStyle} htmlFor="order-note">
                  Admin note (optional)
                </label>
                <textarea
                  id="order-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value.slice(0, 300))}
                  rows={3}
                  placeholder="Add an internal order update..."
                  style={textareaStyle}
                />

                {getNextStatuses(selectedOrder).some((s) =>
                  requiresCashConfirmation(selectedOrder, s)
                ) && (
                  <label style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    margin: "16px 0",
                    fontSize: 14,
                  }}>
                    <input
                      type="checkbox"
                      checked={paymentCollected}
                      onChange={(e) => setPaymentCollected(e.target.checked)}
                    />
                    I confirm that the COD amount has been collected in cash.
                  </label>
                )}

                <div style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  marginTop: 16,
                }}>
                  {getNextStatuses(selectedOrder).map((nextStatus) => (
                    <button
                      key={nextStatus}
                      type="button"
                      disabled={
                        busy ||
                        (requiresCashConfirmation(selectedOrder, nextStatus) &&
                          !paymentCollected)
                      }
                      onClick={() => handleStatusUpdate(nextStatus)}
                      style={nextStatus === "CANCELLED"
                        ? dangerButtonStyle
                        : primaryButtonStyle}
                    >
                      {busy ? "Updating…" : `Mark ${statusLabel(nextStatus)}`}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p style={{ color: "#718078" }}>
                This order has no further status transitions available.
              </p>
            )}
          </div>

          <hr style={dividerStyle} />

          <div>
            <h3 style={sectionHeadingStyle}>Order timeline</h3>
            {selectedOrder.statusHistory?.length ? (
              <div style={{ display: "grid", gap: 14 }}>
                {selectedOrder.statusHistory.map((entry) => (
                  <div
                    key={entry.id}
                    style={{
                      borderLeft: "3px solid #dce9df",
                      paddingLeft: 14,
                    }}
                  >
                    <b>{statusLabel(entry.status)}</b>
                    {entry.note && (
                      <p style={{ margin: "4px 0", color: "#718078" }}>
                        {entry.note}
                      </p>
                    )}
                    <small style={{ color: "#89958e" }}>
                      {new Date(entry.createdAt).toLocaleString("en-IN")}
                    </small>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: "#718078" }}>
                No status history is available.
              </p>
            )}
          </div>
        </section>
      )}
    </>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <small style={{ color: "#829087" }}>{label}</small>
      <div style={{ fontWeight: 600, marginTop: 5 }}>{value || "—"}</div>
    </div>
  );
}

function formatAddress(address) {
  if (typeof address === "string") return address;

  if (address && typeof address === "object") {
    return [
      address.fullName,
      address.phone,
      address.addressLine1,
      address.addressLine2,
      address.landmark,
      address.city,
      address.state,
      address.pincode,
    ].filter(Boolean).join(", ");
  }

  return "Address unavailable";
}

const filterStyle = {
  padding: "12px 14px",
  border: "1px solid #dce5df",
  borderRadius: 10,
  background: "#fff",
  font: "inherit",
};

const secondaryButtonStyle = {
  padding: "10px 14px",
  border: "1px solid #dce5df",
  borderRadius: 9,
  background: "#fff",
  color: "#263c32",
  cursor: "pointer",
  fontWeight: 600,
};

const primaryButtonStyle = {
  ...secondaryButtonStyle,
  background: "#eaf4ed",
  borderColor: "#d5e8da",
  color: "#286344",
};

const dangerButtonStyle = {
  ...secondaryButtonStyle,
  background: "#fff1ef",
  borderColor: "#f2d2cc",
  color: "#a43c2d",
};

const labelStyle = {
  display: "block",
  fontSize: 13,
  fontWeight: 600,
  marginBottom: 7,
};

const textareaStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: 12,
  border: "1px solid #dce5df",
  borderRadius: 9,
  font: "inherit",
  resize: "vertical",
};

const dividerStyle = {
  border: 0,
  borderTop: "1px solid #e8eee9",
  margin: "22px 0",
};

const detailGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
  gap: 18,
};

const sectionHeadingStyle = {
  margin: "0 0 12px",
  fontSize: 16,
};
