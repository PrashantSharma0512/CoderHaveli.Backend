/**
 * seed_system_design_course.js
 * Seeds one detailed System Design course ("System Design Mastery") into BOTH:
 * - type: 'tutorial' (Free section)
 * - type: 'course' (Paid section)
 * Includes structured reading sections, architecture/flowchart diagrams, and end-of-topic quizzes.
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
require('../models')(mongoose);
const connection = require('../connection');

const SYSTEM_DESIGN_LESSONS = [
  {
    title: 'Scalability, Load Balancing & Reverse Proxies',
    duration: '20',
    description:
      'Understand vertical vs. horizontal scaling, Layer 4 vs. Layer 7 load balancing, health checks, and how reverse proxies protect backend fleets.',
    sections: [
      {
        heading: '1. Vertical vs. Horizontal Scaling',
        paragraphs: [
          'Every growing application eventually hits the capacity limit of a single machine. Vertical scaling (scaling up) increases CPU, RAM, or disk on one server. It is simple to operate because no distributed coordination is required, but it hits hardware ceilings and creates a single point of failure.',
          'Horizontal scaling (scaling out) adds more commodity servers behind a Load Balancer. While this removes the single-machine ceiling and enables high availability, it requires your application tier to be stateless so any server can handle any incoming request.',
        ],
        bulletPoints: [
          'Stateless Application Tier: Store user sessions in an external store like Redis or JWTs rather than server memory.',
          'Elasticity: Auto-scaling groups add or remove instances based on CPU, memory, or request-per-second thresholds.',
          'Fault Isolation: If one node crashes, health checks stop routing traffic to it within seconds.',
        ],
      },
      {
        heading: '2. Load Balancing Algorithms & Layer 4 vs. Layer 7',
        paragraphs: [
          'A Load Balancer (LB) sits between clients and backend servers. A Layer 4 (Transport) LB routes packets using IP and TCP/UDP port without inspecting HTTP payloads, making it ultra-fast. A Layer 7 (Application) LB terminates TLS and inspects HTTP headers, cookies, and URL paths to make smart routing decisions.',
        ],
        bulletPoints: [
          'Round Robin / Weighted Round Robin: Cycles sequentially across servers; weighted variants favor stronger hardware.',
          'Least Connections: Routes new requests to the server with the fewest active connections—ideal for variable request durations.',
          'IP Hash / Consistent Hashing: Maps a client IP or key to a specific backend node to preserve local cache affinity.',
        ],
        callout: {
          title: 'Reverse Proxy vs. Load Balancer',
          body: 'A reverse proxy (like NGINX or Envoy) sits in front of one or more servers to handle SSL termination, compression, caching, and security headers. A load balancer is a specialized reverse proxy focused on distributing traffic across multiple healthy backends.',
        },
      },
    ],
    diagrams: [
      {
        title: 'Horizontal Scaling & Layer 7 Load Balancing Architecture',
        type: 'architecture',
        caption:
          'Clients hit DNS, route through the L7 Load Balancer, and fan out to stateless app nodes backed by shared session/cache state.',
        layers: [
          {
            layerName: 'Edge & Routing',
            items: [
              { id: 'client', label: 'Web / Mobile Clients', sublabel: 'HTTPS Requests', variant: 'primary' },
              { id: 'dns', label: 'DNS (GeoDNS)', sublabel: 'Resolves nearest region', variant: 'secondary' },
              { id: 'lb', label: 'L7 Load Balancer', sublabel: 'TLS Termination + Health Checks', variant: 'accent' },
            ],
          },
          {
            layerName: 'Stateless App Tier',
            items: [
              { id: 'app1', label: 'App Server #1', sublabel: 'Healthy (200 OK)', variant: 'success' },
              { id: 'app2', label: 'App Server #2', sublabel: 'Healthy (200 OK)', variant: 'success' },
              { id: 'app3', label: 'App Server #3', sublabel: 'Unhealthy (Removed)', variant: 'warning' },
            ],
          },
          {
            layerName: 'Shared State Tier',
            items: [
              { id: 'redis', label: 'Redis Session Store', sublabel: 'Shared User Sessions', variant: 'primary' },
              { id: 'db', label: 'Primary Database', sublabel: 'Persistent Storage', variant: 'secondary' },
            ],
          },
        ],
      },
      {
        title: 'Request Routing & Health Check Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Step-by-step lifecycle of an incoming HTTP request through a reverse proxy / load balancer.',
        nodes: [
          { id: 'n1', label: '1. Client Request', sublabel: 'GET /api/orders', variant: 'primary' },
          { id: 'n2', label: '2. TLS & Rate Limit', sublabel: 'Terminate SSL at LB', variant: 'secondary' },
          { id: 'n3', label: '3. Check Pool Health', sublabel: 'Filter active nodes', variant: 'accent' },
          { id: 'n4', label: '4. Least Connections', sublabel: 'Pick App Server #2', variant: 'success' },
          { id: 'n5', label: '5. Return Response', sublabel: '200 OK to Client', variant: 'primary' },
        ],
      },
    ],
    quiz: [
      {
        id: 'sd1-q1',
        question: 'Why must application servers be stateless when scaling horizontally behind a load balancer?',
        options: [
          'So that any server can process any request without relying on local in-memory session data',
          'Because stateless servers do not need a database',
          'Because Layer 4 load balancers only support GET requests',
          'To eliminate the need for TLS encryption',
        ],
        correctIndex: 0,
        explanation:
          'When requests from the same user can land on different servers, storing session state in external stores (like Redis) ensures any server can handle the request.',
      },
      {
        id: 'sd1-q2',
        question: 'Which load balancing algorithm is best when request processing times vary significantly?',
        options: ['Random', 'Strict Round Robin', 'Least Connections', 'Static DNS'],
        correctIndex: 2,
        explanation:
          'Least Connections routes new traffic to the backend with the fewest active in-flight requests, preventing slow requests from piling up on one server.',
      },
      {
        id: 'sd1-q3',
        question: 'What is a key capability of a Layer 7 load balancer compared to a Layer 4 load balancer?',
        options: [
          'Routing based on HTTP headers, cookies, and URL paths',
          'Operating without IP addresses',
          'Bypassing TCP handshakes completely',
          'Replacing the need for databases',
        ],
        correctIndex: 0,
        explanation:
          'Layer 7 load balancers operate at the application layer (HTTP/HTTPS), allowing path-based and header-based routing.',
      },
    ],
  },
  {
    title: 'Caching Strategies & CDN Architecture',
    duration: '22',
    description:
      'Master Cache-Aside, Write-Through, Write-Back, eviction policies (LRU/LFU), cache stampede prevention, and global CDNs.',
    sections: [
      {
        heading: '1. Where Caching Lives',
        paragraphs: [
          'Caching stores frequently accessed data in faster storage (RAM or edge PoPs) to reduce latency and protect databases from redundant reads. In modern architectures, caching appears at multiple layers: Browser Cache, CDN Edge Cache, Application Memory, and Distributed Cache (Redis/Memcached).',
        ],
        bulletPoints: [
          'Cache-Aside (Lazy Loading): App checks cache first; on miss, reads DB, writes to cache, and returns data.',
          'Write-Through: App writes to cache and DB synchronously—guarantees consistency at the cost of write latency.',
          'Write-Back (Write-Behind): App writes to cache immediately and flushes to DB asynchronously—fast writes, but risks data loss on crash.',
        ],
      },
      {
        heading: '2. Eviction Policies & Failure Modes',
        paragraphs: [
          'Because memory is finite, caches use eviction policies such as LRU (Least Recently Used) or LFU (Least Frequently Used). Always attach a TTL (Time-To-Live) to prevent stale data from living forever.',
          'Watch out for Cache Stampede (Thundering Herd): when a popular key expires, thousands of concurrent requests miss the cache and slam the database simultaneously. Mitigate this with mutex/singleflight locks or probabilistic early expiration.',
        ],
        codeBlock: {
          language: 'typescript',
          title: 'Cache-Aside Pattern (Pseudocode)',
          code: `async function getUserProfile(userId: string) {
  const cacheKey = \`user:\${userId}\`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached); // Cache Hit

  const user = await db.users.findById(userId); // Cache Miss
  if (user) {
    await redis.set(cacheKey, JSON.stringify(user), 'EX', 300); // 5 min TTL
  }
  return user;
}`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Cache-Aside Read Path Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'How an application resolves a read request using Redis in front of a primary database.',
        nodes: [
          { id: 'c1', label: '1. App Requests Key', sublabel: 'GET user:42', variant: 'primary' },
          { id: 'c2', label: '2. Check Redis', sublabel: 'In-memory lookup (<1ms)', variant: 'accent' },
          { id: 'c3', label: '3a. Cache Hit', sublabel: 'Return immediately', variant: 'success' },
          { id: 'c4', label: '3b. Cache Miss', sublabel: 'Query Primary DB', variant: 'warning' },
          { id: 'c5', label: '4. Populate Redis', sublabel: 'SET with TTL & return', variant: 'secondary' },
        ],
      },
    ],
    quiz: [
      {
        id: 'sd2-q1',
        question: 'In the Cache-Aside pattern, what happens on a cache miss?',
        options: [
          'The application returns a 404 error immediately',
          'The application reads from the database, stores the result in the cache, and returns it',
          'The database automatically pushes all rows into Redis',
          'The CDN blocks the request',
        ],
        correctIndex: 1,
        explanation:
          'In Cache-Aside, the application is responsible for fetching from the database on a miss and populating the cache for future requests.',
      },
      {
        id: 'sd2-q2',
        question:
          'Which caching strategy offers the fastest write performance but risks data loss if the cache node crashes before flushing?',
        options: ['Write-Through', 'Cache-Aside', 'Write-Back (Write-Behind)', 'Read-Through'],
        correctIndex: 2,
        explanation:
          'Write-Back acknowledges the write as soon as it hits the cache and asynchronously persists it to the database.',
      },
    ],
  },
  {
    title: 'Database Sharding, Replication & CAP Theorem',
    duration: '25',
    description:
      'Deep dive into primary-replica replication, horizontal sharding, consistent hashing, and CAP/PACELC trade-offs.',
    sections: [
      {
        heading: '1. Replication vs. Sharding',
        paragraphs: [
          'Replication copies the same data across multiple database nodes. In Primary-Replica replication, writes go to the Primary and are replicated to Read Replicas. This scales read-heavy workloads and improves fault tolerance.',
          'Sharding (horizontal partitioning) splits a large dataset across multiple independent database shards so each shard holds only a subset of rows. Sharding scales both writes and storage.',
        ],
        bulletPoints: [
          'Shard Key Selection: Choose a high-cardinality key that distributes writes evenly.',
          'Consistent Hashing: Maps both shards and keys onto a hash ring, minimizing data movement when shards are added or removed.',
          'Cross-Shard Joins: Expensive in sharded systems—denormalize data or aggregate in the application layer.',
        ],
      },
      {
        heading: '2. CAP Theorem in Practice',
        paragraphs: [
          'The CAP theorem states that during a network partition (P), a distributed data store must choose between Consistency (C) and Availability (A). Real-world distributed databases are either CP (e.g., etcd, HBase) or AP (e.g., Cassandra, DynamoDB).',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Primary-Replica + Sharded Database Architecture',
        type: 'architecture',
        caption: 'Write traffic goes to the shard primary; read traffic is distributed across replicas.',
        layers: [
          {
            layerName: 'Routing Layer',
            items: [{ id: 'router', label: 'Shard Router', sublabel: 'Consistent Hash(userId)', variant: 'accent' }],
          },
          {
            layerName: 'Shard 1 (Hash 0 - 50%)',
            items: [
              { id: 's1p', label: 'Shard 1 Primary', sublabel: 'Handles Writes', variant: 'primary' },
              { id: 's1r', label: 'Shard 1 Replica', sublabel: 'Handles Reads', variant: 'success' },
            ],
          },
          {
            layerName: 'Shard 2 (Hash 51 - 100%)',
            items: [
              { id: 's2p', label: 'Shard 2 Primary', sublabel: 'Handles Writes', variant: 'primary' },
              { id: 's2r', label: 'Shard 2 Replica', sublabel: 'Handles Reads', variant: 'success' },
            ],
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'sd3-q1',
        question: 'What problem does Consistent Hashing solve when sharding databases or caches?',
        options: [
          'It encrypts database rows at rest',
          'It minimizes the number of keys that must be remapped when a node is added or removed',
          'It eliminates the need for primary keys',
          'It converts SQL queries into GraphQL',
        ],
        correctIndex: 1,
        explanation:
          'Consistent hashing only moves ~1/N of keys when a node joins or leaves, unlike modulo hashing.',
      },
      {
        id: 'sd3-q2',
        question: 'According to the CAP theorem, when a network partition (P) occurs, a distributed system must trade off between:',
        options: [
          'Latency and Throughput',
          'Consistency (C) and Availability (A)',
          'SQL and NoSQL',
          'Encryption and Compression',
        ],
        correctIndex: 1,
        explanation:
          'During a partition, nodes cannot communicate reliably, so the system must choose between Consistency (CP) and Availability (AP).',
      },
    ],
  },
  {
    title: 'Message Queues, Event-Driven Systems & Rate Limiting',
    duration: '20',
    description:
      'Learn asynchronous decoupling with Kafka/RabbitMQ, backpressure handling, dead-letter queues, and Token Bucket rate limiting.',
    sections: [
      {
        heading: '1. Asynchronous Processing with Message Queues',
        paragraphs: [
          'Sending emails, generating PDFs, or processing heavy jobs should be offloaded to a Message Queue (RabbitMQ, SQS) or Event Log (Apache Kafka). Producers publish events and return 202 Accepted immediately; Consumers process messages at their own pace.',
        ],
      },
      {
        heading: '2. Rate Limiting Algorithms',
        paragraphs: [
          'Rate limiters protect APIs from abuse and noisy neighbors. The Token Bucket algorithm holds up to B tokens and refills at rate R tokens/second. Each request consumes 1 token; if empty, the API returns HTTP 429 Too Many Requests.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Event-Driven Queue & Token Bucket Flow',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Requests pass rate limiting, enqueue jobs asynchronously, and route failures to a Dead-Letter Queue.',
        nodes: [
          { id: 'q1', label: '1. API Gateway', sublabel: 'Token Bucket Check', variant: 'primary' },
          { id: 'q2', label: '2. Producer Service', sublabel: 'Publish Event (202)', variant: 'secondary' },
          { id: 'q3', label: '3. Kafka / Queue', sublabel: 'Buffer & Partition', variant: 'accent' },
          { id: 'q4', label: '4. Worker Pool', sublabel: 'Process & Retry', variant: 'success' },
          { id: 'q5', label: '5. Dead-Letter Queue', sublabel: 'Isolate Poison Pills', variant: 'warning' },
        ],
      },
    ],
    quiz: [
      {
        id: 'sd4-q1',
        question: 'What is the purpose of a Dead-Letter Queue (DLQ)?',
        options: [
          'To store messages that repeatedly fail processing so they do not block the main queue',
          'To cache static images at the edge',
          'To speed up DNS resolution',
          'To store expired JWT tokens',
        ],
        correctIndex: 0,
        explanation:
          'A DLQ isolates problematic messages after max retries so engineers can inspect them without stalling healthy consumers.',
      },
      {
        id: 'sd4-q2',
        question: 'Which HTTP status code should an API return when a client exceeds its rate limit?',
        options: ['401 Unauthorized', '403 Forbidden', '429 Too Many Requests', '502 Bad Gateway'],
        correctIndex: 2,
        explanation: 'HTTP 429 Too Many Requests is the standard status code for rate limiting.',
      },
    ],
  },
];

async function upsertImage(Image, { name, url, imageType, fallbackImageId }) {
  let img = await Image.findOne({ url, imageType });
  if (img) return img;

  const maxImg = await Image.findOne().sort({ imageId: -1 }).select('imageId');
  const nextImageId = maxImg && typeof maxImg.imageId === 'number' ? maxImg.imageId + 1 : fallbackImageId;

  img = await Image.create({
    imageId: nextImageId,
    url,
    name,
    imageType,
  });
  return img;
}

async function seedSystemDesignCourse() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is not set in CoderHaveliB.com/.env');
  }

  await connection(mongoUri);
  console.log('✅ Connected to MongoDB');

  const Course = mongoose.model('Course');
  const Instructor = mongoose.model('Instructor');
  const Image = mongoose.model('Image');

  // 1. Instructor
  let instructor = await Instructor.findOne({ name: 'CoderHaveli Editorial Team' });
  if (!instructor) {
    instructor = await Instructor.create({
      name: 'CoderHaveli Editorial Team',
      email: 'editorial@coderhaveli.com',
      bio: 'Principal Systems Architects & Distributed Systems Engineers.',
      rating: '4.9',
    });
    console.log('👤 Created Instructor: CoderHaveli Editorial Team');
  }

  // 3. Images (one with imageType: 'course' for paid course query, one with 'tutorial' for tutorial)
  const courseImage = await upsertImage(Image, {
    name: 'System Design Mastery (Course)',
    url: '/courses/system-design-mastery.jpg',
    imageType: 'course',
    fallbackImageId: 9001,
  });

  const tutorialImage = await upsertImage(Image, {
    name: 'System Design Mastery (Tutorial)',
    url: '/courses/system-design-mastery.jpg',
    imageType: 'tutorial',
    fallbackImageId: 9002,
  });

  const sharedMetadata = {
    title: 'System Design Mastery',
    description:
      'Comprehensive guide to scalable system design with architecture diagrams, request flowcharts, and end-of-topic quizzes.',
    about:
      'Master horizontal scaling, load balancing, caching, database sharding, CAP theorem, message queues, and rate limiting with visual architecture diagrams and quizzes at the end of every topic.',
    duration: '6 Hours',
    courseFormat: 'text',
    isTextBased: true,
    whatYouWillLearn: [
      'Design horizontally scalable architectures with Layer 4 & Layer 7 load balancers',
      'Implement Cache-Aside, Write-Through, Write-Back, and prevent Cache Stampedes',
      'Shard and replicate databases using Consistent Hashing and CAP theorem trade-offs',
      'Build event-driven pipelines with Kafka, DLQs, and Token Bucket rate limiters',
    ],
    requirements: ['Basic understanding of HTTP, REST APIs, and databases'],
    courseIncludes: [
      'Detailed reading modules with code examples',
      'Architecture diagrams and request flowcharts',
      'End-of-topic interactive quizzes with explanations',
    ],
    instructor: instructor._id,
    category: 'System Design',
    lessons: SYSTEM_DESIGN_LESSONS,
    isDeleted: false,
    modifiedAt: new Date(),
  };

  // 4. Upsert in Free Tutorial section
  const tutorialDoc = await Course.findOneAndUpdate(
    { title: sharedMetadata.title, type: 'tutorial' },
    {
      $set: {
        ...sharedMetadata,
        type: 'tutorial',
        price: null,
        originalPrice: null,
        image: tutorialImage._id,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  console.log(`📘 Seeded Free Tutorial: ${tutorialDoc.title} (${tutorialDoc._id})`);

  // 5. Upsert in Paid Course section
  const courseDoc = await Course.findOneAndUpdate(
    { title: sharedMetadata.title, type: 'course' },
    {
      $set: {
        ...sharedMetadata,
        type: 'course',
        price: 1999,
        originalPrice: 3999,
        image: courseImage._id,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  console.log(`💎 Seeded Paid Course: ${courseDoc.title} (${courseDoc._id})`);

  await mongoose.disconnect();
  console.log('🔌 Disconnected from MongoDB');
}

seedSystemDesignCourse().catch((err) => {
  console.error('❌ Seeding failed:', err);
  process.exit(1);
});

