
import {
  getCart as getCartService,
  addCartItem as addCartItemService,
  updateCartItem as updateCartItemService,
  removeCartItem as removeCartItemService,
  clearCart as clearCartService,
} from "./cart.service.js";

function handleError(error, res, next) {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      code: error.code ?? "CART_ERROR",
      message: error.message,
    });
  }

  next(error);
}

// GET /api/v1/cart
export async function getCart(req, res, next) {
  try {
    const cart = await getCartService(req.user.id);

    return res.status(200).json({
      success: true,
      cart,
    });
  } catch (error) {
    handleError(error, res, next);
  }
}

// POST /api/v1/cart/items
export async function addCartItem(req, res, next) {
  try {
    const { variantId, quantity = 1 } = req.body ?? {};

    if (
      typeof variantId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        variantId
      )
    ) {
      return res.status(400).json({
        success: false,
        code: "INVALID_VARIANT_ID",
        message: "A valid product variant ID is required.",
      });
    }

    if (!Number.isInteger(quantity)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_QUANTITY",
        message: "Quantity must be a whole number.",
      });
    }

    const cart = await addCartItemService(
      req.user.id,
      variantId,
      quantity
    );

    return res.status(200).json({
      success: true,
      message: "Product added to cart.",
      cart,
    });
  } catch (error) {
    handleError(error, res, next);
  }
}

// PATCH /api/v1/cart/items/:id
export async function updateCartItem(req, res, next) {
  try {
    const { quantity } = req.body ?? {};

    if (!Number.isInteger(quantity)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_QUANTITY",
        message: "Quantity must be a whole number.",
      });
    }

    const cart = await updateCartItemService(
      req.user.id,
      req.params.id,
      quantity
    );

    return res.status(200).json({
      success: true,
      message: "Cart quantity updated.",
      cart,
    });
  } catch (error) {
    handleError(error, res, next);
  }
}

// DELETE /api/v1/cart/items/:id
export async function removeCartItem(req, res, next) {
  try {
    const cart = await removeCartItemService(
      req.user.id,
      req.params.id
    );

    return res.status(200).json({
      success: true,
      message: "Product removed from cart.",
      cart,
    });
  } catch (error) {
    handleError(error, res, next);
  }
}

// DELETE /api/v1/cart
export async function clearCart(req, res, next) {
  try {
    const cart = await clearCartService(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Cart cleared successfully.",
      cart,
    });
  } catch (error) {
    handleError(error, res, next);
  }
}
