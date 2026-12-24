
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Upload,
  Trash2,
  Star,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  X,
} from "lucide-react";

import api from "../../lib/api";
import { getAdminProduct } from "../services/adminApi";

const MAX_IMAGES = 6;
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export default function ProductImagesPage() {
  const { productId } = useParams();
  const inputRef = useRef(null);

  const [product, setProduct] = useState(null);
  const [images, setImages] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyImage, setBusyImage] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Load the selected product directly by ID.
  async function loadProduct() {
    setLoading(true);
    setError("");

    try {
      const found = await getAdminProduct(productId);

      setProduct(found);

      setImages(
        [...(found.images || [])].sort(
          (a, b) => a.sortOrder - b.sortOrder
        )
      );
    } catch (err) {
      setProduct(null);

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

  // Create and clean up temporary image preview URLs.
  const previews = selectedFiles.map((file) => ({
    name: file.name,
    url: URL.createObjectURL(file),
  }));

  useEffect(() => {
    return () => {
      previews.forEach((preview) => {
        URL.revokeObjectURL(preview.url);
      });
    };
  }, [selectedFiles]);

  // Validate selected image files.
  function chooseFiles(event) {
    const files = Array.from(event.target.files || []);

    setError("");
    setMessage("");

    if (!files.length) return;

    const remaining = MAX_IMAGES - images.length;

    if (files.length > remaining) {
      setError(
        `You can add only ${remaining} more image(s).`
      );

      event.target.value = "";
      return;
    }

    const invalidFile = files.find(
      (file) =>
        !ALLOWED_TYPES.includes(file.type) ||
        file.size > MAX_FILE_SIZE
    );

    if (invalidFile) {
      setError(
        "Only JPEG, PNG and WebP images are allowed. Maximum size is 5 MB per image."
      );

      event.target.value = "";
      return;
    }

    setSelectedFiles(files);
  }

  // Upload multiple images using the "images" multipart field.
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

      if (inputRef.current) {
        inputRef.current.value = "";
      }

      await loadProduct();

      setMessage("Product images uploaded successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Image upload failed."
      );
    } finally {
      setUploading(false);
    }
  }

  // Remove one image.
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
        err.response?.data?.message ||
          "Could not delete image."
      );
    } finally {
      setBusyImage("");
    }
  }

  // Change image order. First image becomes primary.
  async function moveImage(index, direction) {
    const targetIndex = index + direction;

    if (
      targetIndex < 0 ||
      targetIndex >= images.length
    ) {
      return;
    }

    const previousImages = [...images];
    const reordered = [...images];

    [
      reordered[index],
      reordered[targetIndex],
    ] = [
      reordered[targetIndex],
      reordered[index],
    ];

    setImages(reordered);
    setError("");
    setMessage("");

    try {
      await api.patch(
        `/uploads/products/${productId}/images/reorder`,
        {
          imageIds: reordered.map((image) => image.id),
        }
      );

      setMessage(
        reordered[0].id !== previousImages[0]?.id
          ? "Primary image updated successfully."
          : "Image order updated successfully."
      );
    } catch (err) {
      setImages(previousImages);

      setError(
        err.response?.data?.message ||
          "Could not reorder images."
      );
    }
  }

  // Loading state.
  if (loading) {
    return (
      <div className="admin-loading">
        Loading product images...
      </div>
    );
  }

  // Product not found.
  if (!product) {
    return (
      <div className="admin-page-heading">
        <div>
          <h1>Product images</h1>

          <p className="admin-error">
            {error || "Product not found."}
          </p>

          <Link
            to="/admin/products"
            className="admin-button secondary"
          >
            Back to products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Page heading */}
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
            <ArrowLeft size={15} />
            Back to products
          </Link>

          <span className="admin-eyebrow">
            PRODUCT CATALOGUE
          </span>

          <h1>Manage images</h1>

          <p>
            {product.name} · {images.length}/{MAX_IMAGES} images
          </p>
        </div>
      </div>

      {/* Feedback messages */}
      {error && (
        <div
          className="admin-error"
          role="alert"
          style={{ marginBottom: 16 }}
        >
          {error}
        </div>
      )}

      {message && (
        <p
          role="status"
          style={{
            color: "#16834a",
            marginBottom: 16,
          }}
        >
          {message}
        </p>
      )}

      {/* Upload section */}
      <section
        className="admin-panel-card"
        style={{
          padding: 22,
          marginBottom: 22,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 8,
          }}
        >
          <ImagePlus size={21} />
          <h3 style={{ margin: 0 }}>
            Upload product images
          </h3>
        </div>

        <p className="admin-muted">
          Upload up to 6 images per product. Supported
          formats: JPEG, PNG and WebP. Maximum 5 MB per
          image.
        </p>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={chooseFiles}
          disabled={
            images.length >= MAX_IMAGES || uploading
          }
        />

        {/* Selected image previews */}
        {previews.length > 0 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fill,minmax(130px,1fr))",
              gap: 14,
              marginTop: 18,
            }}
          >
            {previews.map((preview) => (
              <div key={preview.url}>
                <img
                  src={preview.url}
                  alt={preview.name}
                  style={{
                    width: "100%",
                    height: 125,
                    objectFit: "cover",
                    borderRadius: 9,
                    border: "1px solid #e4eae5",
                  }}
                />

                <small
                  style={{
                    display: "block",
                    marginTop: 5,
                    overflowWrap: "anywhere",
                  }}
                >
                  {preview.name}
                </small>
              </div>
            ))}
          </div>
        )}

        <div
          style={{
            display: "flex",
            gap: 10,
            marginTop: 18,
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            className="admin-button"
            onClick={uploadImages}
            disabled={
              !selectedFiles.length || uploading
            }
          >
            <Upload size={16} />

            {uploading
              ? "Uploading..."
              : `Upload ${selectedFiles.length} image(s)`}
          </button>

          {selectedFiles.length > 0 && (
            <button
              type="button"
              className="admin-button secondary"
              onClick={() => {
                setSelectedFiles([]);

                if (inputRef.current) {
                  inputRef.current.value = "";
                }
              }}
              disabled={uploading}
            >
              <X size={16} />
              Clear selection
            </button>
          )}
        </div>
      </section>

      {/* Gallery section */}
      <section
        className="admin-panel-card"
        style={{ padding: 22 }}
      >
        <h3 style={{ marginTop: 0 }}>
          Product gallery
        </h3>

        <p className="admin-muted">
          The first image is the primary image displayed
          in the storefront. Use the arrows to change the
          order.
        </p>

        {images.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "45px 15px",
            }}
          >
            <ImagePlus
              size={38}
              style={{
                color: "#9ba89f",
                marginBottom: 12,
              }}
            />

            <p className="admin-empty">
              No images uploaded for this product.
            </p>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fill,minmax(190px,1fr))",
              gap: 18,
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
                  background: "#fff",
                }}
              >
                <img
                  src={image.imageUrl}
                  alt={image.altText || product.name}
                  style={{
                    width: "100%",
                    height: 165,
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
                    marginTop: 12,
                  }}
                >
                  {index === 0 ? (
                    <span className="admin-pill">
                      <Star size={12} />
                      Primary
                    </span>
                  ) : (
                    <span className="admin-muted">
                      Image {index + 1}
                    </span>
                  )}

                  <button
                    type="button"
                    className="admin-button secondary"
                    style={{
                      padding: "6px 9px",
                    }}
                    onClick={() => deleteImage(image.id)}
                    disabled={busyImage === image.id}
                    title="Delete image"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    marginTop: 12,
                  }}
                >
                  <button
                    type="button"
                    className="admin-button secondary"
                    style={{
                      flex: 1,
                      justifyContent: "center",
                    }}
                    disabled={index === 0}
                    onClick={() => moveImage(index, -1)}
                    title="Move image earlier"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <button
                    type="button"
                    className="admin-button secondary"
                    style={{
                      flex: 1,
                      justifyContent: "center",
                    }}
                    disabled={index === images.length - 1}
                    onClick={() => moveImage(index, 1)}
                    title="Move image later"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
