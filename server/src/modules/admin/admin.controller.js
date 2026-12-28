import {getOverview,listAdminProducts,listAdminOrders,createAdminProduct,setProductActive,getInventory,getAdminProductById,updateAdminOrderStatus,adjustInventory} from "./admin.service.js";
export async function overview(req,res,next){try{return res.json({success:true,data:await getOverview()})}catch(error){return next(error)}}
export async function products(req,res,next){try{return res.json({success:true,data:await listAdminProducts(String(req.query.search||"").trim().slice(0,100))})}catch(error){return next(error)}}
export async function orders(req,res,next){try{return res.json({success:true,data:await listAdminOrders()})}catch(error){return next(error)}}

export async function createProduct(req,res,next){try{const data=req.body;const validText=(v,max)=>typeof v==="string"&&v.trim().length>0&&v.trim().length<=max;if(!data||!validText(data.name,120)||!validText(data.categoryId,64)||!Array.isArray(data.variants)||data.variants.length<1||data.variants.length>20){return res.status(400).json({success:false,message:"Provide a product name, category and between 1 and 20 variants."});}for(const v of data.variants){if(!validText(v.sku,80)||!validText(v.name,80)||!validText(v.unit,30)||!Number.isInteger(v.mrpPaise)||!Number.isInteger(v.pricePaise)||v.mrpPaise<1||v.pricePaise<1||v.pricePaise>v.mrpPaise||!Number.isInteger(v.stockOnHand??0)||(v.stockOnHand??0)<0){return res.status(400).json({success:false,message:"Each variant needs a unique SKU, valid unit, positive integer prices in paise, selling price no higher than MRP, and non-negative whole-number stock."});}}const product=await createAdminProduct(data);return res.status(201).json({success:true,message:"Product created successfully.",data:product});}catch(error){if(error.code==="P2002")error.status=409;return next(error)}}
export async function toggleProduct(req,res,next){try{const isActive=req.body?.isActive;if(typeof isActive!=="boolean")return res.status(400).json({success:false,message:"isActive must be true or false."});return res.json({success:true,data:await setProductActive(req.params.productId,isActive)})}catch(error){return next(error)}}
export async function inventory(req,res,next){try{return res.json({success:true,data:await getInventory()})}catch(error){return next(error)}}
export async function updateStock(req,res,next){try{const stock=Number(req.body?.stockOnHand);if(!Number.isInteger(stock)||stock<0)return res.status(400).json({success:false,message:"Stock must be a non-negative whole number."});return res.json({success:true,data:await adjustInventory(req.params.variantId,stock,String(req.body?.note||"").slice(0,200))})}catch(error){return next(error)}}
export async function productById(req, res, next) {
  try {
    const product = await getAdminProductById(req.params.productId);

    return res.json({
      success: true,
      data: product,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateOrderStatus(req, res, next) {
  try {
    const { status, note, paymentCollected } = req.body ?? {};

    if (
      typeof status !== "string" ||
      (note !== undefined &&
        (typeof note !== "string" || note.length > 300)) ||
      (paymentCollected !== undefined &&
        typeof paymentCollected !== "boolean")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status update request.",
      });
    }

    const order = await updateAdminOrderStatus(
      req.params.orderId,
      status,
      note || "",
      paymentCollected === true
    );

    return res.json({
      success: true,
      message: "Order status updated successfully.",
      data: order,
    });
  } catch (error) {
    console.error("UPDATE ORDER STATUS ERROR:", error);
    return next(error);
  }
}
