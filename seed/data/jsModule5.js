/**
 * JavaScript Mastery - Module 5: Modern JS & Interview Playbook (Lessons 15 - 17)
 */
module.exports = [
  // LESSON 15
  {
    title: 'ES6+ & Modern JavaScript Features',
    duration: '55',
    description:
      'Master destructuring, optional chaining (`?.`), nullish coalescing (`??` vs `||`), lazy Generators (`function*`), Proxy/Reflect reactivity, and ESM vs CommonJS.',
    sections: [
      {
        heading: '1. Nullish Coalescing (`??`) vs. Logical OR (`||`) & Destructuring',
        paragraphs: [
          '`a || b` falls back to `b` for ALL falsy values (`0`, `""`, `false`, `null`, `undefined`)—causing classic bugs when `0` or `""` is a valid user input! `a ?? b` (Nullish Coalescing) falls back ONLY when `a` is `null` or `undefined`.',
          'Combine `?.` (Optional Chaining) with `??` for rock-solid property access: `const port = config?.server?.port ?? 3000;`.',
        ],
        callout: {
          title: '⚠️ Common Mistake',
          body: 'Writing `const count = input.count || 10;` when `input.count` can legitimately be `0`! `0 || 10` evaluates to `10`. Always use `input.count ?? 10`.',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Generators (Lazy Sequences) + Proxy Validation',
          code: `// 1. Lazy Infinite Generator (constant O(1) memory!)
function* idGenerator(start = 1) {
  let id = start;
  while (true) yield id++;
}
const gen = idGenerator(100);
console.log(gen.next().value, gen.next().value); // 100, 101

// 2. Proxy + Reflect for Runtime Validation (and Vue 3 reactivity foundation)
function createValidatedUser(target) {
  return new Proxy(target, {
    set(obj, prop, val, receiver) {
      if (prop === 'age' && (typeof val !== 'number' || val < 0)) {
        throw new RangeError('Age must be a non-negative number');
      }
      return Reflect.set(obj, prop, val, receiver);
    },
  });
}`,
        },
      },
      {
        heading: '2. ESM (`import`/`export`) vs. CommonJS (`require`/`module.exports`)',
        paragraphs: [
          'CommonJS loads modules synchronously at runtime and exports a COPY of primitive values. ES Modules (ESM) are statically analyzable at parse time—enabling Tree Shaking (dead-code elimination in Vite/Webpack), top-level `await`, and live read-only bindings (updates in an exported `let` are visible in importers!).',
        ],
      },
    ],
    diagrams: [
      {
        title: 'ESM Module Resolution & Execution Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'ESM parses static imports, builds live bindings, and executes the dependency graph bottom-up.',
        nodes: [
          { id: 'es1', label: '1. Parse & Static Graph', sublabel: 'Find all import/export', variant: 'primary' },
          { id: 'es2', label: '2. Instantiate Live Bindings', sublabel: 'Supports circular refs', variant: 'accent' },
          { id: 'es3', label: '3. Tree Shake (Bundler)', sublabel: 'Drop unused exports', variant: 'warning' },
          { id: 'es4', label: '4. Evaluate Bottom-Up', sublabel: 'Top-level await supported', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js15-q1',
        question: 'What does `const a = 0 ?? 42; const b = 0 || 42; console.log(a, b);` print?',
        options: ['`0 42`', '`42 42`', '`0 0`', '`undefined 42`'],
        correctIndex: 0,
        explanation:
          '`??` only falls back for `null` and `undefined` (so `0` is kept), whereas `||` falls back for any falsy value (so `0` becomes `42`).',
      },
      {
        id: 'js15-q2',
        question: 'Why do modern bundlers (Vite, Rollup, Webpack) perform Tree Shaking on ES Modules (`import/export`) but struggle with CommonJS (`require`)?',
        options: [
          'ESM `import`/`export` syntax is static at parse time, whereas `require()` can be called dynamically inside `if` blocks',
          'CommonJS files cannot be minified',
          'ESM only works in Python',
          'CommonJS deletes all exports automatically',
        ],
        correctIndex: 0,
        explanation:
          'Static module structure lets bundlers prove which exports are unused without running the code.',
      },
      {
        id: 'js15-q3',
        question: 'Why does a Generator (`function*`) allow representing an infinite sequence without crashing memory?',
        options: [
          'It yields one value lazily on each `.next()` call and pauses execution state until requested again',
          'It pre-computes 1 billion items on a background thread',
          'It stores values on disk',
          'It disables garbage collection',
        ],
        correctIndex: 0,
        explanation:
          'Generators are pull-based lazy iterators that compute values on demand in O(1) space.',
      },
      {
        id: 'js15-q4',
        question: 'How does Vue 3’s reactivity system (or validation wrappers) intercept property reads and writes on plain objects?',
        options: [
          'Using `Proxy` traps (`get`, `set`) paired with `Reflect`',
          'Using `JSON.stringify` polling every 1ms',
          'Using `eval()`',
          'Using `setTimeout`',
        ],
        correctIndex: 0,
        explanation:
          '`Proxy` intercepts property access, assignment, `in`, and `delete`—including newly added properties!',
      },
    ],
  },

  // LESSON 16
  {
    title: 'Tricky Output Questions Bootcamp',
    duration: '65',
    description:
      'Practice 25+ high-frequency "Predict the Output" traps across hoisting/TDZ, closures, Event Loop, coercion, arrow `this`, reference mutation, and async mixing.',
    sections: [
      {
        heading: '1. The Predict -> Run -> Explain Method',
        paragraphs: [
          'In JavaScript rounds, getting the output right is only 40% of the score—the other 60% is explaining WHY cleanly ("Because `var` is function-scoped..." or "Because microtasks drain before macrotasks..."). Always classify the trap first before tracing line-by-line.',
        ],
        callout: {
          title: '🎯 Classic Output Question',
          body: 'What does `async function f() { console.log(1); await Promise.resolve(); console.log(2); } console.log(0); f(); console.log(3);` print? `0, 1, 3, 2`! Code BEFORE `await` runs synchronously; code AFTER `await` is queued as a Microtask!',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Output Bootcamp Battery (Try Predicting Before Reading Comments!)',
          code: `// Q1: Async + Sync split
async function foo() {
  console.log('A');
  await Promise.resolve();
  console.log('B');
}
console.log('0');
foo();
console.log('1');
// Output: 0 -> A -> 1 -> B

// Q2: Object key coercion (keys are strings/Symbols!)
const a = {}, b = { key: 'b' }, c = { key: 'c' };
a[b] = 123;
a[c] = 456;
console.log(a[b]); // 456! Both b and c stringify to "[object Object]"!

// Q3: Return object overrides 'this' in constructor
function Car() { this.brand = 'Tesla'; return { brand: 'BMW' }; }
console.log(new Car().brand); // "BMW"

// Q4: IIFE + var shadowing
var x = 10;
(function () {
  console.log(x); // undefined (inner var x hoisted!)
  var x = 20;
})();

// Q5: Array length truncation
const arr = [1, 2, 3, 4];
arr.length = 2;
console.log(arr); // [1, 2]`,
        },
      },
    ],
    diagrams: [
      {
        title: '"Which JS Trap Is This?" Decision Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Identify the underlying JS mechanism first to never guess blindly on output questions.',
        nodes: [
          { id: 'tr1', label: 'Async / Promise?', sublabel: 'Sync -> Micro -> Macro', variant: 'accent' },
          { id: 'tr2', label: 'var / let / fn?', sublabel: 'Creation Phase + TDZ', variant: 'warning' },
          { id: 'tr3', label: 'this / arrow?', sublabel: '4 Rules + Lexical Arrow', variant: 'primary' },
          { id: 'tr4', label: '== / + / []?', sublabel: 'ToPrimitive / ToNumber', variant: 'secondary' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js16-q1',
        question: 'What does `const a = {}, b = { k: 1 }, c = { k: 2 }; a[b] = 10; a[c] = 20; console.log(a[b]);` print?',
        options: ['`20`', '`10`', '`undefined`', 'TypeError'],
        correctIndex: 0,
        explanation:
          'Plain object keys are coerced to strings (`b.toString()` and `c.toString()` both become `"[object Object]"`), so `a[c]` overwrites `a[b]`. Use `Map` for object keys!',
      },
      {
        id: 'js16-q2',
        question: 'What does `async function f() { console.log(1); await 0; console.log(2); } f(); console.log(3);` print?',
        options: ['`1, 3, 2`', '`1, 2, 3`', '`3, 1, 2`', '`1, 3`'],
        correctIndex: 0,
        explanation:
          'Everything before `await` runs synchronously (`1`), `await 0` yields the remainder to the Microtask Queue, synchronous `3` runs, then microtask `2` runs.',
      },
      {
        id: 'js16-q3',
        question: 'What does `function Foo() { this.x = 1; return { x: 2 }; } console.log(new Foo().x);` print?',
        options: ['`2`', '`1`', '`undefined`', 'TypeError'],
        correctIndex: 0,
        explanation:
          'When a constructor explicitly returns a non-null object, `new` returns that object instead of `this`. (Returning a primitive like `return 5` is ignored.)',
      },
      {
        id: 'js16-q4',
        question: 'What does `let a = [1, 2]; let b = a; b.push(3); b = [4]; console.log(a);` print?',
        options: ['`[1, 2, 3]`', '`[4]`', '`[1, 2]`', '`[1, 2, 3, 4]`'],
        correctIndex: 0,
        explanation:
          '`b.push(3)` mutates the shared array `[1, 2, 3]`; reassigning `b = [4]` only points `b` to a new array without affecting `a`.',
      },
      {
        id: 'js16-q5',
        question: 'What does `console.log(typeof typeof 1)` print?',
        options: ['`"string"`', '`"number"`', '`"undefined"`', 'SyntaxError'],
        correctIndex: 0,
        explanation:
          '`typeof 1` evaluates to `"number"` (a string), and `typeof "number"` evaluates to `"string"`.',
      },
    ],
  },

  // LESSON 17
  {
    title: 'Interview Playbook & Rapid-Fire Cheat Sheet',
    duration: '55',
    description:
      'Your final JS interview weapon: trade-off cheat tables, 60-second model answers for top questions, live-coding etiquette, and red flags to avoid.',
    sections: [
      {
        heading: '1. Master Trade-Off Cheat Tables & 60-Second Model Answers',
        paragraphs: [
          'Keep crisp 2-sentence explanations ready for the most-asked JS theory questions:',
        ],
        bulletPoints: [
          'Closures in 60s: "A closure is a function bundled with live references to its outer lexical scope, keeping those variables alive on the heap even after the outer function returns—used for data privacy, memoization, and event handlers."',
          'Event Loop in 60s: "JS executes sync code on one Call Stack; when empty, the Event Loop drains ALL Microtasks (Promises, queueMicrotask), runs ONE Macrotask (setTimeout, I/O), drains Microtasks again, and renders."',
          'var vs let vs const: "var is function-scoped and hoisted as undefined; let/const are block-scoped and sit in the TDZ until initialized; const prevents reassignment (not object mutation)."',
          'Object vs Map: "Use Object for static JSON-like records; use Map for dynamic keys of any type, O(1) .size, frequent adds/deletes, and zero prototype collisions."',
        ],
        callout: {
          title: '💡 Interview Tip',
          body: 'In live-coding polyfill/machine-coding rounds, follow: Clarify Edge Cases -> Write Clean Happy Path -> Handle Errors/Nulls -> Dry-Run with a Concrete Example Out Loud.',
        },
        codeBlock: {
          language: 'text',
          title: 'Rapid-Fire JS Cheat Sheet (High-Yield One-Liners)',
          code: `1. == vs ===           -> === skips coercion; == coerces via ToPrimitive/ToNumber.
2. Shallow vs Deep     -> Spread/Object.assign copy 1 level; structuredClone/WeakMap clone deep.
3. Debounce vs Throttle-> Debounce = wait after last event; Throttle = max once per interval.
4. map vs forEach      -> map returns new array (chainable); forEach returns undefined (side effects).
5. Promise.all vs allSettled -> all fails fast on 1st reject; allSettled waits for all & never rejects.
6. Arrow vs Regular    -> Arrow has lexical 'this', no arguments/prototype, cannot be 'new'-ed.
7. ESM vs CommonJS     -> ESM is static (tree-shakeable, live bindings); CJS is dynamic & sync.`,
        },
      },
    ],
    diagrams: [
      {
        title: 'JavaScript Interview Round Progression Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Typical 45–60 minute JS interview flow from fundamentals to machine coding.',
        nodes: [
          { id: 'ir1', label: '1. Core Theory', sublabel: 'Scope, Closures, Event Loop', variant: 'primary' },
          { id: 'ir2', label: '2. Output Puzzles', sublabel: 'Predict & Explain WHY', variant: 'warning' },
          { id: 'ir3', label: '3. Polyfills', sublabel: 'bind / map / Promise.all', variant: 'accent' },
          { id: 'ir4', label: '4. Machine Coding', sublabel: 'LRU / Debounce / Limiter', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js17-q1',
        question: 'You realize mid-way through a live-coding polyfill that you missed the empty-array edge case. What is the best move?',
        options: [
          'Call it out proactively ("Good catch—let me guard `arr.length === 0` before proceeding") and fix it cleanly',
          'Hope the interviewer does not notice',
          'Delete everything and switch to a different problem',
          'Claim empty arrays are invalid in JavaScript',
        ],
        correctIndex: 0,
        explanation:
          'Catching and fixing your own edge cases out loud demonstrates strong production engineering habits.',
      },
      {
        id: 'js17-q2',
        question: 'Which statement about `const user = { name: "A" }` is TRUE?',
        options: [
          '`user` cannot be reassigned (`user = {}` throws TypeError), but `user.name = "B"` IS allowed',
          '`user` is deeply immutable and `user.name = "B"` throws TypeError',
          '`const` is function-scoped like `var`',
          '`const` is not hoisted at all',
        ],
        correctIndex: 0,
        explanation:
          '`const` locks the variable binding (reference), not the object’s internal properties (use `Object.freeze` for shallow immutability).',
      },
      {
        id: 'js17-q3',
        question: 'Which pair of tools is best for (A) a search input autocomplete and (B) a window scroll progress bar?',
        options: [
          '(A) Debounce, (B) Throttle',
          '(A) Throttle, (B) Debounce',
          '(A) Promise.race, (B) Bloom filter',
          '(A) Object.freeze, (B) eval',
        ],
        correctIndex: 0,
        explanation:
          'Search waits for typing to pause (debounce); scroll updates smoothly at fixed intervals (throttle).',
      },
      {
        id: 'js17-q4',
        question: 'When asked an output-prediction question you are initially unsure about, what impresses interviewers most?',
        options: [
          'Walking systematically through Call Stack, Microtasks, Macrotasks, and Hoisting rules out loud rather than guessing randomly',
          'Guessing a random number immediately with no reasoning',
          'Refusing to answer without running Node.js',
          'Changing the topic to CSS',
        ],
        correctIndex: 0,
        explanation:
          'Interviewers grade your mental model and trace process far more than lucky guesses.',
      },
    ],
  },
];

