import {Router} from "express";
import {requireAuth,requireAdmin} from "../auth/auth.middleware.js";
import {overview,products,orders,createProduct,toggleProduct,inventory,updateStock} from "./admin.controller.js";
const router=Router();
router.use(requireAuth,requireAdmin);
router.get("/overview",overview);
router.get("/products",products);
router.get("/orders",orders);\nrouter.post("/products",createProduct);\nrouter.patch("/products/:productId/status",toggleProduct);\nrouter.get("/inventory",inventory);\nrouter.patch("/inventory/:variantId",updateStock);
export default router;
