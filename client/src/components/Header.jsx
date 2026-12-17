
import { useState } from "react";
import {
  ShoppingBag,
  Search,
  MapPin,
  Menu,
  X,
  UserRound,
} from "lucide-react";

import { Link } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

export default function Header({ cartCount, onSearch }) {
  const [menuOpen, setMenuOpen] = useState(false);

  // Get the logged-in user from Zustand
  const user = useAuthStore((state) => state.user);

  return (
    <header className="site-header">
      <div className="top-strip">
        <span>Fresh groceries, delivered with care.</span>
        <span>Local store · Home delivery & pickup</span>
      </div>

      <div className="header-main container">
        <Link to="/" className="brand">
          <span className="brand-mark">S</span>
          <span>
            <strong>Super Mini Mart</strong>
            <small>EVERYDAY FRESHNESS</small>
          </span>
        </Link>

        <div className="location">
          <MapPin size={17} />
          <span>
            <small>Delivering to</small>
            <strong>Select your location</strong>
          </span>
        </div>

        <label className="search-box">
          <Search size={19} />
          <input
            type="search"
            placeholder="Search fruits, vegetables, groceries..."
            onChange={(event) => onSearch(event.target.value)}
          />
          <kbd>⌘ K</kbd>
        </label>

        <div className="header-actions">
          <Link
            to={user?.role === "ADMIN" ? "/admin" : "/login"}
            className="icon-button"
            aria-label={user ? "Admin dashboard" : "Login"}
            title={user ? "Admin dashboard" : "Login"}
          >
            <UserRound size={21} />
          </Link>

          <button className="cart-button">
            <ShoppingBag size={19} />
            <span>Cart</span>
            <b>{cartCount}</b>
          </button>

          <button
            className="mobile-menu"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      <nav className={`nav-bar ${menuOpen ? "nav-open" : ""}`}>
        <div className="container nav-inner">
          <a href="#categories">Shop by category</a>
          <a href="#products">Popular products</a>
          <a href="#benefits">Why Super Mini Mart</a>
          <a href="#footer">Contact</a>
        </div>
      </nav>
    </header>
  );
}
