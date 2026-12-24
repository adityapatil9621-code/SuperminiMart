
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Upload, Trash2, Star, ChevronLeft, ChevronRight } from "lucide-react";
import api from "../../lib/api";
import { getAdminProducts } from "../services/adminApi";

const MAX_IMAGES = 6;

export default function ProductImagesPage() {
  const { productId } = useParams();
  const inputRef = useRef(null);

  const [product, setProduct] = useState(null);
  const [images, setImages] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyImage, setBusyImage] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadProduct() {
    setLoading(true);
    setError("");

    try {
      const response = await getAdminProducts();
      const found = (response.data || []).find(
        (item) => item.id === productId
      );

      if (!found) {
        throw new Error("Product not found. Check the product list and try again.");
      }

      setProduct(found);
      setImages(
        [...(found.images || [])].sort(
          (a, b) => a.sortOrder - b.sortOrder
        )
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Could not load product images."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProduct();
  }, [productId]);

  useEffect(() => {
    const urls = selectedFiles.map((file) =>
      URL.createObjectURL(file)
    );

    setPreviews(urls);

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [selectedFiles]);

  function chooseFiles(event) {
    const files = Array.from(event.target.files || []);
    setError("");
    setMessage("");

    const remaining = MAX_IMAGES - images.length;

    if (files.length > remaining) {
      setError(`You can add only ${remaining} more image(s).`);
      event.target.value = "";
      return;
    }

    const invalid = files.find(
      (file) =>
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024
    );

    if (invalid) {
      setError("Use JPEG, PNG or WebP images, maximum 5 MB each.");
      event.target.value = "";
      return;
    }

    setSelectedFiles(files);
  }

  async function uploadImages() {
    if (!selectedFiles.length) return;

    setUploading(true);
    setError("");
    setMessage("");

    try {
      const formData = new FormData();

      selectedFiles.forEach((file) => {
        formData.append("images", file);
      });

      await api.post(
        `/uploads/products/${productId}/images`,
        formData
      );

      setSelectedFiles([]);
      if (inputRef.current) inputRef.current.value = "";

      await loadProduct();
      setMessage("Product images uploaded successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Image upload failed."
      );
    } finally {
      setUploading(false);
    }
  }

  async function deleteImage(imageId) {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete this image?"
    );

    if (!confirmed) return;

    setBusyImage(imageId);
    setError("");
    setMessage("");

    try {
      await api.delete(
        `/uploads/products/${productId}/images/${imageId}`
      );

      await loadProduct();
      setMessage("Image deleted successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not delete image."
      );
    } finally {
      setBusyImage("");
    }
  }

  async function moveImage(index, direction) {
    const targetIndex = index + direction;

    if (targetIndex < 0 || targetIndex >= images.length) return;

    const reordered = [...images];
    [reordered[index], reordered[targetIndex]] = [
      reordered[targetIndex],
      reordered[index],
    ];

    setImages(reordered);
    setError("");
    setMessage("");

    try {
      await api.patch(
        `/uploads/products/${productId}/images/reorder`,
        { imageIds: reordered.map((image) => image.id) }
      );

      setMessage("Image order updated.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not reorder images."
      );
      await loadProduct();
    }
  }

  if (loading) {
    return <div className="admin-loading">Loading product images…</div>;
  }

  if (!product) {
    return (
      <div className="admin-page-heading">
        <div>
          <h1>Product images</h1>
          <p className="admin-error">{error || "Product not found."}</p>
          <Link to="/admin/products" className="admin-button secondary">
            Back to products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="admin-page-heading">
        <div>
          <Link
            to="/admin/products"
            className="admin-muted"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              marginBottom: 12,
              textDecoration: "none",
            }}
          >
            <ArrowLeft size={15} /> Back to products
          </Link>

          <span className="admin-eyebrow">PRODUCT CATALOGUE</span>
          <h1>Manage images</h1>
          <p>{product.name} · {images.length}/{MAX_IMAGES} images</p>
        </div>
      </div>

      {error && <p className="admin-error">{error}</p>}
      {message && <p className="admin-success">{message}</p>}

      <section className="admin-panel-card" style={{ padding: 20, marginBottom: 20 }}>
        <h3 style={{ marginTop: 0 }}>Upload images</h3>
        <p className="admin-muted">
          JPEG, PNG or WebP. Maximum 5 MB per image.
        </p>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={chooseFiles}
          disabled={images.length >= MAX_IMAGES || uploading}
        />

        {previews.length > 0 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill,minmax(120px,1fr))",
              gap: 12,
              marginTop: 16,
            }}
          >
            {previews.map((src, index) => (
              <div key={src}>
                <img
                  src={src}
                  alt={`Preview ${index + 1}`}
                  style={{
                    width: "100%",
                    height: 120,
                    objectFit: "cover",
                    borderRadius: 9,
                  }}
                />
                <small>{selectedFiles[index]?.name}</small>
              </div>
            ))}
          </div>
        )}

        <button
          className="admin-button"
          style={{ marginTop: 16 }}
          onClick={uploadImages}
          disabled={!selectedFiles.length || uploading}
        >
          <Upload size={16} />
          {uploading ? "Uploading…" : `Upload ${selectedFiles.length || ""} image(s)`}
        </button>
      </section>

      <section className="admin-panel-card" style={{ padding: 20 }}>
        <h3 style={{ marginTop: 0 }}>Product gallery</h3>
        <p className="admin-muted">
          The first image is the primary product image displayed in the catalogue.
          Use the arrows to change the order.
        </p>

        {images.length === 0 ? (
          <p className="admin-empty">No images uploaded for this product.</p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill,minmax(190px,1fr))",
              gap: 16,
            }}
          >
            {images.map((image, index) => (
              <article
                key={image.id}
                style={{
                  border: "1px solid #e4eae5",
                  borderRadius: 12,
                  padding: 10,
                  minWidth: 0,
                }}
              >
                <img
                  src={image.imageUrl}
                  alt={image.altText || product.name}
                  style={{
                    width: "100%",
                    height: 160,
                    objectFit: "cover",
                    borderRadius: 8,
                  }}
                />

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    marginTop: 10,
                  }}
                >
                  {index === 0 ? (
                    <span className="admin-pill">
                      <Star size={12} /> Primary
                    </span>
                  ) : (
                    <span className="admin-muted">Image {index + 1}</span>
                  )}

                  <button
                    className="admin-button secondary"
                    style={{ padding: "6px 8px" }}
                    onClick={() => deleteImage(image.id)}
                    disabled={busyImage === image.id}
                    title="Delete image"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button
                    className="admin-button secondary"
                    style={{ flex: 1, justifyContent: "center" }}
                    disabled={index === 0}
                    onClick={() => moveImage(index, -1)}
                    title="Move left"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                       <Link
                         className="admin-button secondary"
                         to={`/admin/products/${p.id}/images`}
                        >
                         Manage images
                       </Link>

                       <td>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}> 
                            <Link className="admin-button secondary" to={`/admin/products/${p.id}/images`}>
                                 Manage images
                            
                            </Link>
                            <button className="admin-button secondary" disabled={changing === p.id} onClick={() => toggle(p)}>
                              {changing === p.id ? "Saving…" : p.isActive ? "Disable" : "Enable"}
                            </button>
                        </div>
                       </td>
                   </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
