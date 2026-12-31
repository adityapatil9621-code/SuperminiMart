import { env } from "../../config/env.js";
import { prisma } from "../../config/database.js";
import { logger } from "../../shared/logger.js";

// Versioned index: SKU changes from analyzed text to exact keyword values.
const INDEX = "smm-products-v2";
const enabled = env.ELASTICSEARCH_ENABLED && Boolean(env.ELASTICSEARCH_URL);
let indexReady = false;

function endpoint(path) {
  return `${env.ELASTICSEARCH_URL.replace(/\/$/, "")}${path}`;
}

async function request(path, options = {}) {
  if (!enabled) throw new Error("Elasticsearch is disabled.");
  const headers = { "content-type": "application/json", ...(options.headers || {}) };
  if (env.ELASTICSEARCH_API_KEY) headers.authorization = `ApiKey ${env.ELASTICSEARCH_API_KEY}`;
  const response = await fetch(endpoint(path), {
    ...options,
    headers,
    signal: AbortSignal.timeout(10000)
  });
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
    await request(`/${INDEX}`, {
      method: "PUT",
      body: JSON.stringify({
        settings: {
          number_of_shards: 1,
          number_of_replicas: 1,
          analysis: {
            analyzer: {
              product_search: {
                type: "custom",
                tokenizer: "standard",
                filter: ["lowercase", "asciifolding", "edge_ngram_filter"]
              },
              product_search_query: {
                type: "custom",
                tokenizer: "standard",
                filter: ["lowercase", "asciifolding"]
              }
            },
            filter: {
              edge_ngram_filter: { type: "edge_ngram", min_gram: 2, max_gram: 20 }
            }
          }
        },
        mappings: {
          dynamic: "strict",
          properties: {
            name: {
              type: "text",
              analyzer: "product_search",
              search_analyzer: "product_search_query",
              fields: { keyword: { type: "keyword", ignore_above: 256 } }
            },
            brand: { type: "text", analyzer: "product_search", search_analyzer: "product_search_query" },
            description: { type: "text", analyzer: "product_search_query" },
            categoryName: { type: "text", analyzer: "product_search", search_analyzer: "product_search_query" },
            categorySlug: { type: "keyword" },
            isActive: { type: "boolean" },
            categoryActive: { type: "boolean" },
            sku: { type: "keyword" },
            isFeatured: { type: "boolean" },
            updatedAt: { type: "date" }
          }
        }
      })
    });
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
    sku: (product.variants || []).map((variant) => variant.sku.trim().toUpperCase()),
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
    await request(`/${INDEX}/_doc/${encodeURIComponent(productId)}?refresh=wait_for`, {
      method: "DELETE"
    }).catch((error) => {
      if (!String(error.message).includes("(404)")) throw error;
    });
    return;
  }
  await request(`/${INDEX}/_doc/${encodeURIComponent(product.id)}?refresh=wait_for`, {
    method: "PUT",
    body: JSON.stringify(toDocument(product))
  });
}

export async function rebuildProductIndex() {
  if (!enabled) return { indexed: 0 };
  indexReady = false;
  await initializeProductIndex();

  // A clean rebuild also removes documents for products deleted from PostgreSQL.
  await request(`/${INDEX}/_delete_by_query?refresh=true&conflicts=proceed`, {
    method: "POST",
    body: JSON.stringify({ query: { match_all: {} } })
  });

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
      method: "POST",
      headers: { "content-type": "application/x-ndjson" },
      body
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
  if (!enabled || !indexReady || !search?.trim()) return null;

  const normalized = search.trim().toUpperCase();
  const filters = [
    { term: { isActive: true } },
    { term: { categoryActive: true } },
    ...(category ? [{ term: { categorySlug: category } }] : [])
  ];

  async function runSearch(query) {
    return request(`/${INDEX}/_search`, {
      method: "POST",
      body: JSON.stringify({
        from: (page - 1) * limit,
        size: limit,
        track_total_hits: true,
        query: { bool: { must: [query], filter: filters } },
        sort: [{ _score: "desc" }, { updatedAt: "desc" }]
      })
    });
  }

  function toPage(result) {
    return {
      ids: result.hits.hits.map((hit) => hit._id),
      total: typeof result.hits.total === "number"
        ? result.hits.total
        : result.hits.total.value
    };
  }

  // SKU lookup has strict precedence. Never mix SKU hits with fuzzy text hits:
  // an exact SKU returns only that product; a prefix returns only SKU-prefix matches.
  const exactSku = await runSearch({ term: { sku: normalized } });
  if (exactSku.hits.total.value > 0) return toPage(exactSku);

  const skuPrefix = await runSearch({ prefix: { sku: normalized } });
  if (skuPrefix.hits.total.value > 0) return toPage(skuPrefix);

  // Only fall back to typo-tolerant product text search when no SKU matched.
  const textResults = await runSearch({
    multi_match: {
      query: search.trim(),
      fields: ["name^5", "brand^3", "categoryName^2", "description"],
      type: "best_fields",
      fuzziness: "AUTO"
    }
  });
  return toPage(textResults);
}


/**
 * Persist an index operation in PostgreSQL in the same transaction as the
 * product mutation. The outbox worker retries delivery if Elasticsearch is down.
 */
export async function enqueueProductIndex(tx, productId) {
  if (!enabled) return null;
  return tx.outboxEvent.create({
    data: {
      eventType: "PRODUCT_INDEX_UPSERT",
      aggregateId: productId,
      payload: { productId },
    },
  });
}

export async function enqueueProductIndexRebuild(reason = "scheduled-reconciliation") {
  if (!enabled) return null;
  return prisma.outboxEvent.create({
    data: {
      eventType: "PRODUCT_INDEX_REBUILD",
      aggregateId: "product-catalog",
      payload: { reason },
    },
  });
}

export async function processProductIndexEvent(event) {
  if (event.eventType === "PRODUCT_INDEX_REBUILD") {
    return rebuildProductIndex();
  }
  const productId = event.payload?.productId || event.aggregateId;
  if (!productId) throw new Error("Product index event is missing productId.");
  await indexProduct(productId);
  return { productId };
}
