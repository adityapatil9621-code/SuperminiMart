import {getOverview,listAdminProducts,listAdminOrders} from "./admin.service.js";
export async function overview(req,res,next){try{return res.json({success:true,data:await getOverview()})}catch(error){return next(error)}}
export async function products(req,res,next){try{return res.json({success:true,data:await listAdminProducts(String(req.query.search||"").trim().slice(0,100))})}catch(error){return next(error)}}
export async function orders(req,res,next){try{return res.json({success:true,data:await listAdminOrders()})}catch(error){return next(error)}}
