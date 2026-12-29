import { randomBytes } from "node:crypto";
import { prisma } from "../../config/database.js";

function checkoutError(message, statusCode, code) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function generateOrderNumber() {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  const suffix = randomBytes(4).toString("hex").toUpperCase();
  return `SMM-${date}-${suffix}`;
}

function orderInclude() {
  return {
    items: true,
    payment: true,
    statusHistory: {
      orderBy: { createdAt: "asc" },
    },
  };
}

export async function createCheckoutOrder(userId, input, idempotencyKey) {
  if (!idempotencyKey || idempotencyKey.length > 128) {
    throw checkoutError(
      "A valid Idempotency-Key header is required.",
      400,
      "INVALID_IDEMPOTENCY_KEY"
    );
  }

  const { fulfillmentType, addressId, paymentMethod, notes } = input;

  if (!["DELIVERY", "PICKUP"].includes(fulfillmentType)) {
    throw checkoutError("Invalid fulfillment type.", 400, "INVALID_FULFILLMENT");
  }

  if (!["UPI", "COD"].includes(paymentMethod)) {
    throw checkoutError("Invalid payment method.", 400, "INVALID_PAYMENT_METHOD");
  }

  if (
    fulfillmentType === "DELIVERY" &&
    (typeof addressId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(addressId))
  ) {
    throw checkoutError(
      "Select a valid delivery address.",
      400,
      "ADDRESS_REQUIRED"
    );
  }

  if (fulfillmentType === "PICKUP" && addressId) {
    throw checkoutError(
      "An address must not be provided for store pickup.",
      400,
      "ADDRESS_NOT_ALLOWED"
    );
  }

  if (notes !== undefined && (typeof notes !== "string" || notes.length > 500)) {
    throw checkoutError("Notes must be 500 characters or fewer.", 400, "INVALID_NOTES");
  }

  return prisma.$transaction(
    async (tx) => {
      // Return the original order if this request was already processed.
      const existingOrder = await tx.order.findUnique({
        where: {
          userId_idempotencyKey: { userId, idempotencyKey },
        },
        include: orderInclude(),
      });

      if (existingOrder) {
        return { order: existingOrder, replayed: true };
      }

      const settings = await tx.storeSetting.findFirst();

      if (!settings || !settings.acceptingOrders) {
        throw checkoutError(
          "The store is not accepting orders right now.",
          409,
          "STORE_NOT_ACCEPTING_ORDERS"
        );
      }

      const cart = await tx.cart.findUnique({
        where: { userId },
        include: {
          items: {
            include: {
              variant: {
                include: { product: true },
              },
            },
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        throw checkoutError("Your cart is empty.", 400, "EMPTY_CART");
      }

      let subtotalPaise = 0;

      const orderItems = cart.items.map((item) => {
        const variant = item.variant;
        const product = variant.product;

        if (!product.isActive || !variant.isActive) {
          throw checkoutError(
            `${product.name} is no longer available.`,
            409,
            "PRODUCT_UNAVAILABLE"
          );
        }

        const availableQty = variant.stockOnHand - variant.reservedQty;

        if (availableQty < item.quantity) {
          throw checkoutError(
            `Insufficient stock for ${product.name}. Available quantity: ${Math.max(0, availableQty)}.`,
            409,
            "INSUFFICIENT_STOCK"
          );
        }

        if (
          !Number.isInteger(variant.pricePaise) ||
          variant.pricePaise < 0
        ) {
          throw checkoutError("Invalid product price.", 409, "INVALID_PRICE");
        }

        const lineTotalPaise = variant.pricePaise * item.quantity;
        subtotalPaise += lineTotalPaise;

        return {
          variantId: variant.id,
          productName: product.name,
          variantName: variant.name,
          sku: variant.sku,
          quantity: item.quantity,
          unitPricePaise: variant.pricePaise,
          totalPaise: lineTotalPaise,
          reservedQty: variant.reservedQty,
          stockOnHand: variant.stockOnHand,
        };
      });

      if (subtotalPaise < settings.minimumOrderPaise) {
        throw checkoutError(
          `Minimum order value is ₹${(settings.minimumOrderPaise / 100).toFixed(2)}.`,
          400,
          "MINIMUM_ORDER_NOT_MET"
        );
      }

      let address = null;

      if (fulfillmentType === "DELIVERY") {
        address = await tx.address.findFirst({
          where: { id: addressId, userId },
        });

        if (!address) {
          throw checkoutError(
            "The selected delivery address was not found.",
            404,
            "ADDRESS_NOT_FOUND"
          );
        }

        const serviceable = await tx.serviceablePincode.findFirst({
          where: {
            pincode: address.pincode,
            isActive: true,
          },
        });

        if (!serviceable) {
          throw checkoutError(
            "We currently do not deliver to this pincode.",
            400,
            "PINCODE_NOT_SERVICEABLE"
          );
        }
      }

      const deliveryFeePaise =
        fulfillmentType === "DELIVERY" ? settings.deliveryFeePaise : 0;

      const totalPaise = subtotalPaise + deliveryFeePaise;
      const now = new Date();

      // Temporary reservation lifetime. An expiry worker must release
      // expired reservations before this can be considered production-ready.
      const expiresAt = new Date(
        now.getTime() + (paymentMethod === "UPI" ? 15 : 30) * 60 * 1000
      );

      const order = await tx.order.create({
        data: {
          orderNumber: generateOrderNumber(),
          userId,
          addressId: address?.id ?? null,
          addressSnapshot: address
            ? {
                fullName: address.fullName,
                phone: address.phone,
                addressLine1: address.addressLine1,
                addressLine2: address.addressLine2,
                landmark: address.landmark,
                city: address.city,
                state: address.state,
                pincode: address.pincode,
              }
            : undefined,
          fulfillmentType,
          status: paymentMethod === "COD" ? "CONFIRMED" : "PENDING",
          paymentMethod,
          paymentStatus: "PENDING",
          subtotalPaise,
          discountPaise: 0,
          deliveryFeePaise,
          totalPaise,
          idempotencyKey,
          notes: notes?.trim() || null,
          items: {
            create: orderItems.map((item) => ({
              variantId: item.variantId,
              productName: item.productName,
              variantName: item.variantName,
              sku: item.sku,
              quantity: item.quantity,
              unitPricePaise: item.unitPricePaise,
              totalPaise: item.totalPaise,
            })),
          },
          statusHistory: {
            create: {
              status: paymentMethod === "COD" ? "CONFIRMED" : "PENDING",
              note:
                paymentMethod === "COD"
                  ? "Order placed with cash on delivery."
                  : "Order created; awaiting online payment.",
            },
          },
          payment: {
            create: {
              method: paymentMethod,
              status: "PENDING",
              amountPaise: totalPaise,
            },
          },
        },
      });

      // Reserve stock using optimistic conditions to prevent two
      // concurrent checkouts from reserving the same available units.
      for (const item of orderItems) {
        const updated = await tx.productVariant.updateMany({
          where: {
            id: item.variantId,
            isActive: true,
            stockOnHand: item.stockOnHand,
            reservedQty: item.reservedQty,
          },
          data: {
            reservedQty: { increment: item.quantity },
          },
        });

        if (updated.count !== 1) {
          throw checkoutError(
            `Stock changed while placing your order. Please review ${item.productName} and try again.`,
            409,
            "STOCK_CHANGED"
          );
        }

        await tx.inventoryReservation.create({
          data: {
            orderId: order.id,
            variantId: item.variantId,
            quantity: item.quantity,
            status: "ACTIVE",
            expiresAt,
          },
        });
      }

      // Queue WhatsApp confirmation for COD orders.
      // UPI orders must wait until payment is successfully confirmed.
      if (paymentMethod === "COD") {
        await tx.outboxEvent.create({
          data: {
            eventType: "ORDER_STATUS_WHATSAPP",
            aggregateId: order.id,
            payload: {
              orderId: order.id,
              orderNumber: order.orderNumber,
              previousStatus: null,
              newStatus: "CONFIRMED",
           },
         },
       });
     }
      await tx.cartItem.deleteMany({
        where: { cartId: cart.id },
      });

      const completeOrder = await tx.order.findUnique({
        where: { id: order.id },
        include: orderInclude(),
      });

      return { order: completeOrder, replayed: false };
    },
    {
      isolationLevel: "Serializable",
      maxWait: 5000,
      timeout: 15000,
    }
  );
}

export async function getCustomerOrder(userId, orderId) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    include: orderInclude(),
  });

  if (!order) {
    throw checkoutError("Order not found.", 404, "ORDER_NOT_FOUND");
  }

  return order;
}

export async function getCustomerOrders(userId) {
  return prisma.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      items: true,
      payment: true,
      statusHistory: {
        orderBy: { createdAt: "asc" },
      },
    },
  });
}