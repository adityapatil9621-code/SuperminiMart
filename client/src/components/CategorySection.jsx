
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import api from "../lib/api";

const categoryIcons = {
  "Fruits & Vegetables": "🥦",
  "Dairy & Bakery": "🥛",
  Snacks: "🍿",
  Beverages: "🧃",
  Staples: "🌾",
  "Personal Care": "🧴",
};

export default function CategorySection({ selectedCategory, onSelect }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadCategories() {
      try {
        const response = await api.get("/categories");

        if (active) {
          setCategories(response.data.data ?? []);
        }
      } catch (error) {
        console.error("Failed to load categories:", error);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadCategories();

    return () => {
      active = false;
    };
  }, []);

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

      {loading ? (
        <p>Loading categories...</p>
      ) : categories.length === 0 ? (
        <p>Categories are currently unavailable.</p>
      ) : (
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
              <span className="category-emoji">
                {categoryIcons[category.name] ?? "🛒"}
              </span>
              <strong>{category.name}</strong>
              <small>Explore products</small>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
