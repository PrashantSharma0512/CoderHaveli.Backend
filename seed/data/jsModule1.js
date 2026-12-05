/**
 * JavaScript Mastery - Module 1: Engine & Core Mechanics (Lessons 1 - 4)
 */
module.exports = [
  // LESSON 1
  {
    title: 'How JavaScript Works Under the Hood',
    duration: '55',
    description:
      'Understand the V8 engine (Ignition interpreter + TurboFan JIT, hidden classes, inline caching), call stack vs memory heap, browser Web APIs vs Node libuv, and mark-and-sweep garbage collection.',
    sections: [
      {
        heading: '1. V8 Engine Internals: Ignition, TurboFan & Hidden Classes',
        paragraphs: [
          'JavaScript is no longer a purely interpreted language. Modern engines like Google V8 (used in Chrome and Node.js) parse source code into an Abstract Syntax Tree (AST), then feed it to Ignition—a fast bytecode interpreter—so code starts executing immediately without waiting for full ahead-of-time compilation.',
          'As code runs, V8’s profiler identifies "hot" functions (called repeatedly with consistent types) and passes them to TurboFan, an optimizing JIT (Just-In-Time) compiler that emits fast machine code. To optimize property access on dynamic JS objects, V8 creates internal Hidden Classes (Shapes/Maps) and uses Inline Caching (IC). If you mutate an object’s shape later (e.g., adding properties in inconsistent orders or using `delete`), TurboFan de-optimizes back to Ignition.',
        ],
        bulletPoints: [
          'Hidden Classes: Always initialize object properties in the same order inside constructors.',
          'Avoid `delete obj.prop` on hot objects—it breaks hidden-class shapes; set `obj.prop = undefined` or use `Map`.',
          'Monomorphic vs Polymorphic: Functions called with a single consistent shape optimize best.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'V8 Hidden Class Optimization: Bad vs Good',
          code: `// ❌ Bad: Different property order creates different hidden classes + delete de-optimizes
function createBadUser(name, age, isAdmin) {
  const u = {};
  if (isAdmin) u.role = 'admin';
  u.name = name;
  u.age = age;
  delete u.age; // Transitions to slow dictionary mode!
  return u;
}

// ✅ Good: Consistent shape & property order for V8 Inline Caching
class User {
  constructor(name, age, role = 'member') {
    this.name = name;
    this.age = age;
    this.role = role;
  }
}`,
        },
      },
      {
        heading: '2. Call Stack, Memory Heap & The Runtime Environment',
        paragraphs: [
          'JavaScript itself has a single Call Stack (LIFO) for synchronous execution frames and a Memory Heap for dynamic object/closure allocations. Because there is only one Call Stack, JS executes one statement at a time—long-running synchronous loops block everything, including UI rendering.',
          'Crucially, `setTimeout`, `fetch`, `DOM` events, and `fs.readFile` are NOT part of the ECMAScript language! They are provided by the host Runtime Environment—Web APIs in the browser, or C++ bindings + `libuv` thread pool in Node.js. When async work finishes in the runtime, callbacks are queued and coordinated by the Event Loop.',
        ],
        callout: {
          title: '💡 Interview Tip',
          body: 'When asked "Is JavaScript single-threaded?", say: "The JS engine executes code on a single main thread (one Call Stack), while the host runtime (Browser Web APIs or Node libuv) handles I/O, timers, and network requests concurrently off the main thread."',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Call Stack Overflow vs Memory Heap Growth',
          code: `// 1. Call Stack Overflow (unbounded recursion exhausts ~10k stack frames)
function recurseForever(n = 0) {
  return recurseForever(n + 1); // RangeError: Maximum call stack size exceeded
}

// 2. Memory Heap Growth (retaining references prevents Garbage Collection)
const leakyCache = [];
function allocateBigChunk() {
  leakyCache.push(new Array(1_000_000).fill('leak')); // Retained in Heap!
}`,
        },
      },
      {
        heading: '3. Garbage Collection & Common Memory Leaks',
        paragraphs: [
          'V8 manages the Memory Heap automatically using generational Mark-and-Sweep garbage collection. Starting from GC roots (`window`/`globalThis`, active Call Stack variables), the collector marks all reachable objects and sweeps away unreachable ones. Most short-lived objects die young in the "New Space" (Scavenger), while survivors promote to "Old Space".',
          'Memory leaks happen when code accidentally keeps references alive to unused objects: forgotten `setInterval` timers, detached DOM nodes still referenced by JS arrays, accidental globals, or closures capturing large outer scopes.',
        ],
        bulletPoints: [
          'Always clear `setInterval` / `setTimeout` and `removeEventListener` on component unmount.',
          'Use `WeakMap` / `WeakSet` for object metadata caches so keys can be garbage-collected automatically.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Fixing a Detached DOM & Timer Memory Leak',
          code: `// ❌ Leak: interval + closure keeps heavyData & detachedEl alive forever
function startWidget() {
  const heavyData = new Array(500_000).fill('*');
  const el = document.getElementById('banner');
  setInterval(() => {
    if (el) el.dataset.len = heavyData.length;
  }, 1000);
}

// ✅ Fixed: return cleanup handle and release references
function startCleanWidget() {
  const heavyData = new Array(500_000).fill('*');
  const len = heavyData.length; // Only keep primitive, not the huge array
  const id = setInterval(() => {
    const el = document.getElementById('banner');
    if (!el) return clearInterval(id);
    el.dataset.len = len;
  }, 1000);
  return () => clearInterval(id);
}`,
        },
      },
    ],
    diagrams: [
      {
        title: 'JavaScript Runtime Architecture',
        type: 'architecture',
        caption: 'V8 executes synchronous frames on the Call Stack while the Runtime Environment manages async APIs, queues, and the Event Loop.',
        layers: [
          {
            layerName: 'JS Engine (V8)',
            items: [
              { id: 'js-cs', label: 'Call Stack', sublabel: 'Single-Threaded LIFO', variant: 'primary' },
              { id: 'js-hp', label: 'Memory Heap', sublabel: 'Objects + Mark & Sweep GC', variant: 'primary' },
            ],
          },
          {
            layerName: 'Host Runtime Environment',
            items: [
              { id: 'js-web', label: 'Web APIs / Node libuv', sublabel: 'DOM, fetch, setTimeout, I/O', variant: 'secondary' },
            ],
          },
          {
            layerName: 'Event Loop & Queues',
            items: [
              { id: 'js-micro', label: 'Microtask Queue', sublabel: 'Promises, queueMicrotask', variant: 'accent' },
              { id: 'js-macro', label: 'Macrotask Queue', sublabel: 'Timers, I/O, UI Events', variant: 'accent' },
              { id: 'js-el', label: 'Event Loop', sublabel: 'Drains Microtasks -> 1 Macrotask', variant: 'success' },
            ],
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'js1-q1',
        question: 'Which statement accurately describes `setTimeout` and `fetch` in JavaScript?',
        options: [
          'They are provided by the host runtime environment (Browser Web APIs / Node.js libuv), not by the core ECMAScript/V8 engine',
          'They are built directly into the V8 Call Stack as synchronous instructions',
          'They spawn a brand new V8 isolate thread for every callback',
          'They bypass the Event Loop completely',
        ],
        correctIndex: 0,
        explanation:
          'ECMAScript/V8 only provides the Call Stack, Heap, and language primitives. Host runtimes supply timers, DOM, and network APIs. They are async (not synchronous), do not spawn full V8 isolates per callback, and rely on the Event Loop.',
      },
      {
        id: 'js1-q2',
        question: 'Why does using `delete obj.prop` inside a hot loop hurt V8 performance?',
        options: [
          'It breaks the object’s Hidden Class (Shape), disabling Inline Caching and forcing slow dictionary-mode lookups',
          'It triggers an immediate full-page browser reload',
          'It deletes the entire prototype chain of Object',
          'It converts the object into a Promise',
        ],
        correctIndex: 0,
        explanation:
          'V8 optimizes property access via Hidden Classes; `delete` mutates the shape into dictionary mode. It does not reload the page, destroy Object.prototype, or create Promises.',
      },
      {
        id: 'js1-q3',
        question: 'How does Mark-and-Sweep garbage collection decide which objects to free from the Memory Heap?',
        options: [
          'It traverses from GC roots (global scope, active stack) to mark reachable objects, then sweeps unreachable ones',
          'It deletes every object older than 5 seconds regardless of references',
          'It only frees primitive numbers and keeps all objects forever',
          'It requires the developer to call `free(ptr)` manually',
        ],
        correctIndex: 0,
        explanation:
          'Mark-and-Sweep frees unreachable objects regardless of age. Age-based deletion would break long-lived state, JS is memory-managed (no manual `free`), and objects are freed when unreachable.',
      },
      {
        id: 'js1-q4',
        question: 'You notice a single-page app’s memory grows continuously when users open and close a modal. Which is the most likely culprit?',
        options: [
          'An uncleaned `setInterval` or window event listener holding a closure reference to the detached modal DOM node',
          'Using `const` instead of `var` for loop counters',
          'Calling `JSON.stringify` on a small object',
          'Having too many comments in source code',
        ],
        correctIndex: 0,
        explanation:
          'Forgotten listeners/timers retain references to detached DOM trees, preventing GC. `const` is block-scoped (safer), `JSON.stringify` allocates temporary strings that get GC’d, and comments are stripped.',
      },
    ],
  },

  // LESSON 2
  {
    title: 'Execution Context, Hoisting & Scope',
    duration: '55',
    description:
      'Master Creation vs Execution phases, precise hoisting rules for var/let/const/functions, the Temporal Dead Zone (TDZ), lexical scope chains, and variable shadowing.',
    sections: [
      {
        heading: '1. Execution Context: Creation Phase vs. Execution Phase',
        paragraphs: [
          'Every time JavaScript runs code—at script startup (Global Execution Context, GEC) or when a function is invoked (Function Execution Context, FEC)—it creates an Execution Context in two phases. During the Creation Phase, the engine allocates memory: `var` declarations are initialized to `undefined`, function declarations are stored with their full body, `let`/`const` are allocated in the Lexical Environment as `<uninitialized>` (entering the Temporal Dead Zone), and `this` + outer scope reference are bound.',
          'During the Execution Phase, code runs line by line: variables receive their assigned values and functions are invoked, pushing new FECs onto the Call Stack and popping them upon `return`.',
        ],
        callout: {
          title: '🎯 Classic Output Question',
          body: 'Are `let` and `const` hoisted? YES! They are hoisted to the top of their block during the Creation Phase, but remain in the Temporal Dead Zone (TDZ) until their declaration line—accessing them early throws `ReferenceError: Cannot access before initialization`, NOT `is not defined`.',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Hoisting & TDZ: Predict the Output',
          code: `console.log(a); // undefined (var hoisted & initialized to undefined)
// console.log(b); // ReferenceError: Cannot access 'b' before initialization (TDZ!)
// console.log(c); // ReferenceError: c is not defined (never declared)

var a = 10;
let b = 20;

sayHi(); // "Hi!" (Function Declaration is fully hoisted)
// sayBye(); // TypeError: sayBye is not a function (var sayBye is undefined!)

function sayHi() { console.log('Hi!'); }
var sayBye = function () { console.log('Bye!'); };`,
        },
      },
      {
        heading: '2. Lexical Scope Chain & Block vs. Function Scope',
        paragraphs: [
          'JavaScript uses Lexical (Static) Scoping: a function’s outer scope is determined by WHERE it was written in source code, NOT where it is called. When resolving a variable, the engine checks the local scope first, then walks outward along the Scope Chain until it reaches the Global Scope (throwing `ReferenceError` if not found).',
          '`var` is function-scoped (ignores `if`/`for` blocks) and attaches to `window`/`globalThis` when declared globally—polluting the global namespace. `let` and `const` are block-scoped (`{ ... }`) and do NOT attach to `globalThis`.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Lexical Scope vs Dynamic Call Site',
          code: `const x = 'global';

function outer() {
  const x = 'outer';
  return function inner() {
    console.log(x); // Looks up lexical parent (outer), NOT call site!
  };
}

function runner(fn) {
  const x = 'runner';
  fn();
}

const fn = outer();
runner(fn); // Prints: "outer" (NOT "runner"!)`,
        },
      },
      {
        heading: '3. Variable Shadowing & Illegal Shadowing',
        paragraphs: [
          'Shadowing occurs when an inner scope declares a variable with the same name as an outer scope. You can shadow an outer `var` with an inner `let`, or an outer `let` with an inner `let`. However, shadowing an outer `let` with an inner `var` inside the same function/block is Illegal Shadowing (`SyntaxError`), because `var` leaks out of the block to the function scope and collides with `let`.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Valid Shadowing vs Illegal Shadowing',
          code: `// ✅ Valid: inner let shadows outer var
var count = 1;
{
  let count = 2;
  console.log(count); // 2
}
console.log(count); // 1

// ❌ Illegal Shadowing: var tries to cross block boundary over let
let score = 100;
{
  // var score = 200; // SyntaxError: Identifier 'score' has already been declared
}`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Execution Context Call Stack Flow',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'GEC is pushed first; each function call pushes a new FEC and pops it on return.',
        nodes: [
          { id: 'ec1', label: '1. Push GEC', sublabel: 'Creation + Execution', variant: 'primary' },
          { id: 'ec2', label: '2. Call outer()', sublabel: 'Push outer FEC', variant: 'accent' },
          { id: 'ec3', label: '3. Call inner()', sublabel: 'Push inner FEC', variant: 'accent' },
          { id: 'ec4', label: '4. inner() returns', sublabel: 'Pop inner FEC', variant: 'success' },
          { id: 'ec5', label: '5. outer() returns', sublabel: 'Pop outer FEC -> Back to GEC', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js2-q1',
        question: 'What does `let x = 1; { console.log(x); let x = 2; }` output?',
        options: [
          'ReferenceError: Cannot access "x" before initialization',
          '1',
          'undefined',
          '2',
        ],
        correctIndex: 0,
        explanation:
          'The inner `let x` is hoisted to the top of the block, shadowing the outer `x`, and sits in the TDZ until `let x = 2` executes—causing a ReferenceError. It does not read outer `1`, `undefined` (that is `var`), or `2`.',
      },
      {
        id: 'js2-q2',
        question: 'What is the difference between a Function Declaration and a `var` Function Expression when called before their line of definition?',
        options: [
          'Function Declaration succeeds (body is hoisted); `var` Function Expression throws TypeError because the variable is `undefined`',
          'Both throw ReferenceError',
          'Both execute normally',
          'Function Declaration throws SyntaxError',
        ],
        correctIndex: 0,
        explanation:
          'Function declarations are hoisted with their full definition. A `var fn = () => {}` only hoists `var fn = undefined`, so calling `fn()` throws `TypeError: fn is not a function`.',
      },
      {
        id: 'js2-q3',
        question: 'Why does `let a = 10; { var a = 20; }` throw a SyntaxError?',
        options: [
          'Illegal shadowing: `var` is function/global-scoped and tries to redeclare `a` across the block boundary where `let a` already exists',
          '`var` cannot hold numbers greater than 10',
          '`let` variables are read-only constants',
          'Blocks `{}` are invalid syntax in JavaScript',
        ],
        correctIndex: 0,
        explanation:
          '`var` ignores block scope and hoists to the enclosing function/global scope, colliding with `let a`. `var` can hold any number, `let` is mutable, and blocks are valid.',
      },
      {
        id: 'js2-q4',
        question: 'In `const a = 1; function f() { console.log(a); } function g() { const a = 2; f(); } g();`, what is logged?',
        options: ['1 (lexical scope)', '2 (dynamic scope)', 'undefined', 'ReferenceError'],
        correctIndex: 0,
        explanation:
          'JavaScript is lexically scoped: `f` was defined in the global scope where `a` is `1`, not inside `g`. Dynamic scoping (unused in JS) would print `2`.',
      },
    ],
  },

  // LESSON 3
  {
    title: 'Closures — The #1 Interview Topic',
    duration: '65',
    description:
      'Master closures: how inner functions retain live references to outer lexical scopes, fixing the classic var-in-loop bug, data privacy, currying, once(), memoization, and memory leaks.',
    sections: [
      {
        heading: '1. What a Closure Actually Is (References, Not Copies)',
        paragraphs: [
          'A closure is formed whenever a function is bundled together with references to its surrounding lexical environment. Even after the outer function finishes executing and its Execution Context pops off the Call Stack, its Lexical Environment stays alive in the Memory Heap as long as the inner function holds a reference to it.',
          'Crucial detail: closures capture LIVE variable references (bindings), NOT snapshots of values! If the outer variable mutates later, the inner function sees the updated value.',
        ],
        callout: {
          title: '🎯 Classic Output Question',
          body: 'Why does `for (var i = 0; i < 3; i++) setTimeout(() => console.log(i), 0)` print `3, 3, 3`? Because `var` creates ONE shared function-scoped `i`. By the time the `setTimeout` callbacks run after the loop finishes, `i` has mutated to `3`.',
        },
        codeBlock: {
          language: 'javascript',
          title: 'The Classic Loop Bug + All 3 Interview Fixes',
          code: `// ❌ Broken: prints 3, 3, 3 (all 3 closures share one var i)
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log('broken:', i), 10);
}

// ✅ Fix 1 (Best): use let (creates a fresh block-scoped binding per iteration)
for (let j = 0; j < 3; j++) {
  setTimeout(() => console.log('let:', j), 10); // 0, 1, 2
}

// ✅ Fix 2: IIFE captures each iteration's value as a parameter
for (var k = 0; k < 3; k++) {
  ((val) => setTimeout(() => console.log('IIFE:', val), 10))(k); // 0, 1, 2
}

// ✅ Fix 3: Function.prototype.bind passes k as a bound argument
for (var m = 0; m < 3; m++) {
  setTimeout(console.log.bind(null, 'bind:', m), 10); // 0, 1, 2
}`,
        },
      },
      {
        heading: '2. Real-World Closure Patterns: Privacy, once(), Memoize',
        paragraphs: [
          'Before ES6 private fields (`#count`), closures were the primary way to encapsulate private state in JavaScript (Module Pattern). Factories like `createCounter()`, `once(fn)` (ensuring initialization runs only once), and `memoize(fn)` (caching expensive pure function results) all rely on closures retaining state across calls.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Production Closure Patterns: Private Counter, once(), Memoize',
          code: `// 1. Data Privacy / Counter Factory
function createCounter(initial = 0) {
  let count = initial; // Private — unreachable directly from outside
  return {
    inc: () => ++count,
    dec: () => --count,
    value: () => count,
  };
}

// 2. once(fn) — executes fn at most once, returns cached result thereafter
function once(fn) {
  let called = false;
  let result;
  return function (...args) {
    if (!called) {
      called = true;
      result = fn.apply(this, args);
    }
    return result;
  };
}

// 3. Simple Memoize
function memoize(fn) {
  const cache = new Map();
  return function (...args) {
    const key = JSON.stringify(args);
    if (cache.has(key)) return cache.get(key);
    const res = fn.apply(this, args);
    cache.set(key, res);
    return res;
  };
}`,
        },
      },
      {
        heading: '3. Memory Implications & Follow-Up Traps',
        paragraphs: [
          'Because closures keep their outer lexical environment alive in the Heap, a long-lived closure (like a global event listener or cache) can unintentionally retain large objects that were declared in the same outer scope—even if the closure only uses one tiny variable (though modern V8 optimizes away completely unreferenced variables, shared scopes between sibling closures can still retain them).',
          'Follow-up interviewers love: "What if `outer` returns two functions sharing a scope, where one is kept alive and the other holds a huge buffer?" Nullify unused large references (`bigBuffer = null`) when done.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Closure Retaining Outer Lexical Scope',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Even after outer() pops from the Call Stack, inner() retains a live Heap reference to outer’s scope.',
        nodes: [
          { id: 'cl1', label: '1. outer() runs', sublabel: 'Creates count = 0', variant: 'primary' },
          { id: 'cl2', label: '2. outer() returns fn', sublabel: 'outer FEC popped from Stack', variant: 'secondary' },
          { id: 'cl3', label: '3. [[Environment]] Link', sublabel: 'Heap retains { count: 0 }', variant: 'warning' },
          { id: 'cl4', label: '4. Call fn() later', sublabel: 'Reads & mutates count -> 1', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js3-q1',
        question: 'What does `function make() { let n = 0; return () => ++n; } const a = make(); const b = make(); console.log(a(), a(), b());` print?',
        options: ['1 2 1', '1 2 3', '1 1 1', '0 1 0'],
        correctIndex: 0,
        explanation:
          'Each call to `make()` creates a brand-new lexical environment with its own `n = 0`. `a()` increments its own `n` to 1 then 2, while `b()` increments its independent `n` to 1.',
      },
      {
        id: 'js3-q2',
        question: 'Why does `for (let i = 0; i < 3; i++) setTimeout(() => console.log(i), 0)` print `0, 1, 2` while `var` prints `3, 3, 3`?',
        options: [
          '`let` creates a fresh block-scoped binding for each loop iteration, whereas `var` shares one function-scoped binding mutated to 3',
          '`let` executes `setTimeout` synchronously',
          '`var` is garbage-collected before the loop ends',
          '`let` copies values into `localStorage`',
        ],
        correctIndex: 0,
        explanation:
          'Each iteration with `let` binds a distinct `i` in the per-iteration lexical environment. `setTimeout` is still async with `let`, `var` is not GC’d early, and `localStorage` is unrelated.',
      },
      {
        id: 'js3-q3',
        question: 'Do JavaScript closures capture a snapshot of outer variable values at creation time, or a live reference?',
        options: [
          'A live reference to the variable binding—subsequent mutations are visible to the closure',
          'An immutable deep-cloned snapshot of the value',
          'Only primitive numbers are live; objects are copied',
          'Closures cannot read variables after the outer function returns',
        ],
        correctIndex: 0,
        explanation:
          'Closures hold live references (`[[Environment]]`) to the outer lexical environment, which is why mutating `i` in a `var` loop affects all callbacks.',
      },
      {
        id: 'js3-q4',
        question: 'When can a closure cause a memory leak?',
        options: [
          'When a long-lived closure (e.g., global listener/timer) retains references to large outer-scope objects that are no longer needed',
          'Whenever a function returns another function, regardless of size',
          'Only when using `let` inside a `for` loop',
          'Closures never use heap memory',
        ],
        correctIndex: 0,
        explanation:
          'Long-lived closures prevent GC of retained outer-scope objects. Short-lived closures are GC’d normally, `let` loops do not leak by themselves, and closures do live on the heap.',
      },
      {
        id: 'js3-q5',
        question: 'In `once(fn)`, what must happen if `fn` is called a second time with different arguments?',
        options: [
          'It skips invoking `fn` and returns the cached result from the first invocation',
          'It throws a TypeError',
          'It re-runs `fn` with the new arguments',
          'It returns `undefined` always',
        ],
        correctIndex: 0,
        explanation:
          '`once(fn)` invokes `fn` only on the first call, caches `result` in its closure, and returns that cached `result` on all subsequent calls.',
      },
    ],
  },

  // LESSON 4
  {
    title: '`this`, call, apply & bind — The Most Confused Topic',
    duration: '60',
    description:
      'Master the 4 `this` binding rules in priority order, arrow functions’ lexical `this`, context loss traps, `new` operator internals, and manual implementations of call/apply/bind.',
    sections: [
      {
        heading: '1. The 4 `this` Binding Rules (In Strict Priority Order)',
        paragraphs: [
          'Unlike lexical variables, `this` in a regular function is determined dynamically by HOW the function is called (the call site). Memorize the 4 rules from highest to lowest priority: (1) `new` binding: `new Fn()` creates a fresh object and binds `this` to it; (2) Explicit binding: `fn.call(ctx, a, b)`, `fn.apply(ctx, [a, b])`, or `fn.bind(ctx)` forces `this` to `ctx`; (3) Implicit binding: `obj.fn()` binds `this` to `obj` (the object left of the dot); (4) Default binding: bare `fn()` binds `this` to `undefined` in strict mode (or `window`/`globalThis` in sloppy mode).',
        ],
        callout: {
          title: '⚠️ Common Mistake',
          body: 'Context loss! Passing `setTimeout(user.greet, 100)` or `const fn = user.greet; fn()` detaches the method from `user`, falling back to Default Binding (`this === undefined`). Fix with `user.greet.bind(user)` or `() => user.greet()`.',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Context Loss & Arrow Function Lexical `this`',
          code: `const user = {
  name: 'Aarav',
  greet() {
    console.log('Hello,', this?.name);
  },
  greetDelayed() {
    // ❌ Regular fn loses 'this' inside setTimeout
    setTimeout(function () { console.log('regular:', this?.name); }, 10); // undefined

    // ✅ Arrow fn inherits 'this' lexically from greetDelayed()
    setTimeout(() => { console.log('arrow:', this?.name); }, 10); // "Aarav"
  },
};

const detached = user.greet;
detached(); // Hello, undefined (Default binding!)
user.greet(); // Hello, Aarav (Implicit binding)`,
        },
      },
      {
        heading: '2. Arrow Functions & The `new` Operator Step-by-Step',
        paragraphs: [
          'Arrow functions (`=>`) do NOT have their own `this`, `arguments`, or `prototype`—they cannot be called with `new`, and `.call()`/`.bind()` cannot override their `this`. Instead, they capture `this` lexically from the enclosing non-arrow scope at definition time.',
          'When you invoke `new Person("Maya")`, JS does 4 things: (1) Creates a brand-new empty object `{}`; (2) Links its `[[Prototype]]` to `Person.prototype`; (3) Calls `Person` with `this` bound to that new object; (4) Returns `this` automatically (unless `Person` explicitly returns a non-null object).',
        ],
      },
      {
        heading: '3. Manual Implementations: myCall, myApply & myBind',
        paragraphs: [
          'Implementing `call`, `apply`, and `bind` from scratch is one of the highest-frequency JS interview coding prompts. The core trick for `call`/`apply` is temporarily attaching the function as a unique `Symbol()` property on the target `context` object so Implicit Binding sets `this = context`, then deleting the Symbol.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Production-Quality Polyfills: myCall, myApply, myBind',
          code: `Function.prototype.myCall = function (context, ...args) {
  const ctx = context == null ? globalThis : Object(context);
  const fnKey = Symbol('fn');
  ctx[fnKey] = this;
  const result = ctx[fnKey](...args);
  delete ctx[fnKey];
  return result;
};

Function.prototype.myApply = function (context, args = []) {
  return this.myCall(context, ...(Array.isArray(args) ? args : []));
};

Function.prototype.myBind = function (context, ...boundArgs) {
  const targetFn = this;
  return function boundFn(...callArgs) {
    // Support 'new boundFn()' where 'new' overrides bound context!
    const isNew = this instanceof boundFn;
    return targetFn.apply(isNew ? this : context, [...boundArgs, ...callArgs]);
  };
};`,
        },
      },
    ],
    diagrams: [
      {
        title: '`this` Binding Decision Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Follow this exact priority order to determine `this` for any function invocation.',
        nodes: [
          { id: 'th1', label: '1. Arrow Function?', sublabel: 'Yes -> Lexical outer this', variant: 'warning' },
          { id: 'th2', label: '2. Called with `new`?', sublabel: 'Yes -> Fresh new object', variant: 'primary' },
          { id: 'th3', label: '3. call/apply/bind?', sublabel: 'Yes -> Explicit context', variant: 'accent' },
          { id: 'th4', label: '4. obj.method()?', sublabel: 'Yes -> obj (left of dot)', variant: 'success' },
          { id: 'th5', label: '5. Bare fn()', sublabel: 'undefined (strict) / global', variant: 'secondary' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js4-q1',
        question: 'What does `const obj = { a: 1, fn: () => console.log(this.a) }; obj.fn();` log in strict mode (browser module)?',
        options: [
          'TypeError (cannot read property "a" of undefined) or `undefined` if outer `this` lacks `a`',
          '1',
          'SyntaxError',
          'NaN',
        ],
        correctIndex: 0,
        explanation:
          'Arrow functions ignore object-method implicit binding (`obj.fn()`) and inherit `this` from the enclosing module/global scope (which is `undefined` in ESM/strict mode), NOT `obj`.',
      },
      {
        id: 'js4-q2',
        question: 'If a function is bound with `const bound = fn.bind(objA)` and then called with `new bound()`, what is `this` inside `fn`?',
        options: [
          'The newly created instance from `new` (`new` binding beats explicit `bind`)',
          '`objA`',
          '`globalThis`',
          '`null`',
        ],
        correctIndex: 0,
        explanation:
          '`new` binding has higher priority than explicit `bind`, so `new bound()` creates a fresh object linked to `fn.prototype` instead of using `objA`.',
      },
      {
        id: 'js4-q3',
        question: 'What happens if `fn.call(null)` is invoked in strict mode?',
        options: [
          '`this` inside `fn` is `null`',
          '`this` becomes `window`',
          'It throws a SyntaxError',
          '`this` becomes `{}` automatically',
        ],
        correctIndex: 0,
        explanation:
          'In strict mode, `null` and `undefined` passed to `call`/`apply`/`bind` are NOT coerced to `globalThis`; `this` stays `null`.',
      },
      {
        id: 'js4-q4',
        question: 'Why does `setTimeout(user.greet, 100)` fail to print `user.name`?',
        options: [
          'Passing `user.greet` passes only the function reference without `user`, so `setTimeout` invokes it with Default Binding (`this !== user`)',
          '`setTimeout` only accepts arrow functions',
          'Methods cannot be passed as arguments in JS',
          '`setTimeout` deletes properties on `user`',
        ],
        correctIndex: 0,
        explanation:
          'Detaching a method loses the implicit `obj.` call site. `setTimeout` accepts regular functions and does not mutate `user`.',
      },
      {
        id: 'js4-q5',
        question: 'What is the main difference between `fn.call(ctx, 1, 2)` and `fn.apply(ctx, [1, 2])`?',
        options: [
          '`call` accepts comma-separated arguments, while `apply` accepts an array/array-like list of arguments; both invoke immediately',
          '`call` returns a new function while `apply` invokes immediately',
          '`apply` only works on arrow functions',
          '`call` is asynchronous',
        ],
        correctIndex: 0,
        explanation:
          'Both `call` and `apply` invoke immediately with `this = ctx`; only argument passing differs (`bind` is the one that returns a new function).',
      },
    ],
  },
];
