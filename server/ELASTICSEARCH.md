# Elasticsearch product search (local development)

Super Mini Mart keeps PostgreSQL as the source of truth. Elasticsearch is an optional search index for storefront text queries. If Elasticsearch is disabled, not ready, or unavailable, the product API automatically falls back to the existing PostgreSQL search.

## 1. Start Elasticsearch

From the `server` directory:

```bash
docker compose up -d elasticsearch
docker compose ps
```

Elasticsearch is exposed at `http://localhost:9200`. The local Compose service disables Elasticsearch security for development only. Do not expose this configuration to the public internet or reuse it in production.

## 2. Configure the API

Add these values to the server's local `.env` file:

```dotenv
ELASTICSEARCH_ENABLED=true
ELASTICSEARCH_URL=http://localhost:9200
```

For a remote secured cluster, use its HTTPS endpoint and set `ELASTICSEARCH_API_KEY` to the API key. Do not commit credentials.

## 3. Start the API

```bash
npm run dev
```

On startup the API creates the versioned `smm-products-v2` index if needed and queues an initial rebuild through the PostgreSQL outbox. Product creation, activation/deactivation and bulk imports write index events in the same PostgreSQL transaction as the product change. A worker processes those events with exponential retry; failed events are retained as `FAILED` dead letters. A full reconciliation rebuild is queued every six hours and on each API startup. During indexing or an Elasticsearch outage, PostgreSQL search remains active. During initial indexing, PostgreSQL search remains active.

## Search behavior

The existing endpoint remains unchanged:

```http
GET /api/v1/products?search=amul%20milk&page=1&limit=12
```

Search relevance weights product name highest, then brand, category and description. Prefix matching, accent folding and typo tolerance are enabled. Category filters and active-product rules remain enforced. Returned product records and prices are still hydrated from PostgreSQL; Elasticsearch never becomes the source of truth.

## Production notes

Use a managed Elasticsearch deployment or a secured multi-node cluster, TLS, API-key credentials, snapshots and resource monitoring. The single-node Compose service is only for local development. The API uses the existing PostgreSQL `OutboxEvent` table for durable product-index work. The outbox event is committed atomically with each product write, and the worker uses leases (`FOR UPDATE SKIP LOCKED`) so multiple API instances can safely claim work. Retries use exponential backoff (up to eight attempts); exhausted events remain in `FAILED` for operator review. Full-catalog reconciliation is queued at startup and every six hours to repair drift.

Inspect index events:

```sql
SELECT id, "eventType", "aggregateId", status, attempts, "availableAt", "createdAt"
FROM "OutboxEvent"
WHERE "eventType" IN ('PRODUCT_INDEX_UPSERT', 'PRODUCT_INDEX_REBUILD')
ORDER BY "createdAt" DESC
LIMIT 100;
```

Retry failed product-index events after resolving the underlying Elasticsearch issue:

```sql
UPDATE "OutboxEvent"
SET status = 'PENDING', attempts = 0, "availableAt" = NOW(), "processedAt" = NULL
WHERE status = 'FAILED'
  AND "eventType" IN ('PRODUCT_INDEX_UPSERT', 'PRODUCT_INDEX_REBUILD');
```

Any future category mutation path must enqueue a `PRODUCT_INDEX_REBUILD` event in the same transaction, because category name, slug and active state are denormalized into product documents.
