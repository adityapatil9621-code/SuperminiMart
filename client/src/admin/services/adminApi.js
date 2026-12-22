import api from "../../lib/api";
export const getAdminOverview=async()=>(await api.get("/admin/overview")).data.data;
export const getAdminProducts=async(params={})=>(await api.get("/admin/products",{params})).data;
export const getAdminOrders=async(params={})=>(await api.get("/admin/orders",{params})).data;
