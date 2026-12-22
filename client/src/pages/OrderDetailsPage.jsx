
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Package,
  Truck,
  Store,
  MapPin,
  CreditCard,
  ShoppingBag,
  XCircle,
  RefreshCw,
} from "lucide-react";

import api from "../lib/api";
import Header from "../components/Header";
import "./OrderDetailsPage.css";

const money = (paise = 0) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(paise / 100);

const formatDate = (date) =>
  new Date(date).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

const statusLabels = {
  PENDING: "Order pending",
  CONFIRMED: "Order confirmed",
  PREPARING: "Preparing your order",
  OUT_FOR_DELIVERY: "Out for delivery",
  READY_FOR_PICKUP: "Ready for pickup",
  DELIVERED: "Delivered",
  PICKED_UP: "Picked up",
  CANCELLED: "Cancelled",
};

const deliverySteps = [
  "CONFIRMED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

const pickupSteps = [
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "PICKED_UP",
];

function getStatusSteps(order) {
  return order.fulfillmentType === "PICKUP"
    ? pickupSteps
    : deliverySteps;
}

function getStatusIcon(status) {
  if (status === "CONFIRMED") return CheckCircle2;
  if (status === "PREPARING") return Package;

  if (
    status === "OUT_FOR_DELIVERY" ||
    status === "DELIVERED"
  ) {
    return Truck;
  }

  if (
    status === "READY_FOR_PICKUP" ||
    status === "PICKED_UP"
  ) {
    return Store;
  }

  return Clock3;
}

function formatAddress(order) {
  const address = order.addressSnapshot || order.address;

  if (!address) return null;

  return [
    address.fullName,
    address.phone,
    address.addressLine1,
    address.addressLine2,
    address.landmark,
    address.city,
    address.state,
    address.pincode,
  ].filter(Boolean);
}

export default function OrderDetailsPage() {
  const { orderId } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOrder = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(`/checkout/${orderId}`);

      setOrder(response.data.order);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load this order. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  if (loading) {
    return (
      <>
        <Header cartCount={0} />
        <main className="order-details-page">
          <div className="order-details-container order-loading">
            <RefreshCw className="order-loading-icon" size={24} />
            <p>Loading order details...</p>
          </div>
        </main>
      </>
    );
  }

  if (error || !order) {
    return (
      <>
        <Header cartCount={0} />
        <main className="order-details-page">
          <div className="order-details-container">
            <Link to="/profile" className="order-back-link">
              <ArrowLeft size={17} />
              Back to My Orders
            </Link>

            <div className="order-error-card">
              <XCircle size={42} />
              <h2>Unable to load order</h2>
              <p>{error || "Order not found."}</p>

              <button onClick={loadOrder} type="button">
                Try again
              </button>
            </div>
          </div>
        </main>
      </>
    );
  }

  const currentStatus = order.status;
  const isCancelled = currentStatus === "CANCELLED";
  const steps = getStatusSteps(order);
  const currentStepIndex = steps.indexOf(currentStatus);
  const addressLines = formatAddress(order);

  const history = [...(order.statusHistory || [])].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  );

  return (
    <>
      <Header cartCount={0} />

      <main className="order-details-page">
        <div className="order-details-container">

          <Link to="/profile" className="order-back-link">
            <ArrowLeft size={17} />
            Back to My Orders
          </Link>

          {/* Order heading */}

          <section className="order-details-header">
            <div>
              <span className="order-details-eyebrow">
                ORDER DETAILS
              </span>

              <h1>{order.orderNumber}</h1>

              <p>
                Placed on {formatDate(order.createdAt)}
              </p>
            </div>

            <span
              className={`order-details-status ${
                isCancelled ? "cancelled" : currentStatus.toLowerCase()
              }`}
            >
              {statusLabels[currentStatus] || currentStatus}
            </span>
          </section>

          {/* Tracking timeline */}

          <section className="order-details-card">
            <div className="order-section-heading">
              <div>
                <h2>Order tracking</h2>
                <p>Follow the progress of your order.</p>
              </div>
            </div>

            {isCancelled ? (
              <div className="order-cancelled-message">
                <XCircle size={25} />
                <div>
                  <strong>Order cancelled</strong>
                  <p>This order is no longer being processed.</p>
                </div>
              </div>
            ) : (
              <div className="order-timeline">
                {steps.map((status, index) => {
                  const Icon = getStatusIcon(status);
                  const isCompleted =
                    currentStepIndex >= index && currentStepIndex !== -1;
                  const isCurrent = currentStatus === status;

                  const historyEntry = history.find(
                    (entry) => entry.status === status
                  );

                  return (
                    <div
                      className={`order-timeline-step ${
                        isCompleted ? "completed" : ""
                      } ${isCurrent ? "current" : ""}`}
                      key={status}
                    >
                      <div className="order-timeline-marker">
                        <Icon size={19} />
                      </div>

                      {index !== steps.length - 1 && (
                        <div className="order-timeline-line" />
                      )}

                      <div className="order-timeline-content">
                        <strong>
                          {statusLabels[status]}
                        </strong>

                        {historyEntry ? (
                          <span>
                            {formatDate(historyEntry.createdAt)}
                          </span>
                        ) : isCurrent ? (
                          <span>Current order status</span>
                        ) : (
                          <span>Awaiting update</span>
                        )}

                        {historyEntry?.note && (
                          <p>{historyEntry.note}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Ordered products */}

          <section className="order-details-card">
            <div className="order-section-heading">
              <div>
                <h2>Items ordered</h2>
                <p>
                  {order.items?.length || 0} different products
                </p>
              </div>
            </div>

            <div className="order-detail-items">
              {order.items?.map((item) => (
                <div className="order-detail-item" key={item.id}>
                  <div className="order-detail-product-icon">
                    <ShoppingBag size={21} />
                  </div>

                  <div className="order-detail-product-info">
                    <strong>{item.productName}</strong>
                    <span>
                      {item.variantName} · SKU: {item.sku}
                    </span>
                    <span>
                      {money(item.unitPricePaise)} × {item.quantity}
                    </span>
                  </div>

                  <strong className="order-detail-item-total">
                    {money(item.totalPaise)}
                  </strong>
                </div>
              ))}
            </div>
          </section>

          {/* Fulfilment information */}

          <section className="order-details-card">
            <div className="order-section-heading">
              <div>
                <h2>
                  {order.fulfillmentType === "PICKUP"
                    ? "Pickup information"
                    : "Delivery information"}
                </h2>
                <p>
                  {order.fulfillmentType === "PICKUP"
                    ? "Your selected fulfilment method."
                    : "Where your order will be delivered."}
                </p>
              </div>
            </div>

            <div className="order-fulfilment-info">
              <div className="order-info-icon">
                {order.fulfillmentType === "PICKUP" ? (
                  <Store size={22} />
                ) : (
                  <MapPin size={22} />
                )}
              </div>

              <div>
                <strong>
                  {order.fulfillmentType === "PICKUP"
                    ? "Store pickup"
                    : "Home delivery"}
                </strong>

                {order.fulfillmentType === "PICKUP" ? (
                  <p>
                    Please wait until your order is marked ready
                    for pickup before collecting it.
                  </p>
                ) : addressLines ? (
                  <p>{addressLines.join(", ")}</p>
                ) : (
                  <p>Delivery address information is unavailable.</p>
                )}
              </div>
            </div>
          </section>

          {/* Payment and summary */}

          <section className="order-details-card">
            <div className="order-section-heading">
              <div>
                <h2>Payment and order summary</h2>
                <p>Breakdown of your order amount.</p>
              </div>
            </div>

            <div className="order-payment-info">
              <div className="order-info-icon">
                <CreditCard size={22} />
              </div>

              <div>
                <strong>
                  {order.paymentMethod === "COD"
                    ? "Cash on Delivery"
                    : "UPI"}
                </strong>

                <span>
                  Payment status:{" "}
                  <b>{order.paymentStatus?.replaceAll("_", " ")}</b>
                </span>
              </div>
            </div>

            <div className="order-price-breakdown">
              <div>
                <span>Subtotal</span>
                <strong>{money(order.subtotalPaise)}</strong>
              </div>

              <div>
                <span>Discount</span>
                <strong>
                  -{money(order.discountPaise)}
                </strong>
              </div>

              <div>
                <span>Delivery fee</span>
                <strong>
                  {order.deliveryFeePaise === 0
                    ? "FREE"
                    : money(order.deliveryFeePaise)}
                </strong>
              </div>

              <div className="order-grand-total">
                <span>Total amount</span>
                <strong>{money(order.totalPaise)}</strong>
              </div>
            </div>
          </section>

          {/* Additional notes */}

          {order.notes && (
            <section className="order-details-card">
              <h2>Order notes</h2>
              <p className="order-notes">{order.notes}</p>
            </section>
          )}

          <div className="order-details-footer">
            <Link to="/profile">
              View all your orders
            </Link>

            <Link to="/">
              Continue shopping
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
