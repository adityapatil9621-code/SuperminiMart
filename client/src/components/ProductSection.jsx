
import { useEffect, useMemo, useState } from "react";
import { ShoppingBag, ArrowRight } from "lucide-react";
import api from "../lib/api";

const FALLBACK_IMAGE =
  "https://placehold.co/600x400/f0f0e8/245c3c?text=Super+Mini+Mart";

export default function ProductSection({
  search,
  selectedCategory,
  onAdd,
}) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/products", {
          params: { page: 1, limit: 12 },
        });

        if (active) {
          setProducts(response.data.data ?? []);
        }
      } catch (err) {
        console.error("Failed to load products:", err);

        if (active) {
          setError(
            err.response?.data?.message || "Unable to load products."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProducts();

    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !searchText ||
        product.name?.toLowerCase().includes(searchText) ||
        product.brand?.toLowerCase().includes(searchText) ||
        product.category?.name?.toLowerCase().includes(searchText);

      const matchesCategory =
        !selectedCategory ||
        product.category?.name === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, selectedCategory]);

  if (loading) {
    return (
      <section className="section products-section" id="products">
        <div className="container">
          <p>Loading fresh products...</p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="section products-section" id="products">
        <div className="container">
          <div className="empty-state">
            <h3>Products could not be loaded</h3>
            <p>{error}</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="section products-section" id="products">
      <div className="container">
        <div className="section-heading">
          <div>
            <span className="section-kicker">HANDPICKED FOR YOU</span>
            <h2>Everyday favourites</h2>
            <p>Good quality essentials for your everyday needs.</p>
          </div>

          <span className="product-count">
            {filteredProducts.length} products
          </span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="empty-state">
            <span>🔎</span>
            <h3>No products found</h3>
            <p>Try another search or choose a different category.</p>
          </div>
        ) : (
          <div className="product-grid">
            {filteredProducts.map((product) => {
              const variant = product.variants?.[0];
              const image =
                product.images?.[0]?.imageUrl || FALLBACK_IMAGE;

              return (
                <article className="product-card" key={product.id}>
                  <div className="product-image">
                    <img src={image} alt={product.name} />
                    {product.isFeatured && (
                      <span className="product-tag">Featured</span>
                    )}
                  </div>

                  <div className="product-info">
                    <small>{product.category?.name ?? "Groceries"}</small>
                    <h3>{product.name}</h3>
                    <span className="product-quantity">
                      {variant?.name ?? "Unavailable"}
                    </span>

                    <div className="product-bottom">
                      <div className="product-price">
                        <strong>
                          {variant
                            ? `₹${(variant.pricePaise / 100).toFixed(2)}`
                            : "Unavailable"}
                        </strong>

                        {variant &&
                          variant.mrpPaise > variant.pricePaise && (
                            <del>
                              ₹{(variant.mrpPaise / 100).toFixed(2)}
                            </del>
                          )}
                      </div>

                      <button
                        className="add-button"
                        disabled={!variant}
                        onClick={() => onAdd(variant.id)}
                        aria-label={`Add ${product.name} to cart`}
                      >
                        <ShoppingBag size={17} />
                        Add
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="products-bottom">
          <a href="#categories" className="outline-button">
            Explore all categories <ArrowRight size={17} />
          </a>
        </div>
      </div>
    </section>
  );
}
