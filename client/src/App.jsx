
import { useCallback, useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
} from "react-router-dom";

import Header from "./components/Header";
import Hero from "./components/Hero";
import CategorySection from "./components/CategorySection";
import ProductSection from "./components/ProductSection";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";

import LoginPage from "./pages/LoginPage";
import AdminUploadPage from "./pages/AdminUploadPage";
import ProfilePage from "./pages/ProfilePage";
import AddressesPage from "./pages/AddressesPage";
import CartPage from "./pages/CartPage";

import { useAuthStore } from "./store/authStore";
import api from "./lib/api";

function HomePage() {
  const [cartCount, setCartCount] = useState(0);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [cartMessage, setCartMessage] = useState("");

  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();

  const refreshCartCount = useCallback(async () => {
    if (!user) {
      setCartCount(0);
      return;
    }

    try {
      const response = await api.get("/cart");
      setCartCount(response.data.cart?.totalItems ?? 0);
    } catch (error) {
      console.error("Failed to load cart count:", error);
    }
  }, [user]);

  useEffect(() => {
    refreshCartCount();
  }, [refreshCartCount]);

  async function addToCart(variantId) {
    if (!user) {
      navigate("/login");
      return;
    }

    try {
      setCartMessage("");

      const response = await api.post("/cart/items", {
        variantId,
        quantity: 1,
      });

      setCartCount(response.data.cart?.totalItems ?? 0);
      setCartMessage(response.data.message || "Added to cart.");

      window.setTimeout(() => setCartMessage(""), 2500);
    } catch (error) {
      setCartMessage(
        error.response?.data?.message || "Could not add product to cart."
      );
    }
  }

  return (
    <>
      <Header cartCount={cartCount} onSearch={setSearch} />

      {cartMessage && (
        <div className="cart-toast" role="status">
          {cartMessage}
          <button
            onClick={() => setCartMessage("")}
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      )}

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

function AppRoutes() {
  const restoreSession = useAuthStore(
    (state) => state.restoreSession
  );

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<GuestRoute />} />

      <Route
        element={
          <ProtectedRoute allowedRoles={["CUSTOMER", "ADMIN"]} />
        }
      >
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/addresses" element={<AddressesPage />} />
        <Route path="/cart" element={<CartPage />} />
      </Route>

      <Route
        element={<ProtectedRoute allowedRoles={["ADMIN"]} />}
      >
        <Route path="/admin" element={<AdminUploadPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function GuestRoute() {
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);

  if (loading) {
    return (
      <div className="auth-loading">
        Checking your session...
      </div>
    );
  }

  if (user) {
    return (
      <Navigate
        to={user.role === "ADMIN" ? "/admin" : "/"}
        replace
      />
    );
  }

  return <LoginPage />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
