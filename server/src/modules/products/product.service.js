import { prisma } from "../../config/database.js";
import { searchProductIds } from "./product-search.service.js";

const productSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  brand: true,
  isFeatured: true,

  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },

  images: {
    orderBy: {
      sortOrder: "asc",
    },
    select: {
      id: true,
      imageUrl: true,
      altText: true,
      sortOrder: true,
    },
  },

  variants: {
    where: {
      isActive: true,
    },
    orderBy: {
      pricePaise: "asc",
    },
    select: {
      id: true,
      name: true,
      unit: true,
      mrpPaise: true,
      pricePaise: true,
      stockOnHand: true,
      reservedQty: true,
    },
  },
};

function addAvailableQuantity(product) {
  if (!product) return product;

  return {
    ...product,
    variants: product.variants.map(({ stockOnHand, reservedQty, ...variant }) => ({
      ...variant,
      availableQty: Math.max(0, stockOnHand - reservedQty),
    })),
  };
}

function buildOrderBy(sort) {
  return sort === "name_asc"
    ? { name: "asc" }
    : { createdAt: "desc" };
}

export async function getProducts({
  page,
  limit,
  search,
  category,
  sort,
}) {
  const baseWhere = {
    isActive: true,
    category: {
      isActive: true,
    },
  };

  const where = { ...baseWhere };

  if (category) {
    where.category.slug = category;
  }

  if (search) {
    where.OR = [
      {
        name: {
          contains: search,
          mode: "insensitive",
        },
      },
      {
        description: {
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
    ];
  }

  let products;
  let total;

  if (search) {
    try {
      const searchResult = await searchProductIds({ search, category, page, limit });
      if (searchResult) {
        total = searchResult.total;
        const documents = searchResult.ids.length
          ? await prisma.product.findMany({
              where: { ...baseWhere, id: { in: searchResult.ids } },
              select: productSelect,
            })
          : [];
        const byId = new Map(documents.map((product) => [product.id, product]));
        products = searchResult.ids.map((id) => byId.get(id)).filter(Boolean);
      }
    } catch (error) {
      console.error("Elasticsearch product search failed; using PostgreSQL fallback:", error.message);
    }
  }

  if (!products) {
    [products, total] = await prisma.$transaction([
      prisma.product.findMany({
        where,
        select: productSelect,
        orderBy: buildOrderBy(sort),
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);
  }

  return {
    products: products.map(addAvailableQuantity),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
}

export async function getProductBySlug(slug) {
  const product = await prisma.product.findFirst({
    where: {
      slug,
      isActive: true,
      category: {
        isActive: true,
      },
    },
    select: productSelect,
  });

  return addAvailableQuantity(product);
}