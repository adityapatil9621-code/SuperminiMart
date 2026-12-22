import {
  createCheckoutOrder,
  getCustomerOrder,
    getCustomerOrders,
} from "./checkout.service.js";

function handleError(error, res, next) {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      code: error.code ?? "CHECKOUT_ERROR",
      message: error.message,
    });
  }

  next(error);
}

export async function createOrder(req, res, next) {
  try {
    const { fulfillmentType, addressId, paymentMethod, notes } =
      req.body ?? {};

    const result = await createCheckoutOrder(
      req.user.id,
      { fulfillmentType, addressId, paymentMethod, notes },
      req.get("Idempotency-Key")
    );

    return res.status(result.replayed ? 200 : 201).json({
      success: true,
      message: result.replayed
        ? "Existing order returned."
        : "Order created successfully.",
      order: result.order,
      replayed: result.replayed,
    });
  } catch (error) {
    handleError(error, res, next);
  }
}

export async function getOrder(req, res, next) {
  try {
    const order = await getCustomerOrder(req.user.id, req.params.orderId);

    return res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    handleError(error, res, next);
  }
}

export async function listCustomerOrders(req, res, next) {
  try {
    const orders = await getCustomerOrders(req.user.id);

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    next(error);
  }
}