
import { ArrowUpRight } from "lucide-react";
import { categories } from "../data/products";

export default function CategorySection({ selectedCategory, onSelect }) {
  return (
    <section className="section container" id="categories">
      <div className="section-heading">
        <div>
          <span className="section-kicker">EXPLORE OUR STORE</span>
          <h2>Shop by category</h2>
          <p>Everything you need, thoughtfully organised.</p>
        </div>
        <a href="#products" className="view-link">
          View all products <ArrowUpRight size={17} />
        </a>
      </div>

      <div className="category-grid">
        {categories.map((category) => (
          <button
            key={category.id}
            className={`category-card ${
              selectedCategory === category.name ? "selected" : ""
            }`}
            onClick={() =>
              onSelect(
                selectedCategory === category.name ? "" : category.name
              )
            }
          >
            <span className="category-emoji">{category.icon}</span>
            <strong>{category.name}</strong>
            <small>{category.count}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
