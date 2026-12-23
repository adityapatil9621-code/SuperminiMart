import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LayoutDashboard, Package, Boxes, FileSpreadsheet, Tag, Bell, ShoppingBag, Store, LogOut, ExternalLink } from "lucide-react";
import { useAuthStore } from "../store/authStore";
import "./admin.css";

const links = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/products", label: "Products", icon: Package },
  { to: "/admin/inventory", label: "Inventory", icon: Boxes },
  { to: "/admin/import", label: "Bulk import", icon: FileSpreadsheet },
  { to: "/admin/promotions", label: "Promotions", icon: Tag },
  { to: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { to: "/admin/notifications", label: "Notifications", icon: Bell },
];

export default function AdminLayout() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <div className="admin-brand"><span className="admin-brand-mark"><Store size={21}/></span><span><strong>Super Mini Mart</strong><small>STORE CONTROL</small></span></div>
      <div className="admin-nav-label">WORKSPACE</div>
      <nav className="admin-nav">{links.map(({to,label,icon:Icon,end}) => <NavLink key={to} to={to} end={end} className={({isActive}) => isActive ? "admin-nav-link active" : "admin-nav-link"}><Icon size={18}/><span>{label}</span></NavLink>)}</nav>
      <div className="admin-sidebar-bottom"><a href="/" className="admin-nav-link"><ExternalLink size={17}/> View storefront</a><button className="admin-nav-link admin-logout" onClick={handleLogout}><LogOut size={17}/> Sign out</button></div>
    </aside>
    <main className="admin-main">
      <header className="admin-topbar"><div><span className="admin-topbar-kicker">ADMINISTRATION</span><strong>Store management</strong></div><div className="admin-user"><span className="admin-avatar">{(user?.name || "A").slice(0,1).toUpperCase()}</span><span><b>{user?.name || "Administrator"}</b><small>Administrator</small></span></div></header>
      <div className="admin-content"><Outlet/></div>
    </main>
  </div>;
}
