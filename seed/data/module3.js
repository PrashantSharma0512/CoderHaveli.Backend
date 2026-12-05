/**
 * Module 3: Case Studies — The Interview Classics (Lessons 12 - 19)
 */
module.exports = [
  // LESSON 12
  {
    title: 'Design a URL Shortener (bit.ly)',
    duration: '75',
    description:
      'End-to-end design of a high-scale URL shortener: capacity math, Base62 counter vs hash+collision handling, 301 vs 302 redirects, and hot-URL caching.',
    sections: [
      {
        heading: '1. Requirements & Back-of-Envelope Estimation',
        paragraphs: [
          'Core functional requirements: (1) Given a long URL, generate a unique 7-character short link (with optional custom alias and TTL); (2) Given a short link, redirect to the original URL in <50ms p99; (3) Track basic click counts. Non-functional requirements: 99.99% availability on redirects, low latency, and unpredictable/un-guessable or collision-free short codes.',
          'Back-of-envelope math: Assume 100M new URLs shortened per month (~40 Write QPS, peak ~120 Write QPS) and a 100:1 read:write ratio => 10B redirects/month (~4,000 Read QPS, peak ~12,000 Read QPS). At 500 bytes per URL record, 100M/month × 60 months (5 years) = 6B records × 500 B = 3 TB (with 3x replication and analytics logs, budget ~15–30 TB over 5 years). Outbound redirect bandwidth: 4,000 QPS × 500 B ≈ 2 MB/s.',
        ],
        callout: {
          title: '🧮 Estimation Note',
          body: 'Why 7 characters in Base62 ([a-zA-Z0-9])? 62^7 = 3.52 trillion unique codes—more than enough for 6B URLs over 5 years (or even 100 years at 100M/month).',
        },
      },
      {
        heading: '2. API, Data Model & Short-Code Generation (Base62 vs. Hash)',
        paragraphs: [
          'APIs: POST /api/v1/urls { longUrl, customAlias?, expiresAt? } → 201 { shortUrl }; GET /:shortCode → 301/302 Location: longUrl. Data model: urls(short_code PK, long_url, user_id, expires_at, created_at).',
          'Two generation strategies: (1) Hash + Collision Check: MD5/SHA256(longUrl), take first 7 Base62 chars; if already in DB, append a salt/counter and retry. (2) Distributed Counter / KGS (Key Generation Service): Each app node grabs a range of unique 64-bit IDs from ZooKeeper/Redis (e.g., 1000001–1001000) and encodes them in Base62—zero collisions and zero DB lookup before insert.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Base62 Encoder for Distributed Counter IDs',
          code: `const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const BASE = ALPHABET.length; // 62

function encodeBase62(num) {
  if (num === 0) return ALPHABET[0];
  let encoded = '';
  let n = BigInt(num);
  while (n > 0n) {
    encoded = ALPHABET[Number(n % 62n)] + encoded;
    n = n / 62n;
  }
  return encoded.padStart(7, '0');
}`,
        },
      },
      {
        heading: '3. Deep Dive: 301 vs. 302 Redirects & Hot-URL Caching',
        paragraphs: [
          'Returning HTTP 301 (Moved Permanently) tells browsers and CDNs to cache the redirect permanently—slashing server load, but making click analytics impossible because future clicks never hit your servers. HTTP 302 (Found / Temporary) forces browsers to hit your service every time, enabling accurate click tracking and link expiration at the cost of higher read QPS.',
          'To handle 12,000+ Read QPS smoothly, put Redis in front of the database using Cache-Aside (80/20 rule: 20% of viral links generate 80% of clicks). Buffer click analytics asynchronously in Kafka rather than incrementing a SQL row synchronously on every redirect.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'URL Shortener Architecture Layers',
        type: 'architecture',
        caption: 'Redirects are served from Redis cache in <5ms while click events stream asynchronously to Kafka.',
        layers: [
          {
            layerName: 'Edge & Routing',
            items: [
              { id: 'us-client', label: 'Browsers / Apps', sublabel: 'GET /aB3x9Kq', variant: 'secondary' },
              { id: 'us-lb', label: 'L7 Load Balancer', sublabel: 'TLS + Rate Limit', variant: 'accent' },
            ],
          },
          {
            layerName: 'Service & Cache Tier',
            items: [
              { id: 'us-svc', label: 'URL Shortener Service', sublabel: 'Base62 + Redirect', variant: 'primary' },
              { id: 'us-redis', label: 'Redis Cache', sublabel: 'Hot Short Codes (LRU)', variant: 'warning' },
              { id: 'us-kafka', label: 'Kafka Click Stream', sublabel: 'Async Analytics', variant: 'accent' },
            ],
          },
          {
            layerName: 'Storage Tier',
            items: [
              { id: 'us-db', label: 'Sharded DB / DynamoDB', sublabel: 'PK: short_code', variant: 'success' },
            ],
          },
        ],
      },
      {
        title: 'Redirect Request Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Fast-path redirect checks Redis first and emits analytics asynchronously without blocking the 302 response.',
        nodes: [
          { id: 'rf1', label: '1. GET /:code', sublabel: 'Client Click', variant: 'secondary' },
          { id: 'rf2', label: '2. Redis Lookup', sublabel: 'Hit (~1ms) or Miss', variant: 'warning' },
          { id: 'rf3', label: '3. DB Fallback', sublabel: 'If Miss -> Hydrate Redis', variant: 'success' },
          { id: 'rf4', label: '4. Emit Kafka Event', sublabel: 'Async Click Log', variant: 'accent' },
          { id: 'rf5', label: '5. Return 302', sublabel: 'Location: longUrl', variant: 'primary' },
        ],
      },
    ],
    quiz: [
      {
        id: 'l12-q1',
        question: 'Why would you choose HTTP 302 over HTTP 301 when designing bit.ly with click analytics?',
        options: [
          '302 prevents browsers from caching the redirect permanently, so every click hits your server for accurate analytics',
          '301 cannot redirect to HTTPS URLs',
          '302 encrypts the destination URL',
          '301 is slower than 302 on the first request',
        ],
        correctIndex: 0,
        explanation:
          '301 is permanently cached by browsers, starving your analytics pipeline of repeat clicks. Both 301 and 302 support HTTPS, neither encrypts URLs, and first-request speed is identical.',
      },
      {
        id: 'l12-q2',
        question: 'How many unique URLs can a 7-character Base62 code represent?',
        options: ['~3.52 trillion (62^7)', '~3.52 million', '~62 billion', '~10 million'],
        correctIndex: 0,
        explanation: '62^7 = 3,521,614,606,208 (~3.52 trillion), easily covering decades of URL shortening.',
      },
      {
        id: 'l12-q3',
        question: 'Why should click-count increments NOT update a SQL row synchronously during a redirect?',
        options: [
          'Synchronous row-level locks on viral links would bottleneck redirect latency and overload the primary DB',
          'SQL databases cannot store integers',
          'HTTP 302 forbids database writes',
          'Kafka is required for Base62 encoding',
        ],
        correctIndex: 0,
        explanation:
          'Viral links cause massive write contention on a single DB row. Publishing click events to Kafka and batch-aggregating keeps redirects <10ms.',
      },
      {
        id: 'l12-q4',
        question: 'What is the main advantage of a distributed range-based ID generator (KGS/Snowflake + Base62) over MD5 truncation?',
        options: [
          'Zero hash collisions without needing a pre-insert DB uniqueness check',
          'It produces shorter 1-character URLs for all links',
          'It eliminates the need to store the long URL',
          'It automatically compresses HTML pages',
        ],
        correctIndex: 0,
        explanation:
          'Unique counter ranges guarantee collision-free Base62 codes with zero retry loops. You still store the long URL and use ~7 chars.',
      },
      {
        id: 'l12-q5',
        question: 'If a shortener serves 4,000 Read QPS and you apply the 80/20 rule, what happens if Redis goes down?',
        options: [
          'All 4,000 QPS hit the DB directly—protect the DB with read replicas, local in-process LRU cache, and graceful rate limiting',
          'The DNS server automatically stores all long URLs',
          'Base62 stops working mathematically',
          '302 redirects convert into 500ms video streams',
        ],
        correctIndex: 0,
        explanation:
          'A small in-process L1 LRU cache plus DB read replicas prevents DB collapse during a Redis outage.',
      },
    ],
  },

  // LESSON 13
  {
    title: 'Design Twitter / X — News Feed',
    duration: '80',
    description:
      'Architect a 200M DAU social feed: fan-out on write vs fan-out on read, solving the celebrity hotspot with hybrid fan-out, and Redis timeline caching.',
    sections: [
      {
        heading: '1. Requirements & Back-of-Envelope Estimation',
        paragraphs: [
          'Functional: Post tweets (text + media), follow/unfollow users, view home timeline (reverse-chronological or ranked). Non-functional: <200ms p99 timeline load, high availability (AP over strict consistency—seeing a tweet 2 seconds late is fine).',
          'Estimation: 200M DAU. Average user posts 0.5 tweets/day → 100M tweets/day (~1,150 Write QPS, peak ~3,500 QPS). Average user reads home timeline 10 times/day → 2B feed reads/day (~23,000 Read QPS, peak ~70,000 Read QPS; ~20:1 read:write ratio). Metadata storage: 100M × 1 KB = 100 GB/day (~180 TB over 5 years); media stored separately on S3 + CDN. Egress bandwidth: 23,000 QPS × 50 KB ≈ 1.15 GB/s (~9.2 Gbps).',
        ],
        callout: {
          title: '🔥 Common Follow-up Question',
          body: '"What happens when Justin Bieber (100M followers) tweets?" Pure fan-out-on-write would push 100M Redis list entries in seconds—crushing workers. Solution: Hybrid Fan-out!',
        },
      },
      {
        heading: '2. Fan-Out on Write (Push) vs. Fan-Out on Read (Pull) vs. Hybrid',
        paragraphs: [
          'Fan-Out on Write (Push): When Alice tweets, async workers look up all of Alice’s followers and prepend the tweet_id into each follower’s precomputed Redis timeline list (e.g., LPUSH timeline:bob tweet_id). Home feed reads are O(1) instant! Downside: wasted work for inactive users and catastrophic write amplification for celebrities.',
          'Fan-Out on Read (Pull): When Bob opens his feed, query the DB for the latest tweets from everyone Bob follows and merge-sort them. Zero write amplification, but slow reads (O(K) queries for K followees).',
          'Hybrid Approach (Used in Production): Use Push for normal users (<10K–50K followers) so 99% of feeds are precomputed in Redis. For celebrities, skip push—at read time, fetch Bob’s precomputed Redis timeline and merge it with recent tweets from the few celebrities Bob follows.',
        ],
      },
      {
        heading: '3. Timeline Cache & Ranking',
        paragraphs: [
          'Store only tweet IDs (8 bytes each) in Redis Lists (capped at top 800 IDs per active user), then hydrate tweet text/author from a separate Tweet Cache/DB. For ML ranking, fetch ~500 candidate tweet IDs (pushed + celebrity pulls), score them in a Ranking Service, and return the top 20.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Hybrid News Feed Assembly (Push + Celebrity Pull)',
          code: `async function getHomeTimeline(userId, limit = 20) {
  const [pushedIds, celebrityIds] = await Promise.all([
    redis.lrange(\`timeline:\${userId}\`, 0, 200),
    followService.getFollowedCelebrities(userId),
  ]);

  const celebrityTweets = await Promise.all(
    celebrityIds.map((celebId) => redis.lrange(\`user_tweets:\${celebId}\`, 0, 50))
  );

  const mergedIds = [...new Set([...pushedIds, ...celebrityTweets.flat()])]
    .sort((a, b) => Number(BigInt(b) - BigInt(a)))
    .slice(0, limit);

  return tweetCache.mgetHydrated(mergedIds);
}`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Hybrid Fan-Out News Feed Architecture',
        type: 'architecture',
        caption: 'Normal users push to Redis follower timelines via Kafka; celebrity tweets are merged at read time.',
        layers: [
          {
            layerName: 'Edge & API Tier',
            items: [
              { id: 'tw-cli', label: 'Mobile / Web Clients', sublabel: 'Post & Read Feed', variant: 'secondary' },
              { id: 'tw-lb', label: 'Load Balancer / Gateway', sublabel: 'Auth & Routing', variant: 'accent' },
            ],
          },
          {
            layerName: 'Core Services & Async Fan-out',
            items: [
              { id: 'tw-post', label: 'Tweet Service', sublabel: 'Writes Tweet + Emits Event', variant: 'primary' },
              { id: 'tw-kafka', label: 'Kafka Fan-Out Topic', sublabel: 'Async Worker Pool', variant: 'accent' },
              { id: 'tw-feed', label: 'Timeline Service', sublabel: 'Merges Push + Celebrity Pull', variant: 'primary' },
            ],
          },
          {
            layerName: 'Cache & Storage',
            items: [
              { id: 'tw-redis', label: 'Redis Timeline Cache', sublabel: 'Lists of Tweet IDs', variant: 'warning' },
              { id: 'tw-db', label: 'Sharded Tweet & Graph DB', sublabel: 'Tweets + Followers', variant: 'success' },
            ],
          },
        ],
      },
      {
        title: 'Tweet Posting & Hybrid Fan-Out Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Decision branch checks follower count to avoid pushing celebrity tweets to millions of queues.',
        nodes: [
          { id: 'tp1', label: '1. POST /tweets', sublabel: 'Save to Tweet DB', variant: 'primary' },
          { id: 'tp2', label: '2. Publish to Kafka', sublabel: 'tweet.created', variant: 'accent' },
          { id: 'tp3', label: '3. Celebrity Check', sublabel: 'Followers > 50k?', variant: 'warning' },
          { id: 'tp4', label: '4a. Normal: Push', sublabel: 'LPUSH to Follower Timelines', variant: 'success' },
          { id: 'tp5', label: '4b. Celebrity: Skip', sublabel: 'Pulled on Read', variant: 'secondary' },
        ],
      },
    ],
    quiz: [
      {
        id: 'l13-q1',
        question: 'Why does Twitter/X use a Hybrid Fan-Out model instead of pure Fan-Out on Write?',
        options: [
          'Pure Fan-Out on Write causes massive write amplification when celebrities with tens of millions of followers tweet',
          'Redis cannot store more than 10 lists',
          'Fan-Out on Read is always faster than Fan-Out on Write',
          'SQL databases cannot store user IDs',
        ],
        correctIndex: 0,
        explanation:
          'Pushing a celebrity tweet to 100M Redis timelines saturates worker queues and creates huge replication lag. Hybrid pushes normal tweets and pulls celebrity tweets at read time.',
      },
      {
        id: 'l13-q2',
        question: 'What should be stored inside each user’s Redis timeline list to keep memory usage low?',
        options: [
          'Only compact Tweet IDs (e.g., 64-bit Snowflake IDs), hydrating full tweet objects from a shared Tweet Cache',
          'Full 4K video binaries embedded as base64',
          'Every user’s entire password history',
          'All followers’ profile images',
        ],
        correctIndex: 0,
        explanation:
          'Storing 8-byte tweet IDs keeps per-user timelines tiny (800 × 8B ≈ 6.4 KB) and avoids duplicating tweet text/media across millions of followers.',
      },
      {
        id: 'l13-q3',
        question: 'If 200M DAU each read their feed 10 times/day, what is the approximate average Read QPS?',
        options: ['~23,000 QPS', '~230 QPS', '~2.3M QPS', '~2,000 QPS'],
        correctIndex: 0,
        explanation:
          '2B reads / 86,400 sec ≈ 23,148 QPS (~23,000 QPS). The other choices are off by 10x or 100x.',
      },
      {
        id: 'l13-q4',
        question: 'How do you handle inactive users who have not logged in for 6 months in a Fan-Out on Write system?',
        options: [
          'Skip pushing to their Redis timelines (evict via LRU/TTL) and fall back to Fan-Out on Read if they ever return',
          'Keep precomputing their timelines forever in RAM',
          'Delete their user accounts automatically',
          'Send them SMS messages every hour',
        ],
        correctIndex: 0,
        explanation:
          'Evicting inactive timelines saves massive Redis memory and worker CPU; returning users simply rebuild via pull.',
      },
      {
        id: 'l13-q5',
        question: 'In a CAP context, why does a social news feed favor Availability (AP) over strict Linearizability (CP)?',
        options: [
          'Users prefer the feed to load in <200ms even if a friend’s brand-new tweet appears 2 seconds later',
          'Social feeds never use databases',
          'Linearizability is impossible in all computer systems',
          'Feeds require 2PC across all followers',
        ],
        correctIndex: 0,
        explanation:
          'Eventual consistency with sub-200ms availability gives a far better UX than blocking feed loads during cross-AZ partitions.',
      },
    ],
  },

  // LESSON 14
  {
    title: 'Design WhatsApp — Chat System',
    duration: '80',
    description:
      'Design a 1B-user real-time messaging platform: stateful WebSocket connection servers, 1:1 and group delivery, sent/delivered/read receipts, and offline queues.',
    sections: [
      {
        heading: '1. Requirements & Back-of-Envelope Estimation',
        paragraphs: [
          'Functional: 1:1 chat, group chat (up to 500 members), online/last-seen status, sent/delivered/read receipts, offline message storage, media sharing. Non-functional: <100ms message delivery, zero message loss, end-to-end encryption.',
          'Estimation: 500M DAU, each sends 40 messages/day → 20B messages/day (~230,000 Write QPS, peak ~700,000 QPS). Read:Write ≈ 1:1. At ~100 bytes/message, 20B × 100 B = 2 TB/day (note: WhatsApp deletes messages from servers once delivered, keeping server storage small, or stores history if cloud-synced). Bandwidth: 230,000 × 100 B ≈ 23 MB/s text + media via S3/CDN.',
        ],
        callout: {
          title: '💡 Interview Tip',
          body: 'Do NOT forget that WebSocket servers are STATEFUL (each holds 100K–500K open TCP sockets). You need a Session/Presence Registry (Redis) mapping user_id → ws_server_id so the Message Service knows which WebSocket box holds Bob’s socket!',
        },
      },
      {
        heading: '2. 1:1 & Group Messaging Architecture',
        paragraphs: [
          'When Alice sends a message over her WebSocket to WS-Server-1, WS-Server-1 forwards it to the Message Service, which assigns a monotonically increasing message_id (Snowflake), persists it in Cassandra/HBase (partitioned by chat_id/channel_id), and looks up Bob’s active WS server in Redis.',
          'If Bob is online on WS-Server-7, the Message Service pushes to WS-Server-7 → Bob’s device → Bob sends a Delivered ACK back. If Bob is offline, the message stays in Bob’s per-user Inbox/Queue until Bob reconnects and pulls pending messages.',
          'For Group Chat (e.g., 200 members): fan-out by iterating group members and routing to each member’s online WS server or offline queue.',
        ],
      },
      {
        heading: '3. Presence (Last Seen) & Media Uploads',
        paragraphs: [
          'Clients send periodic heartbeats (e.g., every 30s) to update last_seen in Redis with a TTL. Avoid broadcasting online/offline status changes to all 500 contacts eagerly—publish only to contacts who currently have the chat open (lazy/pull on chat open). Media files (photos/videos) never flow through WebSocket servers: clients upload directly to S3 via pre-signed URLs and send only the encrypted media URL + key over WebSocket.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'WhatsApp Real-Time Chat Architecture',
        type: 'architecture',
        caption: 'Stateful WebSocket edge nodes connect to stateless Message Services, Redis presence map, and Cassandra storage.',
        layers: [
          {
            layerName: 'Stateful Connection Tier',
            items: [
              { id: 'wa-a', label: 'Alice Device', sublabel: 'WSS Persistent Socket', variant: 'secondary' },
              { id: 'wa-ws1', label: 'WS Server #1', sublabel: '500K open sockets', variant: 'accent' },
              { id: 'wa-ws2', label: 'WS Server #7', sublabel: 'Holds Bob Socket', variant: 'accent' },
            ],
          },
          {
            layerName: 'Core Messaging & Routing',
            items: [
              { id: 'wa-msg', label: 'Message Service', sublabel: 'Snowflake ID + Routing', variant: 'primary' },
              { id: 'wa-pres', label: 'Redis Session & Presence', sublabel: 'user_id -> ws_server_id', variant: 'warning' },
              { id: 'wa-push', label: 'APNs / FCM Push', sublabel: 'Offline Wakeup', variant: 'accent' },
            ],
          },
          {
            layerName: 'Persistence & Media',
            items: [
              { id: 'wa-db', label: 'Cassandra', sublabel: 'Inbox & Chat History', variant: 'success' },
              { id: 'wa-s3', label: 'S3 + CDN', sublabel: 'Encrypted Media Blobs', variant: 'success' },
            ],
          },
        ],
      },
      {
        title: 'Message Send, Delivery & ACK Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Tracking single-tick (sent), double-tick (delivered), and blue-tick (read) states.',
        nodes: [
          { id: 'wf1', label: '1. Alice Sends', sublabel: 'WSS -> WS-1', variant: 'secondary' },
          { id: 'wf2', label: '2. Persist & Sent Tick', sublabel: 'Save DB -> ACK Alice (1 tick)', variant: 'success' },
          { id: 'wf3', label: '3. Lookup Bob', sublabel: 'Check Redis ws_server_id', variant: 'warning' },
          { id: 'wf4', label: '4. Push to Bob', sublabel: 'WS-7 or Offline Queue', variant: 'primary' },
          { id: 'wf5', label: '5. Delivered / Read ACK', sublabel: 'Notify Alice (2 ticks)', variant: 'accent' },
        ],
      },
    ],
    quiz: [
      {
        id: 'l14-q1',
        question: 'How does Message Service know which WebSocket server holds Bob’s active connection?',
        options: [
          'It queries a shared Redis Session Registry mapping user_id -> ws_server_id',
          'It broadcasts every private message to all 10,000 WebSocket servers',
          'It asks DNS for Bob’s phone number',
          'It uses HTTP 301 redirects',
        ],
        correctIndex: 0,
        explanation:
          'A Redis mapping of user_id to ws_server_id enables O(1) targeted routing. Broadcasting to all servers wastes massive bandwidth, and DNS/301 cannot locate user sockets.',
      },
      {
        id: 'l14-q2',
        question: 'Why should large video/image attachments NOT be sent through the WebSocket text messaging pipeline?',
        options: [
          'Large binary payloads block small text frames and saturate stateful WS servers—upload directly to S3/Blob Storage via pre-signed URLs instead',
          'WebSockets cannot transmit binary bytes',
          'S3 automatically encrypts passwords',
          'Cassandra refuses URLs',
        ],
        correctIndex: 0,
        explanation:
          'Offloading heavy media to S3 + CDN via pre-signed URLs keeps WebSocket servers lightweight for instant text delivery. WebSockets can send binary, but it hurts multiplexing.',
      },
      {
        id: 'l14-q3',
        question: 'With 500M DAU sending 40 messages/day (~20B/day), what is the approximate average message Write QPS?',
        options: ['~230,000 QPS', '~2,300 QPS', '~23M QPS', '~23,000 QPS'],
        correctIndex: 0,
        explanation: '20,000,000,000 / 86,400 ≈ 231,481 QPS (~230K QPS).',
      },
      {
        id: 'l14-q4',
        question: 'Why is Cassandra (or HBase) a strong fit for chat message storage?',
        options: [
          'LSM-tree architecture handles 230K+ writes/sec effortlessly and supports fast range scans by (chat_id, message_id)',
          'Cassandra supports multi-table SQL JOINs natively',
          'Cassandra stores all data in browser localStorage',
          'Cassandra requires zero disk storage',
        ],
        correctIndex: 0,
        explanation:
          'Wide-column LSM stores excel at high write throughput and clustering-key range queries for recent chat messages.',
      },
      {
        id: 'l14-q5',
        question: 'How should "Online / Last Seen" presence updates be distributed to avoid a thundering herd when a user opens the app?',
        options: [
          'Update Redis with a heartbeat TTL and fetch/subscribe lazily only for contacts currently visible in the chat list',
          'Push a WebSocket event to all 500+ contacts every 5 seconds',
          'Run a full table scan on Postgres every second',
          'Disable heartbeats completely',
        ],
        correctIndex: 0,
        explanation:
          'Lazy presence lookup for visible contacts prevents N^2 fan-out storms when millions of users come online simultaneously.',
      },
    ],
  },

  // LESSON 15
  {
    title: 'Design Uber — Location & Matching',
    duration: '80',
    description:
      'Architect real-time ride-hailing: geospatial indexing (Geohash vs Quadtree vs Google S2), 1M+ driver location pings/sec, rider-driver matching, and surge pricing.',
    sections: [
      {
        heading: '1. Requirements & Back-of-Envelope Estimation',
        paragraphs: [
          'Functional: Drivers stream live GPS coordinates every 4 seconds; riders request a ride and match with a nearby driver; live ETA and trip tracking; dynamic surge pricing. Non-functional: <1s matching latency, high availability, accurate geospatial proximity.',
          'Estimation: 5M active drivers updating location every 4 seconds → 5M / 4 = 1.25M Write QPS! Read/Match QPS: 10M rides/day (~115 rides/sec, peak ~350/sec) + rider map refreshes (~50,000 Read QPS). Location payload: 64 bytes × 1.25M QPS = 80 MB/s (~640 Mbps) inbound. Notice that 1.25M writes/sec is ephemeral—we only care about each driver’s LATEST location, so Redis/in-memory geo stores beat disk-heavy SQL!',
        ],
        callout: {
          title: '🧮 Estimation Note',
          body: 'Why not query SQL with `WHERE lat BETWEEN x1 AND x2 AND lng BETWEEN y1 AND y2`? Scanning millions of rows across two independent B-Tree columns is too slow. You need 1D spatial indexing (Geohash / S2 / Quadtree) in RAM!',
        },
      },
      {
        heading: '2. Geospatial Indexing: Geohash vs. Quadtree vs. Google S2',
        paragraphs: [
          'Geohash encodes 2D (lat, lng) into a base32 string (e.g., `tdr1y`) by interleaving bits—nearby points share a common prefix, allowing fast Redis GEOSEARCH / prefix lookups. Edge-case: two nearby points across a grid boundary can have different prefixes, so always query the target cell PLUS its 8 neighboring cells.',
          'Quadtree recursively splits a 2D map into 4 quadrants until each leaf holds <= K drivers (adaptive density—dense in Manhattan, sparse in rural areas). Google S2 projects the sphere onto a cube and uses a Hilbert space-filling curve for uniform cell shapes and fast range queries.',
        ],
      },
      {
        heading: '3. Matching, Trip State Machine & Surge Pricing',
        paragraphs: [
          'When a rider requests a trip, the Dispatch/Matching Service queries the Geo Index (Redis/in-memory S2) for available drivers within 3km, calls the ETA Service (road-network graph via OSRM/Contraction Hierarchies) to rank top candidates, and sends an exclusive 15-second offer to the best driver (locking the driver in Redis with TTL=15s so two riders are not matched to the same driver).',
          'Driver location pings also publish to Kafka, where Flink/Spark Streaming aggregates supply vs demand per S2 cell every minute to compute Surge Pricing multipliers.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Redis Geospatial Lookup & Atomic Driver Lock',
          code: `async function matchNearestDriver(riderLat, riderLng, tripId) {
  const candidates = await redis.geosearch(
    'drivers:available',
    'FROMLONLAT', riderLng, riderLat,
    'BYRADIUS', 3, 'km',
    'ASC', 'COUNT', 10
  );

  for (const driverId of candidates) {
    const locked = await redis.set(\`driver_lock:\${driverId}\`, tripId, 'NX', 'EX', 15);
    if (locked) {
      return { driverId, lockTtlSec: 15 };
    }
  }
  return null;
}`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Uber Geospatial & Matching Architecture',
        type: 'architecture',
        caption: '1.25M driver pings/sec hit in-memory Geo Index and stream to Kafka for surge analytics.',
        layers: [
          {
            layerName: 'Clients & Gateway',
            items: [
              { id: 'ub-drv', label: 'Driver Apps', sublabel: 'GPS Ping every 4s', variant: 'secondary' },
              { id: 'ub-rdr', label: 'Rider Apps', sublabel: 'Request Ride / Map', variant: 'secondary' },
              { id: 'ub-gw', label: 'API Gateway / WS', sublabel: '1.25M QPS Ingest', variant: 'accent' },
            ],
          },
          {
            layerName: 'Core Services & Streaming',
            items: [
              { id: 'ub-loc', label: 'Location Service', sublabel: 'Updates Geo Index', variant: 'primary' },
              { id: 'ub-match', label: 'Dispatch & Matching', sublabel: 'ETA + Driver Lock', variant: 'primary' },
              { id: 'ub-kafka', label: 'Kafka + Flink', sublabel: 'Real-Time Surge Pricing', variant: 'accent' },
            ],
          },
          {
            layerName: 'Geo Cache & Trip Storage',
            items: [
              { id: 'ub-geo', label: 'Redis Geo / S2 Index', sublabel: 'In-Memory Latest Coords', variant: 'warning' },
              { id: 'ub-db', label: 'Trip DB (Postgres/Spanner)', sublabel: 'ACID Trip State & Ledger', variant: 'success' },
            ],
          },
        ],
      },
      {
        title: 'Rider-Driver Matching Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Preventing double-dispatch with a 15-second atomic driver lock during offer acceptance.',
        nodes: [
          { id: 'um1', label: '1. Request Ride', sublabel: 'Rider (lat, lng)', variant: 'secondary' },
          { id: 'um2', label: '2. Query Geo Index', sublabel: 'Cell + 8 Neighbors', variant: 'warning' },
          { id: 'um3', label: '3. Rank by ETA', sublabel: 'Road Graph Service', variant: 'primary' },
          { id: 'um4', label: '4. Lock Driver (15s)', sublabel: 'Redis SET NX EX 15', variant: 'accent' },
          { id: 'um5', label: '5. Trip Confirmed', sublabel: 'Persist in Trip DB', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'l15-q1',
        question: 'Why must a Geohash search query both the target cell AND its 8 surrounding neighbor cells?',
        options: [
          'Two points only 50 meters apart can sit on opposite sides of a Geohash boundary and have completely different prefixes',
          'Redis deletes 8 out of 9 cells randomly',
          'Geohash only works in the southern hemisphere',
          'GPS satellites return 9 coordinates per ping',
        ],
        correctIndex: 0,
        explanation:
          'Grid boundary edge effects mean nearby points can fall into adjacent cells; querying the 8 neighbors guarantees no nearby driver is missed.',
      },
      {
        id: 'l15-q2',
        question: '5M active drivers send GPS pings every 4 seconds. Why should these 1.25M writes/sec go to an in-memory Geo store (Redis/S2) rather than a disk-backed SQL table?',
        options: [
          'Only the latest ephemeral location is needed for matching, and RAM handles 1M+ updates/sec with sub-ms latency',
          'SQL cannot store floating-point numbers',
          'In-memory stores never lose data on power loss',
          'Redis automatically drives the car',
        ],
        correctIndex: 0,
        explanation:
          'Historical GPS breadcrumbs can be batched to cold storage via Kafka, while live matching only needs each driver’s latest position in fast RAM.',
      },
      {
        id: 'l15-q3',
        question: 'Two riders request a ride at the exact same millisecond near the same only available driver. How do you prevent double-matching?',
        options: [
          'Acquire an atomic distributed lock (e.g., Redis SET driver_lock NX EX 15) before sending the ride offer',
          'Send the offer to both riders and let them race',
          'Use HTTP 301 caching',
          'Disable geospatial indexing',
        ],
        correctIndex: 0,
        explanation:
          'An atomic lock with a 15-second TTL ensures only one matching worker can offer that driver at a time, releasing automatically if the driver declines or times out.',
      },
      {
        id: 'l15-q4',
        question: 'What advantage does a Quadtree (or Google S2) have over fixed-precision Geohash?',
        options: [
          'Quadtrees adapt cell resolution dynamically—smaller cells in dense cities, larger cells in sparse rural areas',
          'Quadtrees do not require latitude or longitude',
          'Quadtrees are relational SQL databases',
          'Quadtrees eliminate the need for ETA calculation',
        ],
        correctIndex: 0,
        explanation:
          'Adaptive splitting keeps leaf node driver counts balanced regardless of geographic density.',
      },
      {
        id: 'l15-q5',
        question: 'How is real-time Surge Pricing typically computed in Uber’s architecture?',
        options: [
          'Stream driver supply & rider demand events through Kafka + Flink/Spark per geo cell in sliding time windows',
          'Manually ask drivers to vote on prices every hour',
          'Run a full-table SQL join across all historical trips since 2010 on every map refresh',
          'Use a Bloom filter',
        ],
        correctIndex: 0,
        explanation:
          'Stream processing over windowed supply/demand events per S2 cell computes dynamic multipliers in near real-time.',
      },
    ],
  },

  // LESSON 16
  {
    title: 'Design YouTube / Netflix — Video Streaming',
    duration: '80',
    description:
      'Design global video streaming: chunked upload, async DAG transcoding to HLS/DASH adaptive bitrates, CDN edge delivery, and approximate view counting.',
    sections: [
      {
        heading: '1. Requirements & Back-of-Envelope Estimation',
        paragraphs: [
          'Functional: Creators upload large videos (up to GBs); videos are transcoded into multiple resolutions (360p, 720p, 1080p, 4K); viewers stream smoothly on varying network speeds; view counts and metadata. Non-functional: Zero buffering via adaptive bitrate, high availability, global low-latency playback.',
          'Estimation: 500 hours of video uploaded per minute = 30,000 hours/hour ≈ 720,000 hours/day. At ~1 GB/hour raw + ~2 GB/hour across transcoded renditions = ~1.5–2 PB of new storage per day! Streaming reads: 1B views/day (~11,500 QPS), average 50 MB streamed per view → 50 PB/day egress ≈ ~580 GB/s (~4.6 Tbps) global bandwidth—100% impossible without a global CDN!',
        ],
        callout: {
          title: '⚠️ Common Mistake',
          body: 'Never stream video bytes through your application servers! App servers only serve metadata/manifest URLs; all heavy video segments (.ts / .m4s) are served directly from CDN edge PoPs backed by Object Storage (S3/GCS).',
        },
      },
      {
        heading: '2. Upload & Async Transcoding Pipeline',
        paragraphs: [
          'Clients upload raw video in 5–10 MB chunks directly to S3 using multipart pre-signed URLs (enabling pause/resume). Once uploaded, an event triggers a Transcoding DAG: split video into GOP segments, transcode segments in parallel across a worker fleet into multiple codecs/resolutions (H.264/AV1 at 360p–4K), generate thumbnails, and assemble HLS (.m3u8) / DASH (.mpd) manifests.',
        ],
      },
      {
        heading: '3. Adaptive Bitrate Streaming (HLS/DASH) & View Counting',
        paragraphs: [
          'With HLS/DASH, the player downloads a lightweight manifest listing 2–10 second segments at different bitrates. Every few seconds, the player measures download speed and switches seamlessly between 1080p and 480p without rebuffering.',
          'For viral videos getting 100K views/sec, updating a SQL `views = views + 1` row synchronously causes lock contention. Stream view events into Kafka, deduplicate bot/repeat hits, aggregate in memory/Flink over 10-second windows, and flush batch increments to the Metadata DB.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Video Upload & Parallel Transcoding Pipeline',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Chunked uploads land in S3, trigger parallel segment transcoding, and publish HLS/DASH manifests to CDN.',
        nodes: [
          { id: 'yt1', label: '1. Chunked Upload', sublabel: 'Pre-signed S3 Multipart', variant: 'secondary' },
          { id: 'yt2', label: '2. Raw S3 + Kafka', sublabel: 'Trigger Job', variant: 'accent' },
          { id: 'yt3', label: '3. Split & Transcode', sublabel: 'Parallel 360p/720p/1080p', variant: 'primary' },
          { id: 'yt4', label: '4. Package HLS/DASH', sublabel: 'Manifest + Segments', variant: 'success' },
          { id: 'yt5', label: '5. Push/Origin CDN', sublabel: 'Global Edge Ready', variant: 'warning' },
        ],
      },
      {
        title: 'Global Video Streaming Architecture',
        type: 'architecture',
        caption: 'Control plane (Metadata/Auth) is decoupled from the CDN Data Plane (Video Segments).',
        layers: [
          {
            layerName: 'Viewer & Global CDN Data Plane',
            items: [
              { id: 'ys-plr', label: 'HLS/DASH Player', sublabel: 'Adaptive Bitrate Switch', variant: 'secondary' },
              { id: 'ys-cdn', label: 'Global CDN Edge', sublabel: 'Serves 95%+ Video Bytes', variant: 'warning' },
            ],
          },
          {
            layerName: 'Control Plane Services',
            items: [
              { id: 'ys-api', label: 'Metadata & Playback API', sublabel: 'Returns Manifest URL', variant: 'primary' },
              { id: 'ys-kafka', label: 'Kafka View Pipeline', sublabel: 'Batched View Counts', variant: 'accent' },
            ],
          },
          {
            layerName: 'Origin Storage',
            items: [
              { id: 'ys-s3', label: 'S3 Origin Storage', sublabel: 'Encoded Video Segments', variant: 'success' },
              { id: 'ys-db', label: 'Metadata DB', sublabel: 'Titles, Views, Channels', variant: 'success' },
            ],
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'l16-q1',
        question: 'How does Adaptive Bitrate Streaming (HLS/DASH) prevent buffering when a user’s mobile connection drops from 5G to 3G?',
        options: [
          'The video is split into short 2–10s segments at multiple bitrates, allowing the player to fetch the next segment at a lower resolution seamlessly',
          'The server pauses all other users on the CDN',
          'The browser downloads the entire 4GB movie before playing frame 1',
          'It switches from HTTPS to FTP',
        ],
        correctIndex: 0,
        explanation:
          'Segmented manifests let the client dynamically pick the best bitrate per 2–10s chunk based on real-time bandwidth.',
      },
      {
        id: 'l16-q2',
        question: 'Why are video uploads split into chunks and uploaded directly to Object Storage (S3) via pre-signed URLs?',
        options: [
          'To support resumable uploads on flaky networks and avoid saturating app server memory/bandwidth',
          'Because S3 cannot store files larger than 1 MB',
          'To avoid using TLS',
          'Because browsers cannot upload via HTTP',
        ],
        correctIndex: 0,
        explanation:
          'Direct multipart uploads offload heavy traffic from API servers and let failed chunks retry individually.',
      },
      {
        id: 'l16-q3',
        question: 'How do you speed up transcoding of a 2-hour 4K video from 4 hours down to a few minutes?',
        options: [
          'Split the video into independent GOP chunks and transcode them in parallel across a distributed worker pool',
          'Run FFmpeg on a single thread inside the API Gateway',
          'Skip creating 360p/720p versions',
          'Store the raw file in Redis',
        ],
        correctIndex: 0,
        explanation:
          'DAG-based parallel chunk transcoding scales horizontally across workers, cutting turnaround time dramatically.',
      },
      {
        id: 'l16-q4',
        question: 'With ~4.6 Tbps of global streaming egress, which component absorbs 90–95%+ of read traffic?',
        options: ['Global CDN Edge PoPs (plus ISP-embedded caches like Open Connect)', 'A single PostgreSQL primary', 'ZooKeeper', 'Kafka DLQ'],
        correctIndex: 0,
        explanation:
          'CDNs cache popular video segments near end users, preventing petabytes of daily origin/app server egress.',
      },
      {
        id: 'l16-q5',
        question: 'How should view counts be updated for a viral video receiving 50,000 views per second?',
        options: [
          'Stream view events to Kafka, batch-aggregate in memory/Flink, and flush periodic bulk increments to the DB',
          'Run `UPDATE videos SET views = views + 1` synchronously on every HTTP request',
          'Store views in browser cookies only',
          'Use Two-Phase Commit across all CDN edges',
        ],
        correctIndex: 0,
        explanation:
          'Batching view increments via Kafka/stream processing eliminates single-row DB lock contention.',
      },
    ],
  },

  // LESSON 17
  {
    title: 'Design a Notification System',
    duration: '65',
    description:
      'Design a multi-channel notification platform (Push APNs/FCM, SMS, Email) with priority queues, user preferences, rate limiting, deduplication, and provider failover.',
    sections: [
      {
        heading: '1. Requirements & Back-of-Envelope Estimation',
        paragraphs: [
          'Functional: Support Push (iOS APNs, Android FCM), SMS (Twilio), and Email (SES/SendGrid); user opt-out/quiet hours; templates; priority levels (OTP = critical, marketing = low). Non-functional: At-least-once delivery for OTPs (<5s), rate limiting so users are not spammed, pluggable providers.',
          'Estimation: 50M DAU receiving ~5 notifications/day = 250M notifications/day (~2,900 avg QPS, peak ~10,000 QPS during flash sales). At 1 KB per payload, 250M × 1 KB = 250 GB/day logs (~450 TB/5yr if archived, or 30-day hot retention ≈ 7.5 TB).',
        ],
        callout: {
          title: '💡 Interview Tip',
          body: 'Never put OTPs and bulk marketing promos in the same Kafka topic/queue! If a 10M-user marketing blast queues up, OTPs will be delayed by minutes. Always isolate Priority Queues per channel + priority.',
        },
      },
      {
        heading: '2. Architecture: Preferences, Rate Limiting, Dedupe & Retries',
        paragraphs: [
          'Upstream services call Notification Service (or emit Kafka events). The Notification Service checks: (1) User Preferences (opted-in? quiet hours?), (2) Rate Limiter (e.g., max 3 promo pushes/day per user in Redis), and (3) Deduplication (ignore duplicate event_id).',
          'It then renders the message via Template Service and pushes to channel-specific priority queues (push_high, push_low, sms_high, email_low). Channel Workers pull from queues and call third-party providers (APNs/FCM/Twilio/SES) with circuit breakers, exponential backoff retries, and secondary provider failover (e.g., SendGrid -> AWS SES).',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Multi-Channel Notification Pipeline Architecture',
        type: 'architecture',
        caption: 'Events pass preference, rate-limit, and dedupe checks before routing into isolated priority queues and channel workers.',
        layers: [
          {
            layerName: 'Ingestion & Validation',
            items: [
              { id: 'nt-src', label: 'Upstream Services', sublabel: 'Order / Auth / Promo', variant: 'secondary' },
              { id: 'nt-svc', label: 'Notification Service', sublabel: 'Prefs + Rate Limit + Dedupe', variant: 'primary' },
              { id: 'nt-redis', label: 'Redis Prefs & Dedupe', sublabel: 'Quiet Hours + Event IDs', variant: 'warning' },
            ],
          },
          {
            layerName: 'Priority Queues & Workers',
            items: [
              { id: 'nt-q1', label: 'High-Priority Queue', sublabel: 'OTPs / Security (<5s)', variant: 'accent' },
              { id: 'nt-q2', label: 'Bulk / Promo Queue', sublabel: 'Batched Fan-out', variant: 'accent' },
              { id: 'nt-wrk', label: 'Channel Workers', sublabel: 'Retry + Failover', variant: 'primary' },
            ],
          },
          {
            layerName: 'External Providers & Audit Log',
            items: [
              { id: 'nt-ext', label: 'APNs / FCM / Twilio / SES', sublabel: '3rd-Party Delivery', variant: 'secondary' },
              { id: 'nt-log', label: 'Notification Log DB', sublabel: 'Status & Analytics', variant: 'success' },
            ],
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'l17-q1',
        question: 'Why must critical OTP notifications and marketing campaigns use separate queues?',
        options: [
          'To prevent a massive marketing blast from causing head-of-line blocking that delays time-sensitive OTPs',
          'Because Kafka topics only accept strings for OTPs',
          'Because Twilio forbids marketing emails',
          'To avoid using Redis',
        ],
        correctIndex: 0,
        explanation:
          'Priority queue isolation guarantees low-latency delivery for critical auth/payment alerts even during huge bulk campaigns.',
      },
      {
        id: 'l17-q2',
        question: 'An upstream service retries a network call and sends the same `order_shipped` notification event twice. How do you prevent notifying the user twice?',
        options: [
          'Enforce idempotency using a unique `event_id` deduplication check in Redis (SET NX) before queuing',
          'Turn off all retries across the system',
          'Ask the user to ignore duplicate SMS messages',
          'Use HTTP 301 redirects',
        ],
        correctIndex: 0,
        explanation:
          'Deduplicating on `event_id` ensures at-least-once upstream retries never result in duplicate user notifications.',
      },
      {
        id: 'l17-q3',
        question: 'Your primary email provider (SendGrid) starts returning 503 errors. How should the Email Worker handle this?',
        options: [
          'Trip a circuit breaker and fail over to a secondary provider (e.g., AWS SES) while retrying transient errors with exponential backoff',
          'Drop all emails permanently',
          'Block the API Gateway synchronously for 30 minutes',
          'Convert all emails into push notifications without user consent',
        ],
        correctIndex: 0,
        explanation:
          'Multi-provider failover + exponential backoff preserves delivery SLAs when a third-party vendor has an outage.',
      },
      {
        id: 'l17-q4',
        question: 'How do you handle a marketing notification to 20 million users without overwhelming the Template or Preferences DB?',
        options: [
          'Publish a campaign job, batch-paginate user IDs in Kafka chunks, and cache templates in worker memory/Redis',
          'Execute a single `SELECT * FROM users` into one Node.js process RAM',
          'Send all 20M HTTP calls from the user’s browser',
          'Lock the entire database for 2 hours',
        ],
        correctIndex: 0,
        explanation:
          'Paginated batch fan-out via Kafka plus cached templates prevents OOM crashes and DB overload.',
      },
      {
        id: 'l17-q5',
        question: 'At 250M notifications/day (~2,900 avg QPS, 10,000 peak QPS), where should per-user daily promo rate limits be tracked?',
        options: [
          'In Redis using atomic INCR + EXPIRE counters keyed by `rate:promo:{userId}:{date}`',
          'In a local CSV file on each worker',
          'In browser localStorage',
          'Inside DNS TXT records',
        ],
        correctIndex: 0,
        explanation:
          'Redis atomic counters with daily TTLs enforce global per-user caps across all stateless workers in <1ms.',
      },
    ],
  },

  // LESSON 18
  {
    title: 'Design a Ticket Booking System (BookMyShow) — Concurrency Masterclass',
    duration: '80',
    description:
      'Solve high-contention concurrency: preventing double-booking with pessimistic/optimistic locking, Redis seat holds with TTL, waiting rooms, and payment saga integration.',
    sections: [
      {
        heading: '1. Requirements & Back-of-Envelope Estimation',
        paragraphs: [
          'Functional: Browse movies/concerts and seat maps; select seats and hold them for 10 minutes during checkout; complete payment to confirm booking; release seats if payment fails or timer expires. Non-functional: ZERO double-booking (strict consistency CP for seat state), fair queuing for blockbuster drops.',
          'Estimation: Normal traffic: 10M DAU, 1M bookings/day (~12 Write QPS, ~1,200 Read QPS). Blockbuster spike (e.g., Coldplay concert): 500,000 users hitting the same 50,000-seat event simultaneously → ~50,000+ Read QPS and extreme write contention on hot seat rows!',
        ],
        callout: {
          title: '⚠️ Common Mistake',
          body: 'Using eventual consistency (AP) for seat inventory! Two users booking Seat A12 simultaneously MUST serialize—one succeeds, one gets "Seat Unavailable". Always enforce atomic seat reservation.',
        },
      },
      {
        heading: '2. Preventing Double-Booking: Locking Strategies',
        paragraphs: [
          'Option A — Pessimistic DB Locking (`SELECT ... FOR UPDATE`): Locks the seat row inside a transaction. Safe, but holding DB row locks while waiting for a user to type credit card details (minutes!) exhausts DB connections.',
          'Option B — Optimistic Locking (`version` column): Great for low-to-medium contention (`UPDATE seats SET status="BOOKED", version=version+1 WHERE id=? AND version=?`). Under extreme blockbuster contention, 99% of retries fail.',
          'Option C — Two-Step TTL Hold (Production Standard): (1) When user clicks "Proceed", atomically reserve seats in Redis (`SET seat:{showId}:{seatId} {userId} NX EX 600`) AND/OR update DB `status="HELD", hold_expires_at=NOW()+10m WHERE status="AVAILABLE"`. (2) User pays within 10 minutes. (3) Payment webhook confirms booking in Postgres (`status="BOOKED"`). If 10 minutes pass without payment, Redis TTL expires (or a sweeper releases DB holds).',
        ],
        codeBlock: {
          language: 'sql',
          title: 'Atomic Seat Hold in PostgreSQL (Zero Double-Booking)',
          code: `-- Atomic conditional update: succeeds ONLY if all requested seats are AVAILABLE (or expired hold)
UPDATE show_seats
SET status = 'HELD',
    held_by_user_id = $1,
    hold_expires_at = NOW() + INTERVAL '10 minutes',
    version = version + 1
WHERE show_id = $2
  AND seat_id = ANY($3::uuid[])
  AND (
    status = 'AVAILABLE'
    OR (status = 'HELD' AND hold_expires_at < NOW())
  )
RETURNING seat_id;
-- Application checks: returned.length === requestedSeatIds.length; else ROLLBACK!`,
        },
      },
      {
        heading: '3. Handling Blockbuster Spikes: Virtual Waiting Room',
        paragraphs: [
          'When 500K users hit a concert drop at 12:00 PM, put a Virtual Waiting Room (queue backed by Redis Sorted Set / Kafka) in front of the booking service. Admit users in controlled batches (e.g., 2,000/sec) with a signed queue token, and cache read-only seat maps in Redis (invalidated on hold/book) so DB reads do not melt.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Ticket Booking Concurrency Control Architecture',
        type: 'architecture',
        caption: 'Virtual waiting room throttles spikes; Redis caches seat maps & holds; Postgres enforces ACID seat state.',
        layers: [
          {
            layerName: 'Spike Protection',
            items: [
              { id: 'bk-usr', label: '500K Concurrent Users', sublabel: 'Blockbuster Drop', variant: 'secondary' },
              { id: 'bk-wq', label: 'Virtual Waiting Room', sublabel: 'Admits 2K/sec', variant: 'accent' },
            ],
          },
          {
            layerName: 'Booking & Payment Services',
            items: [
              { id: 'bk-svc', label: 'Booking Service', sublabel: '10-Min Seat Hold', variant: 'primary' },
              { id: 'bk-pay', label: 'Payment Gateway', sublabel: 'Idempotent Webhook', variant: 'primary' },
            ],
          },
          {
            layerName: 'Cache & ACID Storage',
            items: [
              { id: 'bk-red', label: 'Redis Seat Map & Locks', sublabel: 'SET NX EX 600', variant: 'warning' },
              { id: 'bk-db', label: 'PostgreSQL (ACID)', sublabel: 'Conditional Update + Bookings', variant: 'success' },
            ],
          },
        ],
      },
      {
        title: 'Atomic Seat Hold & Checkout Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Seats transition AVAILABLE -> HELD (10m TTL) -> BOOKED on payment, or revert to AVAILABLE on timeout.',
        nodes: [
          { id: 'bf1', label: '1. Select Seats', sublabel: 'A12, A13', variant: 'secondary' },
          { id: 'bf2', label: '2. Atomic Hold', sublabel: 'DB/Redis 10m TTL', variant: 'warning' },
          { id: 'bf3', label: '3. User Pays', sublabel: 'Within 10 mins', variant: 'primary' },
          { id: 'bf4', label: '4a. Paid -> BOOKED', sublabel: 'Issue Ticket', variant: 'success' },
          { id: 'bf5', label: '4b. Timeout -> Release', sublabel: 'Back to AVAILABLE', variant: 'accent' },
        ],
      },
    ],
    quiz: [
      {
        id: 'l18-q1',
        question: 'Why should you NEVER hold a database `SELECT ... FOR UPDATE` row lock while waiting for a user to complete a 5-minute credit card payment?',
        options: [
          'Long-held DB locks exhaust connection pools, block other transactions, and fail if the user closes their browser',
          'PostgreSQL does not support row-level locks',
          'Credit card gateways require NoSQL',
          'Row locks make images load slower',
        ],
        correctIndex: 0,
        explanation:
          'DB transactions should last milliseconds, not minutes. Use a short atomic state transition to `HELD` with a 10-minute `hold_expires_at` timestamp/Redis TTL instead.',
      },
      {
        id: 'l18-q2',
        question: 'A user selects 3 seats (A1, A2, A3), but A3 was just grabbed by someone else 10ms earlier. What must the atomic reservation query do?',
        options: [
          'Roll back the entire transaction so the user does not get stuck with only 2 of their 3 seats',
          'Book A1 and A2 silently and ignore A3',
          'Double-book A3 and refund one user next week',
          'Crash the payment service',
        ],
        correctIndex: 0,
        explanation:
          'All-or-nothing atomicity ensures a user only holds seats if all requested seats are available.',
      },
      {
        id: 'l18-q3',
        question: 'How do you protect the database when 500,000 fans refresh the seat map at 12:00 PM for a concert?',
        options: [
          'Put a Virtual Waiting Room in front of checkout and serve seat-map reads from Redis cache',
          'Let all 500,000 users query the Postgres primary simultaneously',
          'Switch seat inventory to eventual consistency without locks',
          'Disable HTTPS',
        ],
        correctIndex: 0,
        explanation:
          'A waiting room smooths admission rate and Redis absorbs read-heavy seat map refreshes.',
      },
      {
        id: 'l18-q4',
        question: 'What happens if a user’s payment webhook arrives at minute 10:05 after their 10-minute seat hold already expired and another user bought the seat?',
        options: [
          'The confirmation check sees the seat is no longer held by this user and triggers an automatic refund via compensating transaction',
          'The system assigns the same seat to both users',
          'The system deletes the second user’s paid ticket without notice',
          'The server ignores the webhook forever',
        ],
        correctIndex: 0,
        explanation:
          'Verifying `held_by_user_id === userId && status === "HELD"` on confirmation prevents late-webhook double-booking and triggers a clean refund.',
      },
      {
        id: 'l18-q5',
        question: 'Under low contention (normal Tuesday movie), which concurrency pattern is simple and avoids distributed lock complexity?',
        options: [
          'Optimistic locking using a `version` column in PostgreSQL',
          'Global 2PC across 50 microservices',
          'DNS round-robin',
          'Client-side JavaScript setTimeout',
        ],
        correctIndex: 0,
        explanation:
          'Optimistic locking with a version check is clean, lock-free, and ideal when conflicts are rare.',
      },
    ],
  },

  // LESSON 19
  {
    title: 'Design a Distributed Key-Value Store (DynamoDB-style)',
    duration: '75',
    description:
      'Build an AP distributed KV store from first principles: consistent hashing with replication N, tunable quorum (R + W > N), vector clocks, hinted handoff, and Merkle trees.',
    sections: [
      {
        heading: '1. Requirements & Back-of-Envelope Estimation',
        paragraphs: [
          'Functional: `put(key, value)` and `get(key)` at petabyte scale. Non-functional: Always writable (high availability AP), linear horizontal scalability, tunable consistency, automatic fault recovery.',
          'Estimation: 100M keys/day written, 1B reads/day → ~1,150 avg Write QPS, ~11,500 avg Read QPS (peak ~35K QPS). With average 10 KB value size and replication factor N = 3: 100M × 10 KB × 3 = 3 TB/day ≈ 1 PB/year. No single machine holds 1 PB, requiring consistent-hashed partitioning across hundreds of storage nodes.',
        ],
        callout: {
          title: '🔥 Common Follow-up Question',
          body: '"If R + W > N gives strong quorum overlap, why can stale reads still happen?" Answer: Sloppy quorum (hinted handoff during partitions) or concurrent writes before anti-entropy repair—which is why Dynamo uses Vector Clocks + Read Repair!',
        },
      },
      {
        heading: '2. Partitioning, Replication & Tunable Quorum (N, R, W)',
        paragraphs: [
          'Keys are partitioned across a Consistent Hashing ring with virtual nodes. Each key is replicated to N = 3 consecutive distinct physical nodes clockwise on the ring (the preference list).',
          'Tunable Consistency: A coordinator sends writes to all N replicas and waits for W acknowledgments; reads query N replicas and wait for R responses. Whenever R + W > N (e.g., N=3, W=2, R=2), the read set and write set overlap on at least one node containing the latest version. Choose W=1, R=N for ultra-fast writes; W=N, R=1 for ultra-fast reads.',
        ],
      },
      {
        heading: '3. Conflict Resolution, Hinted Handoff & Merkle Trees',
        paragraphs: [
          'When concurrent writes create conflicting versions, Vector Clocks (`[nodeA:2, nodeB:1]`) detect causality vs true conflict (siblings resolved by app or Last-Write-Wins). If a replica is temporarily down, a healthy neighbor accepts the write via Hinted Handoff and replays it once the node recovers.',
          'To detect silent divergence between replicas quickly without transferring gigabytes of keys, nodes exchange Merkle Trees (hash trees of key ranges)—only mismatched branches are synced during background Anti-Entropy.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Dynamo-Style Ring with Replication Factor N = 3',
        type: 'architecture',
        caption: 'Each key hashes onto the ring and replicates to N = 3 clockwise nodes; quorum R + W > N ensures overlap.',
        layers: [
          {
            layerName: 'Coordinator & Quorum Layer',
            items: [
              { id: 'dy-coord', label: 'Coordinator Node', sublabel: 'Sends to N=3, waits for W=2 / R=2', variant: 'accent' },
            ],
          },
          {
            layerName: 'Consistent Hash Ring Storage Nodes',
            items: [
              { id: 'dy-n1', label: 'Node A (Primary)', sublabel: 'Stores Key K + Merkle Tree', variant: 'success' },
              { id: 'dy-n2', label: 'Node B (Replica 1)', sublabel: 'Stores Key K + Vector Clock', variant: 'success' },
              { id: 'dy-n3', label: 'Node C (Replica 2)', sublabel: 'Down -> Hinted Handoff on D', variant: 'warning' },
            ],
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'l19-q1',
        question: 'With replication factor N = 5 and write quorum W = 3, what is the minimum read quorum R needed to guarantee overlap with the latest write?',
        options: ['R = 3 (since 3 + 3 > 5)', 'R = 1', 'R = 2', 'R = 5'],
        correctIndex: 0,
        explanation: 'R + W > N => R + 3 > 5 => R >= 3. With R=1 or R=2, you could read exclusively from the 2 stale replicas.',
      },
      {
        id: 'l19-q2',
        question: 'How do Merkle Trees speed up anti-entropy synchronization between two replicas?',
        options: [
          'Replicas compare root hashes first and only traverse/sync subtrees whose hashes differ, avoiding full-dataset scans',
          'Merkle Trees compress all values to 1 byte',
          'Merkle Trees replace TCP with UDP',
          'Merkle Trees prevent all network partitions',
        ],
        correctIndex: 0,
        explanation:
          'Hash trees let nodes pinpoint exact divergent key ranges in O(log N) hash comparisons.',
      },
      {
        id: 'l19-q3',
        question: 'What is "Hinted Handoff" in a Dynamo-style store?',
        options: [
          'When a target replica is temporarily unreachable, another node stores the write with a hint and forwards it once the replica recovers',
          'Deleting data when a node goes down',
          'A SQL foreign-key constraint',
          'A browser cookie for sticky sessions',
        ],
        correctIndex: 0,
        explanation:
          'Hinted handoff preserves write availability (AP) during transient node outages and repairs state automatically on recovery.',
      },
      {
        id: 'l19-q4',
        question: 'Why are Vector Clocks used instead of relying purely on physical wall-clock timestamps?',
        options: [
          'Physical clocks across servers drift (NTP skew), whereas Vector Clocks capture true causal ordering and detect concurrent conflicts',
          'Vector Clocks are 1 bit long',
          'Physical timestamps cannot be stored in JSON',
          'Vector Clocks eliminate replication',
        ],
        correctIndex: 0,
        explanation:
          'Clock skew can cause Last-Write-Wins to silently drop newer writes; vector clocks track causal history accurately.',
      },
      {
        id: 'l19-q5',
        question: 'If you configure N = 3, W = 1, R = 1, what trade-off are you making?',
        options: [
          'Maximum write/read speed and availability, at the cost of potentially reading stale data (eventual consistency)',
          'Strong linearizability on every read',
          'Zero storage overhead',
          'Synchronous 2PC locking',
        ],
        correctIndex: 0,
        explanation:
          'Since R + W (2) <= N (3), reads do not guarantee overlap with the latest write, favoring speed/availability over strong consistency.',
      },
    ],
  },
];
