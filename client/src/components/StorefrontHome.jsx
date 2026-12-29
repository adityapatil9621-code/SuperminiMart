
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Search,
  ShoppingBag,
  UserRound,
  Plus,
  Minus,
  X,
  Menu,
  Truck,
  Tag,
  ChevronRight,
} from "lucide-react";

import api from "../lib/api";
import { useAuthStore } from "../store/authStore";
import "./StorefrontHome.css";

const money = (paise) =>
  `₹${(Number(paise || 0) / 100).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

function extractList(response) {
  const body = response?.data;

  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.products)) return body.products;
  if (Array.isArray(body?.categories)) return body.categories;

  return [];
}

function availableStock(variant) {
  return Math.max(
    0,
    Number(variant?.stockOnHand || 0) -
      Number(variant?.reservedQty || 0)
  );
}

function ProductCard({ product, cartItems, onAdd, onUpdateQuantity }) {
  const variant = product.variants?.find((item) => item.isActive);
  const image = product.images?.[0]?.imageUrl;

  const cartItem = cartItems.find(
    (item) => item.variantId === variant?.id
  );

  const quantity = cartItem?.quantity || 0;
  const available = variant ? availableStock(variant) : 0;
  const soldOut = !variant || available <= 0;

  const discount =
    variant?.mrpPaise > variant?.pricePaise
      ? Math.round(
          ((variant.mrpPaise - variant.pricePaise) /
            variant.mrpPaise) *
            100
        )
      : 0;

  return (
    <article className="bm-product-card">
      <div className="bm-product-photo">
        {discount > 0 && (
          <span className="bm-product-discount">
            SAVE {discount}%
          </span>
        )}

        {product.isFeatured && (
          <span className="bm-product-featured">POPULAR</span>
        )}

        {image ? (
          <img src={image} alt={product.name} loading="lazy" />
        ) : (
          <div className="bm-product-placeholder">
            <ShoppingBag size={34} />
          </div>
        )}
      </div>

      <div className="bm-product-details">
        <span className="bm-product-category">
          {product.category?.name || "GROCERY"}
        </span>

        <h3>{product.name}</h3>

        <p className="bm-product-unit">
          {variant?.name || variant?.unit || "Everyday essential"}
        </p>

        <div className="bm-product-buy-row">
          <div className="bm-product-prices">
            <strong>{money(variant?.pricePaise)}</strong>
            {variant?.mrpPaise > variant?.pricePaise && (
              <del>{money(variant.mrpPaise)}</del>
            )}
          </div>

          {quantity > 0 ? (
            <div className="bm-quantity">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() =>
                  onUpdateQuantity(cartItem, quantity - 1)
                }
              >
                <Minus size={14} />
              </button>
              <span>{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={quantity >= available}
                onClick={() =>
                  onUpdateQuantity(cartItem, quantity + 1)
                }
              >
                <Plus size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="bm-add-button"
              disabled={soldOut}
              onClick={() => onAdd(variant.id)}
            >
              {soldOut ? "SOLD OUT" : "ADD"}
              {!soldOut && <Plus size={14} />}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function StorefrontHome({
  cartCount = 0,
  cartItems = [],
  onAdd,
  onUpdateQuantity,
  search = "",
  onSearch,
  selectedCategory = "",
  onSelectCategory,
}) {
  const user = useAuthStore((state) => state.user);

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadStore() {
      setLoading(true);
      setLoadError("");

      try {
        const [categoryResponse, productResponse] =
          await Promise.all([
            api.get("/categories"),
            api.get("/products", {
              params: { page: 1, limit: 40 },
            }),
          ]);

        if (!active) return;

        setCategories(extractList(categoryResponse));
        setProducts(extractList(productResponse));
      } catch (error) {
        if (!active) return;

        console.error("Store loading failed:", error);
        setLoadError(
          error.response?.data?.message ||
            "Couldn't load products. Please try again."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadStore();

    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !term ||
        product.name?.toLowerCase().includes(term) ||
        product.brand?.toLowerCase().includes(term) ||
        product.category?.name?.toLowerCase().includes(term);

      const matchesCategory =
        !selectedCategory ||
        product.categoryId === selectedCategory ||
        product.category?.id === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, selectedCategory]);

  const featuredProducts = filteredProducts.filter(
    (product) => product.isFeatured
  );

  function clearFilters() {
    onSearch("");
    onSelectCategory("");
  }

  return (
    <div className="bm-store">
      <div className="bm-top-strip">
        <span>SUPER MINI MART</span>
        <span>YOUR LOCAL STORE. YOUR EVERYDAY SAVINGS.</span>
        <span>DELIVERY AVAILABLE IN SELECTED AREAS</span>
      </div>

      <header className="bm-header">
        <Link to="/" className="bm-logo">
          <span className="bm-logo-icon">SM</span>
          <span className="bm-logo-text">
            SUPER
            <strong>MINI MART</strong>
          </span>
        </Link>

        <nav className="bm-main-nav">
          <a href="#bm-shop">Shop all</a>
          <a href="#bm-categories">Categories</a>
          <a href="#bm-deals">Offers</a>
        </nav>

        <div className="bm-header-actions">
          <button
            type="button"
            className="bm-search-trigger"
            onClick={() =>
              setMobileSearchOpen((value) => !value)
            }
            aria-label="Open search"
          >
            <Search size={19} />
          </button>

          <Link
            to={user ? "/profile" : "/login"}
            className="bm-account"
          >
            <UserRound size={19} />
            <span>{user ? "My account" : "Sign in"}</span>
          </Link>

          <Link to="/cart" className="bm-cart">
            <ShoppingBag size={19} />
            <span>MY BAG</span>
            <b>{cartCount}</b>
          </Link>

          <button
            type="button"
            className="bm-menu-trigger"
            aria-label="Toggle navigation"
            onClick={() =>
              setMobileMenuOpen((value) => !value)
            }
          >
            {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <nav className="bm-mobile-nav">
          <a href="#bm-shop" onClick={() => setMobileMenuOpen(false)}>
            Shop all
          </a>
          <a
            href="#bm-categories"
            onClick={() => setMobileMenuOpen(false)}
          >
            Categories
          </a>
          <a
            href="#bm-deals"
            onClick={() => setMobileMenuOpen(false)}
          >
            Offers
          </a>
        </nav>
      )}

      {mobileSearchOpen && (
        <div className="bm-mobile-search">
          <Search size={18} />
          <input
            autoFocus
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search groceries..."
          />
          <button
            type="button"
            aria-label="Close search"
            onClick={() => setMobileSearchOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
      )}

      <main>
        <section className="bm-hero">
          <div className="bm-hero-copy">
            <div className="bm-hero-kicker">
              <span /> YOUR EVERYDAY GROCERY DESTINATION
            </div>

            <h1>
              BIG ON
              <br />
              <span>FRESH.</span>
              <br />
              BIG ON
              <br />
              SAVINGS.
            </h1>

            <p>
              Stock up on the things you love.
              Everyday essentials, great value and
              convenient shopping — all in one place.
            </p>

            <a href="#bm-shop" className="bm-hero-cta">
              START SHOPPING <ArrowUpRight size={18} />
            </a>

            <div className="bm-hero-footnote">
              <span>GOOD FOOD.</span>
              <span>GOOD PRICES.</span>
              <span>GOOD DAY.</span>
            </div>
          </div>

          <div className="bm-hero-visual">
            <img
              src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1400&q=85"
              alt="Fresh groceries and vegetables"
            />

            <div className="bm-hero-stamp">
              <span>FRESH</span>
              <strong>EVERY</strong>
              <span>DAY!</span>
            </div>

            <div className="bm-hero-caption">
              <span>THE GOOD STUFF STARTS HERE.</span>
              <ArrowUpRight size={19} />
            </div>
          </div>
        </section>

        <section className="bm-service-bar">
          <div>
            <Truck size={19} />
            <span>LOCAL DELIVERY</span>
          </div>
          <div>
            <Tag size={19} />
            <span>EVERYDAY VALUE</span>
          </div>
          <div>
            <ShoppingBag size={19} />
            <span>EASY SHOPPING</span>
          </div>
        </section>

        <section className="bm-category-section" id="bm-categories">
          <div className="bm-heading-row">
            <div>
              <span className="bm-section-label">FIND YOUR FAVOURITES</span>
              <h2>
                SHOP BY <span>CATEGORY.</span>
              </h2>
            </div>
            <span className="bm-section-number">01 / CATEGORIES</span>
          </div>

          <div className="bm-category-tabs">
            <button
              type="button"
              className={!selectedCategory ? "active" : ""}
              onClick={() => onSelectCategory("")}
            >
              ALL PRODUCTS
            </button>

            {categories.map((category) => (
              <button
                type="button"
                key={category.id}
                className={
                  selectedCategory === category.id ? "active" : ""
                }
                onClick={() => onSelectCategory(category.id)}
              >
                {category.name}
              </button>
            ))}
          </div>
        </section>

        <section className="bm-deal-band" id="bm-deals">
          <div className="bm-deal-copy">
            <span>THE EVERYDAY VALUE EDIT</span>
            <h2>
              MORE IN
              <br />
              YOUR BAG.
              <br />
              <em>LESS ON YOUR BILL.</em>
            </h2>
            <p>
              Explore the range and find your everyday favourites.
            </p>
            <a href="#bm-shop">
              FIND YOUR DEALS <ArrowRight size={17} />
            </a>
          </div>

          <div className="bm-deal-image">
            <img
              src="https://images.unsplash.com/photo-1604719312566-8912e9c8a213?auto=format&fit=crop&w=1000&q=85"
              alt="Grocery store shelves"
              loading="lazy"
            />
            <span>SMART SHOPPING STARTS HERE</span>
          </div>
        </section>

        <section className="bm-products-section" id="bm-shop">
          <div className="bm-heading-row bm-products-heading">
            <div>
              <span className="bm-section-label">
                {search || selectedCategory
                  ? "YOUR SEARCH"
                  : "PICKED FOR YOUR SHOPPING LIST"}
              </span>

              <h2>
                {search
                  ? `RESULTS FOR "${search}".`
                  : selectedCategory
                    ? `${
                        categories.find(
                          (category) => category.id === selectedCategory
                        )?.name || "YOUR PICKS"
                      }.`
                    : "THE GOOD STUFF."}
              </h2>
            </div>

            <div className="bm-products-search">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) => onSearch(event.target.value)}
                placeholder="Search products"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => onSearch("")}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          {search || selectedCategory ? (
            <button
              type="button"
              className="bm-clear-filter"
              onClick={clearFilters}
            >
              CLEAR FILTERS
            </button>
          ) : null}

          {!loading &&
            !search &&
            !selectedCategory &&
            featuredProducts.length > 0 && (
              <div className="bm-featured-label">
                <span>★</span> CUSTOMER FAVOURITES
              </div>
            )}

          {loading ? (
            <div className="bm-state">
              <span className="bm-spinner" />
              <p>Getting your groceries ready...</p>
            </div>
          ) : loadError ? (
            <div className="bm-state">
              <p>{loadError}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
              >
                TRY AGAIN
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bm-state">
              <p>No products found.</p>
              <button type="button" onClick={clearFilters}>
                SHOW ALL PRODUCTS
              </button>
            </div>
          ) : (
            <div className="bm-product-grid">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  cartItems={cartItems}
                  onAdd={onAdd}
                  onUpdateQuantity={onUpdateQuantity}
                />
              ))}
            </div>
          )}

          <div className="bm-shop-more">
            <span>GOOD THINGS FOR EVERY HOME.</span>
            <a href="#bm-categories">
              EXPLORE CATEGORIES <ChevronRight size={17} />
            </a>
          </div>
        </section>

        <section className="bm-last-call">
          <div>
            <span>YOUR NEIGHBOURHOOD STORE</span>
            <h2>
              EVERYDAY SHOPPING.
              <br />
              <em>DONE BETTER.</em>
            </h2>
          </div>
          <a href="#bm-shop">
            SHOP NOW <ArrowUpRight size={20} />
          </a>
        </section>
      </main>

      <footer className="bm-footer">
        <Link to="/" className="bm-footer-logo">
          SUPER MINI MART<span>.</span>
        </Link>

        <p>Everyday essentials. Everyday value.</p>

        <div className="bm-footer-links">
          <Link to="/profile">MY ACCOUNT</Link>
          <Link to="/cart">MY BAG</Link>
        </div>

        <small>© {new Date().getFullYear()} SUPER MINI MART</small>
      </footer>
    </div>
  );
}
