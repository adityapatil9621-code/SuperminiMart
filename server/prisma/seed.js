
import { PrismaClient } from "../src/generated/prisma/client.js";

const prisma = new PrismaClient();

const categories = [
  {
    name: "Fruits & Vegetables",
    slug: "fruits-vegetables",
    description: "Fresh fruits and everyday vegetables",
    sortOrder: 1,
  },
  {
    name: "Dairy & Bakery",
    slug: "dairy-bakery",
    description: "Milk, dairy products and bakery essentials",
    sortOrder: 2,
  },
  {
    name: "Snacks",
    slug: "snacks",
    description: "Biscuits, chips and delicious snacks",
    sortOrder: 3,
  },
  {
    name: "Beverages",
    slug: "beverages",
    description: "Juices, water and refreshing drinks",
    sortOrder: 4,
  },
  {
    name: "Staples",
    slug: "staples",
    description: "Rice, flour, pulses and kitchen essentials",
    sortOrder: 5,
  },
  {
    name: "Personal Care",
    slug: "personal-care",
    description: "Daily hygiene and personal care products",
    sortOrder: 6,
  },
];

const products = [
  {
    categorySlug: "fruits-vegetables",
    name: "Fresh Apples",
    slug: "fresh-apples",
    description: "Fresh and crunchy apples",
    brand: "Farm Fresh",
    sku: "FRU-APP-001",
    variantName: "500 g",
    unit: "500 g",
    mrpPaise: 12000,
    pricePaise: 10000,
  },
  {
    categorySlug: "fruits-vegetables",
    name: "Fresh Bananas",
    slug: "fresh-bananas",
    description: "Naturally ripened bananas",
    brand: "Farm Fresh",
    sku: "FRU-BAN-001",
    variantName: "1 dozen",
    unit: "12 pieces",
    mrpPaise: 7000,
    pricePaise: 6000,
  },
  {
    categorySlug: "fruits-vegetables",
    name: "Potatoes",
    slug: "potatoes",
    description: "Fresh everyday potatoes",
    brand: "Farm Fresh",
    sku: "VEG-POT-001",
    variantName: "1 kg",
    unit: "1 kg",
    mrpPaise: 4000,
    pricePaise: 3000,
  },

  {
    categorySlug: "dairy-bakery",
    name: "Fresh Toned Milk",
    slug: "fresh-toned-milk",
    description: "Fresh toned milk",
    brand: "Daily Dairy",
    sku: "DAI-MIL-001",
    variantName: "500 ml",
    unit: "500 ml",
    mrpPaise: 3000,
    pricePaise: 2800,
  },
  {
    categorySlug: "dairy-bakery",
    name: "White Bread",
    slug: "white-bread",
    description: "Soft and fresh white bread",
    brand: "Daily Bakery",
    sku: "BAK-BRE-001",
    variantName: "400 g",
    unit: "400 g",
    mrpPaise: 4000,
    pricePaise: 3500,
  },
  {
    categorySlug: "dairy-bakery",
    name: "Butter",
    slug: "butter",
    description: "Creamy salted butter",
    brand: "Daily Dairy",
    sku: "DAI-BUT-001",
    variantName: "100 g",
    unit: "100 g",
    mrpPaise: 6500,
    pricePaise: 6000,
  },

  {
    categorySlug: "snacks",
    name: "Potato Chips",
    slug: "potato-chips",
    description: "Crispy salted potato chips",
    brand: "Snack Time",
    sku: "SNK-CHP-001",
    variantName: "50 g",
    unit: "50 g",
    mrpPaise: 2000,
    pricePaise: 2000,
  },
  {
    categorySlug: "snacks",
    name: "Butter Biscuits",
    slug: "butter-biscuits",
    description: "Crunchy butter biscuits",
    brand: "Snack Time",
    sku: "SNK-BIS-001",
    variantName: "100 g",
    unit: "100 g",
    mrpPaise: 3000,
    pricePaise: 2500,
  },
  {
    categorySlug: "snacks",
    name: "Namkeen Mixture",
    slug: "namkeen-mixture",
    description: "Traditional spicy namkeen mixture",
    brand: "Snack Time",
    sku: "SNK-NAM-001",
    variantName: "200 g",
    unit: "200 g",
    mrpPaise: 6000,
    pricePaise: 5500,
  },

  {
    categorySlug: "beverages",
    name: "Orange Juice",
    slug: "orange-juice",
    description: "Refreshing orange fruit drink",
    brand: "Fresh Sip",
    sku: "BEV-ORG-001",
    variantName: "1 L",
    unit: "1 L",
    mrpPaise: 11000,
    pricePaise: 9500,
  },
  {
    categorySlug: "beverages",
    name: "Packaged Drinking Water",
    slug: "packaged-water",
    description: "Packaged drinking water",
    brand: "Fresh Sip",
    sku: "BEV-WAT-001",
    variantName: "1 L",
    unit: "1 L",
    mrpPaise: 2000,
    pricePaise: 2000,
  },
  {
    categorySlug: "beverages",
    name: "Cola Soft Drink",
    slug: "cola-soft-drink",
    description: "Chilled cola soft drink",
    brand: "Fresh Sip",
    sku: "BEV-COL-001",
    variantName: "750 ml",
    unit: "750 ml",
    mrpPaise: 4500,
    pricePaise: 4000,
  },

  {
    categorySlug: "staples",
    name: "Basmati Rice",
    slug: "basmati-rice",
    description: "Long-grain basmati rice",
    brand: "Kitchen Essentials",
    sku: "STA-RIC-001",
    variantName: "1 kg",
    unit: "1 kg",
    mrpPaise: 14000,
    pricePaise: 12500,
  },
  {
    categorySlug: "staples",
    name: "Wheat Flour",
    slug: "wheat-flour",
    description: "Whole wheat flour for everyday cooking",
    brand: "Kitchen Essentials",
    sku: "STA-FLR-001",
    variantName: "5 kg",
    unit: "5 kg",
    mrpPaise: 25000,
    pricePaise: 23000,
  },
  {
    categorySlug: "staples",
    name: "Toor Dal",
    slug: "toor-dal",
    description: "Quality toor dal",
    brand: "Kitchen Essentials",
    sku: "STA-DAL-001",
    variantName: "1 kg",
    unit: "1 kg",
    mrpPaise: 16000,
    pricePaise: 14500,
  },

  {
    categorySlug: "personal-care",
    name: "Bathing Soap",
    slug: "bathing-soap",
    description: "Daily bathing soap",
    brand: "Daily Care",
    sku: "PER-SOA-001",
    variantName: "100 g",
    unit: "100 g",
    mrpPaise: 4000,
    pricePaise: 3500,
  },
  {
    categorySlug: "personal-care",
    name: "Shampoo",
    slug: "shampoo",
    description: "Everyday hair care shampoo",
    brand: "Daily Care",
    sku: "PER-SHA-001",
    variantName: "180 ml",
    unit: "180 ml",
    mrpPaise: 12000,
    pricePaise: 10500,
  },
  {
    categorySlug: "personal-care",
    name: "Toothpaste",
    slug: "toothpaste",
    description: "Daily oral care toothpaste",
    brand: "Daily Care",
    sku: "PER-TOO-001",
    variantName: "150 g",
    unit: "150 g",
    mrpPaise: 10000,
    pricePaise: 9000,
  },
];

