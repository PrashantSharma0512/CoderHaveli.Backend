/**
 * JavaScript Mastery - Module 2: Async JavaScript (Lessons 5 - 7)
 */
module.exports = [
  // LESSON 5
  {
    title: 'Event Loop — Microtasks vs Macrotasks',
    duration: '65',
    description:
      'Master the Event Loop: Call Stack -> Microtask Queue -> 1 Macrotask -> Drain Microtasks -> Render, starvation, Node.js phases (process.nextTick), and 8+ output-ordering puzzles.',
    sections: [
      {
        heading: '1. The Exact Event Loop Tick (Browser & Node.js)',
        paragraphs: [
          'Every time the Call Stack becomes completely empty, the Event Loop follows a strict priority order: (1) Drain the ENTIRE Microtask Queue (`Promise.then/catch/finally`, `queueMicrotask`, `MutationObserver`)—including any new microtasks enqueued while draining! (2) Pick ONE Macrotask from the Macrotask/Task Queue (`setTimeout`, `setInterval`, DOM click/scroll, I/O callback) and run it on the Call Stack. (3) Drain ALL microtasks again. (4) Perform browser UI rendering/painting if a 16.6ms frame is due, then repeat.',
          'Because the Microtask Queue is completely drained BEFORE the next Macrotask runs, `Promise.resolve().then(...)` ALWAYS executes before `setTimeout(..., 0)`—even if `setTimeout` was scheduled first!',
        ],
        callout: {
          title: '⚠️ Common Mistake',
          body: 'Microtask Starvation! Recursively scheduling `Promise.resolve().then(loop)` or `queueMicrotask(loop)` keeps the Microtask Queue non-empty forever—freezing browser UI rendering AND starving `setTimeout` callbacks.',
        },
        codeBlock: {
          language: 'javascript',
          title: '8 Classic Event Loop Output Traces',
          code: `console.log('1: sync start');

setTimeout(() => console.log('2: macrotask 1'), 0);

Promise.resolve()
  .then(() => {
    console.log('3: microtask 1');
    Promise.resolve().then(() => console.log('4: nested microtask'));
  })
  .then(() => console.log('5: chained microtask'));

queueMicrotask(() => console.log('6: queueMicrotask'));

setTimeout(() => {
  console.log('7: macrotask 2');
  Promise.resolve().then(() => console.log('8: microtask inside macrotask 2'));
}, 0);

console.log('9: sync end');

// Exact Output Order:
// 1: sync start
// 9: sync end
// 3: microtask 1
// 6: queueMicrotask
// 4: nested microtask
// 5: chained microtask
// 2: macrotask 1
// 7: macrotask 2
// 8: microtask inside macrotask 2`,
        },
      },
      {
        heading: '2. Node.js Event Loop Phases & `process.nextTick`',
        paragraphs: [
          'Node.js (via `libuv`) splits macrotasks into distinct phases: Timers (`setTimeout`/`setInterval`), Pending Callbacks, Poll (I/O callbacks), Check (`setImmediate`), and Close Callbacks. Between EVERY phase (and even before Promises!), Node drains the `nextTickQueue` (`process.nextTick`) first, followed by the Promise Microtask Queue.',
          'Classic Node interview trap: inside an `fs.readFile` (Poll phase) callback, `setImmediate` ALWAYS runs before `setTimeout(fn, 0)` because Check immediately follows Poll!',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Node.js Priority: nextTick > Promise > setImmediate (in I/O)',
          code: `const fs = require('fs');

fs.readFile(__filename, () => {
  setTimeout(() => console.log('4: setTimeout in I/O'), 0);
  setImmediate(() => console.log('3: setImmediate in I/O')); // Runs before timer!
  Promise.resolve().then(() => console.log('2: Promise microtask'));
  process.nextTick(() => console.log('1: process.nextTick'));
});
// Output: 1 -> 2 -> 3 -> 4`,
        },
      },
      {
        heading: '3. Step-by-Step Method to Solve Any Event Loop Output Puzzle',
        paragraphs: [
          'In an interview, draw 3 columns on the whiteboard: Call Stack, Microtask Queue, Macrotask Queue. Trace top-to-bottom: run all synchronous lines immediately (note: `new Promise(fn)` runs `fn` SYNCHRONOUSLY!), push `.then` callbacks to Microtask Queue, push `setTimeout` to Macrotask Queue, then empty Microtasks completely before popping one Macrotask.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Event Loop Cycle Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Microtasks always drain completely before the next Macrotask or UI render frame.',
        nodes: [
          { id: 'el1', label: '1. Call Stack Empty?', sublabel: 'Finish Sync Code', variant: 'primary' },
          { id: 'el2', label: '2. Drain ALL Microtasks', sublabel: 'Promises / queueMicrotask', variant: 'accent' },
          { id: 'el3', label: '3. UI Render (if due)', sublabel: '16.6ms (60fps)', variant: 'secondary' },
          { id: 'el4', label: '4. Run 1 Macrotask', sublabel: 'setTimeout / I/O / Click', variant: 'warning' },
          { id: 'el5', label: '5. Repeat Loop', sublabel: 'Drain Microtasks Again', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js5-q1',
        question: 'What is the output of:\n`console.log("A"); setTimeout(() => console.log("B"), 0); new Promise(r => { console.log("C"); r(); }).then(() => console.log("D")); console.log("E");`',
        options: ['A, C, E, D, B', 'A, E, C, D, B', 'A, C, E, B, D', 'A, B, C, D, E'],
        correctIndex: 0,
        explanation:
          'The Promise executor runs SYNCHRONOUSLY (`A, C, E`), then Microtask (`D`) runs before Macrotask (`B`). `A, E, C` forgets executor is sync; `B, D` reverses micro/macro priority.',
      },
      {
        id: 'js5-q2',
        question: 'What happens if a microtask continuously schedules another microtask infinitely (`function loop() { queueMicrotask(loop); }`)?',
        options: [
          'Microtask starvation: the browser UI freezes and `setTimeout` macrotasks never execute',
          'The Event Loop skips remaining microtasks after 10 iterations',
          'JavaScript spawns a second thread for `setTimeout`',
          'A SyntaxError is thrown immediately',
        ],
        correctIndex: 0,
        explanation:
          'Because the Event Loop drains the entire Microtask Queue before rendering or running a Macrotask, an infinite microtask chain starves both UI and timers.',
      },
      {
        id: 'js5-q3',
        question: 'In Node.js, which callback has the highest priority right after the current synchronous operation finishes?',
        options: [
          '`process.nextTick()`',
          '`Promise.resolve().then()`',
          '`setTimeout(fn, 0)`',
          '`setImmediate(fn)`',
        ],
        correctIndex: 0,
        explanation:
          'Node.js drains `process.nextTick` callbacks before Promise microtasks, timers, and `setImmediate`.',
      },
      {
        id: 'js5-q4',
        question: 'If Macrotask 1 schedules a Promise `.then()` AND there is already a Macrotask 2 waiting in the Macrotask Queue, which runs next after Macrotask 1 finishes?',
        options: [
          'The Promise `.then()` (Microtask) runs immediately before Macrotask 2',
          'Macrotask 2 runs first because it was queued earlier',
          'They run in parallel on two CPU cores',
          'Neither runs until the page refreshes',
        ],
        correctIndex: 0,
        explanation:
          'After every single Macrotask, the Event Loop drains ALL Microtasks before picking up the next Macrotask.',
      },
      {
        id: 'js5-q5',
        question: 'Inside an `fs.readFile` callback in Node.js, why does `setImmediate` run before `setTimeout(fn, 0)`?',
        options: [
          'Because `fs.readFile` runs in the Poll phase, and the Check phase (`setImmediate`) comes immediately after Poll before looping back to Timers',
          'Because `setTimeout` always waits at least 100ms',
          'Because `setImmediate` is a synchronous function',
          'Because `fs.readFile` deletes timers',
        ],
        correctIndex: 0,
        explanation:
          'In libuv’s phase order, Check (`setImmediate`) immediately follows Poll (`fs.readFile`), whereas Timers wait for the next loop tick.',
      },
    ],
  },

  // LESSON 6
  {
    title: 'Promises Deep Dive',
    duration: '60',
    description:
      'Master Promise states, synchronous executor behavior, chaining & error propagation, Promise.all/allSettled/race/any combinators, and building a Mini-Promise class.',
    sections: [
      {
        heading: '1. Promise Lifecycle & Chaining Rules',
        paragraphs: [
          'A Promise represents an eventual async value and has three states: `pending`, `fulfilled`, or `rejected`. Once settled (`fulfilled` or `rejected`), its state is immutable forever. A huge misconception: the executor function passed to `new Promise((resolve, reject) => { ... })` runs SYNCHRONOUSLY, while `.then`/`.catch` callbacks always run asynchronously as Microtasks.',
          'Every `.then()` returns a NEW Promise! Returning a plain value resolves the next promise with that value; returning a Promise flattens/unwraps it; throwing an error skips all `.then()` handlers down to the nearest `.catch()`. `.finally()` runs on both fulfill and reject without altering the resolved value (unless it throws).',
        ],
        callout: {
          title: '⚠️ Common Mistake',
          body: 'Forgetting `return` inside `.then()`! Without `return`, the next `.then()` receives `undefined` instead of the async result—and nesting `.then()` inside `.then()` recreates callback hell.',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Promise Chaining, Error Recovery & Promisify',
          code: `// Promisify utility for Node-style (err, result) callbacks
function promisify(fn) {
  return (...args) =>
    new Promise((resolve, reject) => {
      fn(...args, (err, data) => (err ? reject(err) : resolve(data)));
    });
}

// Error propagation & recovery
Promise.resolve(10)
  .then((x) => x * 2) // 20
  .then(() => {
    throw new Error('Boom');
  })
  .then(() => console.log('Skipped!'))
  .catch((err) => {
    console.log('Caught:', err.message);
    return 99; // Recovers the chain!
  })
  .then((val) => console.log('Recovered with:', val)) // 99
  .finally(() => console.log('Always runs'));`,
        },
      },
      {
        heading: '2. Promise Combinators Decision Table',
        paragraphs: [
          'Interviewers expect you to pick the exact right combinator for parallel async work:',
        ],
        bulletPoints: [
          'Promise.all(arr): Resolves when ALL fulfill; rejects IMMEDIATELY on the FIRST rejection (fail-fast). Use when all results are required (e.g., dashboard widgets that all must load).',
          'Promise.allSettled(arr): NEVER rejects; waits for ALL to settle and returns `[{ status: "fulfilled", value } | { status: "rejected", reason }]`. Use for batch jobs where partial failures are fine.',
          'Promise.race(arr): Settles with the FIRST promise to either fulfill OR reject. Use for request timeouts (`Promise.race([fetchData(), timeout(3000)])`).',
          'Promise.any(arr): Resolves with the FIRST promise to FULFILL (ignores rejections until ALL reject, throwing `AggregateError`). Use for redundant mirror/CDN fetches.',
        ],
      },
      {
        heading: '3. Implementing a Mini-Promise Class',
        paragraphs: [
          'Understanding how `.then` queues callbacks when `state === "pending"` and flushes them via `queueMicrotask` when `resolve` is called demystifies Promises completely.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Mini-Promise Implementation (~35 Lines)',
          code: `class MiniPromise {
  constructor(executor) {
    this.state = 'pending';
    this.value = undefined;
    this.handlers = [];

    const resolve = (val) => {
      if (this.state !== 'pending') return;
      this.state = 'fulfilled';
      this.value = val;
      queueMicrotask(() => this.handlers.forEach((h) => h.onFulfilled(val)));
    };

    const reject = (err) => {
      if (this.state !== 'pending') return;
      this.state = 'rejected';
      this.value = err;
      queueMicrotask(() => this.handlers.forEach((h) => h.onRejected(err)));
    };

    try { executor(resolve, reject); } catch (e) { reject(e); }
  }

  then(onFulfilled, onRejected) {
    return new MiniPromise((resolve, reject) => {
      const handle = {
        onFulfilled: (v) => { try { resolve(onFulfilled ? onFulfilled(v) : v); } catch (e) { reject(e); } },
        onRejected: (e) => { try { onRejected ? resolve(onRejected(e)) : reject(e); } catch (err) { reject(err); } },
      };
      if (this.state === 'pending') this.handlers.push(handle);
      else if (this.state === 'fulfilled') queueMicrotask(() => handle.onFulfilled(this.value));
      else queueMicrotask(() => handle.onRejected(this.value));
    });
  }
}`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Promise State Machine Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'A Promise transitions once from Pending to either Fulfilled or Rejected and is immutable thereafter.',
        nodes: [
          { id: 'pm1', label: 'Pending', sublabel: 'Executor runs sync', variant: 'warning' },
          { id: 'pm2', label: 'Fulfilled (value)', sublabel: 'Runs .then(onFulfilled)', variant: 'success' },
          { id: 'pm3', label: 'Rejected (reason)', sublabel: 'Runs .catch(onRejected)', variant: 'warning' },
          { id: 'pm4', label: '.finally()', sublabel: 'Cleanup Microtask', variant: 'accent' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js6-q1',
        question: 'You fetch data from 3 independent microservices and want partial results even if 1 service fails. Which combinator should you use?',
        options: ['`Promise.allSettled`', '`Promise.all`', '`Promise.race`', '`Promise.any`'],
        correctIndex: 0,
        explanation:
          '`Promise.allSettled` waits for all promises and reports each status individually without short-circuiting. `Promise.all` fails fast on 1 error, `race` returns only 1st settled, and `any` returns only 1st fulfilled.',
      },
      {
        id: 'js6-q2',
        question: 'What happens if you call `resolve(1); resolve(2); reject(new Error("fail"));` inside a Promise executor?',
        options: [
          'The Promise settles as fulfilled with `1`, and the subsequent `resolve(2)` and `reject` are silently ignored',
          'The Promise resolves to `2`',
          'The Promise rejects with `"fail"`',
          'JavaScript throws a SyntaxError',
        ],
        correctIndex: 0,
        explanation:
          'Promises can only settle once; any further `resolve` or `reject` calls are no-ops.',
      },
      {
        id: 'js6-q3',
        question: 'When does `Promise.any([p1, p2, p3])` reject?',
        options: [
          'Only when ALL promises in the iterable reject (throwing an `AggregateError`)',
          'As soon as any single promise rejects',
          'Never',
          'When the first promise fulfills',
        ],
        correctIndex: 0,
        explanation:
          '`Promise.any` resolves on the first fulfillment and only rejects with `AggregateError` if every single promise rejects.',
      },
      {
        id: 'js6-q4',
        question: 'What does `.finally(() => "override")` return if the preceding Promise resolved to `42`?',
        options: [
          'A Promise resolved to `42` (`.finally` ignores its return value unless it throws or returns a rejecting promise)',
          'A Promise resolved to `"override"`',
          '`undefined`',
          'A rejected Promise',
        ],
        correctIndex: 0,
        explanation:
          '`.finally` is for cleanup and passes through the original fulfillment value (`42`) or rejection reason unchanged.',
      },
    ],
  },

  // LESSON 7
  {
    title: 'async/await Mastery',
    duration: '55',
    description:
      'Master async/await desugaring, try/catch error boundaries, sequential vs parallel execution timing, fixing the `forEach(async ...)` trap, and bounded concurrency.',
    sections: [
      {
        heading: '1. How `async/await` Desugars Under the Hood',
        paragraphs: [
          'An `async` function ALWAYS returns a Promise—even if you `return 42`, callers receive `Promise.resolve(42)`. Inside an `async` function, `await expr` pauses ONLY that function’s execution (not the Call Stack!) and schedules the remainder of the function as a Microtask once `expr` settles.',
          'Use `try { ... } catch (err) { ... }` around awaited calls, or attach `.catch()` when handling individual optional failures.',
        ],
      },
      {
        heading: '2. Sequential vs. Parallel & The `forEach` Async Trap',
        paragraphs: [
          'Two of the biggest real-world bugs in JS codebases: (1) Awaiting independent requests sequentially in a loop (`for (const id of ids) await fetchUser(id)`), turning 5 × 200ms = 1,000ms instead of 200ms with `Promise.all(ids.map(fetchUser))`. (2) Using `array.forEach(async (item) => await save(item))`—`Array.prototype.forEach` ignores returned Promises and fires all callbacks without waiting, so code after `forEach` runs BEFORE any `save()` completes!',
        ],
        callout: {
          title: '🎯 Classic Output Question',
          body: 'In `[1, 2, 3].forEach(async (n) => { await delay(100); console.log(n); }); console.log("Done");` — `"Done"` prints FIRST! Fix with `for (const n of [1,2,3])` (sequential) or `await Promise.all([1,2,3].map(...))` (parallel).',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Sequential vs Parallel vs forEach Trap',
          code: `const delay = (ms, val) => new Promise((r) => setTimeout(() => r(val), ms));

// ❌ Trap: forEach ignores async return values!
async function brokenForEach(ids) {
  ids.forEach(async (id) => {
    await delay(100);
    console.log('saved', id);
  });
  console.log('All done!'); // Prints BEFORE any "saved"!
}

// ⚠️ Slow Sequential: 3 * 100ms = 300ms
async function fetchSequential(ids) {
  const results = [];
  for (const id of ids) {
    results.push(await delay(100, id));
  }
  return results;
}

// ✅ Fast Parallel: max(100ms) = 100ms total
async function fetchParallel(ids) {
  return Promise.all(ids.map((id) => delay(100, id)));
}`,
        },
      },
      {
        heading: '3. Bounded Concurrency (Batching 1,000+ Tasks)',
        paragraphs: [
          'If you need to fetch 1,000 URLs, `Promise.all` fires all 1,000 sockets simultaneously—risking rate limits (429) or OOM. Use a worker-pool pattern (e.g., `concurrency = 5`) where 5 async workers pull from a shared index until all items finish.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Sequential vs Parallel Execution Timeline',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Parallel `Promise.all` overlaps network I/O wait times, cutting 3×200ms (600ms) down to 200ms.',
        nodes: [
          { id: 'sp1', label: 'Sequential (600ms)', sublabel: 'A(200) -> B(200) -> C(200)', variant: 'warning' },
          { id: 'sp2', label: 'Parallel Promise.all (200ms)', sublabel: 'A + B + C simultaneously', variant: 'success' },
          { id: 'sp3', label: 'Pool Limit = 5', sublabel: 'Safe for 1,000+ URLs', variant: 'primary' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js7-q1',
        question: 'Why does `await` inside `items.forEach(async (item) => { await process(item); })` fail to pause the outer function?',
        options: [
          '`Array.prototype.forEach` invokes the callback without awaiting its returned Promise, so the loop finishes immediately',
          '`forEach` converts `async` functions into synchronous ones',
          '`await` is illegal inside callbacks',
          '`forEach` only iterates over the first element',
        ],
        correctIndex: 0,
        explanation:
          '`forEach` is not Promise-aware and discards the Promise returned by the `async` callback. Use `for...of` for sequential or `Promise.all(items.map(...))` for parallel.',
      },
      {
        id: 'js7-q2',
        question: 'An `async function getNum() { return 5; }` is called without `await`: `const x = getNum();`. What is `x`?',
        options: [
          'A fulfilled `Promise` resolving to `5`',
          'The number `5`',
          '`undefined`',
          'A SyntaxError',
        ],
        correctIndex: 0,
        explanation:
          'Every `async` function wraps its return value in a `Promise`. Without `await` or `.then()`, `x` is a Promise object.',
      },
      {
        id: 'js7-q3',
        question: 'You have 2 independent API calls `fetchProfile()` (150ms) and `fetchOrders()` (200ms). How fast will `const [p, o] = await Promise.all([fetchProfile(), fetchOrders()])` finish?',
        options: ['~200ms (the slower of the two)', '~350ms (sum of both)', '~150ms', '~0ms'],
        correctIndex: 0,
        explanation:
          'Both requests start concurrently, so total wall-clock time equals the slowest request (~200ms) rather than their sum (~350ms).',
      },
      {
        id: 'js7-q4',
        question: 'If `await taskA()` throws an error inside `try { await taskA(); } catch (e) { ... }`, what happens?',
        options: [
          'Execution jumps immediately to the `catch (e)` block with the rejection reason',
          'The error is silently ignored',
          'Only `.catch()` can catch async/await errors, not `try/catch`',
          'The entire Node/browser process exits without running `catch`',
        ],
        correctIndex: 0,
        explanation:
          '`try/catch` natively catches rejected awaited Promises inside `async` functions.',
      },
    ],
  },
];

