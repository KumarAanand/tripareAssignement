# Hotel Offer Orchestrator

Node.js 22 / TypeScript / Express / Temporal / Redis. Local development deployment using Docker Compose. No external supplier credentials required.

## Start
Install Docker Desktop (or Docker Engine with Compose v2), then run from this directory:

```sh
docker compose up --build -d
docker compose logs -f api worker
```

API: http://localhost:3000 ; Temporal UI: http://localhost:8233 . Wait until the worker reports it is running. Stop with `docker compose down`.

## API examples

```sh
curl 'http://localhost:3000/api/hotels?city=delhi'
curl 'http://localhost:3000/api/hotels?city=delhi&minPrice=5000&maxPrice=6000'
curl 'http://localhost:3000/api/hotels?city=jaipur'
curl -i 'http://localhost:3000/api/hotels?city=delhi&simulateDown=supplierA'
curl 'http://localhost:3000/health'
```

Delhi returns Lotus (4200, A), Holtin (5340, B), Radison (5900, A), Palace (8000, B), sorted by price. The range example returns Holtin and Radison. Unknown cities return `[]`. Bounds are inclusive and individually optional; invalid input returns 400. One supplier failure returns available offers with `X-Partial-Results: true`; both failures or workflow/storage failure return 503. Mock endpoints `/supplierA/hotels` and `/supplierB/hotels` accept optional `city` and `simulateDown=true`. Health probes both supplier HTTP endpoints; request-specific failure simulation does not change global health.

## Architecture
Express starts a unique Temporal workflow for each search. The worker invokes both HTTP activities concurrently using Promise.allSettled. Activities have bounded retries and HTTP timeouts. The deterministic workflow normalizes names (trim and lowercase), selects lowest price (ties prefer A), preserves the winning supplier commission, then invokes a Redis activity. External I/O stays outside workflow code.

Redis stores the entire deduplicated result in a per-search sorted set `hotels:<city>:<workflow-id>` with price scores and JSON offer members. A transaction replaces the snapshot and sets a five-minute TTL. `ZRANGEBYSCORE` performs inclusive filtering in Redis, including unbounded searches. Per-search keys avoid concurrent searches overwriting one another. Empty results have no sorted-set key (Redis does not store empty sets). Every request fetches fresh supplier data; this is snapshot storage, not a cache-hit optimization.

Inspect stored snapshots:

```sh
docker compose exec redis redis-cli --scan --pattern 'hotels:delhi:*'
# substitute a key from the previous command
docker compose exec redis redis-cli ZRANGEBYSCORE '<key>' 5000 6000
```

## Tests
`npm install` then `npm test` runs TypeScript compilation and pure deduplication unit tests. Import `postman_collection.json` into Postman and run the collection after Compose starts; it contains assertions for overlaps, ranges, empty city results, validation, health and partial supplier outage.

## GitHub submission
Create an empty GitHub repository, then run:

```sh
git init
git add .
git commit -m "Implement hotel offer orchestrator"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/hotel-offer-orchestrator.git
git push -u origin main
```

## Limitations
This is a local demonstration, not a production deployment. Temporal dev server and Redis are not configured for production durability, authentication or TLS. The Temporal CLI container uses a floating tag; pin a verified digest for reproducible deployment. Dependency installation and Docker integration could not be verified in the authoring environment; run the commands above before submission. Generate and commit package-lock.json after successful npm install, then switch Docker builds to npm ci.
