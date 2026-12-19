
import { prisma } from "../../config/database.js";

const MINIMUM_ORDER_PAISE = 29900;
const MAX_ITEM_QUANTITY = 99;

function createCartError(message, statusCode, code) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

const cartInclude = {
  items: {
    orderBy: {
      createdAt: "asc",
    },
    include: {
      variant: {
        include: {
          product: {
            include: {
              images: {
                orderBy: {
                  sortOrder: "asc",
                },
                take: 1,
              },
            },
          },
        },
      },
    },
  },
};

async function getOrCreateCart(userId) {
  return prisma.cart.upsert({
    where: {
      userId,
    },
    update: {},
    create: {
      userId,
    },
    include: cartInclude,
  });
}

function formatCart(cart) {
  const items = cart.items.map((item) => {
    const variant = item.variant;
    const product = variant.product;

    const availableQty = Math.max(
      0,
      variant.stockOnHand - variant.reservedQty
    );

    return {
      id: item.id,
      variantId: variant.id,
      productId: product.id,
      name: product.name,
      slug: product.slug,
      brand: product.brand,
      variantName: variant.name,
      unit: variant.unit,
      sku: variant.sku,
      image: product.images[0]?.imageUrl ?? null,
      pricePaise: variant.pricePaise,
      mrpPaise: variant.mrpPaise,
      quantity: item.quantity,
      availableQty,
      lineTotalPaise: variant.pricePaise * item.quantity,
      isAvailable:
        product.isActive &&
        variant.isActive &&
        availableQty >= item.quantity,
    };
  });

  const subtotalPaise = items.reduce(
    (total, item) => total + item.lineTotalPaise,
    0
  );

  const totalItems = items.reduce(
    (total, item) => total + item.quantity,
    0
  );

  return {
    id: cart.id,
    items,
    totalItems,
    subtotalPaise,
    minimumOrderPaise: MINIMUM_ORDER_PAISE,
    minimumOrderMet: subtotalPaise >= MINIMUM_ORDER_PAISE,
    remainingForMinimumOrderPaise: Math.max(
      0,
      MINIMUM_ORDER_PAISE - subtotalPaise
    ),
    hasUnavailableItems: items.some((item) => !item.isAvailable),
    updatedAt: cart.updatedAt,
  };
}

export async function getCart(userId) {
  const cart = await getOrCreateCart(userId);
  return formatCart(cart);
}

export async function addCartItem(userId, variantId, quantity) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ITEM_QUANTITY) {
    throw createCartError(
      `Quantity must be between 1 and ${MAX_ITEM_QUANTITY}.`,
      400,
      "INVALID_QUANTITY"
    );
  }

  await prisma.$transaction(
    async (tx) => {
      const variant = await tx.productVariant.findFirst({
        where: {
          id: variantId,
          isActive: true,
          product: {
            isActive: true,
          },
        },
        select: {
          id: true,
          stockOnHand: true,
          reservedQty: true,
        },
      });

      if (!variant) {
        throw createCartError(
          "This product variant is unavailable.",
          404,
          "VARIANT_NOT_FOUND"
        );
      }

      const cart = await tx.cart.upsert({
        where: {
          userId,
        },
        update: {},
        create: {
          userId,
        },
        select: {
          id: true,
        },
      });

      const existingItem = await tx.cartItem.findUnique({
        where: {
          cartId_variantId: {
            cartId: cart.id,
            variantId,
          },
        },
        select: {
          quantity: true,
        },
      });

      const newQuantity = (existingItem?.quantity ?? 0) + quantity;

      const availableQty = variant.stockOnHand - variant.reservedQty;

      if (availableQty <= 0) {
        throw createCartError(
          "This product is currently out of stock.",
          409,
          "OUT_OF_STOCK"
        );
      }

      if (newQuantity > availableQty) {
        throw createCartError(
          `Only ${availableQty} units are currently available.`,
          409,
          "INSUFFICIENT_STOCK"
        );
      }

      await tx.cartItem.upsert({
        where: {
          cartId_variantId: {
            cartId: cart.id,
            variantId,
          },
        },
        update: {
          quantity: newQuantity,
        },
        create: {
          cartId: cart.id,
          variantId,
          quantity,
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );

  return getCart(userId);
}

export async function updateCartItem(userId, itemId, quantity) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ITEM_QUANTITY) {
    throw createCartError(
      `Quantity must be between 1 and ${MAX_ITEM_QUANTITY}.`,
      400,
      "INVALID_QUANTITY"
    );
  }

  await prisma.$transaction(
    async (tx) => {
      const item = await tx.cartItem.findFirst({
        where: {
          id: itemId,
          cart: {
            userId,
          },
        },
        include: {
          variant: {
            include: {
              product: true,
            },
          },
        },
      });

      if (!item) {
        throw createCartError(
          "Cart item not found.",
          404,
          "CART_ITEM_NOT_FOUND"
        );
      }

      if (!item.variant.isActive || !item.variant.product.isActive) {
        throw createCartError(
          "This product is no longer available.",
          409,
          "PRODUCT_UNAVAILABLE"
        );
      }

      const availableQty =
        item.variant.stockOnHand - item.variant.reservedQty;

      if (quantity > availableQty) {
        throw createCartError(
          `Only ${Math.max(0, availableQty)} units are currently available.`,
          409,
          "INSUFFICIENT_STOCK"
        );
      }

      await tx.cartItem.update({
        where: {
          id: item.id,
        },
        data: {
          quantity,
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );

  return getCart(userId);
}

export async function removeCartItem(userId, itemId) {
  const item = await prisma.cartItem.findFirst({
    where: {
      id: itemId,
      cart: {
        userId,
      },
    },
    select: {
      id: true,
    },
  });

  if (!item) {
    throw createCartError(
      "Cart item not found.",
      404,
      "CART_ITEM_NOT_FOUND"
    );
  }

  await prisma.cartItem.delete({
    where: {
      id: item.id,
    },
  });

  return getCart(userId);
}

export async function clearCart(userId) {
  const cart = await prisma.cart.findUnique({
    where: {
      userId,
    },
    select: {
      id: true,
    },
  });

  if (cart) {
    await prisma.cartItem.deleteMany({
      where: {
        cartId: cart.id,
      },
    });
  }

  return getCart(userId);
}
