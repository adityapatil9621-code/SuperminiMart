
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Image, Package } from "lucide-react";

import {
  getAdminProducts,
  setAdminProductStatus,
} from "../services/adminApi";

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  async function loadProducts() {
    setLoading(true);
    setError("");

    try {
      const response = await getAdminProducts();
      setProducts(response.data || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Could not load products."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  async function toggleStatus(product) {
    setBusyId(product.id);
    setError("");

    try {
      await setAdminProductStatus(
        product.id,
        !product.isActive
      );

      await loadProducts();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Could not update product status."
      );
    } finally {
      setBusyId("");
    }
  }

  const filteredProducts = products.filter((product) => {
    const query = search.trim().toLowerCase();

    return (
      product.name?.toLowerCase().includes(query) ||
      product.brand?.toLowerCase().includes(query) ||
      product.slug?.toLowerCase().includes(query) ||
      product.category?.name?.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return (
      <div className="admin-loading">
        Loading products...
      </div>
    );
  }

  return (
    <div>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">
            PRODUCT CATALOGUE
          </span>
          <h1>Products</h1>
          <p>Manage your store products and images.</p>
        </div>

        <Link
          to="/admin/products/new"
          className="admin-button"
        >
          <Plus size={17} />
          Add product
        </Link>
      </div>

      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}

      <div className="admin-panel-card">
        <div className="admin-search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search products..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </div>

        {filteredProducts.length === 0 ? (
          <p className="admin-empty">
            No products found.
          </p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Variants</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredProducts.map((product) => {
                  const variants = product.variants || [];

                  const totalStock = variants.reduce(
                    (sum, variant) =>
                      sum + variant.stockOnHand,
                    0
                  );

                  const lowestPrice = variants.length
                    ? Math.min(
                        ...variants.map(
                          (variant) => variant.pricePaise
                        )
                      )
                    : null;

                  return (
                    <tr key={product.id}>
                      <td>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                          }}
                        >
                          {product.images?.[0]?.imageUrl ? (
                            <img
                              src={product.images[0].imageUrl}
                              alt={product.name}
                              style={{
                                width: 46,
                                height: 46,
                                objectFit: "cover",
                                borderRadius: 8,
                              }}
                            />
                          ) : (
                            <Package size={30} />
                          )}

                          <strong>{product.name}</strong>
                        </div>
                      </td>

                      <td>
                        {product.category?.name || "—"}
                      </td>

                      <td>{variants.length}</td>

                      <td>
                        {lowestPrice === null
                          ? "—"
                          : `₹${(lowestPrice / 100).toFixed(0)}`}
                      </td>

                      <td>{totalStock}</td>

                      <td>
                        <span className="admin-pill">
                          {product.isActive
                            ? "Active"
                            : "Inactive"}
                        </span>
                      </td>

                      <td>
                        <div
                          style={{
                            display: "flex",
                            gap: 8,
                            flexWrap: "wrap",
                          }}
                        >
                          <Link
                            to={`/admin/products/${product.id}/images`}
                            className="admin-button secondary"
                          >
                            <Image size={15} />
                            Manage images
                          </Link>

                          <button
                            type="button"
                            className="admin-button secondary"
                            disabled={busyId === product.id}
                            onClick={() =>
                              toggleStatus(product)
                            }
                          >
                            {busyId === product.id
                              ? "Updating..."
                              : product.isActive
                                ? "Disable"
                                : "Enable"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
