/**
 * Module 1: Interview Foundations (Lessons 1 - 3)
 */
module.exports = [
  // LESSON 1
  {
    title: 'The System Design Interview Framework',
    duration: '60',
    description:
      'Master the 45-minute FAANG system design interview structure: requirements clarification, back-of-envelope estimation, API & data modeling, high-level design, and deep-dive trade-offs.',
    sections: [
      {
        heading: '1. The 45-Minute Interview Timebox',
        paragraphs: [
          'Most system design interviews fail not because the candidate lacks technical knowledge, but because they run out of time or dive into database schemas before agreeing on what they are building. A structured 45-minute timebox keeps you in control of the conversation and ensures you hit every grading rubric dimension.',
          'Treat the interview as a collaborative architecture review with a senior colleague rather than an oral exam. State your time plan upfront ("I will spend the first 5 minutes clarifying requirements, then do quick capacity math, sketch the API and data model, draw the high-level architecture, and spend the remaining time on deep dives and bottlenecks")—interviewers love candidates who drive the session.',
        ],
        bulletPoints: [
          'Clarify Requirements (5 min): Nail down core user flows, scale, and constraints before drawing a single box.',
          'Back-of-Envelope Estimation (5 min): Derive QPS, storage, and bandwidth to justify caching, sharding, or CDN choices.',
          'API & Data Model (5 min): Define 3–5 core endpoints and key entities/tables so the contract is concrete.',
          'High-Level Design (10 min): Connect Client → LB → Services → Cache/DB for the happy path.',
          'Deep Dive & Trade-offs (15 min): Address bottlenecks, SPOFs, concurrency, partitioning, and interviewer follow-ups.',
          'Wrap-up (5 min): Summarize bottlenecks, monitoring/alerting, and future evolution.',
        ],
        callout: {
          title: '💡 Interview Tip',
          body: 'Never wait for the interviewer to prompt you to move to the next phase. After 4–5 minutes of requirements, say: "If these requirements look good to you, I will move to quick capacity estimation to see if we need sharding or caching."',
        },
      },
      {
        heading: '2. Functional vs. Non-Functional Requirements',
        paragraphs: [
          'Functional requirements describe what the system does (e.g., "users can shorten URLs and get redirected"). Keep the scope tight—pick 2 to 3 core features for the MVP and explicitly defer secondary features like billing or admin dashboards unless asked.',
          'Non-functional requirements (NFRs) describe how well the system performs under load: scale (DAU/QPS), latency (p95/p99), availability (99.9% vs 99.99%), durability (zero data loss for payments vs acceptable loss for analytics), and consistency (strong vs eventual). Every architectural decision later in the interview must trace back to an NFR.',
        ],
        bulletPoints: [
          'Read-heavy vs Write-heavy: A 100:1 read:write ratio immediately justifies aggressive caching and read replicas.',
          'Consistency vs Availability: Financial ledgers demand strong consistency (ACID/CP); social feeds favor high availability and low latency (AP).',
          'Latency Budget: Real-time chat (<100ms) requires persistent WebSockets; video transcoding can be asynchronous (minutes).',
        ],
      },
      {
        heading: '3. What Interviewers Grade & Common Red Flags',
        paragraphs: [
          'At L5/Senior and L6/Staff levels, interviewers grade four axes: problem navigation, architectural soundness, trade-off justification, and communication clarity. There is rarely one "right" diagram—what separates a Strong Hire from a Lean No is explaining why you chose Kafka over SQS, or Postgres over Cassandra, given the stated constraints.',
          'Avoid jumping straight into drawing boxes ("Let us put Kubernetes, Kafka, and Cassandra here") without justifying why. Buzzword-dropping without tying each component to a bottleneck or NFR is the fastest way to fail.',
        ],
        bulletPoints: [
          'Red Flag #1: Jumping to solutions without asking clarifying questions.',
          'Red Flag #2: Dropping buzzwords (e.g., "use Kafka") without explaining partitioning, retention, or consumer lag.',
          'Red Flag #3: Treating the diagram as static—failing to adapt when the interviewer changes scale or constraints.',
        ],
        codeBlock: {
          language: 'text',
          title: '45-Minute Interview Checklist Template',
          code: `[00-05m] Requirements:
  - Functional: 2-3 core flows (out of scope: auth, billing, analytics)
  - Non-Functional: DAU, QPS, p99 latency, availability, consistency
[05-10m] Estimation:
  - Write QPS, Read QPS (peak = 2-3x avg), Storage (5-yr), Bandwidth
[10-15m] API + Data Model:
  - REST/gRPC/WS contracts + core tables/collections + primary/shard keys
[15-25m] High-Level Design:
  - End-to-end read & write paths on whiteboard
[25-40m] Deep Dives:
  - Hotspots, SPOFs, caching invalidation, sharding, async queues
[40-45m] Wrap-up:
  - Metrics, alerting, multi-region failover, bottlenecks`,
        },
      },
    ],
    diagrams: [
      {
        title: '45-Minute System Design Interview Flow',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Structured timeboxed progression from ambiguous prompt to justified deep-dive architecture.',
        nodes: [
          { id: 'f1', label: '1. Clarify (5m)', sublabel: 'FR + NFRs', variant: 'secondary' },
          { id: 'f2', label: '2. Estimate (5m)', sublabel: 'QPS, Storage, BW', variant: 'warning' },
          { id: 'f3', label: '3. API & Data (5m)', sublabel: 'Contracts & Schema', variant: 'primary' },
          { id: 'f4', label: '4. HLD (10m)', sublabel: 'End-to-End Flows', variant: 'accent' },
          { id: 'f5', label: '5. Deep Dive (15m)', sublabel: 'Bottlenecks & Trade-offs', variant: 'primary' },
          { id: 'f6', label: '6. Wrap-up (5m)', sublabel: 'Metrics & Summary', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'l1-q1',
        question: 'You are asked to "Design Instagram" in a 45-minute interview. What should you do in the first 5 minutes?',
        options: [
          'Clarify scope (e.g., photo upload, feed, follow) and non-functional requirements like DAU, latency, and consistency',
          'Immediately draw a microservices diagram with Kafka, Cassandra, and Kubernetes',
          'Write out all SQL DDL statements for every possible Instagram table including Reels and Ads',
          'Spend 15 minutes explaining how TCP 3-way handshakes work',
        ],
        correctIndex: 0,
        explanation:
          'Clarifying functional and non-functional requirements first prevents over-engineering unused features and anchors every later trade-off. Jumping to Kafka/Cassandra is buzzword-dropping, writing full DDL wastes time, and TCP details are off-topic unless probed.',
      },
      {
        id: 'l1-q2',
        question: 'Which statement best reflects how senior system design interviewers grade candidates?',
        options: [
          'Memorizing one exact reference architecture for every problem',
          'Justifying trade-offs between alternatives (e.g., SQL vs NoSQL, push vs pull) against stated NFRs',
          'Adding as many distributed components as possible to look impressive',
          'Avoiding any discussion of failure modes so the design looks clean',
        ],
        correctIndex: 1,
        explanation:
          'Interviewers evaluate trade-off reasoning tied to NFRs. Memorized diagrams break under follow-up constraints, unnecessary complexity hurts scores, and ignoring failures is a major red flag.',
      },
      {
        id: 'l1-q3',
        question: 'Which of the following is a NON-FUNCTIONAL requirement?',
        options: [
          'Users can upload a 10MB profile photo',
          'Feed reads must return within 200ms at p99 with 99.95% availability',
          'Users can follow and unfollow other creators',
          'Send a push notification when someone comments',
        ],
        correctIndex: 1,
        explanation:
          'Latency (200ms p99) and availability (99.95%) are system quality attributes (NFRs). Photo upload, follow/unfollow, and notifications describe system behaviors (functional requirements).',
      },
      {
        id: 'l1-q4',
        question: 'During your interview, the interviewer hints: "What happens if 10x more users read than write?" What is the best response?',
        options: [
          'Ignore the hint and continue drawing the write path',
          'Acknowledge the read-heavy shift and introduce read replicas, CDN, or Redis caching with invalidation',
          'Switch all databases to write-optimized LSM trees only',
          'Ask the interviewer to solve the bottleneck for you',
        ],
        correctIndex: 1,
        explanation:
          'Adapting to interviewer hints by introducing read-scaling mechanisms (caching, read replicas, CDN) shows real-world engineering agility. Ignoring hints or asking them to solve it are red flags, and LSM trees optimize writes rather than reads.',
      },
    ],
  },

  // LESSON 2
  {
    title: 'How the Internet Works — Request Lifecycle Deep Dive',
    duration: '55',
    description:
      'Trace a request from browser to database: DNS, TCP/TLS, HTTP/1.1 vs HTTP/2 vs HTTP/3, proxies, gateways, and real-time protocols (WebSockets, SSE, Long Polling).',
    sections: [
      {
        heading: '1. From URL to Bytes: DNS, TCP, TLS & HTTP Evolution',
        paragraphs: [
          'When a client requests https://api.example.com, it first resolves the domain via DNS (Browser Cache → OS Cache → Recursive Resolver → Root/TLD/Authoritative Nameservers), often returning an Anycast or GeoDNS IP for the nearest edge PoP. Next, the client establishes a TCP connection (3-way handshake: SYN, SYN-ACK, ACK) and negotiates TLS 1.3 (1-RTT, or 0-RTT for resumed sessions) to encrypt traffic.',
          'HTTP/1.1 suffered from Head-of-Line (HoL) blocking because each TCP connection handled one request at a time, forcing browsers to open 6 parallel connections. HTTP/2 introduced binary framing and stream multiplexing over a single TCP connection, though TCP packet loss still stalls all streams. HTTP/3 solves transport HoL blocking by running over QUIC (UDP-based) with built-in TLS 1.3 and independent streams.',
        ],
        bulletPoints: [
          'DNS TTL: Controls how fast failover propagates; low TTL (30–60s) speeds failover at the cost of more DNS queries.',
          'HTTP/2: Multiplexing + HPACK header compression; ideal for service-to-service gRPC.',
          'HTTP/3 (QUIC): 0-RTT/1-RTT connection setup and connection migration across Wi-Fi/5G.',
        ],
      },
      {
        heading: '2. Forward Proxy vs. Reverse Proxy, Load Balancer vs. API Gateway',
        paragraphs: [
          'A Forward Proxy sits in front of clients (e.g., corporate VPNs, outbound filtering) hiding client identity from servers. A Reverse Proxy sits in front of backend servers, hiding server topology from clients while handling TLS termination, compression, and caching.',
          'While a Load Balancer focuses on L4/L7 traffic distribution and health checks across replicas, an API Gateway (Kong, Envoy, AWS API Gateway) is a specialized L7 reverse proxy that handles cross-cutting API concerns: JWT/OAuth validation, rate limiting, request transformation, and routing to microservices.',
        ],
        callout: {
          title: '⚠️ Common Mistake',
          body: 'Candidates often draw both an API Gateway and a separate Reverse Proxy doing the exact same thing, or route WebSocket frames through a stateless REST-only gateway without checking connection upgrade support.',
        },
      },
      {
        heading: '3. Real-Time Communication: WebSockets vs. SSE vs. Long Polling',
        paragraphs: [
          'Standard HTTP is request-response—the server cannot push data unprompted. Long Polling keeps an HTTP request open until the server has new data (or times out), after which the client immediately reconnects. It works everywhere but adds HTTP header overhead per message.',
          'Server-Sent Events (SSE) keep a single HTTP connection open for unidirectional server-to-client streaming (ideal for live stock tickers, AI token streaming, or notifications) with automatic browser reconnection. WebSockets upgrade HTTP/1.1 to a full-duplex, bidirectional TCP tunnel—essential for low-latency chat, multiplayer games, and collaborative editing.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Server-Sent Events (SSE) Endpoint in Express.js',
          code: `app.get('/api/events/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const onUpdate = (payload) => {
    res.write(\`id: \${payload.id}\\n\`);
    res.write(\`event: feed_update\\n\`);
    res.write(\`data: \${JSON.stringify(payload)}\\n\\n\`);
  };

  eventBus.on('update', onUpdate);
  req.on('close', () => {
    eventBus.off('update', onUpdate);
    res.end();
  });
});`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Full Request Lifecycle Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'End-to-end path of a modern HTTPS request from client device to persistent storage.',
        nodes: [
          { id: 'r1', label: 'Client', sublabel: 'Browser / Mobile', variant: 'secondary' },
          { id: 'r2', label: 'DNS', sublabel: 'GeoDNS / Anycast', variant: 'accent' },
          { id: 'r3', label: 'CDN Edge', sublabel: 'Static / Cached Hit', variant: 'warning' },
          { id: 'r4', label: 'Load Balancer', sublabel: 'TLS Termination', variant: 'accent' },
          { id: 'r5', label: 'API Gateway', sublabel: 'Auth & Rate Limit', variant: 'accent' },
          { id: 'r6', label: 'App Service', sublabel: 'Business Logic', variant: 'primary' },
          { id: 'r7', label: 'Database', sublabel: 'Read / Write', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'l2-q1',
        question: 'You are building an LLM chat UI that streams generated tokens from server to browser (client only sends prompts via POST). Which transport is the cleanest fit?',
        options: [
          'Server-Sent Events (SSE)',
          'Short Polling every 100ms',
          'Raw UDP sockets from browser',
          'FTP file transfer',
        ],
        correctIndex: 0,
        explanation:
          'SSE provides lightweight, unidirectional server-to-client streaming over standard HTTP with built-in reconnection. Short polling wastes bandwidth, browsers cannot open raw UDP sockets directly, and FTP is for file transfers.',
      },
      {
        id: 'l2-q2',
        question: 'Why does HTTP/3 (QUIC) eliminate transport-level Head-of-Line blocking compared to HTTP/2?',
        options: [
          'HTTP/3 runs over UDP with independent streams so packet loss in one stream does not stall others',
          'HTTP/3 disables encryption so packets arrive faster',
          'HTTP/3 sends all data in a single giant TCP packet',
          'HTTP/3 removes DNS resolution',
        ],
        correctIndex: 0,
        explanation:
          'In HTTP/2 over TCP, a single lost TCP packet stalls all multiplexed streams until retransmitted. QUIC multiplexes independent streams over UDP. HTTP/3 actually mandates TLS 1.3, does not use TCP, and still uses DNS.',
      },
      {
        id: 'l2-q3',
        question: 'Which feature differentiates an API Gateway from a basic Layer 4 Load Balancer?',
        options: [
          'JWT authentication, per-route rate limiting, and request/response transformation',
          'Routing packets using only IP and TCP port',
          'Replacing the need for a database',
          'Acting as a forward proxy on the client laptop',
        ],
        correctIndex: 0,
        explanation:
          'An API Gateway operates at Layer 7 and enforces auth, rate limiting, and routing rules. L4 load balancers only inspect IP/port, gateways do not replace databases, and forward proxies sit on the client side.',
      },
      {
        id: 'l2-q4',
        question: 'When is WebSockets strongly preferred over SSE or Long Polling?',
        options: [
          'Bidirectional, low-latency real-time messaging like 1:1 chat or multiplayer gaming',
          'Serving static CSS and image assets',
          'Nightly batch ETL jobs',
          'One-time user registration form submission',
        ],
        correctIndex: 0,
        explanation:
          'WebSockets provide full-duplex bidirectional communication over a persistent connection, making them ideal for chat and gaming. Static assets belong on a CDN, batch jobs are async, and registration is a single HTTP POST.',
      },
    ],
  },

  // LESSON 3
  {
    title: 'Back-of-Envelope Estimation (Most-Skipped, Most-Tested)',
    duration: '50',
    description:
      'Learn latency numbers every engineer must know, powers-of-two shortcuts, and step-by-step QPS, storage, bandwidth, and cache memory math.',
    sections: [
      {
        heading: '1. Latency Numbers Every Engineer Must Know',
        paragraphs: [
          'Back-of-envelope estimation is not about getting exact numbers—it is about order-of-magnitude reasoning so you know whether one server suffices or you need 500 shards. Knowing hardware latency gaps explains why RAM caching beats disk reads by 1,000x–100,000x.',
          'Notice the cliffs: L1 cache (~0.5 ns) and RAM (~100 ns) are nanoseconds; SSD random reads (~150 μs) are microseconds; HDD seeks (~10 ms) and cross-continent network round-trips (~150 ms) are milliseconds. Minimizing network hops and disk seeks is the core of high-scale performance.',
        ],
        bulletPoints: [
          'L1 cache reference: ~0.5 ns | Main memory (RAM) reference: ~100 ns',
          'Compress 1 KB with Snappy/LZ4: ~3–10 μs | SSD random read: ~150 μs',
          'Read 1 MB sequentially from memory: ~250 μs | From SSD: ~1 ms',
          'Same-datacenter network round-trip: ~0.5 ms | Cross-region (US ↔ EU): ~150 ms',
        ],
        callout: {
          title: '🧮 Estimation Note',
          body: 'Memorize two time conversions: 1 day = 86,400 seconds (~10^5 seconds for quick mental math), and 1 million requests/day ≈ 12 QPS (with peak QPS typically 2x–3x average, so ~25–35 peak QPS).',
        },
      },
      {
        heading: '2. Worked Example: 100M DAU Social App',
        paragraphs: [
          'Suppose we are designing a social feed with 100M Daily Active Users (DAU). Assume each user posts 0.5 times/day on average and reads their feed 10 times/day (20:1 read:write ratio). Total daily writes = 50M/day; total daily reads = 1B/day.',
          'Dividing by ~10^5 seconds/day gives ~500 Write QPS (peak ~1,500 QPS) and ~10,000 Read QPS (peak ~30,000 QPS). For storage, if each post is 1 KB of metadata + text, 50M posts/day × 1 KB = 50 GB/day ≈ 18 TB/year ≈ 90 TB over 5 years.',
        ],
        bulletPoints: [
          'Powers of Two: 2^10 = 1 KB, 2^20 = 1 MB, 2^30 = 1 GB, 2^40 = 1 TB, 2^50 = 1 PB.',
          '80/20 Cache Rule: Caching 20% of daily read data (1B reads × 1 KB × 20% or 20% of hot posts: 50 GB × 20% = 10 GB) easily fits in a single Redis cluster.',
          'Bandwidth: 10,000 Read QPS × 20 KB feed payload = 200 MB/s (~1.6 Gbps) egress.',
        ],
      },
      {
        heading: '3. How to Present Math Cleanly in an Interview',
        paragraphs: [
          'Round aggressively so you never get stuck doing long division on a whiteboard. Use 10^5 instead of 86,400, 30 days/month, and 365 → 400 days/year if helpful, while stating your assumptions clearly out loud.',
          'Always connect the final number to an architectural choice: "500 Write QPS fits on one primary Postgres box, but 30,000 Peak Read QPS means we should put Redis in front and add 2–3 read replicas."',
        ],
        codeBlock: {
          language: 'text',
          title: 'Back-of-Envelope Estimation Worksheet (100M DAU)',
          code: `Assumptions:
  DAU              = 100M (10^8)
  Writes / user    = 0.5 / day  => 50M writes / day
  Reads / user     = 10 / day   => 1B reads / day (20:1 read:write)
  Seconds / day    ≈ 10^5 (86,400)

QPS:
  Avg Write QPS    = 50 * 10^6 / 10^5   = 500 QPS   (Peak 3x = 1,500 QPS)
  Avg Read QPS     = 10^9 / 10^5        = 10,000 QPS (Peak 3x = 30,000 QPS)

Storage (Metadata @ 1 KB / post):
  Daily            = 50M * 1 KB         = 50 GB / day
  5 Years          = 50 GB * 365 * 5    ≈ 91 TB (use ~100 TB w/ replication)

Cache Memory (80/20 rule on daily active working set):
  Hot working set  = 20% * 50 GB/day    = 10 GB / day (fits in 1-2 Redis nodes)`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Storage & Network Latency Hierarchy',
        type: 'architecture',
        caption: 'Orders-of-magnitude latency gaps from CPU cache to cross-region network calls.',
        layers: [
          {
            layerName: 'Nanosecond Tier (CPU & RAM)',
            items: [
              { id: 'l1', label: 'L1 / L2 CPU Cache', sublabel: '0.5 ns - 7 ns', variant: 'success' },
              { id: 'ram', label: 'Main Memory (RAM / Redis)', sublabel: '~100 ns local / ~0.5 ms LAN', variant: 'warning' },
            ],
          },
          {
            layerName: 'Microsecond - Millisecond Storage Tier',
            items: [
              { id: 'ssd', label: 'NVMe / SSD Random Read', sublabel: '~150 μs', variant: 'primary' },
              { id: 'hdd', label: 'HDD Disk Seek', sublabel: '~10 ms', variant: 'secondary' },
            ],
          },
          {
            layerName: 'Network Tier',
            items: [
              { id: 'lan', label: 'Same-AZ Network RTT', sublabel: '~0.5 ms', variant: 'accent' },
              { id: 'wan', label: 'Cross-Region WAN RTT', sublabel: '~150 ms', variant: 'accent' },
            ],
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'l3-q1',
        question: 'An app receives 8.64 million write requests per day. Using 86,400 seconds/day and a 3x peak multiplier, what is the approximate Peak Write QPS?',
        options: ['100 avg QPS, 300 peak QPS', '1,000 avg QPS, 3,000 peak QPS', '10 avg QPS, 30 peak QPS', '864 avg QPS, 2,592 peak QPS'],
        correctIndex: 0,
        explanation:
          '8,640,000 / 86,400 = 100 average QPS. Multiplying by 3x gives 300 peak QPS. The other options are off by factors of 10 or misdivide by 10,000.',
      },
      {
        id: 'l3-q2',
        question: 'If a service stores 10 million new records per day and each record is 2 KB, approximately how much raw storage is needed for 5 years (round 365 days ≈ 365)?',
        options: ['~36.5 TB', '~3.65 TB', '~365 TB', '~365 GB'],
        correctIndex: 0,
        explanation:
          '10M × 2 KB = 20 GB/day. Over 5 years (5 × 365 = 1,825 days), 20 GB × 1,825 = 36,500 GB ≈ 36.5 TB. The other choices are off by 10x or 100x.',
      },
      {
        id: 'l3-q3',
        question: 'Why does serving hot keys from Redis RAM (~0.5ms LAN) dramatically outperform reading from an uncached SSD-backed database across regions (~150ms)?',
        options: [
          'It avoids both slow cross-region WAN round-trips and disk/query execution overhead',
          'Redis compresses TCP headers to zero bytes',
          'RAM is non-volatile and never loses power',
          'Redis bypasses IP routing completely',
        ],
        correctIndex: 0,
        explanation:
          'In-memory lookup in the same AZ eliminates 150ms WAN RTT and disk/B-tree traversal. Redis does not eliminate TCP headers or IP routing, and RAM is volatile.',
      },
      {
        id: 'l3-q4',
        question: 'You estimate 25,000 Read QPS with an average response size of 10 KB. What is the outbound bandwidth?',
        options: ['250 MB/s (2 Gbps)', '25 MB/s (200 Mbps)', '2.5 GB/s (20 Gbps)', '250 KB/s (2 Mbps)'],
        correctIndex: 0,
        explanation:
          '25,000 × 10 KB = 250,000 KB/s = 250 MB/s. Since 1 byte = 8 bits, 250 MB/s × 8 = 2 Gbps. The other options miscalculate the unit conversion.',
      },
    ],
  },
];

