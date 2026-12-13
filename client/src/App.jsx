
import { useState } from "react";
import Header from "./components/Header";
import Hero from "./components/Hero";
import CategorySection from "./components/CategorySection";
import ProductSection from "./components/ProductSection";
import Footer from "./components/Footer";

export default function App() {
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  function addToCart(product) {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);

      if (existing) {
        return current.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...current, { ...product, quantity: 1 }];
    });
  }

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  return (
    <>
      <Header cartCount={cartCount} onSearch={setSearch} />
      <main>
        <Hero />
        <CategorySection
          selectedCategory={selectedCategory}
          onSelect={setSelectedCategory}
        />
        <ProductSection
          search={search}
          selectedCategory={selectedCategory}
          onAdd={addToCart}
        />
      </main>
      <Footer />
    </>
  );
}
