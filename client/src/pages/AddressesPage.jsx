
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import "./AddressesPage.css";

const emptyForm = {
  label: "Home",
  fullName: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
  isDefault: false,
};

export default function AddressesPage() {
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadAddresses() {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/addresses");
      setAddresses(response.data.addresses || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load your addresses."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAddresses();
  }, []);

  function updateField(event) {
    const { name, value, type, checked } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function openAddForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function openEditForm(address) {
    setEditingId(address.id);
    setForm({
      label: address.label || "",
      fullName: address.fullName,
      phone: address.phone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2 || "",
      landmark: address.landmark || "",
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      isDefault: address.isDefault,
    });
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    const normalizedPhone = form.phone.replace(/[\s-]/g, "");

    if (!/^\+91[6-9]\d{9}$/.test(normalizedPhone)) {
      setError("Enter a valid Indian mobile number with +91.");
      return;
    }

    if (!/^\d{6}$/.test(form.pincode.trim())) {
      setError("Enter a valid 6-digit pincode.");
      return;
    }

    const payload = {
      ...form,
      phone: normalizedPhone,
      pincode: form.pincode.trim(),
    };

    try {
      setSaving(true);

      if (editingId) {
        await api.patch(`/addresses/${editingId}`, payload);
        setMessage("Address updated successfully.");
      } else {
        await api.post("/addresses", payload);
        setMessage("Address added successfully.");
      }

      closeForm();
      await loadAddresses();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to save this address. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSetDefault(id) {
    try {
      setError("");
      setMessage("");

      await api.patch(`/addresses/${id}/default`);
      setMessage("Default address updated.");
      await loadAddresses();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update the default address."
      );
    }
  }

  async function handleDelete(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this address?"
    );

    if (!confirmed) return;

    try {
      setError("");
      setMessage("");

      await api.delete(`/addresses/${id}`);
      setMessage("Address deleted successfully.");
      await loadAddresses();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to delete this address."
      );
    }
  }

  return (
    <main className="addresses-page">
      <div className="addresses-container">
        <header className="addresses-heading">
          <div>
            <p className="addresses-eyebrow">MY ACCOUNT</p>
            <h1>My Addresses</h1>
            <p>
              Manage your delivery locations for a faster checkout.
            </p>
          </div>

          <button
            className="addresses-back-button"
            type="button"
            onClick={() => navigate("/profile")}
          >
            Back to profile
          </button>
        </header>

        {message && (
          <div className="address-message success">
            {message}
          </div>
        )}

        {error && (
          <div className="address-message error">
            {error}
          </div>
        )}

        <section className="addresses-toolbar">
          <div>
            <h2>Saved addresses</h2>
            <p>
              {addresses.length}{" "}
              {addresses.length === 1 ? "address" : "addresses"} saved
            </p>
          </div>

          {!showForm && (
            <button
              className="address-primary-button"
              type="button"
              onClick={openAddForm}
            >
              + Add new address
            </button>
          )}
        </section>

        {showForm && (
          <section className="address-form-card">
            <div className="address-form-heading">
              <div>
                <h2>
                  {editingId ? "Edit address" : "Add a new address"}
                </h2>
                <p>Enter the location where you want your order delivered.</p>
              </div>

              <button
                className="address-close-button"
                type="button"
                onClick={closeForm}
                aria-label="Close address form"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="address-form-grid">
                <div className="address-field">
                  <label htmlFor="address-label">Address type</label>
                  <select
                    id="address-label"
                    name="label"
                    value={form.label}
                    onChange={updateField}
                  >
                    <option value="Home">Home</option>
                    <option value="Work">Work</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="address-field">
                  <label htmlFor="address-name">Full name *</label>
                  <input
                    id="address-name"
                    name="fullName"
                    value={form.fullName}
                    onChange={updateField}
                    placeholder="Enter recipient name"
                    minLength={2}
                    maxLength={80}
                    required
                  />
                </div>

                <div className="address-field">
                  <label htmlFor="address-phone">Mobile number *</label>
                  <input
                    id="address-phone"
                    name="phone"
                    value={form.phone}
                    onChange={updateField}
                    placeholder="+919876543210"
                    type="tel"
                    required
                  />
                  <small>Use +91 followed by your 10-digit mobile number.</small>
                </div>

                <div className="address-field address-field-full">
                  <label htmlFor="address-line1">Flat, house, building *</label>
                  <input
                    id="address-line1"
                    name="addressLine1"
                    value={form.addressLine1}
                    onChange={updateField}
                    placeholder="House / flat / building / street"
                    maxLength={180}
                    required
                  />
                </div>

                <div className="address-field address-field-full">
                  <label htmlFor="address-line2">Area, street (optional)</label>
                  <input
                    id="address-line2"
                    name="addressLine2"
                    value={form.addressLine2}
                    onChange={updateField}
                    placeholder="Area, locality or street"
                    maxLength={180}
                  />
                </div>

                <div className="address-field">
                  <label htmlFor="address-landmark">Landmark</label>
                  <input
                    id="address-landmark"
                    name="landmark"
                    value={form.landmark}
                    onChange={updateField}
                    placeholder="Nearby landmark"
                    maxLength={120}
                  />
                </div>

                <div className="address-field">
                  <label htmlFor="address-city">City *</label>
                  <input
                    id="address-city"
                    name="city"
                    value={form.city}
                    onChange={updateField}
                    placeholder="City"
                    maxLength={80}
                    required
                  />
                </div>

                <div className="address-field">
                  <label htmlFor="address-state">State *</label>
                  <input
                    id="address-state"
                    name="state"
                    value={form.state}
                    onChange={updateField}
                    placeholder="State"
                    maxLength={80}
                    required
                  />
                </div>

                <div className="address-field">
                  <label htmlFor="address-pincode">Pincode *</label>
                  <input
                    id="address-pincode"
                    name="pincode"
                    value={form.pincode}
                    onChange={updateField}
                    placeholder="6-digit pincode"
                    inputMode="numeric"
                    maxLength={6}
                    required
                  />
                </div>
              </div>

              {!editingId && (
                <label className="address-default-checkbox">
                  <input
                    type="checkbox"
                    name="isDefault"
                    checked={form.isDefault}
                    onChange={updateField}
                  />
                  Set as my default address
                </label>
              )}

              <div className="address-form-actions">
                <button
                  className="address-cancel-button"
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  className="address-primary-button"
                  type="submit"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save changes"
                      : "Save address"}
                </button>
              </div>
            </form>
          </section>
        )}

        {loading ? (
          <div className="addresses-state">Loading your addresses...</div>
        ) : addresses.length === 0 && !showForm ? (
          <div className="addresses-empty">
            <div className="addresses-empty-icon">⌂</div>
            <h2>No saved addresses yet</h2>
            <p>Add your first address to make checkout easier.</p>
            <button
              className="address-primary-button"
              type="button"
              onClick={openAddForm}
            >
              Add your first address
            </button>
          </div>
        ) : (
          <section className="address-list">
            {addresses.map((address) => (
              <article className="address-card" key={address.id}>
                <div className="address-card-top">
                  <div className="address-card-label">
                    <span className="address-type-icon">
                      {address.label === "Work" ? "▣" : "⌂"}
                    </span>
                    <strong>{address.label || "Address"}</strong>
                  </div>

                  {address.isDefault && (
                    <span className="address-default-tag">
                      DEFAULT
                    </span>
                  )}
                </div>

                <h3>{address.fullName}</h3>
                <p className="address-card-phone">{address.phone}</p>

                <p className="address-card-details">
                  {address.addressLine1}
                  {address.addressLine2
                    ? `, ${address.addressLine2}`
                    : ""}
                  {address.landmark ? `, ${address.landmark}` : ""}
                  {`, ${address.city}, ${address.state} - ${address.pincode}`}
                </p>

                <div className="address-card-actions">
                  <button
                    type="button"
                    onClick={() => openEditForm(address)}
                  >
                    Edit
                  </button>

                  {!address.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(address.id)}
                    >
                      Set as default
                    </button>
                  )}

                  <button
                    className="address-delete-action"
                    type="button"
                    onClick={() => handleDelete(address.id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
