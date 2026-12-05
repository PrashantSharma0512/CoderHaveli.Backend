/**
 * JavaScript Mastery - Module 4: Live Coding Rounds (Lessons 13 - 14)
 */
module.exports = [
  // LESSON 13
  {
    title: 'Polyfills Round (Asked Constantly)',
    duration: '75',
    description:
      'Write interview-ready polyfills from scratch: Array.prototype.map/filter/reduce/flat, Promise.all/race/allSettled, and narration strategy for edge cases.',
    sections: [
      {
        heading: '1. Strategy for the Polyfills Round',
        paragraphs: [
          'Before writing code, spend 60 seconds clarifying edge cases with your interviewer: "Should `myMap` skip sparse array holes like the spec? Should `myReduce` throw a TypeError on an empty array without an initialValue? Should `myFlat` default to depth 1 and handle `Infinity`?" Asking these questions immediately signals senior-level rigor.',
        ],
        callout: {
          title: '💡 Interview Tip',
          body: 'In `Array.prototype.myReduce`, remember the empty-array-with-no-initialValue edge case AND that `initialValue` might be `0`, `false`, or `""`—never check `if (!initialValue)`! Always check `arguments.length < 2`.',
        },
      },
      {
        heading: '2. Array Polyfills: myMap, myFilter, myReduce & myFlat',
        paragraphs: [
          'Every Array prototype polyfill accesses the array via `this`, checks `typeof callback === "function"`, and handles `thisArg` (where applicable) using `callback.call(thisArg, this[i], i, this)`.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Array.prototype Polyfills (map, filter, reduce, flat)',
          code: `Array.prototype.myMap = function (cb, thisArg) {
  if (typeof cb !== 'function') throw new TypeError(cb + ' is not a function');
  const res = new Array(this.length);
  for (let i = 0; i < this.length; i++) {
    if (i in this) res[i] = cb.call(thisArg, this[i], i, this);
  }
  return res;
};

Array.prototype.myFilter = function (cb, thisArg) {
  if (typeof cb !== 'function') throw new TypeError(cb + ' is not a function');
  const res = [];
  for (let i = 0; i < this.length; i++) {
    if (i in this && cb.call(thisArg, this[i], i, this)) res.push(this[i]);
  }
  return res;
};

Array.prototype.myReduce = function (cb, initialValue) {
  if (typeof cb !== 'function') throw new TypeError(cb + ' is not a function');
  const hasInit = arguments.length >= 2;
  if (!hasInit && this.length === 0) {
    throw new TypeError('Reduce of empty array with no initial value');
  }
  let acc = hasInit ? initialValue : this[0];
  for (let i = hasInit ? 0 : 1; i < this.length; i++) {
    if (i in this) acc = cb(acc, this[i], i, this);
  }
  return acc;
};

Array.prototype.myFlat = function (depth = 1) {
  const res = [];
  for (const item of this) {
    if (Array.isArray(item) && depth > 0) res.push(...item.myFlat(depth - 1));
    else res.push(item);
  }
  return res;
};`,
        },
      },
      {
        heading: '3. Promise Combinator Polyfills: Promise.all, race & allSettled',
        paragraphs: [
          'When implementing `myPromiseAll(promises)`: wrap each item in `Promise.resolve(p)` (because callers may pass non-promise primitives!), store results by index `results[i] = val` (preserving input order, NOT completion order!), track a `completed` counter, and handle the empty array `[]` edge case by resolving `[]` immediately.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Promise.all, Promise.race & Promise.allSettled Polyfills',
          code: `function myPromiseAll(items) {
  return new Promise((resolve, reject) => {
    const arr = Array.from(items);
    if (arr.length === 0) return resolve([]);
    const results = new Array(arr.length);
    let completed = 0;

    arr.forEach((item, idx) => {
      Promise.resolve(item)
        .then((val) => {
          results[idx] = val;
          if (++completed === arr.length) resolve(results);
        })
        .catch(reject); // Fail-fast on first rejection
    });
  });
}

function myPromiseAllSettled(items) {
  return myPromiseAll(
    Array.from(items).map((item) =>
      Promise.resolve(item).then(
        (value) => ({ status: 'fulfilled', value }),
        (reason) => ({ status: 'rejected', reason })
      )
    )
  );
}

function myPromiseRace(items) {
  return new Promise((resolve, reject) => {
    for (const item of items) {
      Promise.resolve(item).then(resolve, reject);
    }
  });
}`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Polyfill Feature-Detection & Fallback Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Only attach a polyfill if the native method is missing on the prototype.',
        nodes: [
          { id: 'pf1', label: '1. Feature Check', sublabel: 'if (!Array.prototype.myFlat)', variant: 'primary' },
          { id: 'pf2', label: '2. Native Exists?', sublabel: 'Use fast native C++', variant: 'success' },
          { id: 'pf3', label: '3. Missing -> Attach', sublabel: 'Validate args + edge cases', variant: 'accent' },
          { id: 'pf4', label: '4. Preserve Contract', sublabel: 'Exact spec return & errors', variant: 'warning' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js13-q1',
        question: 'In a `Promise.all` polyfill, why must you assign `results[index] = value` instead of `results.push(value)`?',
        options: [
          'Promises can resolve out of order, and `Promise.all` must preserve the original input array order',
          '`Array.prototype.push` is asynchronous',
          '`results[index]` uses less memory than `push`',
          '`push` throws inside `.then()`',
        ],
        correctIndex: 0,
        explanation:
          'If promise 1 takes 50ms and promise 0 takes 200ms, `push` would put promise 1 first, violating the `Promise.all` contract.',
      },
      {
        id: 'js13-q2',
        question: 'What bug occurs in `myReduce` if you check `if (initialValue)` instead of `if (arguments.length >= 2)`?',
        options: [
          'Valid falsy initial values like `0`, `""`, or `false` will be mistakenly ignored',
          'Objects will be rejected',
          'The loop will run infinitely',
          'Nothing—both checks are identical',
        ],
        correctIndex: 0,
        explanation:
          '`if (0)` is falsy, so `arr.myReduce((a, b) => a + b, 0)` would skip `0` and fail on empty arrays!',
      },
      {
        id: 'js13-q3',
        question: 'Why does `myPromiseAll` wrap every input element with `Promise.resolve(item)`?',
        options: [
          'Because callers can pass non-Promise primitive values (like `[1, Promise.resolve(2), 3]`) which lack `.then()`',
          'Because `Promise.resolve` makes network calls faster',
          'To convert rejected promises into fulfilled ones',
          'To avoid creating closures',
        ],
        correctIndex: 0,
        explanation:
          '`Promise.resolve(1)` safely wraps primitives into Promises so `.then()` never throws `TypeError: item.then is not a function`.',
      },
      {
        id: 'js13-q4',
        question: 'What should `myPromiseAll([])` (given an empty array) return?',
        options: [
          'A Promise that immediately resolves to `[]`',
          'A Promise that stays pending forever',
          'A rejected Promise',
          '`undefined`',
        ],
        correctIndex: 0,
        explanation:
          'If you forget the `arr.length === 0` guard, `forEach` never runs and the returned Promise stays pending forever!',
      },
      {
        id: 'js13-q5',
        question: 'In `Array.prototype.myMap`, what does `if (i in this)` handle?',
        options: [
          'Sparse arrays with empty slots (e.g., `[1, , 3]`), skipping uninitialized holes like native `.map()`',
          'Checking if `i` is a string',
          'Converting objects into arrays',
          'Sorting the array numerically',
        ],
        correctIndex: 0,
        explanation:
          'Native `Array.prototype.map` skips unassigned sparse slots; `i in this` replicates that spec behavior.',
      },
    ],
  },

  // LESSON 14
  {
    title: 'Machine Coding Challenges (Senior-Level Rounds)',
    duration: '80',
    description:
      'Solve senior-level JS machine coding problems: EventEmitter (on/off/once/emit), flatten nested objects, retry with exponential backoff, concurrency-limited task runner, and O(1) LRU Cache.',
    sections: [
      {
        heading: '1. EventEmitter & Flatten Nested Object',
        paragraphs: [
          'An `EventEmitter` powers Node.js streams and pub/sub UI state. Watch out for two edge cases: (1) `off()` inside an `once()` wrapper—attach a reference or remove cleanly; (2) mutating the listener list during `emit()` if a `once` listener unsubscribes itself mid-loop (iterate over a shallow copy `[...listeners]`).',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'EventEmitter + Flatten Nested Object to Dot Keys',
          code: `class EventEmitter {
  constructor() { this.events = new Map(); }

  on(event, fn) {
    if (!this.events.has(event)) this.events.set(event, new Set());
    this.events.get(event).add(fn);
    return () => this.off(event, fn); // Convenient unsubscribe handle
  }

  off(event, fn) {
    this.events.get(event)?.delete(fn);
  }

  once(event, fn) {
    const wrapper = (...args) => {
      this.off(event, wrapper);
      fn.apply(this, args);
    };
    this.on(event, wrapper);
  }

  emit(event, ...args) {
    const listeners = this.events.get(event);
    if (!listeners) return false;
    for (const fn of [...listeners]) fn.apply(this, args); // Copy avoids mid-emit mutation bug
    return true;
  }
}

// Flatten { a: { b: [1, 2] }, c: 3 } -> { 'a.b.0': 1, 'a.b.1': 2, c: 3 }
function flattenObject(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? \`\${prefix}.\${k}\` : k;
    if (v !== null && typeof v === 'object' && !(v instanceof Date)) {
      flattenObject(v, key, out);
    } else {
      out[key] = v;
    }
  }
  return out;
}`,
        },
      },
      {
        heading: '2. Async Concurrency Limiter & Retry with Exponential Backoff',
        paragraphs: [
          'Running N async tasks with a concurrency cap `limit` (e.g., max 3 concurrent uploads out of 50) is a top senior JS coding question. Spawn `Math.min(limit, tasks.length)` async workers that share an atomic `nextIndex` pointer.',
        ],
        callout: {
          title: '🔥 Common Follow-up Question',
          body: 'In `retryWithBackoff`, why add random jitter? Without jitter, 10,000 failed clients retry at the exact same millisecond (1s, 2s, 4s), creating synchronized thundering herds against the recovering server.',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Concurrency-Limited Runner + Retry with Backoff',
          code: `// O(N) tasks with at most 'limit' running simultaneously
async function runWithConcurrencyLimit(tasks, limit = 3) {
  const results = new Array(tasks.length);
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < tasks.length) {
      const current = nextIdx++;
      results[current] = await tasks[current]();
    }
  }

  const workers = Array.from({ length: Math.min(limit, tasks.length) }, worker);
  await Promise.all(workers);
  return results;
}

async function retryWithBackoff(fn, retries = 3, baseDelayMs = 200) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === retries) throw err;
      const jitter = Math.random() * 100;
      await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt + jitter));
    }
  }
}`,
        },
      },
      {
        heading: '3. O(1) LRU Cache Using JavaScript `Map` & TTL Memoize',
        paragraphs: [
          'JavaScript’s `Map` maintains insertion order! Deleting a key and re-inserting it moves it to the most-recently-used end in O(1), and `map.keys().next().value` gives the least-recently-used key in O(1)—making an LRU Cache ~20 lines without a manual doubly linked list!',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'O(1) LRU Cache with Map + TTL Memoize',
          code: `class LRUCache {
  constructor(capacity = 100) {
    this.capacity = capacity;
    this.cache = new Map();
  }
  get(key) {
    if (!this.cache.has(key)) return -1;
    const val = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, val); // Refresh to MRU end
    return val;
  }
  put(key, val) {
    if (this.cache.has(key)) this.cache.delete(key);
    else if (this.cache.size >= this.capacity) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    this.cache.set(key, val);
  }
}`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Concurrency-Limited Task Scheduler Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'K worker loops pull tasks via a shared index until all N tasks complete.',
        nodes: [
          { id: 'cc1', label: 'N Tasks Queue', sublabel: 'nextIdx = 0', variant: 'secondary' },
          { id: 'cc2', label: 'Spawn K Workers', sublabel: 'K = min(limit, N)', variant: 'accent' },
          { id: 'cc3', label: 'Each Worker Loops', sublabel: 'await tasks[nextIdx++]()', variant: 'primary' },
          { id: 'cc4', label: 'Promise.all(workers)', sublabel: 'Resolves ordered results[]', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js14-q1',
        question: 'Why does `LRUCache` using JavaScript `Map` achieve O(1) `get` and `put` without writing a doubly linked list?',
        options: [
          '`Map` preserves insertion order natively, and `.delete()` + `.set()` moves a key to the newest position in O(1)',
          '`Map` sorts keys alphabetically automatically',
          '`Map` runs on a background Web Worker',
          '`Map` deletes random keys when full',
        ],
        correctIndex: 0,
        explanation:
          'ES6 `Map` is ordered by insertion, so `.keys().next().value` is always the oldest (LRU) key in O(1).',
      },
      {
        id: 'js14-q2',
        question: 'In `runWithConcurrencyLimit(tasks, 3)`, why is `const current = nextIdx++` safe across concurrent `await` points in JavaScript?',
        options: [
          'Reading and incrementing `nextIdx++` happens synchronously before `await`, and JS is single-threaded so no two workers race on `nextIdx++`',
          'Because `await` locks the entire CPU',
          'Because `nextIdx` is stored in Redis',
          'Because `Promise.all` runs tasks sequentially one by one',
        ],
        correctIndex: 0,
        explanation:
          'Only `await` yields control; synchronous `nextIdx++` is atomic on the single JS main thread.',
      },
      {
        id: 'js14-q3',
        question: 'In `EventEmitter.emit()`, why should you iterate over `[...listeners]` (a shallow copy) instead of `listeners` directly?',
        options: [
          'If a `once` listener removes itself during `emit()`, mutating the live collection while iterating can skip subsequent listeners',
          'Sets cannot be iterated with `for...of`',
          'Copying makes functions run in parallel',
          'To reverse the listener execution order',
        ],
        correctIndex: 0,
        explanation:
          'Iterating over a snapshot prevents skipped or double-fired callbacks when listeners unsubscribe mid-emit.',
      },
      {
        id: 'js14-q4',
        question: 'What is the time complexity of `LRUCache.get(key)` and `LRUCache.put(key, val)` using the `Map` implementation?',
        options: ['O(1) average for both', 'O(N) for `get`, O(1) for `put`', 'O(N log N)', 'O(N^2)'],
        correctIndex: 0,
        explanation:
          '`Map.has`, `Map.get`, `Map.delete`, `Map.set`, and `Map.keys().next()` are all O(1) operations.',
      },
      {
        id: 'js14-q5',
        question: 'When flattening `{ a: null, b: { c: 1 } }`, why must you check `v !== null && typeof v === "object"`?',
        options: [
          'Because `typeof null === "object"` in JavaScript; without `v !== null`, `Object.entries(null)` throws a TypeError',
          'Because `null` is an Array',
          'Because `typeof {}` is `"null"`',
          'To skip numbers equal to `0`',
        ],
        correctIndex: 0,
        explanation:
          'The historical `typeof null === "object"` quirk crashes recursive object walkers unless guarded with `v !== null`.',
      },
    ],
  },
];

