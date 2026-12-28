import api from "../../lib/api";

export const getAdminOverview = async () =>
  (await api.get("/admin/overview")).data.data;

export const getAdminProducts = async (params = {}) =>
  (await api.get("/admin/products", { params })).data;

export const getAdminProduct = async (id) =>
  (await api.get(`/admin/products/${id}`)).data.data;

export const getAdminOrders = async (params = {}) =>
  (await api.get("/admin/orders", { params })).data;

export const createAdminProduct = async (payload) =>
  (await api.post("/admin/products", payload)).data;

export const setAdminProductStatus = async (id, isActive) =>
  (await api.patch(`/admin/products/${id}/status`, { isActive })).data;

export const getAdminInventory = async () =>
  (await api.get("/admin/inventory")).data.data;

export const updateAdminStock = async (id, payload) =>
  (await api.patch(`/admin/inventory/${id}`, payload)).data;

export async function previewBulkProducts(file) {
  const formData = new FormData();
  formData.append("file", file);

  return api.post("/admin/products/bulk/preview", formData);
}

export async function commitBulkProducts(token) {
  return api.post("/admin/products/bulk/commit", { token });
}
export const updateAdminOrderStatus = async (id, payload) =>
  (await api.patch(`/admin/orders/${id}/status`, payload)).data.data;