async function main() {
  console.log("Starting Super Mini Mart database seeding...");

  const categoryIds = new Map();

  for (const category of categories) {
    const savedCategory = await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        sortOrder: category.sortOrder,
        isActive: true,
      },
      create: category,
    });

    categoryIds.set(category.slug, savedCategory.id);
    console.log(`Category ready: ${savedCategory.name}`);
  }

  for (const product of products) {
    const categoryId = categoryIds.get(product.categorySlug);

    if (!categoryId) {
      throw new Error(
        `Category not found: ${product.categorySlug}`
      );
    }

    const savedProduct = await prisma.product.upsert({
      where: { slug: product.slug },
      update: {
        name: product.name,
        description: product.description,
        brand: product.brand,
        categoryId,
        isActive: true,
      },
      create: {
        name: product.name,
        slug: product.slug,
        description: product.description,
        brand: product.brand,
        categoryId,
        isActive: true,
        isFeatured: false,
      },
    });

    await prisma.productVariant.upsert({
      where: { sku: product.sku },
      update: {
        name: product.variantName,
        unit: product.unit,
        mrpPaise: product.mrpPaise,
        pricePaise: product.pricePaise,
        isActive: true,
      },
      create: {
        productId: savedProduct.id,
        sku: product.sku,
        name: product.variantName,
        unit: product.unit,
        mrpPaise: product.mrpPaise,
        pricePaise: product.pricePaise,
        stockOnHand: 100,
        reservedQty: 0,
        isActive: true,
      },
    });

    console.log(`Product ready: ${savedProduct.name}`);
  }

  console.log("Database seeding completed.");
}

main()
  .catch((error) => {
    console.error("Database seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
