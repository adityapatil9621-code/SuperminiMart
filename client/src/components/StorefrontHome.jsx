
import { useEffect, useRef, useState } from "react";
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

const EXCLUDED_CATEGORY_TERMS = ["fruit", "vegetable", "veggies", "produce"];

function isExcludedCategory(category) {
  const name = String(category?.name || "").toLowerCase();
  const slug = String(category?.slug || "").toLowerCase();
  return EXCLUDED_CATEGORY_TERMS.some((term) => name.includes(term) || slug.includes(term));
}

function availableStock(variant) {
  return Math.max(
    0,
    Number(variant?.availableQty || 0)
  );
}

const CATEGORY_IMAGES = [
    { match: ["dairy", "egg", "milk"], image: "https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=240&q=85", alt: "Milk and dairy products" },
  { match: ["bakery", "bread"], image: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=240&q=85", alt: "Fresh bakery bread" },
  { match: ["snack"], image: "https://images.unsplash.com/photo-1621939514649-280e2aa6f0e7?auto=format&fit=crop&w=240&q=85", alt: "Assorted snacks" },
  { match: ["beverage", "drink", "juice"], image: "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=240&q=85", alt: "Refreshing beverages" },
  { match: ["rice", "grain"], image: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=240&q=85", alt: "Rice and grains" },
  { match: ["staple", "pulse", "lentil"], image: "https://images.unsplash.com/photo-1515543904379-3d757afe72e4?auto=format&fit=crop&w=240&q=85", alt: "Everyday pantry staples" },
  { match: ["personal", "care", "hygiene"], image: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=240&q=85", alt: "Personal care essentials" },
];

function getCategoryImage(categoryName) {
  const normalized = String(categoryName || "").toLowerCase();
  return CATEGORY_IMAGES.find((entry) =>
    entry.match.some((keyword) => normalized.includes(keyword))
  ) || {
    image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=240&q=85",
    alt: `${categoryName || "Grocery"} category`,
  };
}

function ProductCard({ product, cartItems, onAdd, onUpdateQuantity }) {
  const variants = product.variants || [];
  const [selectedVariantId, setSelectedVariantId] = useState(() => {
    const firstAvailable = variants.find((item) => availableStock(item) > 0);
    return (firstAvailable || variants[0])?.id || "";
  });
  const variant =
    variants.find((item) => item.id === selectedVariantId) || variants[0];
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
          ((variant.mrpPaise - variant.pricePaise) / variant.mrpPaise) * 100
        )
      : 0;

  return (
    <article className="bm-product-card">
      <div className="bm-product-photo">
        {discount > 0 && (
          <span
            className="bm-product-discount"
            aria-label={`${discount} percent off`}
          >
            <strong>SAVE {discount}%</strong>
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

        {variants.length > 1 ? (
          <select
            className="bm-product-variant-select"
            value={variant?.id || ""}
            onChange={(event) => setSelectedVariantId(event.target.value)}
            aria-label={`Choose size for ${product.name}`}
          >
            {variants.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name || item.unit}
              </option>
            ))}
          </select>
        ) : (
          <p className="bm-product-unit">
            {variant?.name || variant?.unit || "Everyday essential"}
          </p>
        )}

        <div className="bm-product-buy-row">
          <div className="bm-product-prices">
            <strong>
              {variant ? money(variant.pricePaise) : "Unavailable"}
            </strong>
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
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [showFloatingCart, setShowFloatingCart] = useState(cartCount > 0);
  const [isFloatingCartClosing, setIsFloatingCartClosing] = useState(false);
  const closeCartTimer = useRef(null);
  const productRequestVersion = useRef(0);

  useEffect(() => {
    if (cartCount > 0) {
      setShowFloatingCart(true);
      if (!closeCartTimer.current) setIsFloatingCartClosing(false);
      return undefined;
    }

    if (!showFloatingCart || closeCartTimer.current) return undefined;

    setIsFloatingCartClosing(true);
    const closeTimer = window.setTimeout(() => {
      setShowFloatingCart(false);
      setIsFloatingCartClosing(false);
      closeCartTimer.current = null;
    }, 460);

    return () => window.clearTimeout(closeTimer);
  }, [cartCount, showFloatingCart]);

  function handleProductQuantityUpdate(item, quantity) {
    if (quantity > 0 || cartCount !== 1) {
      onUpdateQuantity(item, quantity);
      return;
    }

    if (closeCartTimer.current) window.clearTimeout(closeCartTimer.current);
    setShowFloatingCart(true);
    setIsFloatingCartClosing(true);

    closeCartTimer.current = window.setTimeout(() => {
      closeCartTimer.current = null;
      setShowFloatingCart(false);
      setIsFloatingCartClosing(false);
      onUpdateQuantity(item, quantity);
    }, 460);
  }

  const selectedCategorySlug =
    categories.find((category) => category.id === selectedCategory)?.slug || "";

  useEffect(() => {
    let active = true;

    async function loadCategories() {
      try {
        const response = await api.get("/categories");
        if (active) setCategories(extractList(response).filter((category) => !isExcludedCategory(category)));
      } catch (error) {
        if (!active) return;
        console.error("Category loading failed:", error);
        setLoadError(
          error.response?.data?.message ||
            "Couldn't load grocery categories."
        );
      }
    }

    loadCategories();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const requestVersion = ++productRequestVersion.current;
    const timer = window.setTimeout(async () => {
      setLoadingMore(false);
      setLoading(true);
      setLoadError("");

      try {
        const response = await api.get("/products", {
          params: {
            page: 1,
            limit: 24,
            search: search.trim() || undefined,
            category: selectedCategorySlug || undefined,
            sort: "newest",
          },
          signal: controller.signal,
        });

        if (requestVersion !== productRequestVersion.current) return;
        setProducts(extractList(response).filter((product) => !isExcludedCategory(product.category)));
        setPage(1);
        setHasNextPage(Boolean(response.data?.pagination?.hasNextPage));
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Store loading failed:", error);
        setLoadError(
          error.response?.data?.message ||
            "Couldn't load products. Please try again."
        );
      } finally {
        if (
          !controller.signal.aborted &&
          requestVersion === productRequestVersion.current
        ) {
          setLoading(false);
        }
      }
    }, search.trim() ? 250 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [search, selectedCategorySlug]);

  async function loadMoreProducts() {
    if (loadingMore || loading || !hasNextPage) return;

    const nextPage = page + 1;
    const requestVersion = productRequestVersion.current;
    setLoadingMore(true);
    setLoadError("");

    try {
      const response = await api.get("/products", {
        params: {
          page: nextPage,
          limit: 24,
          search: search.trim() || undefined,
          category: selectedCategorySlug || undefined,
          sort: "newest",
        },
      });

      if (requestVersion !== productRequestVersion.current) return;
      setProducts((current) => [
        ...current,
        ...extractList(response).filter((product) => !isExcludedCategory(product.category)),
      ]);
      setPage(nextPage);
      setHasNextPage(Boolean(response.data?.pagination?.hasNextPage));
    } catch (error) {
      setLoadError(
        error.response?.data?.message ||
          "Couldn't load more products. Please try again."
      );
    } finally {
      setLoadingMore(false);
    }
  }

  const filteredProducts = products;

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

        <div className="bm-header-search">
          <Search size={19} />
          <input
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search groceries, brands and essentials"
            aria-label="Search groceries"
          />
          {search && (
            <button type="button" onClick={() => onSearch("")} aria-label="Clear search">
              <X size={17} />
            </button>
          )}
        </div>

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
              EVERYDAY
              <br />
              <span>ESSENTIALS.</span>
              <br />
              BETTER
              <br />
              VALUE.
            </h1>

            <p>
              Stock up on the things you love.
              From dairy and bakery to snacks, beverages and pantry staples — shop the things your home needs, all in one place.
            </p>

            <a href="#bm-shop" className="bm-hero-cta">
              START SHOPPING <ArrowUpRight size={18} />
            </a>

            <div className="bm-hero-footnote">
              <span>GOOD FINDS.</span>
              <span>GOOD PRICES.</span>
              <span>GOOD DAY.</span>
            </div>
          </div>

          <div className="bm-hero-visual">
            <img
              src="/images/smm-indian-brands-hero.png"
              alt="Indian grocery favourites including Amul, Britannia, Parle, Maggi, Horlicks and Tata Salt"
            />

            <div className="bm-hero-stamp">
              <span>GOOD</span>
              <strong>VALUE</strong>
              <span>DAILY!</span>
            </div>

            <div className="bm-hero-caption">
              <span>TRUSTED INDIAN BRANDS. EVERYDAY VALUE.</span>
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
              <span className="bm-category-art">
                <img
                  src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=240&q=85"
                  alt=""
                  loading="lazy"
                />
              </span>
              <span className="bm-category-name">ALL PRODUCTS</span>
            </button>

            {categories.map((category) => {
              const visual = getCategoryImage(category.name);
              return (
                <button
                  type="button"
                  key={category.id}
                  className={
                    selectedCategory === category.id ? "active" : ""
                  }
                  onClick={() => onSelectCategory(category.id)}
                >
                  <span className="bm-category-art">
                    <img src={visual.image} alt={visual.alt} loading="lazy" />
                  </span>
                  <span className="bm-category-name">{category.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="bm-deal-band" id="bm-deals">
          <div className="bm-deal-copy">
            <span className="bm-deal-eyebrow">
              <i aria-hidden="true" /> THE EVERYDAY VALUE EDIT
            </span>
            <h2>
              MORE IN
              <br />
              YOUR BAG.
              <br />
              <em>LESS ON YOUR BILL.</em>
            </h2>
            <p>
              Stock up on trusted household essentials, tasty snacks and pantry favourites at everyday value.
            </p>
            <a href="#bm-shop" className="bm-deal-cta">
              EXPLORE THE COLLECTION <ArrowRight size={18} />
            </a>
            <div className="bm-deal-proof">
              <span><b>01</b> DAILY ESSENTIALS</span>
              <span><b>02</b> SMART VALUE</span>
            </div>
          </div>

          <div className="bm-deal-gallery" aria-label="Everyday grocery essentials">
            <div className="bm-deal-gallery-main">
              <img
                src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=88"
                alt="A selection of everyday grocery and pantry essentials"
                loading="lazy"
              />
            </div>
            <div className="bm-deal-gallery-card bm-deal-gallery-card-top">
              <img
                src="https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=520&q=85"
                alt="Everyday bakery and packaged grocery essentials"
                loading="lazy"
              />
              <span>BAKERY FAVOURITES</span>
            </div>
            <div className="bm-deal-gallery-card bm-deal-gallery-card-bottom">
              <img
                src="https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=520&q=85"
                alt="Rice and pantry staples"
                loading="lazy"
              />
              <span>PANTRY FAVOURITES</span>
            </div>
            <div className="bm-deal-gallery-sticker">
              <strong>GOOD</strong>
              <span>FOOD</span>
              <b>GOOD VALUE</b>
            </div>
            <span className="bm-deal-gallery-caption">SMART SHOPPING STARTS HERE</span>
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
                  onUpdateQuantity={handleProductQuantityUpdate}
                />
              ))}
            </div>
          )}

          {!loading && hasNextPage && (
            <div className="bm-load-more-wrap">
              <button
                type="button"
                className="bm-load-more"
                onClick={loadMoreProducts}
                disabled={loadingMore}
              >
                {loadingMore ? "LOADING MORE..." : "LOAD MORE PRODUCTS"}
                <ArrowRight size={16} />
              </button>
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

      {showFloatingCart && (
        <Link
          to="/cart"
          className={`bm-floating-cart${isFloatingCartClosing ? " is-closing" : ""}`}
          aria-label={`View cart with ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
          aria-hidden={isFloatingCartClosing}
          tabIndex={isFloatingCartClosing ? -1 : undefined}
        >
          <span className="bm-floating-cart-stack" aria-hidden="true">
            {cartItems
              .filter((item) => item.image)
              .slice(0, 3)
              .map((item, index) => (
                <span className="bm-floating-cart-thumb" key={item.id} style={{ "--stack-index": index }}>
                  <img src={item.image} alt="" />
                </span>
              ))}
            <b className="bm-floating-cart-count">{cartCount > 99 ? "99+" : cartCount}</b>
          </span>
          <span className="bm-floating-cart-copy">
            <strong>View your bag</strong>
            <small>{cartCount} {cartCount === 1 ? "item" : "items"}</small>
          </span>
          <ArrowRight size={18} className="bm-floating-cart-arrow" />
        </Link>
      )}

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
