import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Upload, LogOut } from "lucide-react";

import api from "../lib/api";
import { useAuthStore } from "../store/authStore";

export default function AdminUploadPage() {
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);

  const [productId, setProductId] = useState("");
  const [altText, setAltText] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  async function handleUpload(event) {
    event.preventDefault();

    setError("");
    setSuccess("");
    setImageUrl("");

    if (!file) {
      setError("Select an image first.");
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Only JPEG, PNG and WebP images are supported.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image must not exceed 5 MB.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("image", file);
      formData.append("altText", altText);

      const response = await api.post(
        `/uploads/products/${productId}/images`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      setSuccess(response.data.message);
      setImageUrl(response.data.data.imageUrl);
      setFile(null);
      event.target.reset();
    } catch (err) {
      setError(
        err.response?.data?.message || "Image upload failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <main className="admin-page">
      <div className="admin-panel">
        <div className="admin-heading">
          <div>
            <span className="section-kicker">SUPER MINI MART</span>
            <h1>Product image upload</h1>
            <p>Upload product images to your Cloudinary storage.</p>
          </div>

          <button className="auth-back" onClick={handleLogout}>
            <LogOut size={16} /> Logout
          </button>
        </div>

        <form onSubmit={handleUpload} className="upload-form">
          <label htmlFor="productId">Product UUID</label>
          <input
            id="productId"
            value={productId}
            onChange={(event) => setProductId(event.target.value)}
            placeholder="Enter product UUID"
            required
          />

          <label htmlFor="altText">Image description</label>
          <input
            id="altText"
            value={altText}
            onChange={(event) => setAltText(event.target.value)}
            maxLength={200}
            placeholder="Fresh red apples"
          />

          <label htmlFor="productImage">Choose image</label>
          <input
            id="productImage"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
            required
          />

          {file && (
            <p className="upload-file">
              Selected: {file.name} (
              {(file.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          )}

          <button className="auth-submit" disabled={loading}>
            <Upload size={17} />
            {loading ? "Uploading..." : "Upload product image"}
          </button>
        </form>

        {error && <p className="auth-error">{error}</p>}
        {success && <p className="auth-success">{success}</p>}

        {imageUrl && (
          <div className="uploaded-preview">
            <p>Uploaded image</p>
            <img src={imageUrl} alt={altText || "Uploaded product"} />
            <a href={imageUrl} target="_blank" rel="noreferrer">
              Open image
            </a>
          </div>
        )}
      </div>
    </main>
  );
}