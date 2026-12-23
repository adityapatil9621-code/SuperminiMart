
import { useState } from "react";
import {
  previewBulkProducts,
  commitBulkProducts,
} from "../services/adminApi";

const TEMPLATE = [
  [
    "product_name",
    "brand",
    "category",
    "description",
    "sku",
    "variant_name",
    "unit",
    "mrp",
    "selling_price",
    "opening_stock",
  ],
  [
    "Basmati Rice",
    "India Gate",
    "Rice & Grains",
    "Premium rice",
    "RICE-001",
    "1 kg",
    "kg",
    120,
    100,
    50,
  ],
];

export default function ImportProductsPage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  function downloadTemplate() {
    const csv = TEMPLATE.map((row) =>
      row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
    ).join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "super-mini-mart-products-template.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  async function handlePreview() {
    if (!file) {
      setError("Select an Excel or CSV file first.");
      return;
    }

    setLoading(true);
    setError("");
    setPreview(null);
    setResult(null);

    try {
      const response = await previewBulkProducts(file);
      setPreview(response.data.data);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to preview file."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleImport() {
    if (!preview?.token) return;

    setLoading(true);
    setError("");

    try {
      const response = await commitBulkProducts(preview.token);
      setResult(response.data.data);
      setPreview(null);
      setFile(null);
    } catch (err) {
      setError(
        err.response?.data?.message || "Import failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">CATALOGUE</span>
          <h1>Bulk product import</h1>
          <p>Import products using Excel or CSV files.</p>
        </div>
      </div>

      <div className="admin-panel-card">
        <h3>Download template</h3>
        <p>
          Use the template columns and fill in your product details.
          Prices must be whole rupees.
        </p>

        <button
          type="button"
          className="admin-button secondary"
          onClick={downloadTemplate}
        >
          Download CSV template
        </button>

        <hr />

        <h3>Upload product file</h3>

        <input
          type="file"
         accept=".xlsx,.csv,.numbers"
          onChange={(event) => {
            setFile(event.target.files?.[0] || null);
            setPreview(null);
            setResult(null);
          }}
        />

        <p>Accepted formats: .xlsx, .csv and .numbers.Maximum file size: 5 MB.</p>

        <button
          type="button"
          className="admin-button"
          disabled={!file || loading}
          onClick={handlePreview}
        >
          {loading ? "Processing..." : "Upload and preview"}
        </button>

        {error && <p className="admin-error">{error}</p>}
      </div>

      {preview && (
        <div className="admin-panel-card">
          <h3>Import preview</h3>

          <p>Total rows: {preview.totalRows}</p>
          <p>Valid rows: {preview.validCount}</p>
          <p>Invalid rows: {preview.invalidCount}</p>

          {preview.invalid.length > 0 && (
            <>
              <h4>Invalid rows</h4>

              <div style={{ overflowX: "auto" }}>
                <table>
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>SKU</th>
                      <th>Product</th>
                      <th>Errors</th>
                    </tr>
                  </thead>

                  <tbody>
                    {preview.invalid.map((item) => (
                      <tr key={item.row}>
                        <td>{item.row}</td>
                        <td>{item.sku}</td>
                        <td>{item.productName}</td>
                        <td>{item.errors.join(" ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <button
            type="button"
            className="admin-button"
            disabled={loading || preview.validCount === 0}
            onClick={handleImport}
          >
            {loading
              ? "Importing..."
              : `Import ${preview.validCount} valid products`}
          </button>
        </div>
      )}

      {result && (
        <div className="admin-panel-card">
          <h3>Import completed</h3>
          <p>Successfully imported: {result.imported}</p>
          <p>Failed: {result.failed}</p>

          {result.failures?.length > 0 && (
            <ul>
              {result.failures.map((failure, index) => (
                <li key={index}>
                  Row {failure.row}: {failure.sku} — {failure.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
