import {Router} from "express";
import {requireAuth,requireAdmin} from "../auth/auth.middleware.js";
import {overview,products,orders} from "./admin.controller.js";
const router=Router();
router.use(requireAuth,requireAdmin);
router.get("/overview",overview);
router.get("/products",products);
router.get("/orders",orders);
export default router;
