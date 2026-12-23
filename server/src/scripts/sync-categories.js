import { prisma } from "../config/database.js";

const categories = [
  {
    name: "Fresh Fruits",
    slug: "fresh-fruits",
    description: "Fresh seasonal fruits",
    sortOrder: 1,
  },
  {
    name: "Vegetables",
    slug: "vegetables",
    description: "Fresh everyday vegetables",
    sortOrder: 2,
  },
  {
    name: "Dairy & Eggs",
    slug: "dairy-eggs",
    description: "Milk, dairy products and eggs",
    sortOrder: 3,
  },
  {
    name: "Bakery",
    slug: "bakery",
    description: "Bread and freshly baked products",
    sortOrder: 4,
  },
  {
    name: "Snacks",
    slug: "snacks",
    description: "Biscuits, chips and namkeen",
    sortOrder: 5,
  },
  {
    name: "Beverages",
    slug: "beverages",
    description: "Juices and refreshing drinks",
    sortOrder: 6,
  },
  {
    name: "Staples",
    slug: "staples",
    description: "Rice, flour, pulses and kitchen essentials",
    sortOrder: 7,
  },
  {
    name: "Personal Care",
    slug: "personal-care",
    description: "Daily hygiene and personal care products",
    sortOrder: 8,
  },
];

async function main() {
  console.log("Synchronizing store categories...");

  const categoryIds = {};

  // Rename existing categories where possible, preserving their IDs.
  const existingRenames = [
    {
      oldSlug: "fruits-vegetables",
      newSlug: "fresh-fruits",
      name: "Fresh Fruits",
    },
    {
      oldSlug: "dairy-bakery",
      newSlug: "dairy-eggs",
      name: "Dairy & Eggs",
    },
  ];

  for (const item of existingRenames) {
    const existing = await prisma.category.findUnique({
      where: { slug: item.oldSlug },
    });

    if (existing) {
      const updated = await prisma.category.update({
        where: { id: existing.id },
        data: {
          name: item.name,
          slug: item.newSlug,
          isActive: true,
        },
      });

      console.log(`Renamed category: ${updated.name}`);
    }
  }

  // Create or update the eight official categories.
  for (const category of categories) {
    const saved = await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        sortOrder: category.sortOrder,
        isActive: true,
      },
      create: {
        ...category,
        isActive: true,
      },
    });

    categoryIds[category.slug] = saved.id;
    console.log(`Ready: ${saved.name}`);
  }

  // Move existing seeded products into the correct categories.
  const productMappings = {
    vegetables: ["potatoes"],
    bakery: ["white-bread"],
  };

  for (const [categorySlug, productSlugs] of Object.entries(
    productMappings
  )) {
    const result = await prisma.product.updateMany({
      where: {
        slug: { in: productSlugs },
      },
      data: {
        categoryId: categoryIds[categorySlug],
      },
    });

    console.log(
      `Moved ${result.count} products to ${categorySlug}`
    );
  }

  // Report products that may need manual category reassignment.
  const oldCategoryProducts = await prisma.product.findMany({
    where: {
      categoryId: {
        in: [
          categoryIds["fresh-fruits"],
          categoryIds["dairy-eggs"],
        ],
      },
    },
    select: {
      name: true,
      slug: true,
      category: {
        select: { name: true },
      },
    },
  });

  console.log("\nProducts remaining in Fresh Fruits / Dairy & Eggs:");
  console.table(
    oldCategoryProducts.map((product) => ({
      product: product.name,
      slug: product.slug,
      category: product.category.name,
    }))
  );

  console.log("\nCategory synchronization completed.");
}

main()
  .catch((error) => {
    console.error("Category synchronization failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });