
import { prisma } from "../../config/database.js";
import { indexProduct } from "../products/product-search.service.js";

const ALLOWED_UNITS = new Set([
  "piece",
  "kg",
  "g",
  "litre",
  "ml",
  "pack",
  "packet",
  "dozen",
  "bottle",
  "box",
  "jar",
  "tin",
  "tray",
  "bunch",
]);

function validateProductVariants(variants) {
  if (!Array.isArray(variants) || variants.length === 0) {
    const error = new Error("At least one product variant is required.");
    error.status = 400;
    throw error;
  }

  for (const [index, variant] of variants.entries()) {
    const label = `Variant ${index + 1}`;

    if (!variant || !ALLOWED_UNITS.has(variant.unit)) {
      const error = new Error(
        `${label}: select a supported unit.`
      );
      error.status = 400;
      throw error;
    }

    if (
      !Number.isSafeInteger(variant.mrpPaise) ||
      variant.mrpPaise < 100 ||
      variant.mrpPaise % 100 !== 0
    ) {
      const error = new Error(
        `${label}: MRP must be a whole rupee amount of at least ₹1.`
      );
      error.status = 400;
      throw error;
    }

    if (
      !Number.isSafeInteger(variant.pricePaise) ||
      variant.pricePaise < 100 ||
      variant.pricePaise % 100 !== 0
    ) {
      const error = new Error(
        `${label}: selling price must be a whole rupee amount of at least ₹1.`
      );
      error.status = 400;
      throw error;
    }

    if (variant.pricePaise > variant.mrpPaise) {
      const error = new Error(
        `${label}: selling price cannot be higher than MRP.`
      );
      error.status = 400;
      throw error;
    }

    const stock = variant.stockOnHand ?? 0;

    if (!Number.isSafeInteger(stock) || stock < 0) {
      const error = new Error(
        `${label}: opening stock must be a whole number of 0 or more.`
      );
      error.status = 400;
      throw error;
    }

    if (
      typeof variant.sku !== "string" ||
      !variant.sku.trim() ||
      typeof variant.name !== "string" ||
      !variant.name.trim()
    ) {
      const error = new Error(
        `${label}: SKU and variant name are required.`
      );
      error.status = 400;
      throw error;
    }
  }
}

export async function getOverview() {
  const [
    products,
    orders,
    pendingOrders,
    customers,
    revenue,
    recent,
    variants,
  ] = await Promise.all([
    prisma.product.count({
      where: { isActive: true },
    }),

    prisma.order.count(),

    prisma.order.count({
      where: {
        status: {
          in: ["PENDING", "CONFIRMED", "PREPARING"],
        },
      },
    }),

    prisma.user.count({
      where: {
        role: "CUSTOMER",
        isActive: true,
      },
    }),

    prisma.order.aggregate({
      where: { paymentStatus: "PAID" },
      _sum: { totalPaise: true },
    }),

    prisma.order.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        totalPaise: true,
        status: true,
        createdAt: true,
        user: {
          select: {
            name: true,
            phone: true,
          },
        },
      },
    }),

    prisma.productVariant.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        sku: true,
        stockOnHand: true,
        reservedQty: true,
        product: {
          select: { name: true },
        },
      },
      orderBy: { stockOnHand: "asc" },
      take: 100,
    }),
  ]);

  return {
    stats: {
      products,
      orders,
      pendingOrders,
      customers,
      revenuePaise: revenue._sum.totalPaise || 0,
    },

    recentOrders: recent,

    lowStock: variants
      .map((v) => ({
        ...v,
        availableQty: v.stockOnHand - v.reservedQty,
      }))
      .filter((v) => v.availableQty <= 5)
      .slice(0, 12),
  };
}

export async function listAdminProducts(search = "") {
  return prisma.product.findMany({
    where: search
      ? {
          OR: [
            {
              name: {
                contains: search,
                mode: "insensitive",
              },
            },
            {
              brand: {
                contains: search,
                mode: "insensitive",
              },
            },
            {
              slug: {
                contains: search,
                mode: "insensitive",
              },
            },
          ],
        }
      : {},

    orderBy: { updatedAt: "desc" },
    take: 100,

    select: {
      id: true,
      name: true,
      slug: true,
      brand: true,
      isActive: true,

      category: {
        select: { name: true },
      },

      images: {
        orderBy: { sortOrder: "asc" },
        take: 1,
        select: { imageUrl: true },
      },

      variants: {
        select: {
          id: true,
          name: true,
          sku: true,
          pricePaise: true,
          stockOnHand: true,
          reservedQty: true,
          isActive: true,
        },
      },
    },
  });
}
export async function getAdminProductById(productId) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      name: true,
      slug: true,
      brand: true,
      description: true,
      isActive: true,

      category: {
        select: {
          id: true,
          name: true,
        },
      },

      images: {
        orderBy: [
          { sortOrder: "asc" },
          { createdAt: "asc" },
        ],
        select: {
          id: true,
          imageUrl: true,
          publicId: true,
          altText: true,
          sortOrder: true,
          createdAt: true,
        },
      },

      variants: {
        select: {
          id: true,
          name: true,
          sku: true,
          unit: true,
          mrpPaise: true,
          pricePaise: true,
          stockOnHand: true,
          reservedQty: true,
          isActive: true,
        },
      },
    },
  });

  if (!product) {
    const error = new Error("Product not found.");
    error.status = 404;
    throw error;
  }

  return product;
}

