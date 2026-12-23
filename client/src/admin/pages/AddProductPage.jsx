
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../lib/api";
import { createAdminProduct } from "../services/adminApi";

const UNIT_OPTIONS = [
  { value: "piece", label: "Piece (pc)" },
  { value: "kg", label: "Kilogram (kg)" },
  { value: "g", label: "Gram (g)" },
  { value: "litre", label: "Litre (L)" },
  { value: "ml", label: "Millilitre (ml)" },
  { value: "pack", label: "Pack" },
  { value: "packet", label: "Packet" },
  { value: "dozen", label: "Dozen" },
  { value: "bottle", label: "Bottle" },
  { value: "box", label: "Box" },
  { value: "jar", label: "Jar" },
  { value: "tin", label: "Tin" },
  { value: "tray", label: "Tray" },
  { value: "bunch", label: "Bunch" },
];

export default function AddProductPage() {
  const nav = useNavigate();

  const [categories, setCategories] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [image, setImage] = useState(null);

  const [form, setForm] = useState({
    name: "",
    brand: "",
    categoryId: "",
    description: "",
    sku: "",
    variantName: "Standard",
    unit: "piece",
    mrp: "",
    price: "",
    stock: "0",
  });

  useEffect(() => {
    api.get("/categories")
      .then((res) => setCategories(res.data.data || []))
      .catch(() => setError("Could not load categories."));
  }, []);

  function change(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  async function submit(e) {
    e.preventDefault();
    setError("");

    const mrp = Number(form.mrp);
    const price = Number(form.price);
    const stock = Number(form.stock);

    if (!Number.isSafeInteger(mrp) || mrp < 1) {
      setError("MRP must be a whole rupee amount of at least ₹1.");
      return;
    }

    if (!Number.isSafeInteger(price) || price < 1) {
      setError("Selling price must be a whole rupee amount of at least ₹1.");
      return;
    }

    if (price > mrp) {
      setError("Selling price cannot be higher than MRP.");
      return;
    }

    if (!Number.isSafeInteger(stock) || stock < 0) {
      setError("Opening stock must be a whole number of 0 or more.");
      return;
    }

    setBusy(true);

    try {
      const created = await createAdminProduct({
        name: form.name,
        brand: form.brand,
        categoryId: form.categoryId,
        description: form.description,
        variants: [
          {
            sku: form.sku,
            name: form.variantName,
            unit: form.unit,
            mrpPaise: mrp * 100,
            pricePaise: price * 100,
            stockOnHand: stock,
          },
        ],
      });

      if (image) {
        const fd = new FormData();
        fd.append("image", image);
        fd.append("altText", form.name);

        await api.post(
          `/uploads/products/${created.data.id}/images`,
          fd,
          {
            headers: {
              "Content-Type": "multipart/form-data",
            },
          }
        );
      }

      nav("/admin/products");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Product could not be created."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">CATALOGUE</span>
          <h1>Add product</h1>
          <p>Create a product and its first sellable variant.</p>
        </div>

        <Link
          className="admin-button secondary"
          to="/admin/products"
        >
          Back to products
        </Link>
      </div>

      {error && <p className="admin-error">{error}</p>}

      <form className="admin-panel-card" onSubmit={submit}>
        <div className="admin-form-grid">

          <div className="admin-field">
            <label>Product name *</label>
            <input
              name="name"
              value={form.name}
              onChange={change}
              required
              maxLength="120"
            />
          </div>

          <div className="admin-field">
            <label>Brand</label>
            <input
              name="brand"
              value={form.brand}
              onChange={change}
              maxLength="80"
            />
          </div>

          <div className="admin-field">
            <label>Category *</label>
            <select
              name="categoryId"
              value={form.categoryId}
              onChange={change}
              required
            >
              <option value="">Select category</option>

              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-field">
            <label>SKU *</label>
            <input
              name="sku"
              value={form.sku}
              onChange={change}
              required
              maxLength="80"
            />
          </div>

          <div className="admin-field">
            <label>Variant name *</label>
            <input
              name="variantName"
              value={form.variantName}
              onChange={change}
              required
              placeholder="e.g. 500 g, 1 litre, 1 dozen"
            />
          </div>

          <div className="admin-field">
            <label>Unit *</label>
            <select
              name="unit"
              value={form.unit}
              onChange={change}
              required
            >
              {UNIT_OPTIONS.map((unit) => (
                <option key={unit.value} value={unit.value}>
                  {unit.label}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-field">
            <label>MRP (₹) *</label>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              name="mrp"
              value={form.mrp}
              onChange={change}
              placeholder="e.g. 100"
              required
            />
            <small>Whole rupees only. Decimals are not allowed.</small>
          </div>

          <div className="admin-field">
            <label>Selling price (₹) *</label>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              name="price"
              value={form.price}
              onChange={change}
              placeholder="e.g. 85"
              required
            />
            <small>Must be less than or equal to MRP.</small>
          </div>

          <div className="admin-field">
            <label>Opening stock *</label>
            <input
              type="number"
              min="0"
              step="1"
              name="stock"
              value={form.stock}
              onChange={change}
              required
            />
          </div>

          <div className="admin-field full">
            <label>Description</label>
            <textarea
              name="description"
              value={form.description}
              onChange={change}
            />
          </div>

          <div className="admin-field full">
            <label>
              Product image (JPEG, PNG or WebP · max 5 MB)
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) =>
                setImage(e.target.files?.[0] || null)
              }
            />
          </div>

        </div>

        <div className="admin-actions">
          <button className="admin-button" disabled={busy}>
            {busy ? "Creating…" : "Create product"}
          </button>
        </div>
      </form>
    </>
  );
}
