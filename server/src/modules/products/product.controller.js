import {
  getProducts,
  getProductBySlug,
} from "./product.service.js";

export async function listProducts(req, res, next) {
  try {
    const result = await getProducts(req.validatedQuery);

    return res.status(200).json({
      success: true,
      data: result.products,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getProduct(req, res, next) {
  try {
    const { slug } = req.validatedParams;

    const product = await getProductBySlug(slug);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    return next(error);
  }
}