export async function listAdminOrders() {
  return prisma.order.findMany({
    take: 100,
    orderBy: { createdAt: "desc" },

    select: {
      id: true,
      orderNumber: true,
      fulfillmentType: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      totalPaise: true,
      createdAt: true,

      user: {
        select: {
          name: true,
          phone: true,
        },
      },

      items: {
        select: {
          productName: true,
          variantName: true,
          quantity: true,
        },
      },
    },
  });
}

export async function createAdminProduct(input) {
  // Validate all variants before writing to the database.
  validateProductVariants(input.variants);

  const createdProduct = await prisma.$transaction(async (tx) => {
    const category = await tx.category.findFirst({
      where: {
        id: input.categoryId,
        isActive: true,
      },
      select: { id: true },
    });

    if (!category) {
      const error = new Error(
        "Selected category is unavailable."
      );
      error.status = 400;
      throw error;
    }

    const slug =
      input.slug ||
      input.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    const product = await tx.product.create({
      data: {
        categoryId: input.categoryId,
        name: input.name.trim(),
        slug,
        description: input.description || null,
        brand: input.brand || null,
        isFeatured: Boolean(input.isFeatured),
        isActive: input.isActive !== false,

        variants: {
          create: input.variants.map((v) => ({
            sku: v.sku.trim(),
            name: v.name.trim(),
            unit: v.unit,
            mrpPaise: v.mrpPaise,
            pricePaise: v.pricePaise,
            stockOnHand: v.stockOnHand ?? 0,
          })),
        },
      },

      include: {
        category: true,
        variants: true,
        images: true,
      },
    });

    return product;
  });

  indexProduct(createdProduct.id).catch((error) => {
    console.error("Elasticsearch product indexing failed:", error.message);
  });
  return createdProduct;
}

export async function setProductActive(id, isActive) {
  const exists = await prisma.product.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!exists) {
    const error = new Error("Product not found.");
    error.status = 404;
    throw error;
  }

  const updated = await prisma.product.update({
    where: { id },
    data: { isActive: Boolean(isActive) },
    select: { id: true, name: true, isActive: true },
  });
  indexProduct(id).catch((error) => {
    console.error("Elasticsearch product indexing failed:", error.message);
  });
  return updated;
}

export async function adjustInventory(
  variantId,
  stockOnHand,
  note
) {
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: { id: variantId },
      select: {
        id: true,
        stockOnHand: true,
        reservedQty: true,
        sku: true,
      },
    });

    if (!variant) {
      const error = new Error(
        "Product variant not found."
      );
      error.status = 404;
      throw error;
    }

    if (stockOnHand < variant.reservedQty) {
      const error = new Error(
        "Stock cannot be lower than the quantity reserved for open orders."
      );
      error.status = 409;
      throw error;
    }

    const delta = stockOnHand - variant.stockOnHand;

    const updated = await tx.productVariant.update({
      where: { id: variantId },
      data: { stockOnHand },
    });

    if (delta !== 0) {
      await tx.inventoryMovement.create({
        data: {
          variantId,
          reason: "ADJUSTMENT",
          quantity: delta,
          note: note || "Admin stock adjustment",
        },
      });
    }

    return updated;
  });
}

export async function getInventory() {
  const variants = await prisma.productVariant.findMany({
    orderBy: { updatedAt: "desc" },

    select: {
      id: true,
      sku: true,
      name: true,
      unit: true,
      stockOnHand: true,
      reservedQty: true,

      product: {
        select: {
          name: true,
          isActive: true,
        },
      },

      movements: {
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          reason: true,
          quantity: true,
          note: true,
          createdAt: true,
        },
      },
    },
  });

  return variants.map((v) => ({
    ...v,
    availableQty: v.stockOnHand - v.reservedQty,
  }));
}


const ALLOWED_ORDER_TRANSITIONS = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: [
    "OUT_FOR_DELIVERY",
    "READY_FOR_PICKUP",
    "CANCELLED",
  ],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  READY_FOR_PICKUP: ["PICKED_UP"],
  DELIVERED: [],
  PICKED_UP: [],
  CANCELLED: [],
};

