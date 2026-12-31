import { env } from "../../config/env.js";
import { prisma } from "../../config/database.js";
import { logger } from "../../shared/logger.js";

const INDEX = "smm-products";
const enabled = env.ELASTICSEARCH_ENABLED && Boolean(env.ELASTICSEARCH_URL);
let indexReady = false;

function endpoint(path) {
  return `${env.ELASTICSEARCH_URL.replace(/\/$/, "")}${path}`;
}

async function request(path, options = {}) {
  if (!enabled) throw new Error("Elasticsearch is disabled.");
  const headers = { "content-type": "application/json", ...(options.headers || {}) };
  if (env.ELASTICSEARCH_API_KEY) headers.authorization = `ApiKey ${env.ELASTICSEARCH_API_KEY}`;
  const response = await fetch(endpoint(path), { ...options, headers, signal: AbortSignal.timeout(5000) });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Elasticsearch request failed (${response.status}): ${detail.slice(0, 500)}`);
  }
  if (response.status === 204) return null;
  return response.json();
}

export function isSearchEngineEnabled() {
  return enabled;
}

export async function initializeProductIndex() {
  if (!enabled) return false;
  try {
    await request(`/${INDEX}`, { method: "PUT", body: JSON.stringify({
      settings: {
        index: { max_ngram_diff: 18 },
        analysis: {
          analyzer: {
            product_search: {
              type: "custom", tokenizer: "standard",
              filter: ["lowercase", "asciifolding", "edge_ngram_filter"]
            },
            product_search_query: {
              type: "custom", tokenizer: "standard",
              filter: ["lowercase", "asciifolding"]
            }
          },
          filter: { edge_ngram_filter: { type: "edge_ngram", min_gram: 2, max_gram: 20 } }
        }
      },
      mappings: { properties: {
        name: { type: "text", analyzer: "product_search", search_analyzer: "product_search_query", fields: { keyword: { type: "keyword" } } },
        brand: { type: "text", analyzer: "product_search", search_analyzer: "product_search_query" },
        description: { type: "text", analyzer: "product_search_query" },
        categoryName: { type: "text", analyzer: "product_search", search_analyzer: "product_search_query" },
        categorySlug: { type: "keyword" },
        isActive: { type: "boolean" },
        categoryActive: { type: "boolean" },
        sku: { type: "text", analyzer: "product_search", search_analyzer: "product_search_query" },
        isFeatured: { type: "boolean" },
        updatedAt: { type: "date" }
      } }
    }) });
    logger.info("Elasticsearch product index created");
  } catch (error) {
    if (!String(error.message).includes("resource_already_exists_exception")) throw error;
  }
  return true;
}

function toDocument(product) {
  return {
    name: product.name,
    brand: product.brand || "",
    description: product.description || "",
    categoryName: product.category?.name || "",
    categorySlug: product.category?.slug || "",
    isActive: product.isActive,
    categoryActive: product.category?.isActive ?? false,
    sku: (product.variants || []).map((variant) => variant.sku).join(" "),
    isFeatured: product.isFeatured,
    updatedAt: product.updatedAt
  };
}

export async function indexProduct(productId) {
  if (!enabled) return;
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: {
      category: { select: { name: true, slug: true, isActive: true } },
      variants: { select: { sku: true } }
    }
  });
  if (!product) {
    await request(`/${INDEX}/_doc/${encodeURIComponent(productId)}`, { method: "DELETE" }).catch(() => {});
    return;
  }
  await request(`/${INDEX}/_doc/${encodeURIComponent(product.id)}?refresh=wait_for`, {
    method: "PUT", body: JSON.stringify(toDocument(product))
  });
}

export async function rebuildProductIndex() {
  if (!enabled) return { indexed: 0 };
  await initializeProductIndex();
  let cursor;
  let indexed = 0;
  const batchSize = 500;
  while (true) {
    const products = await prisma.product.findMany({
      take: batchSize,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy: { id: "asc" },
      include: {
        category: { select: { name: true, slug: true, isActive: true } },
        variants: { select: { sku: true } }
      }
    });
    if (!products.length) break;
    const body = products.flatMap((product) => [
      JSON.stringify({ index: { _index: INDEX, _id: product.id } }),
      JSON.stringify(toDocument(product))
    ]).join("\n") + "\n";
    const result = await request(`/_bulk?refresh=false`, {
      method: "POST", headers: { "content-type": "application/x-ndjson" }, body
    });
    if (result.errors) {
      const failures = result.items.filter((item) => item.index?.error).slice(0, 3);
      throw new Error(`Elasticsearch bulk indexing failed: ${JSON.stringify(failures)}`);
    }
    indexed += products.length;
    cursor = products[products.length - 1].id;
    if (products.length < batchSize) break;
  }
  await request(`/${INDEX}/_refresh`, { method: "POST" });
  indexReady = true;
  logger.info({ indexed }, "Elasticsearch product index rebuilt");
  return { indexed };
}

export async function searchProductIds({ search, category, page, limit }) {
  if (!enabled || !indexReady || !search) return null;
  const result = await request(`/${INDEX}/_search`, {
    method: "POST",
    body: JSON.stringify({
      from: (page - 1) * limit,
      size: limit,
      track_total_hits: true,
      query: {
        bool: {
          must: [{ multi_match: {
            query: search,
            fields: ["name^5", "sku^4", "brand^3", "categoryName^2", "description"],
            type: "best_fields",
            fuzziness: "AUTO"
          } }],
          filter: [
            { term: { isActive: true } },
            { term: { categoryActive: true } },
            ...(category ? [{ term: { categorySlug: category } }] : [])
          ]
        }
      },
      sort: [{ _score: "desc" }, { updatedAt: "desc" }]
    })
  });
  return {
    ids: result.hits.hits.map((hit) => hit._id),
    total: typeof result.hits.total === "number" ? result.hits.total : result.hits.total.value
  };
}
