/**
 * Module 2: Core Building Blocks (Lessons 4 - 11)
 */
module.exports = [
  // LESSON 4
  {
    title: 'Scalability — Vertical vs Horizontal',
    duration: '50',
    description:
      'Compare vertical vs horizontal scaling, why statelessness is mandatory for horizontal scale, and how to manage user sessions with sticky sessions, Redis, or JWTs.',
    sections: [
      {
        heading: '1. Vertical Scaling (Scale Up) vs. Horizontal Scaling (Scale Out)',
        paragraphs: [
          'Vertical scaling upgrades an existing machine with more CPU cores, RAM, or faster NVMe disks. It requires zero code changes and avoids distributed coordination bugs, making it ideal for early-stage startups or monolithic databases up to a point. However, vertical scaling hits physical hardware ceilings, gets exponentially expensive at high tiers, and leaves you with a single point of failure (SPOF).',
          'Horizontal scaling adds more commodity instances behind a load balancer. It offers near-linear capacity growth, zero-downtime rolling deployments, and resilience against single-node crashes. The catch is that your application tier must be stateless—any node must be able to serve any user request.',
        ],
        bulletPoints: [
          'Vertical Scaling: Simple, no network hops between threads, but hard ceiling + SPOF.',
          'Horizontal Scaling: Fault-tolerant, elastic auto-scaling, but requires stateless app servers and externalized state.',
        ],
      },
      {
        heading: '2. Statelessness & Session Management Trade-offs',
        paragraphs: [
          'If a server stores user login state in local RAM, a subsequent request routed to a different server will fail authentication. Sticky sessions (session affinity at the load balancer) route a user to the same server via cookies, but they break even load distribution and lose sessions if that server crashes.',
          'Production horizontal architectures use one of two stateless patterns: (1) Externalize session state into a shared, low-latency Redis cluster, or (2) Issue cryptographically signed, self-contained JWTs (JSON Web Tokens) that any server can verify locally without a DB lookup.',
        ],
        callout: {
          title: '⚠️ Common Mistake',
          body: 'Using sticky sessions as your primary scaling strategy. When an instance restarts during a deploy or auto-scale-in, all pinned users are logged out or dropped.',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Stateless JWT Auth Middleware (Express.js)',
          code: `const jwt = require('jsonwebtoken');

function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing bearer token' });
  }

  const token = authHeader.split(' ')[1];
  try {
    // Stateless verification using shared public/secret key — no local session RAM needed
    const decoded = jwt.verify(token, process.env.ACCESS_SECRET, { algorithms: ['HS256'] });
    req.user = { id: decoded.sub, role: decoded.role };
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}`,
        },
      },
      {
        heading: '3. Auto-Scaling & Graceful Shutdown',
        paragraphs: [
          'True horizontal elasticity pairs auto-scaling groups (scaling on CPU, memory, or queue depth) with graceful shutdown hooks. When scaling in, the orchestrator removes the pod from the load balancer target group, stops sending new requests, and waits for in-flight requests to drain before terminating.',
        ],
      },
    ],
    diagrams: [
      {
        title: '3-Tier Horizontal Scaling Architecture',
        type: 'architecture',
        caption: 'Stateless application nodes scale horizontally behind a load balancer while sharing externalized session and database tiers.',
        layers: [
          {
            layerName: 'Edge & Load Balancing',
            items: [
              { id: 'hs-client', label: 'Clients', sublabel: 'Web & Mobile', variant: 'secondary' },
              { id: 'hs-lb', label: 'Load Balancer', sublabel: 'Distributes stateless traffic', variant: 'accent' },
            ],
          },
          {
            layerName: 'Stateless Application Tier (Auto-Scaling)',
            items: [
              { id: 'hs-app1', label: 'API Node 1', sublabel: 'Stateless', variant: 'primary' },
              { id: 'hs-app2', label: 'API Node 2', sublabel: 'Stateless', variant: 'primary' },
              { id: 'hs-app3', label: 'API Node 3', sublabel: 'Stateless', variant: 'primary' },
            ],
          },
          {
            layerName: 'Externalized State & Storage Tier',
            items: [
              { id: 'hs-redis', label: 'Redis Session Store', sublabel: 'Shared ephemeral state', variant: 'warning' },
              { id: 'hs-db', label: 'Primary Database', sublabel: 'Persistent storage', variant: 'success' },
            ],
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'l4-q1',
        question: 'Why are sticky sessions generally discouraged for horizontally scaled web services?',
        options: [
          'They create uneven load distribution and drop user sessions when a backend instance restarts or scales in',
          'They require HTTP/3 and cannot work over HTTPS',
          'They encrypt every database row twice',
          'They prevent CDNs from caching static images',
        ],
        correctIndex: 0,
        explanation:
          'Sticky sessions pin users to a specific instance, causing hotspots and session loss on node failure. They work over HTTP/1.1/2, do not affect DB encryption, and do not block CDN static caching.',
      },
      {
        id: 'l4-q2',
        question: 'You are designing an API that needs instant token revocation (e.g., "Log out of all devices immediately"). Which session approach fits best?',
        options: [
          'Redis-backed session store (or short-lived JWT + Redis revocation list)',
          'Long-lived 30-day stateless JWT with no server-side state',
          'Storing sessions in a local JavaScript Map() inside each Express server',
          'Storing passwords in URL query parameters',
        ],
        correctIndex: 0,
        explanation:
          'A shared Redis session store (or short-lived JWT + Redis blacklist) allows immediate invalidation across all nodes. Pure long-lived JWTs cannot be revoked before expiry, local Maps break horizontal scaling, and passwords in URLs are a severe security flaw.',
      },
      {
        id: 'l4-q3',
        question: 'What is the primary limitation of vertical scaling?',
        options: [
          'Hardware limits, high cost at top tiers, and a single point of failure',
          'It forces you to rewrite the app into microservices',
          'It introduces eventual consistency between CPU cores',
          'It cannot run relational databases',
        ],
        correctIndex: 0,
        explanation:
          'Vertical scaling hits physical machine limits and leaves a single machine as an SPOF. It actually avoids microservices and distributed consistency, and relational DBs love vertical scaling.',
      },
      {
        id: 'l4-q4',
        question: 'During a scale-in event, what prevents active users from getting 502 Bad Gateway errors?',
        options: [
          'Deregistering the node from the LB and draining in-flight requests before SIGKILL',
          'Immediately killing the process with kill -9',
          'Turning off health checks permanently',
          'Switching DNS to localhost',
        ],
        correctIndex: 0,
        explanation:
          'Graceful connection draining removes the instance from the LB pool first and lets active requests finish. Killing immediately drops active sockets, disabling health checks routes traffic to dead nodes, and localhost DNS breaks everything.',
      },
    ],
  },

  // LESSON 5
  {
    title: 'Load Balancing',
    duration: '55',
    description:
      'Deep dive into L4 vs L7 load balancing, routing algorithms (Round Robin, Least Connections, Consistent Hashing), SSL termination, and active health checks.',
    sections: [
      {
        heading: '1. Load Balancing Algorithms & When to Use Each',
        paragraphs: [
          'A load balancer distributes client traffic across a pool of healthy servers to maximize throughput, minimize latency, and avoid overloading any single node. Choosing the right algorithm depends on server homogeneity and request cost variance.',
          'Round Robin cycles evenly and works well when servers are identical and requests have uniform cost. Weighted Round Robin assigns higher weights to beefier instances. Least Connections routes to the backend with the fewest active connections—ideal for long-lived or variable-duration requests (like file uploads or complex DB queries). Least Response Time combines active connections with lowest average latency.',
        ],
        bulletPoints: [
          'IP Hash: Maps client IP to a fixed server; useful for basic affinity, but breaks if clients sit behind corporate NAT.',
          'Consistent Hashing at LB Level: Used for stateful caches or edge PoPs so adding/removing a node remaps only ~1/N of keys.',
        ],
      },
      {
        heading: '2. Layer 4 vs. Layer 7, SSL Termination & Health Checks',
        paragraphs: [
          'Layer 4 load balancers (AWS NLB, HAProxy TCP mode) forward packets based on IP and TCP/UDP port without decrypting TLS or inspecting HTTP. They handle millions of packets per second with ultra-low latency. Layer 7 load balancers (AWS ALB, NGINX, Envoy) terminate TLS, inspect headers, cookies, and paths (/api vs /static), and support smart routing and retries.',
          'Active health checks periodically probe endpoints like GET /healthz. If a node fails N consecutive checks, the LB marks it unhealthy and stops routing traffic until it recovers.',
        ],
        callout: {
          title: '💡 Interview Tip',
          body: 'Mention that the Load Balancer itself can be a single point of failure! In production, deploy LBs in Active-Passive (floating VIP via Keepalived) or Active-Active (Anycast/DNS across multiple AZs).',
        },
        codeBlock: {
          language: 'nginx',
          title: 'NGINX L7 Load Balancer Config with least_conn & Health Checks',
          code: `upstream api_backend {
    least_conn;
    server 10.0.1.10:8080 max_fails=3 fail_timeout=15s;
    server 10.0.1.11:8080 max_fails=3 fail_timeout=15s;
    server 10.0.1.12:8080 backup; # Activated only if primaries are down
    keepalive 64;
}

server {
    listen 443 ssl http2;
    server_name api.coderhaveli.com;

    ssl_certificate     /etc/ssl/certs/fullchain.pem;
    ssl_certificate_key /etc/ssl/private/privkey.pem;

    location /api/ {
        proxy_pass http://api_backend;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}`,
        },
      },
      {
        heading: '3. Avoiding Load Balancer Bottlenecks',
        paragraphs: [
          'For massive video streaming or TCP-heavy workloads, terminating TLS and proxying every byte through an L7 LB can saturate CPU/NICs. Techniques like Direct Server Return (DSR) let the L4 LB route inbound packets while backends reply directly to clients, or you can offload heavy media to a CDN.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Load Balancer Failover & Traffic Distribution Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Healthy nodes receive traffic via Least Connections while unhealthy nodes are bypassed automatically.',
        nodes: [
          { id: 'lb1', label: '1. Incoming HTTPS', sublabel: 'Client Request', variant: 'secondary' },
          { id: 'lb2', label: '2. L7 Load Balancer', sublabel: 'TLS Termination', variant: 'accent' },
          { id: 'lb3', label: '3. Health Check', sublabel: 'Node 2 Failed (Skip)', variant: 'warning' },
          { id: 'lb4', label: '4. Route Least Conn', sublabel: 'Pick Healthy Node 1/3', variant: 'primary' },
          { id: 'lb5', label: '5. Healthy Response', sublabel: '200 OK', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'l5-q1',
        question: 'Your API serves both fast 5ms lookups and slow 2-second report exports. Which load balancing algorithm prevents slow requests from piling up on one server?',
        options: ['Least Connections', 'Strict Round Robin', 'Random', 'Static IP Pinning'],
        correctIndex: 0,
        explanation:
          'Least Connections tracks in-flight requests and sends new traffic to the least-loaded server. Round Robin and Random ignore active connection counts, and IP pinning can trap heavy users on one box.',
      },
      {
        id: 'l5-q2',
        question: 'When should you choose a Layer 4 Load Balancer (e.g., AWS NLB) over a Layer 7 Load Balancer (e.g., AWS ALB)?',
        options: [
          'When you need ultra-low latency, static IPs, and millions of raw TCP/UDP connections without HTTP inspection',
          'When you need to route /v1/users and /v2/orders to different target groups based on URL path',
          'When you need to inject custom HTTP cookies at the edge',
          'When you want to inspect JSON request bodies for schema validation',
        ],
        correctIndex: 0,
        explanation:
          'L4 LBs excel at raw TCP/UDP throughput and ultra-low latency. Path routing, cookie injection, and JSON body inspection all require Layer 7 HTTP awareness.',
      },
      {
        id: 'l5-q3',
        question: 'How do you prevent the Load Balancer itself from becoming a single point of failure?',
        options: [
          'Deploy redundant LB pairs with Active-Active Anycast/DNS or Active-Passive floating VIPs across availability zones',
          'Run a single massive NGINX instance with 128 vCPUs',
          'Remove the load balancer and expose database ports directly to browsers',
          'Disable SSL certificates so the LB uses less CPU',
        ],
        correctIndex: 0,
        explanation:
          'Redundant multi-AZ LB deployments eliminate the LB SPOF. A single large instance is still an SPOF, exposing DBs is insecure, and disabling SSL breaks transport security.',
      },
      {
        id: 'l5-q4',
        question: 'What is the benefit of terminating SSL/TLS at the Load Balancer rather than on every backend app server?',
        options: [
          'Centralizes certificate management and offloads CPU-intensive TLS handshakes from app servers',
          'Makes the connection between client and load balancer unencrypted',
          'Allows browsers to skip DNS lookup',
          'Doubles the database write throughput',
        ],
        correctIndex: 0,
        explanation:
          'TLS termination simplifies cert rotation and frees app servers from handshake CPU cost while keeping client-to-LB traffic encrypted. It does not skip DNS or affect DB write speed.',
      },
    ],
  },

  // LESSON 6
  {
    title: 'Caching — The Complete Picture',
    duration: '65',
    description:
      'Master caching patterns (cache-aside, write-through, write-back), eviction policies, thundering herd/stampede protection, and multi-layer CDN architectures.',
    sections: [
      {
        heading: '1. Five Core Caching Patterns',
        paragraphs: [
          'Cache-Aside (Lazy Loading) is the most common pattern: the app checks Redis first; on a miss, it reads the DB, writes the result to Redis with a TTL, and returns it. Read-Through delegates DB loading to the cache provider itself.',
          'For writes: Write-Through writes to cache and DB synchronously (stronger consistency, higher write latency). Write-Back (Write-Behind) writes to cache immediately and flushes asynchronously to the DB (blazing-fast writes, risk of data loss if cache crashes). Refresh-Ahead proactively refreshes hot keys before their TTL expires.',
        ],
        bulletPoints: [
          'Eviction Policies: LRU (Least Recently Used) for general recency; LFU (Least Frequently Used) for skewed popularity.',
          'Always set a TTL so stale or orphaned keys eventually expire.',
        ],
      },
      {
        heading: '2. Cache Stampede (Thundering Herd) & Mitigation',
        paragraphs: [
          'When a viral key expires in Redis, thousands of concurrent requests miss simultaneously and hammer the primary DB—often taking it down. You can prevent this using Request Coalescing (singleflight / distributed mutex lock so only one worker queries the DB while others wait or read briefly), Probabilistic Early Expiration, or Stale-While-Revalidate.',
        ],
        callout: {
          title: '🔥 Common Follow-up Question',
          body: '"What happens if Redis goes down completely?" Answer: Circuit-break or fail open to the DB with strict rate limiting/shedding so the DB does not collapse under sudden uncached read traffic, and warm the new cache gradually.',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Cache-Aside with Invalidation & Mutex Stampede Protection',
          code: `async function getProductWithStampedeLock(productId) {
  const key = \`product:\${productId}\`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  const lockKey = \`lock:\${key}\`;
  // Acquire short-lived mutex lock so only 1 request hits the DB on cache miss
  const acquired = await redis.set(lockKey, '1', 'NX', 'EX', 5);
  if (!acquired) {
    await new Promise((r) => setTimeout(r, 50));
    const retry = await redis.get(key);
    if (retry) return JSON.parse(retry);
  }

  try {
    const product = await db.products.findById(productId);
    if (product) await redis.set(key, JSON.stringify(product), 'EX', 300);
    return product;
  } finally {
    if (acquired) await redis.del(lockKey);
  }
}`,
        },
      },
      {
        heading: '3. CDN Internals & Cache-Control',
        paragraphs: [
          'A Content Delivery Network (CDN) places edge PoPs close to users worldwide to cache static assets (JS/CSS/images/video chunks) and cacheable API responses. Control freshness with Cache-Control: public, max-age=3600, stale-while-revalidate=60, and use versioned filenames (app.a1b2c3.js) for instant cache busting.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Multi-Layer Caching Architecture',
        type: 'architecture',
        caption: 'Requests are absorbed at the closest possible layer—Browser, CDN, or Redis—before ever reaching the Database.',
        layers: [
          {
            layerName: 'Client & Edge Layer',
            items: [
              { id: 'mc-browser', label: 'Browser Cache', sublabel: 'Cache-Control local', variant: 'secondary' },
              { id: 'mc-cdn', label: 'CDN Edge PoP', sublabel: 'Static & Public APIs', variant: 'accent' },
            ],
          },
          {
            layerName: 'Compute & Distributed Cache Layer',
            items: [
              { id: 'mc-app', label: 'App Servers', sublabel: 'Cache-Aside + Mutex', variant: 'primary' },
              { id: 'mc-redis', label: 'Redis Cluster', sublabel: 'Hot Keys (LRU + TTL)', variant: 'warning' },
            ],
          },
          {
            layerName: 'Persistent Storage Layer',
            items: [
              { id: 'mc-db', label: 'Primary DB + Replicas', sublabel: 'Source of Truth', variant: 'success' },
            ],
          },
        ],
      },
      {
        title: 'Cache-Aside Read & Invalidation Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Read path checks Redis first; writes update DB and delete/invalidate stale cache keys.',
        nodes: [
          { id: 'ca1', label: '1. Read Request', sublabel: 'GET /items/42', variant: 'secondary' },
          { id: 'ca2', label: '2. Check Redis', sublabel: 'Hit -> Return (<1ms)', variant: 'warning' },
          { id: 'ca3', label: '3. Miss + Lock', sublabel: 'Acquire Mutex', variant: 'accent' },
          { id: 'ca4', label: '4. Query DB', sublabel: 'Fetch Source of Truth', variant: 'success' },
          { id: 'ca5', label: '5. Hydrate Cache', sublabel: 'SET EX 300 & Return', variant: 'primary' },
        ],
      },
    ],
    quiz: [
      {
        id: 'l6-q1',
        question: 'A hot key in Redis expires at midnight and 50,000 concurrent requests hit the database simultaneously. What is this called and how do you mitigate it?',
        options: [
          'Cache Stampede (Thundering Herd) — mitigate with a mutex/singleflight lock or probabilistic early expiration',
          'Split-Brain — mitigate with a 2PC coordinator',
          'Deadlock — mitigate with HTTP/3',
          'SQL Injection — mitigate with a CDN',
        ],
        correctIndex: 0,
        explanation:
          'Concurrent misses on an expired hot key cause a Cache Stampede; singleflight/mutex coalescing ensures only one DB query runs. Split-brain, deadlocks, and SQL injection are unrelated phenomena.',
      },
      {
        id: 'l6-q2',
        question: 'Which caching write strategy provides the lowest write latency for an analytics counter, accepting minor data loss risk on crash?',
        options: ['Write-Back (Write-Behind)', 'Write-Through', 'Cache-Aside with synchronous DB write first', 'No caching'],
        correctIndex: 0,
        explanation:
          'Write-Back acknowledges the write in RAM and flushes to disk asynchronously, giving ultra-fast writes at the cost of potential loss before flush. Write-Through and synchronous DB writes block on disk.',
      },
      {
        id: 'l6-q3',
        question: 'Why should you update the database first and then DELETE (invalidate) the cache key rather than updating the cache value directly under concurrency?',
        options: [
          'Two concurrent writes can interleave and leave stale data in the cache, whereas deletion forces the next read to load fresh state',
          'Redis does not support overwriting existing keys',
          'Deleting a key is slower than writing a 10MB value',
          'Cache deletion automatically creates a database backup',
        ],
        correctIndex: 0,
        explanation:
          'Concurrent write-then-update-cache can race (Write A finishes DB first, Write B finishes DB second, then Write A overwrites cache). Deletion is idempotent. Redis supports overwrites, deletion is fast, and it does not create backups.',
      },
      {
        id: 'l6-q4',
        question: 'Which HTTP header tells a CDN it may serve a slightly stale response for 60 seconds while asynchronously fetching a fresh copy in the background?',
        options: [
          'Cache-Control: max-age=300, stale-while-revalidate=60',
          'Cache-Control: no-store',
          'Content-Type: application/json',
          'X-Frame-Options: DENY',
        ],
        correctIndex: 0,
        explanation:
          'stale-while-revalidate lets the edge serve cached content immediately while revalidating asynchronously. no-store forbids caching altogether, and the other headers are unrelated to caching.',
      },
    ],
  },

  // LESSON 7
  {
    title: 'Databases I — SQL vs NoSQL & Indexing',
    duration: '60',
    description:
      'Understand B-Tree vs LSM-Tree storage engines, choose between Postgres, MongoDB, Cassandra, DynamoDB, Redis, Elasticsearch, and Neo4j, and master composite indexing.',
    sections: [
      {
        heading: '1. B-Tree vs. LSM-Tree Internals',
        paragraphs: [
          'Relational databases (PostgreSQL, MySQL InnoDB) use B-Trees (or B+Trees): balanced trees stored on disk in fixed-size pages (8–16 KB). Lookups take O(log N) page reads (typically 3–4 hops for millions of rows), making reads predictable and fast. However, random writes must update pages in-place on disk.',
          'Write-heavy NoSQL engines (Cassandra, RocksDB, ScyllaDB) use Log-Structured Merge-Trees (LSM-Trees). Writes append sequentially to an in-memory MemTable and a Write-Ahead Log (WAL), then flush immutably as SSTables to disk. Sequential writes are orders of magnitude faster than random B-Tree page updates, though reads may check multiple SSTables (mitigated by Bloom filters and compaction).',
        ],
      },
      {
        heading: '2. Database Selection Guide',
        paragraphs: [
          'Never pick a database by hype—pick by access pattern, consistency needs, and scale:',
        ],
        bulletPoints: [
          'PostgreSQL / MySQL: ACID transactions, complex joins, relational integrity (orders, payments, user accounts).',
          'MongoDB / DynamoDB: Flexible document/key-value schemas, horizontal partitioning, high throughput.',
          'Cassandra / ScyllaDB: Massive write throughput, time-series/IoT logs, multi-region AP availability.',
          'Redis: Sub-ms caching, leaderboards (Sorted Sets), rate limiting, distributed locks.',
          'Elasticsearch: Full-text search, inverted indexes, faceted filtering, log analytics.',
          'Neo4j: Deep graph traversals (friends-of-friends, fraud rings, recommendation graphs).',
        ],
        callout: {
          title: '💡 Interview Tip',
          body: 'When using a composite index INDEX(user_id, created_at), column order matters! Follow the Equality-first, Range-second rule: queries filtering WHERE user_id = ? AND created_at > ? use the full index, whereas querying only created_at > ? cannot.',
        },
      },
      {
        heading: '3. Indexing Trade-offs & Covering Indexes',
        paragraphs: [
          'An index is a separate sorted structure (usually a B-Tree) that speeds up SELECT queries from O(N) table scans to O(log N) lookups, at the cost of extra disk space and slower INSERT/UPDATE/DELETE operations (every index must be updated on write). A covering index includes all columns needed by a query so the engine never touches the main table heap.',
        ],
        codeBlock: {
          language: 'sql',
          title: 'Composite & Covering Index with EXPLAIN',
          code: `-- Bad: full table scan if only user_id + recent orders are queried
-- Good: Equality column (user_id) first, Range/Sort column (created_at) second
CREATE INDEX idx_orders_user_created
ON orders (user_id, created_at DESC)
INCLUDE (total_amount, status); -- Covering index avoids heap lookup

EXPLAIN ANALYZE
SELECT total_amount, status
FROM orders
WHERE user_id = 'usr_123' AND created_at >= NOW() - INTERVAL '30 days'
ORDER BY created_at DESC
LIMIT 20;`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Database Selection Decision Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Select the right storage engine based on ACID, write volume, search, or graph requirements.',
        nodes: [
          { id: 'db1', label: 'Need ACID + Joins?', sublabel: 'Payments / Core Entities', variant: 'primary' },
          { id: 'db2', label: 'PostgreSQL / MySQL', sublabel: 'B-Tree Relational', variant: 'success' },
          { id: 'db3', label: 'Full-Text Search?', sublabel: 'Inverted Index', variant: 'accent' },
          { id: 'db4', label: 'Elasticsearch', sublabel: 'Text & Facets', variant: 'success' },
          { id: 'db5', label: 'Massive Write Scale?', sublabel: 'Time-Series / Logs', variant: 'warning' },
          { id: 'db6', label: 'Cassandra / DynamoDB', sublabel: 'LSM / Partitioned', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'l7-q1',
        question: 'Why does Cassandra (LSM-Tree) sustain much higher write throughput than a traditional B-Tree RDBMS?',
        options: [
          'LSM-Trees append writes sequentially to an in-memory MemTable and WAL instead of performing random in-place disk page updates',
          'LSM-Trees do not store data on disk at all',
          'Cassandra skips network sockets completely',
          'B-Trees cannot support primary keys',
        ],
        correctIndex: 0,
        explanation:
          'Sequential appends to WAL + MemTable avoid random disk seeks required by B-Tree page splits. Cassandra does persist SSTables to disk, uses standard networking, and B-Trees do support primary keys.',
      },
      {
        id: 'l7-q2',
        question: 'You have an index on (tenant_id, status, created_at). Which query will NOT efficiently use this B-Tree index?',
        options: [
          'WHERE created_at > "2026-01-01" (skipping tenant_id and status)',
          'WHERE tenant_id = 42 AND status = "paid" AND created_at > "2026-01-01"',
          'WHERE tenant_id = 42 AND status = "paid"',
          'WHERE tenant_id = 42',
        ],
        correctIndex: 0,
        explanation:
          'B-Tree composite indexes follow the leftmost prefix rule: skipping the leading columns (tenant_id, status) prevents using the index tree order. All other queries match a leftmost prefix.',
      },
      {
        id: 'l7-q3',
        question: 'You are designing an e-commerce product search bar with typo tolerance, faceted filters, and relevance ranking. Which store should power search?',
        options: ['Elasticsearch (inverted index)', 'Neo4j', 'Redis Sorted Sets only', 'Local CSV files'],
        correctIndex: 0,
        explanation:
          'Elasticsearch uses inverted indexes optimized for tokenization, fuzzy matching, and facet aggregations. Neo4j is for graph traversals, Redis lacks full-text analyzers, and CSVs do not scale.',
      },
      {
        id: 'l7-q4',
        question: 'What is the main downside of adding 10 extra indexes to a high-write SQL table?',
        options: [
          'Every INSERT, UPDATE, and DELETE becomes slower and consumes more storage because all 10 index trees must be maintained',
          'SELECT queries become slower on indexed columns',
          'The database automatically switches from SQL to NoSQL',
          'ACID transactions stop working',
        ],
        correctIndex: 0,
        explanation:
          'Indexes speed up reads at the cost of write amplification and storage overhead. Indexed SELECTs get faster (not slower), and ACID/SQL semantics remain intact.',
      },
    ],
  },

  // LESSON 8
  {
    title: 'Databases II — Replication, Sharding, Partitioning',
    duration: '60',
    description:
      'Master replication topologies (leader-follower, multi-leader, leaderless), replication lag & read-your-writes, and sharding strategies with hotspot mitigation.',
    sections: [
      {
        heading: '1. Replication Topologies & Replication Lag',
        paragraphs: [
          'Leader-Follower (Primary-Replica) routes all writes to the Primary, which streams WAL/binlog changes to Read Replicas. Synchronous replication guarantees zero data loss on primary failure at the cost of higher write latency; asynchronous replication keeps writes fast but risks losing recent commits and introduces replication lag.',
          'Replication lag causes stale reads: a user updates their profile, refreshes, hits a lagging replica, and thinks their edit vanished. Fix this with Read-Your-Writes consistency (route the user’s own reads to the primary for N seconds after a write, or track the client’s write LSN/timestamp).',
        ],
        bulletPoints: [
          'Multi-Leader: Useful for multi-region writes, but requires conflict resolution (LWW, CRDTs).',
          'Leaderless (Dynamo-style): Writes/reads go to W/R nodes out of N replicas; R + W > N ensures overlap.',
        ],
      },
      {
        heading: '2. Sharding (Horizontal Partitioning) & Shard Key Selection',
        paragraphs: [
          'When a single primary can no longer handle write QPS or storage, shard data across multiple independent database nodes. Range-based sharding (e.g., A–M on Shard 1) supports range queries easily but risks hot shards. Hash-based sharding (hash(shard_key) % N or Consistent Hashing) spreads writes evenly.',
          'Choosing the wrong shard key is catastrophic: sharding tweets by timestamp sends 100% of new writes to the latest shard. Even sharding by user_id can create the "celebrity hotspot" problem when millions query one celebrity row—mitigate by salting keys or caching hot keys in Redis.',
        ],
        callout: {
          title: '⚠️ Common Mistake',
          body: 'Sharding too early! A well-tuned PostgreSQL primary with read replicas and Redis caching can handle 5,000+ writes/sec and terabytes of data. Only introduce sharding when single-primary write capacity or storage is genuinely exceeded.',
        },
      },
      {
        heading: '3. Resharding Without Downtime',
        paragraphs: [
          'Using simple modulo (hash(key) % N) forces massive data migration when N changes. Using Consistent Hashing or virtual shards (e.g., 1,024 logical shards mapped to 16 physical DBs) lets you migrate logical shards cleanly between physical servers with dual-writing and cutover.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Primary-Replica Read/Write Flow',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Writes hit Primary; WAL streams to Replicas; recent writers read from Primary for Read-Your-Writes.',
        nodes: [
          { id: 'pr1', label: 'App Tier', sublabel: 'Routes Read vs Write', variant: 'primary' },
          { id: 'pr2', label: 'Primary DB', sublabel: 'All Writes + Fresh Reads', variant: 'success' },
          { id: 'pr3', label: 'Async WAL Stream', sublabel: 'Replication (<50ms lag)', variant: 'accent' },
          { id: 'pr4', label: 'Read Replicas', sublabel: 'Scale Read QPS', variant: 'success' },
        ],
      },
      {
        title: 'Consistent-Hashed Sharded Database Architecture',
        type: 'architecture',
        caption: 'Shard router hashes the shard key to distribute writes and storage across independent primary-replica pairs.',
        layers: [
          {
            layerName: 'Routing & Caching Layer',
            items: [
              { id: 'sh-router', label: 'Shard Router', sublabel: 'Hash(tenant_id)', variant: 'accent' },
              { id: 'sh-cache', label: 'Redis Cache', sublabel: 'Absorbs celebrity hotspots', variant: 'warning' },
            ],
          },
          {
            layerName: 'Database Shards',
            items: [
              { id: 'sh-1', label: 'Shard 1 (Primary + Replica)', sublabel: 'Keys 0% - 33%', variant: 'success' },
              { id: 'sh-2', label: 'Shard 2 (Primary + Replica)', sublabel: 'Keys 34% - 66%', variant: 'success' },
              { id: 'sh-3', label: 'Shard 3 (Primary + Replica)', sublabel: 'Keys 67% - 100%', variant: 'success' },
            ],
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'l8-q1',
        question: 'A user posts a comment, refreshes the page immediately, and does not see their comment because the read hit a lagging replica. Which guarantee is violated and how do you fix it?',
        options: [
          'Read-Your-Writes consistency — route the user’s own reads to the primary for a short window after writing (or check replication LSN)',
          'Durability — switch from SSD to HDD',
          'Atomicity — remove all indexes',
          'Availability — shut down all read replicas permanently',
        ],
        correctIndex: 0,
        explanation:
          'This is a classic Read-Your-Writes violation caused by async replication lag. Routing recent-writer reads to the primary (or checking LSN) solves it cleanly without hurting global read scaling.',
      },
      {
        id: 'l8-q2',
        question: 'You are sharding a high-volume event logging table. Why is `created_at` (timestamp) a poor shard key?',
        options: [
          'All current writes land on the single newest shard, creating a severe write hotspot',
          'Timestamps cannot be indexed in databases',
          'Hash functions cannot hash dates',
          'It causes every read to return 404',
        ],
        correctIndex: 0,
        explanation:
          'Monotonic keys like timestamps concentrate 100% of active writes onto one shard. Timestamps can be indexed and hashed, and they do not cause 404s.',
      },
      {
        id: 'l8-q3',
        question: 'How do virtual shards (e.g., 1,024 logical shards mapped to 8 physical DBs) simplify future scaling?',
        options: [
          'You can rebalance by moving whole logical shards to new physical servers without rehashing every row',
          'They eliminate the need for network connections',
          'They automatically convert NoSQL documents into SQL tables',
          'They remove the need for primary keys',
        ],
        correctIndex: 0,
        explanation:
          'Virtual shards decouple logical partitioning from physical machines, making resharding an administrative move rather than a full key-space rehash.',
      },
      {
        id: 'l8-q4',
        question: 'What is the main drawback of synchronous replication across two distant geographic regions?',
        options: [
          'Every write must wait for cross-region network RTT (~100–150ms), hurting write latency and availability during partitions',
          'Read replicas cannot serve any queries',
          'Data is lost on every commit',
          'It only works with Redis',
        ],
        correctIndex: 0,
        explanation:
          'Waiting for remote acknowledgment adds cross-region WAN latency to every write and blocks writes if the link drops.',
      },
    ],
  },

  // LESSON 9
  {
    title: 'Consistency, CAP & Distributed Transactions',
    duration: '60',
    description:
      'Master CAP & PACELC theorems, the consistency spectrum, why 2PC is avoided at scale, and how to implement the Saga pattern with compensating transactions.',
    sections: [
      {
        heading: '1. CAP & PACELC Theorems',
        paragraphs: [
          'The CAP theorem states that in the presence of a network partition (P), a distributed system must choose between Consistency (C: every read returns the latest write) and Availability (A: every non-failing node returns a non-error response). Since network partitions cannot be prevented, distributed stores are either CP (etcd, ZooKeeper, Spanner) or AP (DynamoDB, Cassandra).',
          'PACELC extends CAP to normal operation: if there is a Partition (P), trade off Availability (A) vs Consistency (C); Else (E), when the network is healthy, trade off Latency (L) vs Consistency (C).',
        ],
        bulletPoints: [
          'Linearizability (Strong): Reads always reflect the most recent completed write globally.',
          'Causal Consistency: Operations that are causally related (e.g., question before answer) are seen in order.',
          'Eventual Consistency: Replicas converge over time once writes stop.',
        ],
      },
      {
        heading: '2. Distributed Transactions: 2PC vs. The Saga Pattern',
        paragraphs: [
          'Two-Phase Commit (2PC) uses a coordinator to Prepare (lock resources across all services/DBs) and then Commit. While atomic, 2PC holds locks across network calls and blocks everything if the coordinator crashes—making it unsuitable for high-throughput microservices.',
          'Instead, use the Saga Pattern: break a distributed workflow into local ACID transactions across services, linked by events (Choreography) or a central state machine (Orchestration). If step 3 fails, execute compensating transactions in reverse order (e.g., Release Inventory -> Refund Payment -> Cancel Order).',
        ],
        callout: {
          title: '💡 Interview Tip',
          body: 'When designing payments or checkout, always mention idempotency keys + Saga compensating transactions. Never propose locking two microservices inside a single 2PC transaction.',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Orchestrated Saga with Compensating Transactions',
          code: `async function placeOrderSaga(orderData) {
  const order = await orderService.createPending(orderData);
  let paymentCharged = false;

  try {
    await paymentService.charge(order.id, order.amount, { idempotencyKey: order.id });
    paymentCharged = true;

    await inventoryService.reserve(order.items);
    await orderService.markConfirmed(order.id);
    return { status: 'CONFIRMED', orderId: order.id };
  } catch (err) {
    // Compensating transactions in reverse order
    if (paymentCharged) {
      await paymentService.refund(order.id, { idempotencyKey: \`refund-\${order.id}\` });
    }
    await orderService.markFailed(order.id, err.message);
    throw err;
  }
}`,
        },
      },
    ],
    diagrams: [
      {
        title: 'CAP / PACELC Decision Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Choosing CP vs AP depending on whether stale reads or rejected requests are more acceptable.',
        nodes: [
          { id: 'cap1', label: 'Network Partition?', sublabel: 'Link Drops Between AZs', variant: 'warning' },
          { id: 'cap2', label: 'Strict Correctness?', sublabel: 'Banking / Inventory', variant: 'primary' },
          { id: 'cap3', label: 'Choose CP', sublabel: 'Reject stale writes (Spanner/etcd)', variant: 'success' },
          { id: 'cap4', label: 'Always Accept?', sublabel: 'Carts / Feeds / Views', variant: 'accent' },
          { id: 'cap5', label: 'Choose AP', sublabel: 'Serve & reconcile later (Dynamo)', variant: 'success' },
        ],
      },
      {
        title: 'Order Checkout Saga Architecture',
        type: 'architecture',
        caption: 'Orchestrator coordinates local transactions and triggers compensating rollbacks on failure.',
        layers: [
          {
            layerName: 'Saga Coordinator',
            items: [{ id: 'sg-orch', label: 'Order Saga Orchestrator', sublabel: 'State Machine + Retries', variant: 'accent' }],
          },
          {
            layerName: 'Domain Microservices',
            items: [
              { id: 'sg-ord', label: 'Order Service', sublabel: 'Create -> Cancel', variant: 'primary' },
              { id: 'sg-pay', label: 'Payment Service', sublabel: 'Charge -> Refund', variant: 'primary' },
              { id: 'sg-inv', label: 'Inventory Service', sublabel: 'Reserve -> Release', variant: 'primary' },
            ],
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'l9-q1',
        question: 'Why is Two-Phase Commit (2PC) generally avoided across high-throughput microservices?',
        options: [
          'It holds locks across network calls and is a blocking protocol if the coordinator fails',
          'It only works on NoSQL databases',
          'It cannot guarantee atomicity',
          'It requires WebSockets',
        ],
        correctIndex: 0,
        explanation:
          '2PC is blocking and reduces availability/throughput due to distributed lock contention. It actually targets SQL/XA atomicity and does not use WebSockets.',
      },
      {
        id: 'l9-q2',
        question: 'In an e-commerce Saga, payment succeeds but inventory reservation fails. What should happen next?',
        options: [
          'Run a compensating transaction to refund the payment and mark the order failed',
          'Leave the customer charged and ship an empty box',
          'Crash the API Gateway',
          'Retry inventory infinitely in a synchronous HTTP loop for 10 hours',
        ],
        correctIndex: 0,
        explanation:
          'Sagas undo prior committed local transactions via compensating actions (refunding payment). Leaving the charge or blocking synchronously for hours breaks user trust and threads.',
      },
      {
        id: 'l9-q3',
        question: 'What does the "ELC" in PACELC stand for?',
        options: [
          'Else (when no partition exists), trade off Latency vs Consistency',
          'Every Local Cache expires',
          'Elastic Load Control',
          'Eventual Linearized Consensus',
        ],
        correctIndex: 0,
        explanation:
          'PACELC states: if Partition -> Availability vs Consistency; Else -> Latency vs Consistency (even without partitions, synchronous replication adds latency).',
      },
      {
        id: 'l9-q4',
        question: 'Which system MUST choose CP (Consistency over Availability) during a network partition?',
        options: [
          'A distributed lock service (e.g., etcd / ZooKeeper) or bank ledger',
          'A social media "Likes" counter',
          'A video view-count estimator',
          'A static blog CDN',
        ],
        correctIndex: 0,
        explanation:
          'Distributed locks and bank ledgers cannot allow split-brain double-grants or overdrafts. Likes, view counts, and static blogs can tolerate brief eventual consistency.',
      },
    ],
  },

  // LESSON 10
  {
    title: 'Message Queues & Event-Driven Architecture',
    duration: '60',
    description:
      'Compare Kafka, RabbitMQ, and SQS; understand Kafka partitions and consumer groups; and implement idempotent consumers, DLQs, and the Transactional Outbox pattern.',
    sections: [
      {
        heading: '1. Kafka Internals vs. RabbitMQ & SQS',
        paragraphs: [
          'Apache Kafka is a distributed, append-only commit log. Events are written to Topics split into Partitions. Ordering is guaranteed only within a single partition (use a key like order_id or user_id so related events land in the same partition). Consumer Groups allow parallel scaling: each partition is assigned to at most one consumer in a group, and offsets track progress so events can be replayed.',
          'RabbitMQ is a smart broker / dumb consumer queue ideal for complex routing exchanges and per-message acknowledgments where messages are deleted once consumed. AWS SQS is a fully managed serverless queue great for simple job decoupling without operating brokers.',
        ],
        bulletPoints: [
          'Choose Kafka when: high throughput (millions/sec), event replay, stream processing, multiple independent consumer groups.',
          'Choose RabbitMQ/SQS when: simple task queues, per-message TTL/priority, no need to replay historical logs.',
        ],
      },
      {
        heading: '2. Delivery Semantics, Idempotency & Outbox Pattern',
        paragraphs: [
          'Most distributed queues provide At-Least-Once delivery: if a consumer crashes before committing its offset, the message is redelivered. Therefore, consumers MUST be idempotent—processing the same event twice must produce the same final state (deduplicate using a unique event_id in Redis or a DB unique constraint).',
          'To avoid dual-write bugs (saving an order to Postgres succeeds, but publishing to Kafka fails), use the Transactional Outbox Pattern: write the order and an outbox event row in the same local DB transaction, then let a Debezium CDC or poller publish the outbox to Kafka.',
        ],
        callout: {
          title: '🔥 Common Follow-up Question',
          body: '"What if a malformed message crashes your consumer repeatedly?" Answer: Retry with exponential backoff + jitter up to N times, then route the poison pill to a Dead-Letter Queue (DLQ) and alert on-call.',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Kafka Producer + Idempotent Consumer with Dedupe Check',
          code: `// Producer: partition by userId to preserve per-user ordering
await producer.send({
  topic: 'order-events',
  messages: [{ key: order.userId, value: JSON.stringify({ eventId: uuid(), order }) }],
});

// Consumer: idempotent handler using Redis SET NX deduplication
async function handleOrderEvent(message) {
  const event = JSON.parse(message.value.toString());
  const dedupeKey = \`processed:\${event.eventId}\`;

  const isFirstTime = await redis.set(dedupeKey, '1', 'NX', 'EX', 86400);
  if (!isFirstTime) {
    return; // Already processed — safely skip duplicate delivery
  }

  await emailService.sendOrderConfirmation(event.order);
}`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Event-Driven Order Processing Architecture',
        type: 'architecture',
        caption: 'One order event published to Kafka is consumed independently by three separate consumer groups.',
        layers: [
          {
            layerName: 'Producer Tier',
            items: [{ id: 'mq-prod', label: 'Order Service + Outbox', sublabel: 'Publishes order.created', variant: 'primary' }],
          },
          {
            layerName: 'Event Streaming Broker',
            items: [{ id: 'mq-kafka', label: 'Apache Kafka', sublabel: 'Topic: orders (Partitioned)', variant: 'accent' }],
          },
          {
            layerName: 'Independent Consumer Groups',
            items: [
              { id: 'mq-c1', label: 'Email Consumer Group', sublabel: 'Sends Receipt', variant: 'success' },
              { id: 'mq-c2', label: 'Analytics Group', sublabel: 'Updates Warehouse', variant: 'success' },
              { id: 'mq-c3', label: 'Fraud / DLQ Monitor', sublabel: 'Scores & Isolates Errors', variant: 'warning' },
            ],
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'l10-q1',
        question: 'In Kafka, you have a topic with 4 partitions and a consumer group with 6 consumer instances. What happens?',
        options: [
          '4 consumers each read 1 partition, and 2 consumers sit idle',
          'All 6 consumers read from partition 0 simultaneously',
          'Kafka automatically splits 4 partitions into 6',
          'The broker crashes with a partition mismatch error',
        ],
        correctIndex: 0,
        explanation:
          'Within a consumer group, each partition can be assigned to only one consumer at a time, so max parallelism equals the partition count. Extra consumers stay idle as standbys.',
      },
      {
        id: 'l10-q2',
        question: 'Why must consumers in an At-Least-Once message queue be idempotent?',
        options: [
          'Network glitches or consumer restarts before offset commit can cause the same message to be delivered more than once',
          'Kafka deletes messages before consumers read them',
          'Idempotency disables TLS encryption',
          'Consumers cannot connect to databases otherwise',
        ],
        correctIndex: 0,
        explanation:
          'At-least-once guarantees no message loss by redelivering unacknowledged messages, so duplicates can happen. Idempotency prevents double-charging or duplicate emails.',
      },
      {
        id: 'l10-q3',
        question: 'What problem does the Transactional Outbox Pattern solve?',
        options: [
          'The dual-write race condition where a DB commit succeeds but publishing the event to Kafka fails (or vice versa)',
          'Slow CSS rendering in React',
          'DNS cache poisoning',
          'Consistent hashing ring imbalance',
        ],
        correctIndex: 0,
        explanation:
          'Writing the domain state and the outbox event inside one local ACID transaction ensures atomic persistence before an async relay publishes to Kafka.',
      },
      {
        id: 'l10-q4',
        question: 'When is Kafka a better choice than RabbitMQ or SQS?',
        options: [
          'When you need high-throughput event streaming, retention/replay of past events, and multiple independent consumer groups',
          'When you only need a simple FIFO job queue with 10 jobs/minute and zero ops overhead',
          'When you want a relational database with SQL joins',
          'When you need client-side browser caching',
        ],
        correctIndex: 0,
        explanation:
          'Kafka shines for durable event logs, replayability, and fan-out to multiple consumer groups. Low-volume job queues fit SQS/RabbitMQ better.',
      },
    ],
  },

  // LESSON 11
  {
    title: 'Essential Primitives (Asked as Follow-ups in EVERY Interview)',
    duration: '65',
    description:
      'Master the five building-block primitives interviewers love to probe: Consistent Hashing, Bloom Filters, Snowflake Unique IDs, Rate Limiting algorithms, and Heartbeats.',
    sections: [
      {
        heading: '1. Consistent Hashing & Virtual Nodes',
        paragraphs: [
          'Consistent hashing maps both servers and keys onto a circular hash ring (0 to 2^32 - 1). A key is stored on the first server encountered moving clockwise. When a server is added or removed, only ~1/N of keys need to move—unlike modulo hashing which remaps nearly 100% of keys.',
          'To prevent uneven load when a small number of servers sit on the ring, assign each physical server multiple Virtual Nodes (e.g., 100–200 positions around the ring).',
        ],
      },
      {
        heading: '2. Bloom Filters & Twitter Snowflake IDs',
        paragraphs: [
          'A Bloom Filter is a space-efficient probabilistic bit array that answers "is X in the set?" with either "Definitely NOT" or "Probably YES" (bounded false-positive rate, zero false negatives). CDNs use them to avoid caching one-hit-wonder URLs; Cassandra uses them to skip SSTables that do not contain a key.',
          'For distributed unique IDs without a single DB auto-increment bottleneck: UUIDv4 is 128-bit random (poor B-Tree index locality). Twitter Snowflake generates 64-bit, roughly time-ordered IDs: 1 sign bit + 41-bit timestamp (69 years) + 10-bit machine/datacenter ID + 12-bit sequence (4,096 IDs/ms per machine).',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Snowflake 64-Bit ID Structure & Generator',
          code: `// 64-bit Snowflake: [0 (1b)] [timestamp (41b)] [workerId (10b)] [sequence (12b)]
const EPOCH = 1704067200000n; // 2024-01-01
let lastTs = -1n;
let sequence = 0n;

function nextSnowflakeId(workerId = 1n) {
  let now = BigInt(Date.now());
  if (now === lastTs) {
    sequence = (sequence + 1n) & 4095n; // 12-bit mask (4096/ms)
    if (sequence === 0n) {
      while (now <= lastTs) now = BigInt(Date.now());
    }
  } else {
    sequence = 0n;
  }
  lastTs = now;
  return ((now - EPOCH) << 22n) | ((workerId & 1023n) << 12n) | sequence;
}`,
        },
      },
      {
        heading: '3. Rate Limiting Algorithms & Heartbeats',
        paragraphs: [
          'Rate limiters protect services from abuse: Token Bucket (allows controlled bursts up to capacity B, refills at R/sec—used by AWS/Stripe), Leaky Bucket (smooths output to a constant rate), Fixed Window (simple, but vulnerable to 2x boundary bursts), and Sliding Window Log/Counter (accurate without boundary spikes).',
          'For distributed failure detection, nodes send periodic Heartbeats (or gossip pings) to a coordinator/peers; missing K consecutive heartbeats marks the node suspected/down.',
        ],
        callout: {
          title: '💡 Interview Tip',
          body: 'In a distributed rate limiter, always execute the Redis read-check-decrement inside an atomic Lua script (or Redis transaction) so concurrent requests cannot race past the limit.',
        },
        codeBlock: {
          language: 'lua',
          title: 'Atomic Token Bucket Rate Limiter (Redis Lua Script)',
          code: `-- KEYS[1] = bucket key, ARGV[1] = capacity, ARGV[2] = refill_rate_per_sec, ARGV[3] = now_sec
local cap = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local now = tonumber(ARGV[3])

local data = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(data[1]) or cap
local last_ts = tonumber(data[2]) or now

tokens = math.min(cap, tokens + (now - last_ts) * rate)
if tokens < 1 then
  return 0 -- Reject (HTTP 429)
end

redis.call('HMSET', KEYS[1], 'tokens', tokens - 1, 'ts', now)
redis.call('EXPIRE', KEYS[1], math.ceil(cap / rate) * 2)
return 1 -- Allow`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Consistent Hashing Ring with Virtual Nodes',
        type: 'architecture',
        caption: 'Keys hash onto the ring and walk clockwise to the nearest virtual node, minimizing remapping on scale events.',
        layers: [
          {
            layerName: 'Hash Ring Key Space (0 to 2^32 - 1)',
            items: [
              { id: 'ch-k1', label: 'Key: user_101', sublabel: 'Hash -> 12%', variant: 'secondary' },
              { id: 'ch-n1', label: 'Node A (v1)', sublabel: 'Position 20% (Owns user_101)', variant: 'success' },
              { id: 'ch-n2', label: 'Node B (v1)', sublabel: 'Position 55%', variant: 'success' },
              { id: 'ch-n3', label: 'Node C (v1)', sublabel: 'Position 85%', variant: 'success' },
            ],
          },
        ],
      },
      {
        title: 'API Gateway Rate Limiter Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Token Bucket check runs atomically in Redis before forwarding requests to backend services.',
        nodes: [
          { id: 'rl1', label: '1. Client Request', sublabel: 'API Key / IP', variant: 'secondary' },
          { id: 'rl2', label: '2. Rate Limiter', sublabel: 'API Gateway Middleware', variant: 'accent' },
          { id: 'rl3', label: '3. Redis Lua Script', sublabel: 'Atomic Token Check', variant: 'warning' },
          { id: 'rl4', label: '4a. Tokens >= 1', sublabel: 'Forward to Service', variant: 'primary' },
          { id: 'rl5', label: '4b. Empty Bucket', sublabel: '429 Too Many Requests', variant: 'warning' },
        ],
      },
    ],
    quiz: [
      {
        id: 'l11-q1',
        question: 'Why are virtual nodes added to a Consistent Hashing ring?',
        options: [
          'To ensure even key distribution across physical servers and avoid hotspots when a node is added or removed',
          'To encrypt keys with AES-256',
          'To convert UDP packets into TCP',
          'To eliminate the need for hash functions',
        ],
        correctIndex: 0,
        explanation:
          'With few physical nodes, random hash placement can be skewed; virtual nodes spread each server across many ring positions for uniform balance.',
      },
      {
        id: 'l11-q2',
        question: 'A Bloom filter returns "YES" when checking if a URL has been crawled. What can you conclude?',
        options: [
          'The URL was probably crawled, though there is a small false-positive probability',
          'The URL was 100% definitely crawled with zero chance of error',
          'The URL was definitely NOT crawled',
          'The Bloom filter is corrupted',
        ],
        correctIndex: 0,
        explanation:
          'Bloom filters have zero false negatives ("NO" is 100% certain) but a small tunable false-positive rate ("YES" means probably in set).',
      },
      {
        id: 'l11-q3',
        question: 'Why are Twitter Snowflake IDs often preferred over random UUIDv4 as primary keys in B-Tree databases?',
        options: [
          'Snowflake IDs are 64-bit and time-ordered, so inserts append near the right edge of the B-Tree instead of causing random page splits',
          'UUIDv4 cannot be stored in PostgreSQL',
          'Snowflake IDs are 256 bits long',
          'UUIDv4 requires a central Redis counter',
        ],
        correctIndex: 0,
        explanation:
          'Time-ordered 64-bit Snowflake IDs preserve B-Tree locality and use half the storage of 128-bit UUIDs. UUIDv4 is supported in Postgres and needs no Redis.',
      },
      {
        id: 'l11-q4',
        question: 'Which rate limiting algorithm allows brief traffic bursts up to a configured capacity while enforcing a steady average refill rate?',
        options: ['Token Bucket', 'Fixed Window Counter only', 'Random Drop', 'Round Robin'],
        correctIndex: 0,
        explanation:
          'Token Bucket accumulates tokens up to burst capacity B and refills at rate R, naturally supporting bursts. Fixed window has 2x boundary spikes, and the others are not rate-limiting algorithms.',
      },
    ],
  },
];

