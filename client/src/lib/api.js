
import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1",
  withCredentials: true,
  timeout: 15000,
});
export const getAdminProduct = async (id) =>
  (await api.get(`/admin/products/${id}`)).data.data;


export default api;
export const updateAdminOrderStatus = async (id, payload) => {
  const response = await api.patch(
    `/admin/orders/${id}/status`,
    payload
  );

  return response.data.data;
};