
import { ShoppingBag, ArrowRight } from "lucide-react";
import { products } from "../data/products";

export default function ProductSection({
  search,
  selectedCategory,
  onAdd,
}) {
  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(search.toLowerCase()) ||
      product.category.toLowerCase().includes(search.toLowerCase());

    const matchesCategory =
      !selectedCategory || product.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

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
            {filteredProducts.map((product) => (
              <article className="product-card" key={product.id}>
                <div className="product-image">
                  <img src={product.image} alt={product.name} />
                  <span className="product-tag">{product.tag}</span>
                </div>

                <div className="product-info">
                  <small>{product.category}</small>
                  <h3>{product.name}</h3>
                  <span className="product-quantity">{product.quantity}</span>

                  <div className="product-bottom">
                    <div className="product-price">
                      <strong>₹{product.price}</strong>
                      <del>₹{product.oldPrice}</del>
                    </div>
                    <button
                      className="add-button"
                      onClick={() => onAdd(product)}
                      aria-label={`Add ${product.name} to cart`}
                    >
                      <ShoppingBag size={17} />
                      Add
                    </button>
                  </div>
                </div>
              </article>
            ))}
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
