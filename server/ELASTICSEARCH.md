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

On startup the API creates the `smm-products` index if needed and asynchronously rebuilds it from PostgreSQL in batches. Product creation, activation/deactivation and bulk imports also update the index. During initial indexing, PostgreSQL search remains active.

## Search behavior

The existing endpoint remains unchanged:

```http
GET /api/v1/products?search=amul%20milk&page=1&limit=12
```

Search relevance weights product name highest, then brand, category and description. Prefix matching, accent folding and typo tolerance are enabled. Category filters and active-product rules remain enforced. Returned product records and prices are still hydrated from PostgreSQL; Elasticsearch never becomes the source of truth.

## Production notes

Use a managed Elasticsearch deployment or a secured multi-node cluster, TLS, API-key credentials, snapshots and resource monitoring. The single-node Compose service is only for local development. For multi-instance production, move product-index updates to a durable outbox/worker so database writes and search indexing recover reliably after process failures.
