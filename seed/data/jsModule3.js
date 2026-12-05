/**
 * JavaScript Mastery - Module 3: Language Deep Mastery (Lessons 8 - 12)
 */
module.exports = [
  // LESSON 8
  {
    title: 'Prototypes & Prototypal Inheritance',
    duration: '60',
    description:
      'Clear up `__proto__` vs `.prototype` forever, master prototype chain lookups, ES6 class sugar vs constructor functions, Object.create(null), instanceof, and method borrowing.',
    sections: [
      {
        heading: '1. `__proto__` vs `.prototype` — Cleared Up Once and for All',
        paragraphs: [
          'Every JavaScript object has an internal `[[Prototype]]` link (exposed via `Object.getPrototypeOf(obj)` or legacy `obj.__proto__`) pointing to the object it inherits properties from. By contrast, `.prototype` is a property that exists ONLY on Constructor Functions / Classes—it is the blueprint object that becomes the `[[Prototype]]` of instances created with `new Fn()`.',
          'When you access `dog.speak()`, JS checks `dog`’s own properties first; if missing, it walks up `dog.[[Prototype]]` (`Dog.prototype`), then `Animal.prototype`, then `Object.prototype`, until it hits `null` and returns `undefined`.',
        ],
        callout: {
          title: '🎯 Classic Output Question',
          body: '`dog.__proto__ === Dog.prototype` is `true`, and `Dog.prototype.__proto__ === Object.prototype` is `true`, while `Object.prototype.__proto__ === null`!',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Inheritance with Prototypes vs ES6 Classes (Identical Mechanics)',
          code: `// 1. Pre-ES6 Constructor + Prototype Inheritance
function Animal(name) {
  this.name = name;
}
Animal.prototype.speak = function () {
  return \`\${this.name} makes a sound\`;
};

function Dog(name, breed) {
  Animal.call(this, name);
  this.breed = breed;
}
Dog.prototype = Object.create(Animal.prototype);
Dog.prototype.constructor = Dog;
Dog.prototype.bark = function () { return \`\${this.name} barks!\`; };

// 2. ES6 Class Sugar (same prototype chain under the hood)
class AnimalClass {
  constructor(name) { this.name = name; }
  speak() { return \`\${this.name} makes a sound\`; }
}
class DogClass extends AnimalClass {
  constructor(name, breed) { super(name); this.breed = breed; }
  bark() { return \`\${this.name} barks!\`; }
}`,
        },
      },
      {
        heading: '2. Object.create(null), `instanceof`, `hasOwnProperty` & Method Borrowing',
        paragraphs: [
          '`Object.create(null)` creates a pure dictionary object with NO prototype (`Object.getPrototypeOf(dict) === null`), avoiding collisions with `toString` or `__proto__` keys. To check own vs inherited properties safely, use `Object.hasOwn(obj, key)` (or `Object.prototype.hasOwnProperty.call(obj, key)`).',
          '`a instanceof B` walks `a`’s prototype chain checking if `B.prototype` appears anywhere along it. Method borrowing (`Array.prototype.slice.call(arguments)` or `Array.from(arguments)`) lets array-like objects reuse Array methods.',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Custom `instanceof` & Safe Own-Property Check',
          code: `function myInstanceOf(obj, Constructor) {
  if (obj == null || (typeof obj !== 'object' && typeof obj !== 'function')) return false;
  let proto = Object.getPrototypeOf(obj);
  while (proto !== null) {
    if (proto === Constructor.prototype) return true;
    proto = Object.getPrototypeOf(proto);
  }
  return false;
}

const dict = Object.create(null);
dict.key = 'value';
// dict.hasOwnProperty('key'); // TypeError! dict has no Object.prototype
console.log(Object.hasOwn(dict, 'key')); // true (Safe!)`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Prototype Chain Architecture',
        type: 'architecture',
        caption: 'Property lookups walk up [[Prototype]] links until found or reaching null.',
        layers: [
          {
            layerName: 'Instance',
            items: [{ id: 'pt-inst', label: 'const rex = new Dog("Rex")', sublabel: 'Own props: { name, breed }', variant: 'primary' }],
          },
          {
            layerName: 'Constructor Prototypes',
            items: [
              { id: 'pt-dog', label: 'Dog.prototype', sublabel: 'bark()', variant: 'accent' },
              { id: 'pt-ani', label: 'Animal.prototype', sublabel: 'speak()', variant: 'accent' },
            ],
          },
          {
            layerName: 'Root Prototype & End',
            items: [
              { id: 'pt-obj', label: 'Object.prototype', sublabel: 'toString(), valueOf()', variant: 'success' },
              { id: 'pt-null', label: 'null', sublabel: 'End of Chain', variant: 'secondary' },
            ],
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'js8-q1',
        question: 'What is the difference between `Dog.prototype` and `rex.__proto__` when `const rex = new Dog()`?',
        options: [
          '`Dog.prototype` is the object on the constructor used as the blueprint; `rex.__proto__` is the instance’s actual `[[Prototype]]` reference pointing to `Dog.prototype`',
          'They are completely unrelated objects',
          '`rex.__proto__` is always `null`',
          '`Dog.prototype` only exists on arrow functions',
        ],
        correctIndex: 0,
        explanation:
          '`new Dog()` sets `Object.getPrototypeOf(rex) === Dog.prototype`. Arrow functions have no `.prototype`.',
      },
      {
        id: 'js8-q2',
        question: 'Why does `const m = Object.create(null); m.hasOwnProperty("a")` throw a TypeError?',
        options: [
          '`Object.create(null)` has no prototype chain, so it does not inherit `hasOwnProperty` from `Object.prototype`',
          '`Object.create(null)` creates a frozen primitive',
          '`hasOwnProperty` only works on Arrays',
          'Strict mode bans `hasOwnProperty`',
        ],
        correctIndex: 0,
        explanation:
          'Without `Object.prototype`, `m` lacks `hasOwnProperty` and `toString`—use `Object.hasOwn(m, "a")` instead.',
      },
      {
        id: 'js8-q3',
        question: 'Under the hood, what is an ES6 `class` in JavaScript?',
        options: [
          'Syntactic sugar over constructor functions and prototypal inheritance (with stricter rules like requiring `new`)',
          'A completely separate classical memory model unrelated to prototypes',
          'A compile-time macro removed before runtime',
          'An alias for `Map`',
        ],
        correctIndex: 0,
        explanation:
          'ES6 classes still build prototype chains (`typeof MyClass === "function"`), while enforcing `new` and cleaner `extends`/`super` syntax.',
      },
      {
        id: 'js8-q4',
        question: 'If `Animal.prototype.legs = 4` and `rex.legs = 3` (on the instance), what does `rex.legs` return and what happens to `Animal.prototype.legs`?',
        options: [
          '`rex.legs` returns `3` (property shadowing on instance), and `Animal.prototype.legs` stays `4`',
          '`Animal.prototype.legs` also mutates to `3`',
          'JavaScript throws a shadowing SyntaxError',
          '`rex.legs` returns `4`',
        ],
        correctIndex: 0,
        explanation:
          'Assigning `rex.legs = 3` creates an own property on `rex` that shadows the prototype property without mutating `Animal.prototype`.',
      },
    ],
  },

  // LESSON 9
  {
    title: 'Objects, Map/Set & Shallow vs Deep Copy',
    duration: '60',
    description:
      'Compare Object vs Map and Set vs WeakMap/WeakSet, master `Object.freeze` vs `seal`, reference semantics, and implement a circular-safe `deepClone`.',
    sections: [
      {
        heading: '1. Object Essentials & Object vs. Map / WeakMap',
        paragraphs: [
          'Objects are great for static structured records, while `Map` excels for dynamic key-value dictionaries: `Map` accepts ANY key type (objects, functions, numbers), preserves insertion order reliably, exposes `.size` in O(1), and has better performance for frequent additions/deletions.',
          '`WeakMap` and `WeakSet` hold WEAK references to object keys—if no other reference to the key exists, Garbage Collection reclaims it automatically (preventing cache memory leaks!). Note: `Object.freeze(obj)` makes top-level properties immutable (shallow!), whereas `Object.seal(obj)` prevents adding/deleting properties but allows modifying existing ones.',
        ],
        callout: {
          title: '⚠️ Common Mistake',
          body: 'Using `JSON.parse(JSON.stringify(obj))` as a general deep clone! It silently drops `undefined` and functions, converts `Date` into ISO strings, turns `NaN`/`Infinity` into `null`, and CRASHES on circular references.',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Shallow Copy Pitfall vs `structuredClone` & Custom `deepClone`',
          code: `const original = { name: 'JS', meta: { level: 1 }, date: new Date() };
original.self = original; // Circular reference!

// ❌ Shallow copy: nested 'meta' is STILL shared by reference!
const shallow = { ...original };
shallow.meta.level = 99;
console.log(original.meta.level); // 99 (Mutated original!)

// ✅ Built-in modern deep clone (handles Dates, Maps, Sets, circular refs — not functions)
const modernClone = structuredClone(original);

// ✅ Custom recursive deepClone handling nested objects, arrays, Dates & circular refs
function deepClone(value, seen = new WeakMap()) {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return new Date(value.getTime());
  if (seen.has(value)) return seen.get(value);

  const clone = Array.isArray(value) ? [] : {};
  seen.set(value, clone);
  for (const key of Reflect.ownKeys(value)) {
    clone[key] = deepClone(value[key], seen);
  }
  return clone;
}`,
        },
      },
      {
        heading: '2. Reference vs. Value Semantics',
        paragraphs: [
          'Primitives (`string`, `number`, `boolean`, `null`, `undefined`, `symbol`, `bigint`) are copied by value. Objects, Arrays, and Functions are copied by reference—two variables pointing to the same object mutate the same Heap memory.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Shallow Copy vs Deep Copy Memory Architecture',
        type: 'architecture',
        caption: 'Shallow copy duplicates only top-level references; deep copy allocates an independent Heap subtree.',
        layers: [
          {
            layerName: 'Shallow Copy ({ ...obj })',
            items: [
              { id: 'sh-o', label: 'original.meta', sublabel: 'Points to Heap #A', variant: 'warning' },
              { id: 'sh-c', label: 'shallow.meta', sublabel: 'ALSO points to Heap #A (Shared!)', variant: 'warning' },
            ],
          },
          {
            layerName: 'Deep Copy (deepClone / structuredClone)',
            items: [
              { id: 'dp-o', label: 'original.meta', sublabel: 'Points to Heap #A', variant: 'success' },
              { id: 'dp-c', label: 'deep.meta', sublabel: 'Points to Heap #B (Isolated)', variant: 'success' },
            ],
          },
        ],
      },
    ],
    quiz: [
      {
        id: 'js9-q1',
        question: 'Why does `JSON.parse(JSON.stringify(obj))` fail as a universal deep-clone utility?',
        options: [
          'It drops `undefined` and functions, stringifies `Date` objects, turns `NaN` into `null`, and throws on circular references',
          'It only works on arrays, not objects',
          'It mutates the original object in place',
          'It performs a shallow copy only',
        ],
        correctIndex: 0,
        explanation:
          'JSON serialization is lossy for JS-specific types (`Date`, `Map`, `Set`, `undefined`, functions) and fails on cycles.',
      },
      {
        id: 'js9-q2',
        question: 'When should you prefer `WeakMap` over `Map` for caching metadata about DOM nodes or user objects?',
        options: [
          'When you want cached entries to be automatically garbage-collected as soon as the key object is no longer referenced elsewhere',
          'When you need to iterate over all keys with `.forEach()`',
          'When keys are primitive strings like `"user_123"`',
          'When you need `.size` in O(1)',
        ],
        correctIndex: 0,
        explanation:
          '`WeakMap` holds weak references to object keys so entries do not leak memory. It is non-iterable, has no `.size`, and does not accept primitive keys.',
      },
      {
        id: 'js9-q3',
        question: 'What happens if you run `const u = Object.freeze({ nested: { a: 1 } }); u.nested.a = 2;`?',
        options: [
          '`u.nested.a` becomes `2` because `Object.freeze` is shallow (only top-level properties are frozen)',
          'It throws a TypeError in strict mode',
          '`u.nested.a` remains `1`',
          '`u` is deleted from memory',
        ],
        correctIndex: 0,
        explanation:
          '`Object.freeze` only freezes direct properties of `u`; nested objects remain mutable unless recursively frozen.',
      },
      {
        id: 'js9-q4',
        question: 'Which advantage does `Map` have over a plain `{}` object?',
        options: [
          'Supports any key type (objects/functions), O(1) `.size`, guaranteed insertion order, and no prototype key collisions',
          'Can be serialized directly with `JSON.stringify(map)` out of the box',
          'Works without Heap allocation',
          'Automatically deep-clones all values',
        ],
        correctIndex: 0,
        explanation:
          '`Map` solves prototype pollution, key-type limits, and `.size` tracking (`JSON.stringify` outputs `{}` for `Map` unless converted).',
      },
    ],
  },

  // LESSON 10
  {
    title: 'Array Methods & Functional Patterns',
    duration: '50',
    description:
      'Master map, filter, reduce (implement map/filter using reduce), mutation hazards (sort/splice/reverse vs toSorted/slice), and the classic numeric sort() gotcha.',
    sections: [
      {
        heading: '1. `map`, `filter`, `reduce` & Immutability Discipline',
        paragraphs: [
          '`map` transforms 1-to-1 (returns new array of same length), `filter` keeps elements matching a predicate, and `reduce` folds an array into any shape (sum, object lookup, grouped map, or even implementing `map` and `filter`!).',
          'Watch out for mutating methods (`push`, `pop`, `splice`, `sort`, `reverse`): calling `arr.sort()` mutates `arr` in place—dangerous in React state! Use `[...arr].sort()`, `arr.slice()`, or modern non-mutating `arr.toSorted()` / `arr.toReversed()` / `arr.toSpliced()`.',
        ],
        callout: {
          title: '🎯 Classic Output Question',
          body: 'What does `[10, 1, 3, 20].sort()` return? `[1, 10, 20, 3]`! Without a comparator `(a, b) => a - b`, `.sort()` converts elements to UTF-16 STRINGS and sorts lexicographically!',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Data Pipeline + Implementing map & filter with reduce',
          code: `const users = [
  { id: 1, name: 'Asha', role: 'eng', active: true },
  { id: 2, name: 'Raj', role: 'pm', active: false },
  { id: 3, name: 'Nina', role: 'eng', active: true },
];

// 1. Clean immutable pipeline: active users grouped by role
const activeByRole = users
  .filter((u) => u.active)
  .reduce((acc, u) => {
    (acc[u.role] ??= []).push(u.name);
    return acc;
  }, {}); // { eng: ['Asha', 'Nina'] }

// 2. Numeric sort (non-mutating)
const nums = [10, 1, 3, 20];
const sorted = [...nums].sort((a, b) => a - b); // [1, 3, 10, 20]

// 3. Implement map & filter using reduce
const mapWithReduce = (arr, fn) => arr.reduce((acc, x, i) => (acc.push(fn(x, i, arr)), acc), []);
const filterWithReduce = (arr, pred) => arr.reduce((acc, x, i) => (pred(x, i, arr) && acc.push(x), acc), []);`,
        },
      },
      {
        heading: '2. Choosing the Right Search & Flattening Method',
        paragraphs: [
          'Use `some()` to check if at least one item matches (short-circuits on first `true`), `every()` to check all items (short-circuits on first `false`), `find()` / `findIndex()` for the first matching item, `includes()` for primitive membership, and `flatMap()` to map and flatten 1 level in a single pass.',
        ],
      },
    ],
    diagrams: [
      {
        title: 'Array Method Selection Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Pick the cleanest declarative array method for your transformation goal.',
        nodes: [
          { id: 'am1', label: '1:1 Transform?', sublabel: 'Use .map()', variant: 'primary' },
          { id: 'am2', label: 'Subset Items?', sublabel: 'Use .filter()', variant: 'accent' },
          { id: 'am3', label: 'Single Value / Group?', sublabel: 'Use .reduce()', variant: 'success' },
          { id: 'am4', label: 'First Match / Bool?', sublabel: '.find() / .some() / .every()', variant: 'secondary' },
          { id: 'am5', label: 'Sorting?', sublabel: 'toSorted((a,b) => a - b)', variant: 'warning' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js10-q1',
        question: 'What does `[10, 2, 1, 20].sort()` return?',
        options: ['`[1, 10, 2, 20]` (string lexicographical sort)', '`[1, 2, 10, 20]`', '`[20, 10, 2, 1]`', 'TypeError'],
        correctIndex: 0,
        explanation:
          'Default `Array.prototype.sort()` coerces elements to strings (`"1" < "10" < "2" < "20"`). Always pass `(a, b) => a - b` for numbers.',
      },
      {
        id: 'js10-q2',
        question: 'Which array method mutates the original array in place?',
        options: ['`arr.splice(1, 2)`', '`arr.slice(1, 2)`', '`arr.filter(...)`', '`arr.map(...)`'],
        correctIndex: 0,
        explanation:
          '`splice` (as well as `sort` and `reverse`) mutates the original array. `slice`, `filter`, and `map` return new arrays.',
      },
      {
        id: 'js10-q3',
        question: 'You want to check if ANY user in a 10,000-element array is an admin and stop scanning immediately once found. Which method is best?',
        options: ['`users.some(u => u.isAdmin)`', '`users.filter(u => u.isAdmin).length > 0`', '`users.map(u => u.isAdmin)`', '`users.reduce(...)`'],
        correctIndex: 0,
        explanation:
          '`.some()` short-circuits on the first truthy match (O(1) best case), whereas `filter` and `map` always scan all 10,000 elements.',
      },
      {
        id: 'js10-q4',
        question: 'What happens if you call `[1, 2, 3].reduce((acc, n) => acc + n)` WITHOUT an initialValue on an empty array `[]`?',
        options: [
          'Throws `TypeError: Reduce of empty array with no initial value`',
          'Returns `0`',
          'Returns `undefined`',
          'Returns `[]`',
        ],
        correctIndex: 0,
        explanation:
          'Without an initial value, `reduce` uses index 0 as the initial accumulator—which fails with a TypeError on empty arrays. Always pass an initialValue.',
      },
    ],
  },

  // LESSON 11
  {
    title: 'Functions Masterclass — Currying, Debounce, Throttle, Memoize',
    duration: '65',
    description:
      'Build production-ready functional utilities asked in every frontend/full-stack interview: infinite currying, debounce vs throttle, memoization, once(), and pipe()/compose().',
    sections: [
      {
        heading: '1. Currying & Infinite Currying',
        paragraphs: [
          'Currying transforms `f(a, b, c)` into `f(a)(b)(c)`—enabling partial application and reusable config-first functions (e.g., `const logError = logger("ERROR")`). Infinite currying `sum(1)(2)(3)()` returns a function until called with no arguments (or coerced via `valueOf`).',
        ],
        codeBlock: {
          language: 'javascript',
          title: 'Infinite Currying + pipe() & compose()',
          code: `// Infinite currying: sum(1)(2)(3)() -> 6
function sum(a) {
  return function (b) {
    if (b === undefined) return a;
    return sum(a + b);
  };
}
console.log(sum(1)(2)(3)(4)()); // 10

// pipe (left-to-right) & compose (right-to-left)
const pipe = (...fns) => (x) => fns.reduce((v, fn) => fn(v), x);
const compose = (...fns) => (x) => fns.reduceRight((v, fn) => fn(v), x);`,
        },
      },
      {
        heading: '2. Debounce vs. Throttle (And Production Implementations)',
        paragraphs: [
          'Debounce delays execution until `wait` ms have elapsed SINCE THE LAST call—ideal for search-box autocomplete or window resize. Every new keystroke resets the timer.',
          'Throttle guarantees execution AT MOST ONCE every `limit` ms—ideal for scroll listeners, button spam protection, or mousemove tracking.',
        ],
        callout: {
          title: '💡 Interview Tip',
          body: 'In your debounce/throttle implementation, always preserve `this` and `...args` via `fn.apply(this, args)`—using an arrow function inside `setTimeout` makes preserving the outer `this` clean and automatic!',
        },
        codeBlock: {
          language: 'javascript',
          title: 'Production Debounce & Throttle Utilities',
          code: `function debounce(fn, delay = 300) {
  let timerId;
  return function (...args) {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn.apply(this, args), delay);
  };
}

function throttle(fn, limit = 200) {
  let inThrottle = false;
  return function (...args) {
    if (inThrottle) return;
    fn.apply(this, args);
    inThrottle = true;
    setTimeout(() => { inThrottle = false; }, limit);
  };
}`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Debounce vs Throttle Timeline Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'Debounce waits for quiet time; Throttle fires at steady intervals during continuous events.',
        nodes: [
          { id: 'dt-e', label: 'Rapid Events', sublabel: '0ms, 50ms, 100ms, 150ms', variant: 'secondary' },
          { id: 'dt-db', label: 'Debounce (200ms)', sublabel: 'Fires ONCE at 350ms', variant: 'primary' },
          { id: 'dt-th', label: 'Throttle (200ms)', sublabel: 'Fires at 0ms, then 200ms', variant: 'success' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js11-q1',
        question: 'You are implementing a search autocomplete input that calls `/api/search?q=...` as the user types. Should you use Debounce or Throttle?',
        options: [
          'Debounce—so the API is called only after the user pauses typing for e.g. 300ms',
          'Throttle—so it fires on the very first letter before the user finishes typing',
          'Neither—call `fetch` synchronously on every keydown',
          'Infinite currying',
        ],
        correctIndex: 0,
        explanation:
          'Debounce waits for a pause in typing, avoiding wasted intermediate requests. Throttle is better for continuous scroll/drag updates.',
      },
      {
        id: 'js11-q2',
        question: 'In `debounce(fn, delay)`, why must we use `fn.apply(this, args)` instead of just `fn(...args)`?',
        options: [
          'To preserve the dynamic `this` context when the debounced function is attached as an object method or DOM event handler',
          '`fn(...args)` is invalid syntax in ES6',
          '`apply` makes `setTimeout` run synchronously',
          'To clear the timer automatically',
        ],
        correctIndex: 0,
        explanation:
          'Preserving `this` ensures debounced methods on classes/objects still have access to `this`.',
      },
      {
        id: 'js11-q3',
        question: 'What is the difference between `pipe(f, g, h)(x)` and `compose(f, g, h)(x)`?',
        options: [
          '`pipe` executes left-to-right `h(g(f(x)))`, while `compose` executes right-to-left `f(g(h(x)))`',
          'Both execute in random order',
          '`compose` is asynchronous only',
          '`pipe` only works on numbers',
        ],
        correctIndex: 0,
        explanation:
          '`pipe` uses `reduce` (left-to-right); `compose` uses `reduceRight` (right-to-left mathematical composition).',
      },
      {
        id: 'js11-q4',
        question: 'When implementing `memoize(fn)`, what bug occurs if you use `args.join(",")` as the cache key?',
        options: [
          'Different types/structures collide (e.g., `[1, "2"]` and `["1", 2]` or nested objects `[object Object]`)',
          '`join` mutates the arguments array',
          'Cache lookups become O(N^2)',
          'Closures stop working',
        ],
        correctIndex: 0,
        explanation:
          '`[1, "2"].join(",")` and `["1", 2].join(",")` both produce `"1,2"`, causing wrong cache hits. Use `JSON.stringify` or nested `Map`s.',
      },
    ],
  },

  // LESSON 12
  {
    title: 'Type Coercion & Equality — The Gotcha Vault',
    duration: '55',
    description:
      'Decode `==` vs `===` vs `Object.is`, the exact 8 falsy values, `NaN` & `typeof null` quirks, and 15 classic coercion expressions with step-by-step traces.',
    sections: [
      {
        heading: '1. `==` vs `===` vs `Object.is` & The 8 Falsy Values',
        paragraphs: [
          '`===` (Strict Equality) checks both type AND value without coercion (exception: `NaN === NaN` is `false`, `+0 === -0` is `true`). `==` (Abstract Equality) converts operands to a common type (preferring Numbers via `ToNumber` and `ToPrimitive`) before comparing.',
          '`Object.is(a, b)` behaves like `===` EXCEPT `Object.is(NaN, NaN)` is `true` and `Object.is(+0, -0)` is `false`. Memorize the exact 8 falsy values in JS: `false`, `0`, `-0`, `0n`, `""`, `null`, `undefined`, `NaN`. Everything else—including `"0"`, `"false"`, `[]`, and `{}`—is TRUTHY!',
        ],
        callout: {
          title: '🎯 Classic Output Question',
          body: 'Why is `[] == ![]` `true`?! Step-by-step: `![]` evaluates to `false` (`[]` is truthy). Now `[] == false` -> `ToNumber(false)` is `0` -> `ToPrimitive([])` is `""` -> `ToNumber("")` is `0` -> `0 == 0` is `true`!',
        },
        codeBlock: {
          language: 'javascript',
          title: '15 Gotcha Expressions Decoded',
          code: `console.log('5' + 3);       // "53"  (+ with string triggers concatenation)
console.log('5' - 3);       // 2     (- always coerces to Number)
console.log(true + true);   // 2     (1 + 1)
console.log(null + 1);      // 1     (Number(null) === 0)
console.log(undefined + 1); // NaN   (Number(undefined) === NaN)
console.log([] + []);       // ""    ("" + "")
console.log([] + {});       // "[object Object]"
console.log(null == undefined); // true (special rule in spec!)
console.log(null === undefined);// false
console.log(NaN === NaN);   // false (use Number.isNaN(x) or Object.is)
console.log(typeof NaN);    // "number"
console.log(typeof null);   // "object" (1995 historical 32-bit tag bug)
console.log([] == ![]);     // true
console.log(Boolean('0'));  // true (non-empty string is truthy)
console.log(Object.is(+0, -0)); // false`,
        },
      },
    ],
    diagrams: [
      {
        title: 'Abstract Equality (`==`) Coercion Flowchart',
        type: 'flowchart',
        direction: 'horizontal',
        caption: 'How JS coerces mismatched types during loose equality `==`.',
        nodes: [
          { id: 'eq1', label: '1. Same Type?', sublabel: 'Use === directly', variant: 'primary' },
          { id: 'eq2', label: '2. null & undefined?', sublabel: 'Always true', variant: 'success' },
          { id: 'eq3', label: '3. Object vs Prim?', sublabel: 'Call ToPrimitive(obj)', variant: 'warning' },
          { id: 'eq4', label: '4. Bool / String?', sublabel: 'Convert both to Number', variant: 'accent' },
        ],
      },
    ],
    quiz: [
      {
        id: 'js12-q1',
        question: 'What does `console.log(1 + "2" + 3, 1 + 2 + "3")` output?',
        options: ['`"123" "33"`', '`"6" "6"`', '`"123" "123"`', '`"33" "33"`'],
        correctIndex: 0,
        explanation:
          '`+` evaluates left-to-right: `1 + "2"` is `"12"`, then `"12" + 3` is `"123"`. In the second expression, `1 + 2` is `3` (numeric), then `3 + "3"` is `"33"`.',
      },
      {
        id: 'js12-q2',
        question: 'Which expression evaluates to `false`?',
        options: ['`Boolean("")`', '`Boolean("0")`', '`Boolean([])`', '`Boolean({})`'],
        correctIndex: 0,
        explanation:
          'Empty string `""` is one of the 8 falsy values. `"0"`, `[]`, and `{}` are all truthy in JavaScript.',
      },
      {
        id: 'js12-q3',
        question: 'What is the safest way to check if a value `x` is `NaN`?',
        options: ['`Number.isNaN(x)`', '`isNaN(x)`', '`x === NaN`', '`typeof x === "NaN"`'],
        correctIndex: 0,
        explanation:
          '`Number.isNaN(x)` does not coerce strings like `"hello"` into `NaN` (unlike global `isNaN("hello") === true`). `x === NaN` is always `false`, and `typeof NaN` is `"number"`.',
      },
      {
        id: 'js12-q4',
        question: 'What does `[] == ![]` evaluate to?',
        options: ['`true`', '`false`', 'TypeError', 'SyntaxError'],
        correctIndex: 0,
        explanation:
          '`![]` is `false`, `[] == false` coerces both sides to `0`, yielding `0 == 0` (`true`).',
      },
    ],
  },
];

