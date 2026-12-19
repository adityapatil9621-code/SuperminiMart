
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import api from "../lib/api";
import Header from "../components/Header";
import "./CartPage.css";

const money = (paise) => `₹${(paise / 100).toFixed(2)}`;

export default function CartPage() {
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyItem, setBusyItem] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function loadCart() {
    try {
      setError("");
      const response = await api.get("/cart");
      setCart(response.data.cart);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load your cart."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCart();
  }, []);

  async function updateQuantity(item, quantity) {
    if (quantity < 1 || quantity > 99) return;

    try {
      setBusyItem(item.id);
      setError("");

      const response = await api.patch(`/cart/items/${item.id}`, {
        quantity,
      });

      setCart(response.data.cart);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update quantity."
      );
    } finally {
      setBusyItem(null);
    }
  }

  async function removeItem(itemId) {
    try {
      setBusyItem(itemId);
      setError("");

      const response = await api.delete(`/cart/items/${itemId}`);
      setCart(response.data.cart);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to remove this item."
      );
    } finally {
      setBusyItem(null);
    }
  }

  async function clearCart() {
    try {
      setBusyItem("all");
      setError("");

      const response = await api.delete("/cart");
      setCart(response.data.cart);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to clear your cart."
      );
    } finally {
      setBusyItem(null);
    }
  }

  const cartCount = cart?.totalItems ?? 0;

  return (
    <>
      <Header cartCount={cartCount} />

      <main className="cart-page">
        <div className="container">
          <Link to="/" className="cart-back">
            <ArrowLeft size={17} /> Continue shopping
          </Link>

          <div className="cart-heading">
            <div>
              <span className="section-kicker">YOUR SHOPPING</span>
              <h1>Shopping cart</h1>
              <p>
                {cartCount} {cartCount === 1 ? "item" : "items"} in your cart
              </p>
            </div>

            {cart?.items?.length > 0 && (
              <button
                className="cart-clear"
                onClick={clearCart}
                disabled={busyItem !== null}
              >
                Clear cart
              </button>
            )}
          </div>

          {error && <div className="cart-error">{error}</div>}

          {loading ? (
            <div className="cart-empty">Loading your cart...</div>
          ) : !cart?.items?.length ? (
            <div className="cart-empty">
              <ShoppingBag size={42} />
              <h2>Your cart is empty</h2>
              <p>Add some everyday essentials to get started.</p>
              <Link to="/" className="primary-button">
                Start shopping
              </Link>
            </div>
          ) : (
            <div className="cart-layout">
              <section className="cart-items">
                {cart.items.map((item) => (
                  <article className="cart-item" key={item.id}>
                    <img
                      className="cart-item-image"
                      src={
                        item.image ||
                        "https://placehold.co/160x160/f0f0e8/245c3c?text=Product"
                      }
                      alt={item.name}
                    />

                    <div className="cart-item-details">
                      <span>{item.brand || "Super Mini Mart"}</span>
                      <h3>{item.name}</h3>
                      <p>{item.variantName} · {item.unit}</p>

                      {!item.isAvailable && (
                        <p className="cart-unavailable">
                          This item is currently unavailable or has
                          insufficient stock.
                        </p>
                      )}

                      <strong>{money(item.pricePaise)}</strong>

                      <div className="cart-quantity">
                        <button
                          aria-label="Decrease quantity"
                          disabled={
                            busyItem !== null || item.quantity <= 1
                          }
                          onClick={() =>
                            updateQuantity(item, item.quantity - 1)
                          }
                        >
                          <Minus size={14} />
                        </button>

                        <span>{item.quantity}</span>

                        <button
                          aria-label="Increase quantity"
                          disabled={
                            busyItem !== null ||
                            item.quantity >= item.availableQty
                          }
                          onClick={() =>
                            updateQuantity(item, item.quantity + 1)
                          }
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="cart-item-end">
                      <strong>{money(item.lineTotalPaise)}</strong>
                      <button
                        className="cart-remove"
                        disabled={busyItem !== null}
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </article>
                ))}
              </section>

              <aside className="cart-summary">
                <h2>Order summary</h2>

                <div>
                  <span>Subtotal</span>
                  <strong>{money(cart.subtotalPaise)}</strong>
                </div>

                <div>
                  <span>Delivery fee</span>
                  <span>Calculated at checkout</span>
                </div>

                <div className="cart-summary-total">
                  <span>Subtotal</span>
                  <strong>{money(cart.subtotalPaise)}</strong>
                </div>

                {!cart.minimumOrderMet && (
                  <p className="cart-minimum">
                    Add {money(cart.remainingForMinimumOrderPaise)} more
                    to reach the ₹299 minimum order.
                  </p>
                )}

                {cart.hasUnavailableItems && (
                  <p className="cart-unavailable">
                    Remove unavailable items or adjust their quantities
                    before checkout.
                  </p>
                )}

                <button
                  className="cart-checkout-button"
                  disabled={
                    !cart.minimumOrderMet ||
                    cart.hasUnavailableItems
                  }
                  onClick={() => {
                    navigate("/checkout");
                  }}
                >
                  Proceed to checkout
                </button>

                <p className="cart-summary-note">
                  Secure checkout · UPI and Cash on Delivery
                </p>
              </aside>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
