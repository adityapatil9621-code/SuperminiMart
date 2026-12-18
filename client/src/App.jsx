
import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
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

import { useAuthStore } from "./store/authStore";

function HomePage() {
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

  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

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
      </Route>

      <Route
        element={<ProtectedRoute allowedRoles={["ADMIN"]} />}
      >
        <Route path="/admin" element={<AdminUploadPage />} />
      </Route>

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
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
