/**
 * Module 4: Interview Playbook (Lesson 20)
 */
module.exports = [
  // LESSON 20
  {
    title: 'Trade-off Cheat Sheet & Communication Playbook',
    duration: '60',
    description:
      'Your final interview weapon: master trade-off decision matrix, 10 most common interviewer follow-up questions with model answers, communication habits, and a narrated mock URL-shortener script.',
    sections: [
      {
        heading: '1. The Master Architecture Trade-off Cheat Sheet',
        paragraphs: [
          'Every system design interview boils down to choosing between two valid options and articulating why one fits the NFRs better. Use this "Choose X when..." cheat sheet to justify your decisions effortlessly:',
        ],
        bulletPoints: [
          'Consistency vs Availability: Choose CP (Postgres/Spanner/etcd) for payments, seat inventory, and locks; choose AP (DynamoDB/Cassandra) for feeds, carts, and analytics.',
          'SQL vs NoSQL: Choose SQL when you need ACID transactions, complex joins, and moderate write scale; choose NoSQL when write QPS exceeds 10K+, schema evolves rapidly, or data is naturally key-value/wide-column.',
          'Push (Fan-Out on Write) vs Pull (Fan-Out on Read): Choose Push for <50K followers for O(1) reads; choose Pull for celebrities (>50K followers) to avoid write storms.',
          'Sync vs Async: Choose Sync (REST/gRPC) when the client needs an immediate result (login, checkout validation); choose Async (Kafka/SQS) for emails, transcoding, and analytics.',
          'Strong vs Eventual Consistency: Choose Strong when stale reads cause money/inventory bugs; choose Eventual when sub-100ms latency matters more than 1–2s staleness.',
          'Latency vs Durability: Choose Write-Back / Async Replication for speed; choose Write-Through / Sync Replication when zero data loss is mandatory.',
        ],
        callout: {
          title: '💡 Interview Tip',
          body: 'Think out loud like a pilot: "I am noticing a potential bottleneck at the database here because 30K Read QPS exceeds a single node. I have two options: add read replicas or put Redis in front. Given our 80/20 hot-key pattern, I will start with Redis Cache-Aside."',
        },
      },
      {
        heading: '2. Top 10 Follow-Up Questions & Model Answers',
        paragraphs: [
          'Interviewers test depth by probing failure modes and scale limits after your initial HLD. Keep these crisp, production-ready answers in your pocket:',
        ],
        bulletPoints: [
          '1. "How do you handle a Single Point of Failure?" -> Multi-AZ redundancy: Active-Active LBs, Primary + Sync Standby DB, Redis Sentinel/Cluster, multi-broker Kafka.',
          '2. "What if Redis goes down?" -> Circuit-break/fail open to DB protected by local L1 LRU cache + rate limiting, and warm the replacement cache.',
          '3. "How do you scale beyond a single DB primary?" -> First add read replicas + Redis; then shard horizontally using Consistent Hashing + virtual shards on a high-cardinality key.',
          '4. "How do you prevent duplicate processing?" -> Idempotency keys on APIs (Redis SET NX / DB unique constraint) and deduplicated consumers.',
          '5. "How do you handle a sudden 10x traffic spike?" -> CDN absorption, auto-scaling stateless pods, Token Bucket rate limiting (429), and Kafka backpressure buffering.',
          '6. "What if a third-party API (Stripe/Twilio) is slow?" -> Set strict timeouts, wrap in a Circuit Breaker, and fail over to a backup provider or async retry queue.',
          '7. "How do you handle hot keys / celebrity users?" -> Local L1 cache + key salting/replication across multiple Redis shards + hybrid pull on read.',
          '8. "How do you ensure zero data loss on DB commits?" -> WAL + synchronous replication to at least one standby + Transactional Outbox for events.',
          '9. "How do you monitor this in production?" -> Track Golden Signals (Latency p95/p99, Traffic QPS, Error rate 5xx, Saturation CPU/queue lag) + alerting.',
          '10. "How do you recover from a bad deployment?" -> Canary rollouts (1% -> 10% -> 100%), feature flags, and backward-compatible DB migrations (expand-contract).',
        ],
      },
      {
        heading: '3. Narrated Mock Interview Script (URL Shortener Highlight)',
        paragraphs: [
          'Use this exact cadence to sound calm, structured, and senior from minute 1 to minute 45:',
        ],
        codeBlock: {
          language: 'text',
          title: 'Model Narrated Interview Script',
          code: `[Clarify] "Before I draw, let's align on scope: core flows are shortening a URL and redirecting.
  Are custom aliases or analytics required? Let's assume 100M new URLs/month and 100:1 read:write."
[Estimate] "100M / 2.5M sec ≈ 40 Write QPS, so ~4,000 Read QPS (peak ~12K).
  Over 5 years that's 6B URLs (~3 TB raw, ~15 TB w/ replicas). 62^7 = 3.5T codes, so 7-char Base62 fits."
[HLD] "For writes, API servers grab counter ranges from ZooKeeper/Redis and encode Base62 — zero collisions.
  For reads, 12K peak QPS is read-heavy, so I'll place Redis Cache-Aside in front of DynamoDB."
[Deep Dive] "Should we return 301 or 302? 301 reduces server load via browser caching,
  but 302 lets us capture click analytics via Kafka without slowing down redirects."`,
        },
      },
    ],
    diagrams: [
      {
        title: 'System Design Architecture Decision Tree',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Rapidly map problem constraints to the right database, cache, and messaging primitives.',
        nodes: [
          { id: 'dt1', label: 'Strong Consistency?', sublabel: 'Yes -> Postgres / CP', variant: 'primary' },
          { id: 'dt2', label: 'Read-Heavy (>10:1)?', sublabel: 'Yes -> Redis + Replicas', variant: 'warning' },
          { id: 'dt3', label: 'Write-Heavy (>10K/s)?', sublabel: 'Yes -> Kafka + Cassandra', variant: 'accent' },
          { id: 'dt4', label: 'Real-Time Push?', sublabel: 'Yes -> WebSockets / SSE', variant: 'secondary' },
          { id: 'dt5', label: 'Heavy Media?', sublabel: 'Yes -> S3 + Global CDN', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'l20-q1',
        question: 'During an interview, you realize you forgot to add a cache and your DB is taking 40,000 Read QPS. The interviewer asks: "Isn’t your DB overloaded?" What is the best reaction?',
        options: [
          'Acknowledge the bottleneck calmly ("Great catch—40K Read QPS will saturate one DB, so let’s add Redis Cache-Aside and read replicas")',
          'Argue that a single SQL server can easily handle 40K uncached complex joins',
          'Erase the entire whiteboard and start over silently',
          'Ignore the question and talk about CSS styling',
        ],
        correctIndex: 0,
        explanation:
          'Recognizing and fixing bottlenecks collaboratively when prompted shows senior-level adaptability. Arguing against math, panicking, or ignoring hints hurts your score.',
      },
      {
        id: 'l20-q2',
        question: 'When should you choose Asynchronous Processing (Kafka/SQS) over Synchronous RPC?',
        options: [
          'When the user does not need the result immediately (e.g., sending welcome emails, video transcoding, analytics)',
          'When validating a user’s password during login',
          'When returning an HTTP 302 redirect URL',
          'When checking if a seat is available before holding it',
        ],
        correctIndex: 0,
        explanation:
          'Decoupling non-blocking work keeps API latency low and absorbs traffic spikes. Login, redirects, and seat-hold checks require immediate synchronous answers.',
      },
      {
        id: 'l20-q3',
        question: 'Which four "Golden Signals" should you mention when wrapping up a system design with Monitoring & Alerting?',
        options: [
          'Latency, Traffic, Errors, and Saturation',
          'HTML, CSS, JavaScript, and SQL',
          'DNS, TCP, UDP, and FTP',
          'CPU brand, keyboard layout, monitor size, and chair height',
        ],
        correctIndex: 0,
        explanation:
          'Google SRE’s four Golden Signals—Latency, Traffic, Errors, and Saturation—cover every critical production health dimension.',
      },
      {
        id: 'l20-q4',
        question: 'In a database migration for a live zero-downtime service, why do we use the Expand-Contract pattern?',
        options: [
          'So old and new application versions can run simultaneously during rolling deploys without breaking queries',
          'To delete all production tables before deploying',
          'To turn off all indexes permanently',
          'To convert Postgres into Redis',
        ],
        correctIndex: 0,
        explanation:
          'Expand-Contract adds backward-compatible columns first, migrates code/data, and drops old columns only after all old pods are gone.',
      },
    ],
  },
];