export async function updateAdminOrderStatus(
  orderId,
  nextStatus,
  note = "",
  paymentCollected = false
) {
  const validStatuses = Object.keys(ALLOWED_ORDER_TRANSITIONS);

  if (!validStatuses.includes(nextStatus)) {
    const error = new Error("Invalid order status.");
    error.status = 400;
    throw error;
  }

  return prisma.$transaction(
    async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          items: true,
          reservations: true,
          payment: true,
        },
      });

      if (!order) {
        const error = new Error("Order not found.");
        error.status = 404;
        throw error;
      }

      if (
        !ALLOWED_ORDER_TRANSITIONS[order.status].includes(
          nextStatus
        )
      ) {
        const error = new Error(
          `Cannot change order from ${order.status} to ${nextStatus}.`
        );
        error.status = 409;
        throw error;
      }

      // Validate fulfilment-specific status transitions.
      if (
        nextStatus === "OUT_FOR_DELIVERY" ||
        nextStatus === "DELIVERED"
      ) {
        if (order.fulfillmentType !== "DELIVERY") {
          const error = new Error(
            "This status is only valid for delivery orders."
          );
          error.status = 409;
          throw error;
        }
      }

      if (
        nextStatus === "READY_FOR_PICKUP" ||
        nextStatus === "PICKED_UP"
      ) {
        if (order.fulfillmentType !== "PICKUP") {
          const error = new Error(
            "This status is only valid for pickup orders."
          );
          error.status = 409;
          throw error;
        }
      }

      // UPI orders cannot proceed until payment is confirmed.
      if (
        order.paymentMethod === "UPI" &&
        order.paymentStatus !== "PAID" &&
        nextStatus !== "CANCELLED"
      ) {
        const error = new Error(
          "UPI payment must be successful before processing this order."
        );
        error.status = 409;
        throw error;
      }

      // Paid orders cannot be cancelled until a refund workflow exists.
      if (
        nextStatus === "CANCELLED" &&
        order.paymentStatus !== "PENDING"
      ) {
        const error = new Error(
          "This order cannot be cancelled because its payment is not pending. Process a refund first."
        );
        error.status = 409;
        throw error;
      }

      const isFulfilled = [
        "DELIVERED",
        "PICKED_UP",
      ].includes(nextStatus);

      // COD collection must be explicitly confirmed by the admin.
      if (
        isFulfilled &&
        order.paymentMethod === "COD" &&
        order.paymentStatus !== "PAID"
      ) {
        if (paymentCollected !== true) {
          const error = new Error(
            "Confirm that cash was collected before completing this order."
          );
          error.status = 409;
          throw error;
        }

        await tx.payment.update({
          where: { orderId },
          data: { status: "PAID" },
        });
      }

      // Cancel: release any active inventory reservations.
      if (nextStatus === "CANCELLED") {
        const activeReservations = order.reservations.filter(
          (reservation) => reservation.status === "ACTIVE"
        );

        for (const reservation of activeReservations) {
          const updated = await tx.productVariant.updateMany({
            where: {
              id: reservation.variantId,
              reservedQty: { gte: reservation.quantity },
            },
            data: {
              reservedQty: {
                decrement: reservation.quantity,
              },
            },
          });

          if (updated.count !== 1) {
            throw new Error(
              "Could not safely release reserved inventory."
            );
          }

          await tx.inventoryReservation.update({
            where: { id: reservation.id },
            data: { status: "RELEASED" },
          });
        }
      }

      // Fulfilment: consume reserved stock exactly once.
      if (isFulfilled) {
        for (const item of order.items) {
          const reservation = order.reservations.find(
            (entry) =>
              entry.variantId === item.variantId &&
              entry.status === "ACTIVE"
          );

          if (
            !reservation ||
            reservation.quantity !== item.quantity
          ) {
            throw new Error(
              `Active inventory reservation is missing for ${item.productName}.`
            );
          }

          const updated = await tx.productVariant.updateMany({
            where: {
              id: item.variantId,
              stockOnHand: { gte: item.quantity },
              reservedQty: { gte: item.quantity },
            },
            data: {
              stockOnHand: { decrement: item.quantity },
              reservedQty: { decrement: item.quantity },
            },
          });

          if (updated.count !== 1) {
            throw new Error(
              `Could not safely consume stock for ${item.productName}.`
            );
          }

          await tx.inventoryMovement.create({
            data: {
              variantId: item.variantId,
              reason: "SALE",
              quantity: -item.quantity,
              referenceId: order.id,
              note: `Order ${order.orderNumber} fulfilled.`,
            },
          });

          await tx.inventoryReservation.update({
            where: { id: reservation.id },
            data: { status: "CONSUMED" },
          });
        }
      }

      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: nextStatus,
          ...(isFulfilled &&
          order.paymentMethod === "COD"
            ? { paymentStatus: "PAID" }
            : {}),
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          status: nextStatus,
          note: note.trim() || null,
        },
      });

      // Persist the event for future asynchronous notifications.
      // Persist push notification event.
      await tx.outboxEvent.create({
       data: {
         eventType: "ORDER_STATUS_CHANGED",
         aggregateId: orderId,
         payload: {
           orderId,
           orderNumber: order.orderNumber,
           previousStatus: order.status,
            newStatus: nextStatus,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: "ORDER_STATUS_WHATSAPP",
          aggregateId: orderId,
          payload: {
            orderId,
            orderNumber: order.orderNumber,
            previousStatus: order.status,
            newStatus: nextStatus,
         },
       },
      });

      return tx.order.findUnique({
        where: { id: orderId },
        include: {
          items: true,
          payment: true,
          statusHistory: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
    },
    {
      isolationLevel: "Serializable",
      maxWait: 5000,
      timeout: 15000,
    }
  );
}
