import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  MapPin,
  Store,
  Truck,
  CreditCard,
  CheckCircle2,
  ShoppingBag,
} from "lucide-react";

import api from "../lib/api";
import Header from "../components/Header";
import "./CheckoutPage.css";

const money = (paise) => `₹${(paise / 100).toFixed(2)}`;

export default function CheckoutPage() {
  const navigate = useNavigate();
  const idempotencyKey = useRef(null);

  const [cart, setCart] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [fulfillmentType, setFulfillmentType] = useState("DELIVERY");
  const [addressId, setAddressId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);

  // Current configured store delivery fee is ₹30.
  // The backend remains authoritative when creating the order.
  const deliveryFeePaise = fulfillmentType === "DELIVERY" ? 3000 : 0;
  const subtotalPaise = cart?.subtotalPaise ?? 0;
  const totalPaise = subtotalPaise + deliveryFeePaise;

  useEffect(() => {
    async function loadCheckout() {
      try {
        setLoading(true);
        setError("");

        const [cartResponse, addressResponse] = await Promise.all([
          api.get("/cart"),
          api.get("/addresses"),
        ]);

        const currentCart = cartResponse.data.cart;
        const savedAddresses = addressResponse.data.addresses ?? [];

        setCart(currentCart);
        setAddresses(savedAddresses);

        const defaultAddress = savedAddresses.find(
          (address) => address.isDefault
        );

        setAddressId(defaultAddress?.id ?? savedAddresses[0]?.id ?? "");
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Unable to load checkout information."
        );
      } finally {
        setLoading(false);
      }
    }

    loadCheckout();
  }, []);

  async function placeOrder() {
    setError("");

    if (!cart?.items?.length) {
      setError("Your cart is empty.");
      return;
    }

    if (!cart.minimumOrderMet) {
      setError("Your cart does not meet the minimum order value of ₹299.");
      return;
    }

    if (cart.hasUnavailableItems) {
      setError("Please remove unavailable products before checkout.");
      return;
    }

    if (fulfillmentType === "DELIVERY" && !addressId) {
      setError("Please select a delivery address.");
      return;
    }

    if (!idempotencyKey.current) {
      idempotencyKey.current = crypto.randomUUID();
    }

    try {
      setPlacingOrder(true);

      const response = await api.post(
        "/checkout",
        {
          fulfillmentType,
          ...(fulfillmentType === "DELIVERY" ? { addressId } : {}),
          paymentMethod,
          notes: notes.trim() || undefined,
        },
        {
          headers: {
            "Idempotency-Key": idempotencyKey.current,
          },
        }
      );

      setOrder(response.data.order);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to place your order. Please try again."
      );
    } finally {
      setPlacingOrder(false);
    }
  }

  if (loading) {
    return (
      <>
        <Header cartCount={cart?.totalItems ?? 0} />
        <main className="checkout-page">
          <div className="checkout-container checkout-loading">
            Loading checkout...
          </div>
        </main>
      </>
    );
  }

  if (order) {
    return (
      <>
        <Header cartCount={0} />

        <main className="checkout-page">
          <section className="checkout-success">
            <div className="checkout-success-icon">
              <CheckCircle2 size={42} />
            </div>

            <span className="checkout-kicker">ORDER CONFIRMED</span>
            <h1>Thank you for your order!</h1>
            <p>Your order has been successfully created.</p>

            <div className="checkout-order-number">
              <span>Order number</span>
              <strong>{order.orderNumber}</strong>
            </div>

            <div className="checkout-success-details">
              <div>
                <span>Order total</span>
                <strong>{money(order.totalPaise)}</strong>
              </div>
              <div>
                <span>Fulfilment</span>
                <strong>
                  {order.fulfillmentType === "PICKUP"
                    ? "Store pickup"
                    : "Home delivery"}
                </strong>
              </div>
              <div>
                <span>Payment</span>
                <strong>
                  {order.paymentMethod === "COD"
                    ? "Cash on Delivery"
                    : "UPI — payment pending"}
                </strong>
              </div>
            </div>

            {order.paymentMethod === "UPI" && (
              <p className="checkout-payment-notice">
                Your order is pending payment. Online payment will be available
                after payment gateway integration.
              </p>
            )}

            <Link to="/" className="checkout-primary-button">
              Continue shopping
            </Link>
          </section>
        </main>
      </>
    );
  }

  return (
    <>
      <Header cartCount={cart?.totalItems ?? 0} />

      <main className="checkout-page">
        <div className="checkout-container">
          <Link to="/cart" className="checkout-back">
            <ArrowLeft size={17} />
            Back to cart
          </Link>

          <div className="checkout-heading">
            <span className="checkout-kicker">SECURE CHECKOUT</span>
            <h1>Complete your order</h1>
            <p>Choose how you would like to receive your groceries.</p>
          </div>

          {error && (
            <div className="checkout-error" role="alert">
              {error}
            </div>
          )}

          {!cart?.items?.length ? (
            <section className="checkout-empty">
              <ShoppingBag size={38} />
              <h2>Your cart is empty</h2>
              <Link to="/" className="checkout-primary-button">
                Start shopping
              </Link>
            </section>
          ) : (
            <div className="checkout-layout">
              <div className="checkout-main">
                <section className="checkout-section">
                  <div className="checkout-section-heading">
                    <span className="checkout-step">01</span>
                    <div>
                      <h2>Fulfilment method</h2>
                      <p>How would you like to receive your order?</p>
                    </div>
                  </div>

                  <div className="checkout-choice-grid">
                    <button
                      type="button"
                      className={`checkout-choice ${
                        fulfillmentType === "DELIVERY" ? "selected" : ""
                      }`}
                      onClick={() => setFulfillmentType("DELIVERY")}
                    >
                      <Truck size={23} />
                      <strong>Home delivery</strong>
                      <span>Delivered to your address</span>
                      <small>₹30 delivery fee</small>
                    </button>

                    <button
                      type="button"
                      className={`checkout-choice ${
                        fulfillmentType === "PICKUP" ? "selected" : ""
                      }`}
                      onClick={() => setFulfillmentType("PICKUP")}
                    >
                      <Store size={23} />
                      <strong>Store pickup</strong>
                      <span>Collect from our store</span>
                      <small>Free</small>
                    </button>
                  </div>
                </section>

                {fulfillmentType === "DELIVERY" && (
                  <section className="checkout-section">
                    <div className="checkout-section-heading">
                      <span className="checkout-step">02</span>
                      <div>
                        <h2>Delivery address</h2>
                        <p>Select where your order should be delivered.</p>
                      </div>
                    </div>

                    {addresses.length === 0 ? (
                      <div className="checkout-no-address">
                        <MapPin size={22} />
                        <p>You haven't saved a delivery address yet.</p>
                        <Link to="/addresses">Add an address</Link>
                      </div>
                    ) : (
                      <div className="checkout-address-list">
                        {addresses.map((address) => (
                          <button
                            type="button"
                            key={address.id}
                            className={`checkout-address ${
                              addressId === address.id ? "selected" : ""
                            }`}
                            onClick={() => setAddressId(address.id)}
                          >
                            <span className="checkout-address-radio">
                              {addressId === address.id ? "●" : ""}
                            </span>

                            <span className="checkout-address-content">
                              <strong>
                                {address.label || "Saved address"}
                                {address.isDefault && (
                                  <small>DEFAULT</small>
                                )}
                              </strong>
                              <span>{address.fullName}</span>
                              <span>
                                {address.addressLine1}
                                {address.addressLine2
                                  ? `, ${address.addressLine2}`
                                  : ""}
                              </span>
                              <span>
                                {address.city}, {address.state} -{" "}
                                {address.pincode}
                              </span>
                              <span>{address.phone}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    <Link to="/addresses" className="checkout-manage-address">
                      Manage addresses
                    </Link>
                  </section>
                )}

                <section className="checkout-section">
                  <div className="checkout-section-heading">
                    <span className="checkout-step">
                      {fulfillmentType === "PICKUP" ? "02" : "03"}
                    </span>
                    <div>
                      <h2>Payment method</h2>
                      <p>Select your preferred payment option.</p>
                    </div>
                  </div>

                  <div className="checkout-payment-options">
                    <button
                      type="button"
                      className={`checkout-payment-option ${
                        paymentMethod === "COD" ? "selected" : ""
                      }`}
                      onClick={() => setPaymentMethod("COD")}
                    >
                      <ShoppingBag size={21} />
                      <span>
                        <strong>Cash on Delivery</strong>
                        <small>Pay when you receive your order.</small>
                      </span>
                      <span className="checkout-radio">
                        {paymentMethod === "COD" ? "●" : ""}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`checkout-payment-option ${
                        paymentMethod === "UPI" ? "selected" : ""
                      }`}
                      onClick={() => setPaymentMethod("UPI")}
                    >
                      <CreditCard size={21} />
                      <span>
                        <strong>UPI</strong>
                        <small>Online payment — gateway integration pending.</small>
                      </span>
                      <span className="checkout-radio">
                        {paymentMethod === "UPI" ? "●" : ""}
                      </span>
                    </button>
                  </div>
                </section>

                <section className="checkout-section">
                  <div className="checkout-section-heading">
                    <span className="checkout-step">
                      {fulfillmentType === "PICKUP" ? "03" : "04"}
                    </span>
                    <div>
                      <h2>Order notes</h2>
                      <p>Optional instructions for your order.</p>
                    </div>
                  </div>

                  <textarea
                    className="checkout-notes"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    maxLength={500}
                    placeholder="Add any special instructions (optional)"
                  />
                </section>
              </div>

              <aside className="checkout-summary">
                <h2>Order summary</h2>

                <div className="checkout-summary-items">
                  {cart.items.map((item) => (
                    <div className="checkout-summary-item" key={item.id}>
                      <div>
                        <strong>{item.name}</strong>
                        <span>
                          {item.variantName} × {item.quantity}
                        </span>
                      </div>
                      <strong>{money(item.lineTotalPaise)}</strong>
                    </div>
                  ))}
                </div>

                <div className="checkout-summary-row">
                  <span>Subtotal</span>
                  <strong>{money(subtotalPaise)}</strong>
                </div>

                <div className="checkout-summary-row">
                  <span>Delivery fee</span>
                  <strong>
                    {deliveryFeePaise === 0
                      ? "FREE"
                      : money(deliveryFeePaise)}
                  </strong>
                </div>

                <div className="checkout-summary-total">
                  <span>Total</span>
                  <strong>{money(totalPaise)}</strong>
                </div>

                <button
                  type="button"
                  className="checkout-primary-button checkout-place-order"
                  disabled={
                    placingOrder ||
                    !cart.minimumOrderMet ||
                    cart.hasUnavailableItems ||
                    (fulfillmentType === "DELIVERY" &&
                      (!addresses.length || !addressId))
                  }
                  onClick={placeOrder}
                >
                  {placingOrder ? "Placing order..." : "Place order"}
                </button>

                <p className="checkout-secure-note">
                  Your order total is verified securely by our server.
                </p>
              </aside>
            </div>
          )}
        </div>
      </main>
    </>
  );
}