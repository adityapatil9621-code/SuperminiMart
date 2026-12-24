import { useCallback, useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
} from "react-router-dom";
import OrderDetailsPage from "./pages/OrderDetailsPage";
import Header from "./components/Header";
import Hero from "./components/Hero";
import CategorySection from "./components/CategorySection";
import ProductSection from "./components/ProductSection";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import ImportProductsPage from "./admin/pages/ImportProductsPage";
import LoginPage from "./pages/LoginPage";
import AdminLayout from "./admin/Adminlayout";
import DashboardPage from "./admin/pages/DashboardPage";
import ProductsPage from "./admin/pages/ProductsPage";
import OrdersPage from "./admin/pages/OrdersPage";
import AddProductPage from "./admin/pages/AddProductPage";
import InventoryPage from "./admin/pages/InventoryPage";
import ProfilePage from "./pages/ProfilePage";
import AddressesPage from "./pages/AddressesPage";
import CartPage from "./pages/CartPage";
import CheckoutPage from "./pages/CheckoutPage";
import { useAuthStore } from "./store/authStore";
import api from "./lib/api";
import ProductImagesPage from "./admin/pages/ProductImagesPage";

function HomePage() {
  const [cartItems, setCartItems] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [cartMessage, setCartMessage] = useState("");

  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCartItems([]);
      return;
    }

    try {
      const response = await api.get("/cart");
      setCartItems(response.data.cart?.items ?? []);
    } catch (error) {
      console.error("Failed to load cart:", error);
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const cartCount = cartItems.reduce(
    (total, item) => total + item.quantity,
    0
  );

  function showCartMessage(message) {
    setCartMessage(message);
    window.setTimeout(() => setCartMessage(""), 2500);
  }

  async function addToCart(variantId) {
    if (!user) {
      navigate("/login");
      return;
    }

    try {
      const response = await api.post("/cart/items", {
        variantId,
        quantity: 1,
      });

      setCartItems(response.data.cart?.items ?? []);
      showCartMessage(response.data.message || "Added to cart.");
    } catch (error) {
      showCartMessage(
        error.response?.data?.message || "Could not add product to cart."
      );
    }
  }

  async function updateCartQuantity(item, quantity) {
    try {
      const response =
        quantity <= 0
          ? await api.delete(`/cart/items/${item.id}`)
          : await api.patch(`/cart/items/${item.id}`, { quantity });

      setCartItems(response.data.cart?.items ?? []);
    } catch (error) {
      showCartMessage(
        error.response?.data?.message || "Could not update cart quantity."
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
          cartItems={cartItems}
          onAdd={addToCart}
          onUpdateQuantity={updateCartQuantity}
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
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/orders/:orderId" element={<OrderDetailsPage />} />
      </Route>

      <Route
        element={<ProtectedRoute allowedRoles={["ADMIN"]} />}
      >
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="products/:productId/images"element={<ProductImagesPage />}/>
          <Route path="promotions" element={<AdminSection title="Promotions" detail="Promotion rules, schedules and coupons are the next implementation stage." />} />
          <Route path="notifications" element={<AdminSection title="Notifications" detail="Low-stock email delivery and notification history are not wired yet." />} />
          <Route path="products/new" element={<AddProductPage />} />
          <Route path="import" element={<ImportProductsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function AdminSection({ title, detail }) { return <div className="admin-page-heading"><div><span className="admin-eyebrow">ADMIN WORKSPACE</span><h1>{title}</h1><p>{detail}</p></div></div>; }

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
