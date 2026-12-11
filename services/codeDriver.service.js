/**
 * codeDriver.service.js
 * Universal LeetCode Backend Driver & Harness Service for CoderHaveli
 *
 * Features:
 * 1. Automatically wraps function-only / class-only code (LeetCode style) into runnable programs.
 * 2. Supports TreeNode, ListNode, 1D/2D arrays, Strings, DP, Graph, and primitive types.
 * 3. Parses LeetCode string inputs (e.g. `root = [3,9,20,null,null,15,7]`) into native types/trees/lists.
 * 4. Serializes outputs to match exact LeetCode / platform testcase formats.
 * 5. Zero interference: If user code already contains an entry point (`main`), it passes through untouched.
 */

const codeDriver = {};

/**
 * Checks if user code requires a driver harness.
 * If user already provided `main()` or input reading, returns false.
 */
codeDriver.needsDriver = function (code, language) {
    if (!code || typeof code !== 'string') return false;
    const lang = (language || '').toLowerCase().trim();

    if (lang === 'python' || lang === 'py') {
        return !(/if\s+__name__\s*==\s*['"]__main__['"]/i.test(code) ||
            /\bdef\s+main\s*\(/i.test(code) ||
            /\bsys\.stdin\b/i.test(code) ||
            /\binput\s*\(/i.test(code));
    }

    if (lang === 'javascript' || lang === 'js') {
        return !(/\bfunction\s+main\s*\(/i.test(code) ||
            /\bconst\s+main\s*=/i.test(code) ||
            /\blet\s+main\s*=/i.test(code) ||
            /\bvar\s+main\s*=/i.test(code) ||
            /\bprocess\.stdin\b/i.test(code) ||
            /\breadline\b/i.test(code) ||
            /\bfs\.readFileSync\s*\(\s*0\b/i.test(code));
    }

    if (lang === 'java') {
        return !(/\bpublic\s+static\s+void\s+main\s*\(/i.test(code));
    }

    if (lang === 'cpp' || lang === 'c++' || lang === 'c') {
        return !(/\b(?:int|void)\s+main\s*\(/i.test(code));
    }

    return false;
};

/**
 * Extracts target function/method name from user code.
 */
codeDriver.extractFunctionName = function (code, language) {
    if (!code) return 'solution';
    const lang = (language || '').toLowerCase().trim();
    const skipNames = new Set(['main', 'constructor', 'TreeNode', 'ListNode', 'if', 'for', 'while', 'switch', 'catch']);

    if (lang === 'python' || lang === 'py') {
        const m = code.match(/def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g);
        if (m) {
            for (const item of m) {
                const name = item.replace(/def\s+/, '').replace(/\s*\(/, '').trim();
                if (!skipNames.has(name) && !name.startsWith('__')) return name;
            }
        }
    } else if (lang === 'javascript' || lang === 'js') {
        const fnMatches = [...code.matchAll(/(?:async\s+)?function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(/g)];
        for (const m of fnMatches) {
            if (!skipNames.has(m[1])) return m[1];
        }

        const varMatches = [...code.matchAll(/(?:const|let|var)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*(?:async\s*)?(?:function|\([^)]*\)\s*=>)/g)];
        for (const m of varMatches) {
            if (!skipNames.has(m[1])) return m[1];
        }

        const solIdx = code.search(/class\s+Solution\b/);
        if (solIdx !== -1) {
            const afterSol = code.slice(solIdx);
            const methodMatches = [...afterSol.matchAll(/^\s*(?:async\s+)?([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\([^)]*\)\s*\{/gm)];
            for (const m of methodMatches) {
                if (!skipNames.has(m[1])) return m[1];
            }
        }
    } else if (lang === 'java') {
        const publicMatches = [...code.matchAll(/public\s+(?:static\s+)?[\w<>[\]\s]+\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\([^)]*\)\s*\{/g)];
        for (const item of publicMatches) {
            if (!skipNames.has(item[1])) return item[1];
        }
        const anyMatches = [...code.matchAll(/(?:public|protected|private)\s+(?:static\s+)?[\w<>[\]\s]+\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\([^)]*\)\s*\{/g)];
        for (const item of anyMatches) {
            if (!skipNames.has(item[1])) return item[1];
        }
    } else if (lang === 'cpp' || lang === 'c++' || lang === 'c') {
        const sig = parseCppSignature(code);
        if (sig?.methodName) return sig.methodName;
    }

    return 'solution';
};

/**
 * Universal JavaScript Harness (Supports TreeNode, ListNode, DP, Arrays, Objects)
 */
function buildJsHarness(userCode, fnName) {
    const hasTreeNodeDef = /\b(?:class|function)\s+TreeNode\b/.test(userCode);
    const hasListNodeDef = /\b(?:class|function)\s+ListNode\b/.test(userCode);

    const treeDef = hasTreeNodeDef ? '' : `
class TreeNode {
    constructor(val = 0, left = null, right = null) {
        this.val = val;
        this.left = left;
        this.right = right;
    }
}`;

    const listDef = hasListNodeDef ? '' : `
class ListNode {
    constructor(val = 0, next = null) {
        this.val = val;
        this.next = next;
    }
}`;

    return `${treeDef}
${listDef}
${userCode}

// --- CODERHAVELI AUTOMATIC EXECUTION HARNESS ---
(function() {
    const fs = require('fs');
    const __USER_CODE__ = ${JSON.stringify(userCode)};

    function __chBuildTree(arr) {
        if (!Array.isArray(arr) || arr.length === 0 || arr[0] === null || arr[0] === undefined) return null;
        const root = new TreeNode(arr[0]);
        const queue = [root];
        let i = 1;
        while (queue.length > 0 && i < arr.length) {
            const node = queue.shift();
            if (i < arr.length && arr[i] !== null && arr[i] !== undefined) {
                node.left = new TreeNode(arr[i]);
                queue.push(node.left);
            }
            i++;
            if (i < arr.length && arr[i] !== null && arr[i] !== undefined) {
                node.right = new TreeNode(arr[i]);
                queue.push(node.right);
            }
            i++;
        }
        return root;
    }

    function __chSerializeTree(root) {
        if (!root) return [];
        const res = [];
        const queue = [root];
        while (queue.length > 0) {
            const node = queue.shift();
            if (node) {
                res.push(node.val);
                queue.push(node.left || null);
                queue.push(node.right || null);
            } else {
                res.push(null);
            }
        }
        while (res.length > 0 && res[res.length - 1] === null) res.pop();
        return res;
    }

    function __chBuildList(arr) {
        if (!Array.isArray(arr) || arr.length === 0) return null;
        const dummy = new ListNode(0);
        let curr = dummy;
        for (const v of arr) {
            curr.next = new ListNode(v);
            curr = curr.next;
        }
        return dummy.next;
    }

    function __chSerializeList(head) {
        const res = [];
        let curr = head;
        let guard = 0;
        while (curr && guard < 100000) {
            res.push(curr.val);
            curr = curr.next;
            guard++;
        }
        return res;
    }

    function __chParseInput(input) {
        if (!input || !input.trim()) return [];
        const str = input.trim();
        const regex = /(?:^|[\\r\\n]+|,\\s*)([a-zA-Z_][a-zA-Z0-9_]*)\\s*=\\s*/g;
        const matches = [];
        let m;
        while ((m = regex.exec(str)) !== null) {
            matches.push({ name: m[1], start: m.index, valStart: m.index + m[0].length });
        }
        if (matches.length === 0) {
            const lines = str.split(/\\r?\\n/).map(l => l.trim()).filter(Boolean);
            if (lines.length > 1) {
                return lines.map((l, idx) => {
                    try { return { name: 'arg' + idx, value: JSON.parse(l) }; }
                    catch { return { name: 'arg' + idx, value: l }; }
                });
            }
            try { return [{ name: 'arg0', value: JSON.parse(str) }]; }
            catch { return [{ name: 'arg0', value: str }]; }
        }
        const result = [];
        for (let i = 0; i < matches.length; i++) {
            const end = i + 1 < matches.length ? matches[i + 1].start : str.length;
            let valStr = str.slice(matches[i].valStart, end).trim();
            if (valStr.endsWith(',')) valStr = valStr.slice(0, -1).trim();
            try {
                result.push({ name: matches[i].name, value: JSON.parse(valStr) });
            } catch (e) {
                result.push({ name: matches[i].name, value: valStr });
            }
        }
        return result;
    }

    try {
        const rawInput = fs.readFileSync(0, 'utf-8');
        const parsedArgs = __chParseInput(rawInput);

        let targetFn = null;
        if (typeof Solution !== 'undefined') {
            try {
                const sol = new Solution();
                const proto = Object.getOwnPropertyNames(Object.getPrototypeOf(sol));
                const method = proto.find(m => m !== 'constructor' && typeof sol[m] === 'function');
                if (method) targetFn = sol[method].bind(sol);
            } catch (e) {
                if (typeof Solution === 'function') targetFn = Solution;
            }
        }

        if (!targetFn && typeof ${fnName} === 'function') {
            targetFn = ${fnName};
        }

        if (!targetFn) {
            const fns = Object.keys(global).filter(k => typeof global[k] === 'function' && !['setTimeout', 'setInterval', 'setImmediate', 'TreeNode', 'ListNode'].includes(k));
            if (fns.length > 0) targetFn = global[fns[0]];
        }

        if (!targetFn) {
            console.error("Executable function not found.");
            process.exit(1);
        }

        const isTreeCode = /\\bTreeNode\\b|\\.left\\b|\\.right\\b/.test(__USER_CODE__);
        const isListCode = /\\bListNode\\b|\\.next\\b/.test(__USER_CODE__);
        const treeParamNames = new Set(['root', 'p', 'q', 'subRoot', 't1', 't2', 'tree', 'node', 'arg0']);
        const listParamNames = new Set(['head', 'l1', 'l2', 'list1', 'list2', 'headA', 'headB', 'arg0']);

        const args = parsedArgs.map((item, idx) => {
            if (Array.isArray(item.value)) {
                if (isTreeCode && (treeParamNames.has(item.name) || idx === 0)) {
                    return __chBuildTree(item.value);
                }
                if (isListCode && (listParamNames.has(item.name) || idx === 0)) {
                    return __chBuildList(item.value);
                }
            }
            return item.value;
        });

        const result = targetFn(...args);

        const formatOut = (val) => {
            if (val instanceof TreeNode) return JSON.stringify(__chSerializeTree(val));
            if (val instanceof ListNode) return JSON.stringify(__chSerializeList(val));
            if (typeof val === 'boolean') return val ? 'true' : 'false';
            return JSON.stringify(val);
        };

        if (result !== undefined) {
            console.log(formatOut(result));
        } else if (args.length > 0) {
            console.log(formatOut(args[0]));
        }
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
`;
}

/**
 * Universal Python Harness (Supports typing, TreeNode, ListNode, DP, recursion)
 */
function buildPythonHarness(userCode, fnName) {
    const hasTreeNodeDef = /\bclass\s+TreeNode\b/.test(userCode);
    const hasListNodeDef = /\bclass\s+ListNode\b/.test(userCode);

    const prelude = `import sys, json, re, ast, math, heapq, bisect, collections, functools, itertools, inspect
from typing import *
from collections import defaultdict, deque, Counter
from functools import lru_cache, cache
sys.setrecursionlimit(200000)
${hasTreeNodeDef ? '' : `
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right
`}
${hasListNodeDef ? '' : `
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next
`}
`;

    return `${prelude}
${userCode}

# --- CODERHAVELI AUTOMATIC EXECUTION HARNESS ---
if __name__ == '__main__':
    __USER_CODE__ = ${JSON.stringify(userCode)}

    def __ch_build_tree(arr):
        if not isinstance(arr, list) or len(arr) == 0 or arr[0] is None:
            return None
        root = TreeNode(arr[0])
        q = deque([root])
        i = 1
        while q and i < len(arr):
            node = q.popleft()
            if i < len(arr) and arr[i] is not None:
                node.left = TreeNode(arr[i])
                q.append(node.left)
            i += 1
            if i < len(arr) and arr[i] is not None:
                node.right = TreeNode(arr[i])
                q.append(node.right)
            i += 1
        return root

    def __ch_serialize_tree(root):
        if not root:
            return []
        res = []
        q = deque([root])
        while q:
            node = q.popleft()
            if node is not None:
                res.append(node.val)
                q.append(node.left)
                q.append(node.right)
            else:
                res.append(None)
        while res and res[-1] is None:
            res.pop()
        return res

    def __ch_build_list(arr):
        if not isinstance(arr, list) or len(arr) == 0:
            return None
        dummy = ListNode(0)
        curr = dummy
        for v in arr:
            curr.next = ListNode(v)
            curr = curr.next
        return dummy.next

    def __ch_serialize_list(head):
        res = []
        curr = head
        guard = 0
        while curr is not None and guard < 100000:
            res.append(curr.val)
            curr = curr.next
            guard += 1
        return res

    def __ch_parse_input(raw_input):
        if not raw_input or not raw_input.strip():
            return []
        s = raw_input.strip()
        matches = list(re.finditer(r'(?:^|[\\r\\n]+|,\\s*)([a-zA-Z_][a-zA-Z0-9_]*)\\s*=\\s*', s))
        if not matches:
            lines = [l.strip() for l in s.splitlines() if l.strip()]
            if len(lines) > 1:
                res = []
                for idx, line in enumerate(lines):
                    try:
                        res.append(('arg' + str(idx), json.loads(line)))
                    except Exception:
                        try:
                            res.append(('arg' + str(idx), ast.literal_eval(line)))
                        except Exception:
                            res.append(('arg' + str(idx), line))
                return res
            try:
                return [('arg0', json.loads(s))]
            except Exception:
                try:
                    return [('arg0', ast.literal_eval(s))]
                except Exception:
                    return [('arg0', s)]
        result = []
        for i in range(len(matches)):
            name = matches[i].group(1)
            start = matches[i].end()
            end = matches[i + 1].start() if i + 1 < len(matches) else len(s)
            val_str = s[start:end].strip()
            if val_str.endswith(','):
                val_str = val_str[:-1].strip()
            try:
                result.append((name, json.loads(val_str)))
            except Exception:
                try:
                    result.append((name, ast.literal_eval(val_str)))
                except Exception:
                    result.append((name, val_str))
        return result

    def __ch_serialize_output(val):
        if isinstance(val, TreeNode):
            return json.dumps(__ch_serialize_tree(val), separators=(',', ':'))
        if isinstance(val, ListNode):
            return json.dumps(__ch_serialize_list(val), separators=(',', ':'))
        if val is None:
            return "null"
        if isinstance(val, bool):
            return "true" if val else "false"
        return json.dumps(val, separators=(',', ':'))

    try:
        raw_in = sys.stdin.read()
        parsed_args = __ch_parse_input(raw_in)

        target_fn = None
        if 'Solution' in globals() and isinstance(Solution, type):
            sol = Solution()
            methods = [m for m in dir(sol) if not m.startswith('_') and callable(getattr(sol, m))]
            if '${fnName}' in methods:
                target_fn = getattr(sol, '${fnName}')
            elif methods:
                target_fn = getattr(sol, methods[0])

        if not target_fn and '${fnName}' in globals() and callable(globals()['${fnName}']):
            target_fn = globals()['${fnName}']

        if not target_fn:
            skip = {'TreeNode', 'ListNode', 'Solution', 'defaultdict', 'deque', 'Counter', 'lru_cache', 'cache'}
            user_funcs = [v for k, v in globals().items() if not k.startswith('_') and callable(v) and k not in skip]
            if user_funcs:
                target_fn = user_funcs[0]

        if not target_fn:
            sys.stderr.write("No executable function found\\n")
            sys.exit(1)

        sig_params = []
        try:
            sig_params = list(inspect.signature(target_fn).parameters.values())
        except Exception:
            pass

        is_tree_code = bool(re.search(r'\\bTreeNode\\b|\\.left\\b|\\.right\\b', __USER_CODE__))
        is_list_code = bool(re.search(r'\\bListNode\\b|\\.next\\b', __USER_CODE__))
        tree_names = {'root', 'p', 'q', 'subRoot', 't1', 't2', 'tree', 'node', 'arg0'}
        list_names = {'head', 'l1', 'l2', 'list1', 'list2', 'headA', 'headB', 'arg0'}

        final_args = []
        for idx, (arg_name, arg_val) in enumerate(parsed_args):
            param = sig_params[idx] if idx < len(sig_params) else None
            ann_str = str(param.annotation) if param and param.annotation is not inspect.Parameter.empty else ''
            p_name = param.name if param else arg_name

            if isinstance(arg_val, list):
                if 'TreeNode' in ann_str or (is_tree_code and (p_name in tree_names or idx == 0)):
                    arg_val = __ch_build_tree(arg_val)
                elif 'ListNode' in ann_str or (is_list_code and (p_name in list_names or idx == 0)):
                    arg_val = __ch_build_list(arg_val)
            final_args.append(arg_val)

        res = target_fn(*final_args)
        if res is not None:
            print(__ch_serialize_output(res))
        elif len(final_args) > 0:
            print(__ch_serialize_output(final_args[0]))
    except Exception as e:
        import traceback
        traceback.print_exc(file=sys.stderr)
        sys.exit(1)
`;
}

/**
 * Universal Java Harness (Reflection-based with TreeNode, ListNode, 2D arrays, Lists)
 */
function buildJavaHarness(userCode, fnName) {
    let cleanUserCode = userCode.replace(/public\s+class\s+Solution/g, 'class Solution');
    const hasUtilImport = /import\s+java\.util\.\*/.test(cleanUserCode);
    const hasTreeNodeDef = /\bclass\s+TreeNode\b/.test(cleanUserCode);
    const hasListNodeDef = /\bclass\s+ListNode\b/.test(cleanUserCode);

    const prelude = `${hasUtilImport ? '' : 'import java.util.*;\n'}${hasTreeNodeDef ? '' : `
class TreeNode {
    int val;
    TreeNode left;
    TreeNode right;
    TreeNode() {}
    TreeNode(int val) { this.val = val; }
    TreeNode(int val, TreeNode left, TreeNode right) { this.val = val; this.left = left; this.right = right; }
}
`}${hasListNodeDef ? '' : `
class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
`}`;

    return `${prelude}
${cleanUserCode}

// --- CODERHAVELI AUTOMATIC EXECUTION HARNESS ---
public class Main {
    public static void main(String[] args) throws Exception {
        java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.InputStreamReader(System.in));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = reader.readLine()) != null) {
            sb.append(line).append("\\n");
        }
        String input = sb.toString().trim();
        java.util.List<String> rawTokens = extractTokens(input);

        Class<?> clazz = Class.forName("Solution");
        Object instance = clazz.getDeclaredConstructor().newInstance();
        java.lang.reflect.Method[] methods = clazz.getDeclaredMethods();
        java.lang.reflect.Method targetMethod = null;
        int argCount = rawTokens.size();
        for (java.lang.reflect.Method m : methods) {
            if (java.lang.reflect.Modifier.isPublic(m.getModifiers()) && m.getName().equals("${fnName}") && m.getParameterCount() == argCount) {
                targetMethod = m;
                break;
            }
        }
        if (targetMethod == null) {
            for (java.lang.reflect.Method m : methods) {
                if (java.lang.reflect.Modifier.isPublic(m.getModifiers()) && !m.getName().startsWith("$") && m.getParameterCount() == argCount) {
                    targetMethod = m;
                    break;
                }
            }
        }
        if (targetMethod == null) {
            for (java.lang.reflect.Method m : methods) {
                if (java.lang.reflect.Modifier.isPublic(m.getModifiers()) && m.getName().equals("${fnName}")) {
                    targetMethod = m;
                    break;
                }
            }
        }
        if (targetMethod == null) {
            for (java.lang.reflect.Method m : methods) {
                if (java.lang.reflect.Modifier.isPublic(m.getModifiers()) && !m.getName().startsWith("$")) {
                    targetMethod = m;
                    break;
                }
            }
        }
        if (targetMethod == null) {
            System.err.println("No public method found in Solution class");
            System.exit(1);
        }

        Class<?>[] paramTypes = targetMethod.getParameterTypes();
        java.lang.reflect.Type[] genericTypes = targetMethod.getGenericParameterTypes();
        Object[] invokeArgs = new Object[paramTypes.length];
        for (int i = 0; i < paramTypes.length; i++) {
            String token = i < rawTokens.size() ? rawTokens.get(i) : "";
            invokeArgs[i] = convertToken(token, paramTypes[i], genericTypes[i]);
        }

        Object result = targetMethod.invoke(instance, invokeArgs);
        if (result != null) {
            printResult(result);
        } else if (targetMethod.getReturnType() == void.class && invokeArgs.length > 0) {
            printResult(invokeArgs[0]);
        } else if (targetMethod.getReturnType() == TreeNode.class || targetMethod.getReturnType() == ListNode.class) {
            System.out.println("[]");
        } else {
            System.out.println("null");
        }
    }

    private static java.util.List<String> extractTokens(String input) {
        java.util.List<String> tokens = new java.util.ArrayList<>();
        if (input == null || input.isEmpty()) return tokens;

        java.util.regex.Pattern pattern = java.util.regex.Pattern.compile("(?:^|[\\\\r\\\\n]+|,\\\\s*)([a-zA-Z_][a-zA-Z0-9_]*)\\\\s*=\\\\s*");
        java.util.regex.Matcher m = pattern.matcher(input);
        java.util.List<Integer> starts = new java.util.ArrayList<>();
        java.util.List<Integer> valStarts = new java.util.ArrayList<>();
        while (m.find()) {
            starts.add(m.start());
            valStarts.add(m.end());
        }

        if (starts.isEmpty()) {
            String[] lines = input.split("\\\\r?\\\\n");
            for (String l : lines) {
                if (!l.trim().isEmpty()) tokens.add(l.trim());
            }
            return tokens;
        }

        for (int i = 0; i < starts.size(); i++) {
            int valStart = valStarts.get(i);
            int end = (i + 1 < starts.size()) ? starts.get(i + 1) : input.length();
            String val = input.substring(valStart, end).trim();
            if (val.endsWith(",")) val = val.substring(0, val.length() - 1).trim();
            tokens.add(val);
        }
        return tokens;
    }

    private static java.util.List<String> splitTopLevel(String inner) {
        java.util.List<String> items = new java.util.ArrayList<>();
        if (inner == null || inner.trim().isEmpty()) return items;
        int depth = 0;
        boolean inQuotes = false;
        StringBuilder cur = new StringBuilder();
        for (int i = 0; i < inner.length(); i++) {
            char c = inner.charAt(i);
            if (c == '"' && (i == 0 || inner.charAt(i - 1) != '\\\\')) {
                inQuotes = !inQuotes;
            }
            if (!inQuotes) {
                if (c == '[' || c == '{') depth++;
                else if (c == ']' || c == '}') depth--;
                else if (c == ',' && depth == 0) {
                    items.add(cur.toString().trim());
                    cur.setLength(0);
                    continue;
                }
            }
            cur.append(c);
        }
        if (cur.length() > 0) items.add(cur.toString().trim());
        return items;
    }

    private static String stripBrackets(String token) {
        String s = token.trim();
        if (s.startsWith("[") && s.endsWith("]")) {
            return s.substring(1, s.length() - 1).trim();
        }
        return s;
    }

    private static String unquote(String s) {
        s = s.trim();
        if (s.startsWith("\\"") && s.endsWith("\\"") && s.length() >= 2) {
            return s.substring(1, s.length() - 1);
        }
        return s;
    }

    private static TreeNode buildTree(String token) {
        String inner = stripBrackets(token);
        if (inner.isEmpty()) return null;
        java.util.List<String> parts = splitTopLevel(inner);
        if (parts.isEmpty() || parts.get(0).equals("null")) return null;
        TreeNode root = new TreeNode(Integer.parseInt(parts.get(0)));
        java.util.Queue<TreeNode> q = new java.util.LinkedList<>();
        q.offer(root);
        int i = 1;
        while (!q.isEmpty() && i < parts.size()) {
            TreeNode node = q.poll();
            if (i < parts.size() && !parts.get(i).equals("null")) {
                node.left = new TreeNode(Integer.parseInt(parts.get(i)));
                q.offer(node.left);
            }
            i++;
            if (i < parts.size() && !parts.get(i).equals("null")) {
                node.right = new TreeNode(Integer.parseInt(parts.get(i)));
                q.offer(node.right);
            }
            i++;
        }
        return root;
    }

    private static ListNode buildList(String token) {
        String inner = stripBrackets(token);
        if (inner.isEmpty()) return null;
        java.util.List<String> parts = splitTopLevel(inner);
        ListNode dummy = new ListNode(0);
        ListNode curr = dummy;
        for (String p : parts) {
            if (!p.isEmpty() && !p.equals("null")) {
                curr.next = new ListNode(Integer.parseInt(p));
                curr = curr.next;
            }
        }
        return dummy.next;
    }

    private static Object convertToken(String token, Class<?> type, java.lang.reflect.Type genericType) {
        token = token.trim();
        if (type == int.class || type == Integer.class) return Integer.parseInt(token);
        if (type == long.class || type == Long.class) return Long.parseLong(token);
        if (type == double.class || type == Double.class) return Double.parseDouble(token);
        if (type == boolean.class || type == Boolean.class) return Boolean.parseBoolean(token);
        if (type == char.class || type == Character.class) {
            String u = unquote(token);
            return u.isEmpty() ? '\\0' : u.charAt(0);
        }
        if (type == String.class) return unquote(token);
        if (type == TreeNode.class) return buildTree(token);
        if (type == ListNode.class) return buildList(token);

        if (type == int[].class) {
            java.util.List<String> parts = splitTopLevel(stripBrackets(token));
            int[] arr = new int[parts.size()];
            for (int i = 0; i < parts.size(); i++) arr[i] = Integer.parseInt(parts.get(i));
            return arr;
        }
        if (type == long[].class) {
            java.util.List<String> parts = splitTopLevel(stripBrackets(token));
            long[] arr = new long[parts.size()];
            for (int i = 0; i < parts.size(); i++) arr[i] = Long.parseLong(parts.get(i));
            return arr;
        }
        if (type == double[].class) {
            java.util.List<String> parts = splitTopLevel(stripBrackets(token));
            double[] arr = new double[parts.size()];
            for (int i = 0; i < parts.size(); i++) arr[i] = Double.parseDouble(parts.get(i));
            return arr;
        }
        if (type == boolean[].class) {
            java.util.List<String> parts = splitTopLevel(stripBrackets(token));
            boolean[] arr = new boolean[parts.size()];
            for (int i = 0; i < parts.size(); i++) arr[i] = Boolean.parseBoolean(parts.get(i));
            return arr;
        }
        if (type == char[].class) {
            java.util.List<String> parts = splitTopLevel(stripBrackets(token));
            char[] arr = new char[parts.size()];
            for (int i = 0; i < parts.size(); i++) {
                String u = unquote(parts.get(i));
                arr[i] = u.isEmpty() ? '\\0' : u.charAt(0);
            }
            return arr;
        }
        if (type == String[].class) {
            java.util.List<String> parts = splitTopLevel(stripBrackets(token));
            String[] arr = new String[parts.size()];
            for (int i = 0; i < parts.size(); i++) arr[i] = unquote(parts.get(i));
            return arr;
        }
        if (type == int[][].class) {
            java.util.List<String> rows = splitTopLevel(stripBrackets(token));
            int[][] mat = new int[rows.size()][];
            for (int i = 0; i < rows.size(); i++) {
                mat[i] = (int[]) convertToken(rows.get(i), int[].class, int[].class);
            }
            return mat;
        }
        if (type == char[][].class) {
            java.util.List<String> rows = splitTopLevel(stripBrackets(token));
            char[][] mat = new char[rows.size()][];
            for (int i = 0; i < rows.size(); i++) {
                mat[i] = (char[]) convertToken(rows.get(i), char[].class, char[].class);
            }
            return mat;
        }
        if (java.util.List.class.isAssignableFrom(type)) {
            String gStr = genericType != null ? genericType.toString() : "";
            java.util.List<String> parts = splitTopLevel(stripBrackets(token));
            if (gStr.contains("List<java.lang.Integer>") && gStr.indexOf("List") != gStr.lastIndexOf("List")) {
                java.util.List<java.util.List<Integer>> outer = new java.util.ArrayList<>();
                for (String r : parts) {
                    java.util.List<Integer> inner = new java.util.ArrayList<>();
                    for (String c : splitTopLevel(stripBrackets(r))) inner.add(Integer.parseInt(c));
                    outer.add(inner);
                }
                return outer;
            }
            if (gStr.contains("String")) {
                java.util.List<String> list = new java.util.ArrayList<>();
                for (String p : parts) list.add(unquote(p));
                return list;
            }
            java.util.List<Integer> list = new java.util.ArrayList<>();
            for (String p : parts) list.add(Integer.parseInt(p));
            return list;
        }
        return token;
    }

    private static void printResult(Object result) {
        if (result instanceof TreeNode) {
            java.util.List<String> out = new java.util.ArrayList<>();
            java.util.Queue<TreeNode> q = new java.util.LinkedList<>();
            q.offer((TreeNode) result);
            while (!q.isEmpty()) {
                TreeNode n = q.poll();
                if (n != null) {
                    out.add(String.valueOf(n.val));
                    q.offer(n.left);
                    q.offer(n.right);
                } else {
                    out.add("null");
                }
            }
            while (!out.isEmpty() && out.get(out.size() - 1).equals("null")) out.remove(out.size() - 1);
            System.out.println("[" + String.join(",", out) + "]");
        } else if (result instanceof ListNode) {
            java.util.List<String> out = new java.util.ArrayList<>();
            ListNode cur = (ListNode) result;
            int guard = 0;
            while (cur != null && guard < 100000) {
                out.add(String.valueOf(cur.val));
                cur = cur.next;
                guard++;
            }
            System.out.println("[" + String.join(",", out) + "]");
        } else if (result instanceof int[]) {
            System.out.println(java.util.Arrays.toString((int[]) result).replace(" ", ""));
        } else if (result instanceof long[]) {
            System.out.println(java.util.Arrays.toString((long[]) result).replace(" ", ""));
        } else if (result instanceof double[]) {
            System.out.println(java.util.Arrays.toString((double[]) result).replace(" ", ""));
        } else if (result instanceof boolean[]) {
            System.out.println(java.util.Arrays.toString((boolean[]) result).replace(" ", ""));
        } else if (result instanceof int[][]) {
            System.out.println(java.util.Arrays.deepToString((int[][]) result).replace(" ", ""));
        } else if (result instanceof char[][]) {
            System.out.println(java.util.Arrays.deepToString((char[][]) result).replace(" ", ""));
        } else if (result instanceof java.util.List) {
            System.out.println(result.toString().replace(" ", ""));
        } else if (result instanceof Object[]) {
            System.out.println(java.util.Arrays.toString((Object[]) result).replace(" ", ""));
        } else if (result instanceof Boolean) {
            System.out.println(((Boolean) result) ? "true" : "false");
        } else {
            System.out.println(result.toString());
        }
    }
}
`;
}

/**
 * Parses the public entry method signature from C++ Solution class.
 */
function parseCppSignature(code) {
    const clean = code
        .replace(/\/\/.*$/gm, '')
        .replace(/\/\*[\s\S]*?\*\//g, '');

    const solMatch = clean.match(/class\s+Solution\b[\s\S]*?public\s*:/);
    const searchArea = solMatch ? clean.slice(solMatch.index + solMatch[0].length) : clean;

    const sigRegex = /([\w:<>\s*&]+?)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)\s*(?:const)?\s*\{/g;
    const skip = new Set(['if', 'for', 'while', 'switch', 'Solution', 'TreeNode', 'ListNode', 'main']);

    let m;
    let lastMatch = null;
    while ((m = sigRegex.exec(searchArea)) !== null) {
        const returnType = m[1].replace(/\b(inline|virtual|static)\b/g, '').trim();
        const methodName = m[2].trim();
        const paramsRaw = m[3].trim();
        if (skip.has(methodName) || !returnType) continue;

        const params = [];
        if (paramsRaw && paramsRaw !== 'void') {
            // Split params respecting template angle brackets
            let depth = 0;
            let cur = '';
            for (const ch of paramsRaw) {
                if (ch === '<') depth++;
                else if (ch === '>') depth--;
                if (ch === ',' && depth === 0) {
                    if (cur.trim()) params.push(cur.trim());
                    cur = '';
                } else {
                    cur += ch;
                }
            }
            if (cur.trim()) params.push(cur.trim());
        }

        const parsedParams = params.map((p, idx) => {
            const pClean = p.replace(/=\s*[^,]+$/, '').trim();
            const nameMatch = pClean.match(/([a-zA-Z_][a-zA-Z0-9_]*)$/);
            const pName = nameMatch ? nameMatch[1] : `arg${idx}`;
            const pType = nameMatch ? pClean.slice(0, nameMatch.index).trim() : pClean;
            return { type: pType, name: pName };
        });

        lastMatch = { returnType, methodName, params: parsedParams };
    }
    return lastMatch;
}

function mapCppTypeToParser(typeStr, idx) {
    const t = typeStr.replace(/const\s+/g, '').replace(/[&\s]+/g, ' ').trim();
    if (t === 'TreeNode*' || t === 'TreeNode *') return `parseTreeNode(tok(${idx}))`;
    if (t === 'ListNode*' || t === 'ListNode *') return `parseListNode(tok(${idx}))`;
    if (t.includes('vector<vector<int>>') || t.includes('vector<vector<int> >')) return `parseVecVecInt(tok(${idx}))`;
    if (t.includes('vector<vector<char>>') || t.includes('vector<vector<char> >')) return `parseVecVecChar(tok(${idx}))`;
    if (t.includes('vector<vector<string>>') || t.includes('vector<vector<string> >')) return `parseVecVecStr(tok(${idx}))`;
    if (t.includes('vector<int>')) return `parseVecInt(tok(${idx}))`;
    if (t.includes('vector<long long>')) return `parseVecLL(tok(${idx}))`;
    if (t.includes('vector<string>')) return `parseVecStr(tok(${idx}))`;
    if (t.includes('vector<char>')) return `parseVecChar(tok(${idx}))`;
    if (t === 'long long' || t === 'long') return `parseLL(tok(${idx}))`;
    if (t === 'double' || t === 'float') return `parseDouble(tok(${idx}))`;
    if (t === 'bool') return `parseBool(tok(${idx}))`;
    if (t === 'char') return `parseChar(tok(${idx}))`;
    if (t === 'string' || t === 'std::string') return `parseString(tok(${idx}))`;
    return `parseInt(tok(${idx}))`;
}

/**
 * Universal C++ Harness (Signature-aware with TreeNode, ListNode, 1D/2D vectors, DP)
 */
function buildCppHarness(userCode) {
    const hasTreeNodeDef = /\bstruct\s+TreeNode\b|\bclass\s+TreeNode\b/.test(userCode);
    const hasListNodeDef = /\bstruct\s+ListNode\b|\bclass\s+ListNode\b/.test(userCode);
    const hasUsingStd = /using\s+namespace\s+std\s*;/.test(userCode);
    const sig = parseCppSignature(userCode);

    const prelude = `#include <iostream>
#include <vector>
#include <string>
#include <sstream>
#include <queue>
#include <stack>
#include <deque>
#include <unordered_map>
#include <unordered_set>
#include <map>
#include <set>
#include <algorithm>
#include <numeric>
#include <climits>
#include <cmath>
#include <functional>
#include <utility>
#include <regex>
${hasUsingStd ? '' : 'using namespace std;\n'}
${hasTreeNodeDef ? '' : `
struct TreeNode {
    int val;
    TreeNode *left;
    TreeNode *right;
    TreeNode() : val(0), left(nullptr), right(nullptr) {}
    TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}
    TreeNode(int x, TreeNode *left, TreeNode *right) : val(x), left(left), right(right) {}
};
`}
${hasListNodeDef ? '' : `
struct ListNode {
    int val;
    ListNode *next;
    ListNode() : val(0), next(nullptr) {}
    ListNode(int x) : val(x), next(nullptr) {}
    ListNode(int x, ListNode *next) : val(x), next(next) {}
};
`}
`;

    let callBlock = '    // Could not infer Solution method signature\n';
    if (sig) {
        const argDecls = sig.params.map((p, idx) => {
            const cleanType = p.type.replace(/const\s+/g, '').replace(/&/g, '').trim();
            const parserCall = mapCppTypeToParser(p.type, idx);
            return `    ${cleanType} __arg${idx} = ${parserCall};`;
        }).join('\n');
        const argList = sig.params.map((_, idx) => `__arg${idx}`).join(', ');
        const retClean = sig.returnType.replace(/\s+/g, ' ').trim();

        if (retClean === 'void') {
            callBlock = `${argDecls}
    sol.${sig.methodName}(${argList});
    ${sig.params.length > 0 ? '__chPrint(__arg0);' : ''}`;
        } else {
            callBlock = `${argDecls}
    auto __res = sol.${sig.methodName}(${argList});
    __chPrint(__res);`;
        }
    }

    return `${prelude}
${userCode}

// --- CODERHAVELI AUTOMATIC EXECUTION HARNESS ---
static std::vector<std::string> __chExtractTokens(const std::string& input) {
    std::vector<std::string> tokens;
    std::regex re("(?:^|[\\r\\n]+|,\\s*)([a-zA-Z_][a-zA-Z0-9_]*)\\s*=\\s*");
    std::sregex_iterator next(input.begin(), input.end(), re);
    std::sregex_iterator end;
    std::vector<size_t> starts;
    std::vector<size_t> valStarts;

    while (next != end) {
        std::smatch match = *next;
        starts.push_back(static_cast<size_t>(match.position()));
        valStarts.push_back(static_cast<size_t>(match.position() + match.length()));
        ++next;
    }

    if (starts.empty()) {
        std::stringstream ss(input);
        std::string line;
        while (std::getline(ss, line)) {
            while (!line.empty() && (line.back() == '\\r' || line.back() == ' ')) line.pop_back();
            if (!line.empty()) tokens.push_back(line);
        }
        return tokens;
    }

    for (size_t i = 0; i < starts.size(); ++i) {
        size_t valStart = valStarts[i];
        size_t endPos = (i + 1 < starts.size()) ? starts[i + 1] : input.length();
        std::string val = input.substr(valStart, endPos - valStart);
        while (!val.empty() && (val.back() == ' ' || val.back() == '\\n' || val.back() == '\\r' || val.back() == ',')) {
            val.pop_back();
        }
        size_t first = val.find_first_not_of(" \\t\\r\\n");
        if (first != std::string::npos) val = val.substr(first);
        tokens.push_back(val);
    }
    return tokens;
}

static std::string __chTrim(const std::string& s) {
    size_t l = s.find_first_not_of(" \\t\\r\\n");
    if (l == std::string::npos) return "";
    size_t r = s.find_last_not_of(" \\t\\r\\n");
    return s.substr(l, r - l + 1);
}

static std::string __chStripBrackets(const std::string& s) {
    std::string t = __chTrim(s);
    if (t.size() >= 2 && t.front() == '[' && t.back() == ']') {
        return __chTrim(t.substr(1, t.size() - 2));
    }
    return t;
}

static std::vector<std::string> __chSplitTop(const std::string& inner) {
    std::vector<std::string> out;
    std::string s = __chTrim(inner);
    if (s.empty()) return out;
    int depth = 0;
    bool inQ = false;
    std::string cur;
    for (size_t i = 0; i < s.size(); ++i) {
        char c = s[i];
        if (c == '"' && (i == 0 || s[i - 1] != '\\\\')) inQ = !inQ;
        if (!inQ) {
            if (c == '[' || c == '{') depth++;
            else if (c == ']' || c == '}') depth--;
            else if (c == ',' && depth == 0) {
                out.push_back(__chTrim(cur));
                cur.clear();
                continue;
            }
        }
        cur.push_back(c);
    }
    if (!__chTrim(cur).empty()) out.push_back(__chTrim(cur));
    return out;
}

static int parseInt(const std::string& s) {
    std::string t = __chTrim(s);
    return t.empty() ? 0 : std::stoi(t);
}
static long long parseLL(const std::string& s) {
    std::string t = __chTrim(s);
    return t.empty() ? 0LL : std::stoll(t);
}
static double parseDouble(const std::string& s) {
    std::string t = __chTrim(s);
    return t.empty() ? 0.0 : std::stod(t);
}
static bool parseBool(const std::string& s) {
    std::string t = __chTrim(s);
    return t == "true" || t == "1";
}
static std::string parseString(const std::string& s) {
    std::string t = __chTrim(s);
    if (t.size() >= 2 && ((t.front() == '"' && t.back() == '"') || (t.front() == '\\'' && t.back() == '\\''))) {
        return t.substr(1, t.size() - 2);
    }
    return t;
}
static char parseChar(const std::string& s) {
    std::string t = parseString(s);
    return t.empty() ? '\\0' : t[0];
}
static std::vector<int> parseVecInt(const std::string& s) {
    std::vector<int> res;
    for (const auto& p : __chSplitTop(__chStripBrackets(s))) {
        if (!p.empty() && p != "null") res.push_back(std::stoi(p));
    }
    return res;
}
static std::vector<long long> parseVecLL(const std::string& s) {
    std::vector<long long> res;
    for (const auto& p : __chSplitTop(__chStripBrackets(s))) {
        if (!p.empty() && p != "null") res.push_back(std::stoll(p));
    }
    return res;
}
static std::vector<std::string> parseVecStr(const std::string& s) {
    std::vector<std::string> res;
    for (const auto& p : __chSplitTop(__chStripBrackets(s))) res.push_back(parseString(p));
    return res;
}
static std::vector<char> parseVecChar(const std::string& s) {
    std::vector<char> res;
    for (const auto& p : __chSplitTop(__chStripBrackets(s))) res.push_back(parseChar(p));
    return res;
}
static std::vector<std::vector<int>> parseVecVecInt(const std::string& s) {
    std::vector<std::vector<int>> res;
    for (const auto& r : __chSplitTop(__chStripBrackets(s))) res.push_back(parseVecInt(r));
    return res;
}
static std::vector<std::vector<char>> parseVecVecChar(const std::string& s) {
    std::vector<std::vector<char>> res;
    for (const auto& r : __chSplitTop(__chStripBrackets(s))) res.push_back(parseVecChar(r));
    return res;
}
static std::vector<std::vector<std::string>> parseVecVecStr(const std::string& s) {
    std::vector<std::vector<std::string>> res;
    for (const auto& r : __chSplitTop(__chStripBrackets(s))) res.push_back(parseVecStr(r));
    return res;
}
static TreeNode* parseTreeNode(const std::string& s) {
    auto parts = __chSplitTop(__chStripBrackets(s));
    if (parts.empty() || parts[0] == "null") return nullptr;
    TreeNode* root = new TreeNode(std::stoi(parts[0]));
    std::queue<TreeNode*> q;
    q.push(root);
    size_t i = 1;
    while (!q.empty() && i < parts.size()) {
        TreeNode* node = q.front();
        q.pop();
        if (i < parts.size() && parts[i] != "null") {
            node->left = new TreeNode(std::stoi(parts[i]));
            q.push(node->left);
        }
        i++;
        if (i < parts.size() && parts[i] != "null") {
            node->right = new TreeNode(std::stoi(parts[i]));
            q.push(node->right);
        }
        i++;
    }
    return root;
}
static ListNode* parseListNode(const std::string& s) {
    ListNode dummy(0);
    ListNode* cur = &dummy;
    for (const auto& p : __chSplitTop(__chStripBrackets(s))) {
        if (!p.empty() && p != "null") {
            cur->next = new ListNode(std::stoi(p));
            cur = cur->next;
        }
    }
    return dummy.next;
}

static void __chPrint(int v) { std::cout << v << "\\n"; }
static void __chPrint(long long v) { std::cout << v << "\\n"; }
static void __chPrint(double v) { std::cout << v << "\\n"; }
static void __chPrint(bool v) { std::cout << (v ? "true" : "false") << "\\n"; }
static void __chPrint(const std::string& v) { std::cout << v << "\\n"; }
static void __chPrint(const std::vector<int>& v) {
    std::cout << "[";
    for (size_t i = 0; i < v.size(); ++i) { if (i) std::cout << ","; std::cout << v[i]; }
    std::cout << "]\\n";
}
static void __chPrint(const std::vector<long long>& v) {
    std::cout << "[";
    for (size_t i = 0; i < v.size(); ++i) { if (i) std::cout << ","; std::cout << v[i]; }
    std::cout << "]\\n";
}
static void __chPrint(const std::vector<std::string>& v) {
    std::cout << "[";
    for (size_t i = 0; i < v.size(); ++i) { if (i) std::cout << ","; std::cout << "\\"" << v[i] << "\\""; }
    std::cout << "]\\n";
}
static void __chPrint(const std::vector<std::vector<int>>& m) {
    std::cout << "[";
    for (size_t i = 0; i < m.size(); ++i) {
        if (i) std::cout << ",";
        std::cout << "[";
        for (size_t j = 0; j < m[i].size(); ++j) { if (j) std::cout << ","; std::cout << m[i][j]; }
        std::cout << "]";
    }
    std::cout << "]\\n";
}
static void __chPrint(TreeNode* root) {
    if (!root) { std::cout << "[]\\n"; return; }
    std::vector<std::string> out;
    std::queue<TreeNode*> q;
    q.push(root);
    while (!q.empty()) {
        TreeNode* n = q.front(); q.pop();
        if (n) {
            out.push_back(std::to_string(n->val));
            q.push(n->left);
            q.push(n->right);
        } else {
            out.push_back("null");
        }
    }
    while (!out.empty() && out.back() == "null") out.pop_back();
    std::cout << "[";
    for (size_t i = 0; i < out.size(); ++i) { if (i) std::cout << ","; std::cout << out[i]; }
    std::cout << "]\\n";
}
static void __chPrint(ListNode* head) {
    std::cout << "[";
    bool first = true;
    int guard = 0;
    while (head && guard < 100000) {
        if (!first) std::cout << ",";
        std::cout << head->val;
        first = false;
        head = head->next;
        guard++;
    }
    std::cout << "]\\n";
}

int main() {
    std::ios_base::sync_with_stdio(false);
    std::cin.tie(NULL);
    std::string fullInput;
    std::string line;
    while (std::getline(std::cin, line)) {
        fullInput += line + "\\n";
    }

    std::vector<std::string> tokens = __chExtractTokens(fullInput);
    auto tok = [&](size_t idx) -> std::string {
        return idx < tokens.size() ? tokens[idx] : "";
    };
    Solution sol;
${callBlock}
    return 0;
}
`;
}

/**
 * Wraps user code with the appropriate language harness if needed.
 */
codeDriver.wrap = function (code, language) {
    if (!codeDriver.needsDriver(code, language)) {
        return code;
    }

    const lang = (language || '').toLowerCase().trim();
    const fnName = codeDriver.extractFunctionName(code, lang);

    if (lang === 'javascript' || lang === 'js') {
        return buildJsHarness(code, fnName);
    }

    if (lang === 'python' || lang === 'py') {
        return buildPythonHarness(code, fnName);
    }

    if (lang === 'java') {
        return buildJavaHarness(code, fnName);
    }

    if (lang === 'cpp' || lang === 'c++' || lang === 'c') {
        return buildCppHarness(code);
    }

    return code;
};

function buildJsBatchHarness(userCode, fnName) {
    const single = buildJsHarness(userCode, fnName);
    const marker = '        const rawInput = fs.readFileSync(0, \'utf-8\');';
    const idx = single.indexOf(marker);
    if (idx === -1) return null;

    const endMarker = '    } catch (err) {';
    const endIdx = single.indexOf(endMarker, idx);
    if (endIdx === -1) return null;

    const batchLoop = `        const rawLines = fs.readFileSync(0, 'utf-8').split(/\\r?\\n/).filter(Boolean);
        let targetFn = null;
        if (typeof Solution !== 'undefined') {
            try {
                const sol = new Solution();
                const proto = Object.getOwnPropertyNames(Object.getPrototypeOf(sol));
                const method = proto.find(m => m !== 'constructor' && typeof sol[m] === 'function');
                if (method) targetFn = sol[method].bind(sol);
            } catch (e) {
                if (typeof Solution === 'function') targetFn = Solution;
            }
        }
        if (!targetFn && typeof ${fnName} === 'function') targetFn = ${fnName};
        if (!targetFn) {
            const fns = Object.keys(global).filter(k => typeof global[k] === 'function' && !['setTimeout', 'setInterval', 'setImmediate', 'TreeNode', 'ListNode'].includes(k));
            if (fns.length > 0) targetFn = global[fns[0]];
        }
        if (!targetFn) {
            console.error("Executable function not found.");
            process.exit(1);
        }

        const isTreeCode = /\\bTreeNode\\b|\\.left\\b|\\.right\\b/.test(__USER_CODE__);
        const isListCode = /\\bListNode\\b|\\.next\\b/.test(__USER_CODE__);
        const treeParamNames = new Set(['root', 'p', 'q', 'subRoot', 't1', 't2', 'tree', 'node', 'arg0']);
        const listParamNames = new Set(['head', 'l1', 'l2', 'list1', 'list2', 'headA', 'headB', 'arg0']);
        const formatOut = (val) => {
            if (val instanceof TreeNode) return JSON.stringify(__chSerializeTree(val));
            if (val instanceof ListNode) return JSON.stringify(__chSerializeList(val));
            if (typeof val === 'boolean') return val ? 'true' : 'false';
            return JSON.stringify(val);
        };

        for (let i = 0; i < rawLines.length; i++) {
            const t0 = process.hrtime.bigint();
            try {
                const caseInput = Buffer.from(rawLines[i], 'base64').toString('utf-8');
                const parsedArgs = __chParseInput(caseInput);
                const args = parsedArgs.map((item, idx) => {
                    if (Array.isArray(item.value)) {
                        if (isTreeCode && (treeParamNames.has(item.name) || idx === 0)) return __chBuildTree(item.value);
                        if (isListCode && (listParamNames.has(item.name) || idx === 0)) return __chBuildList(item.value);
                    }
                    return item.value;
                });
                const result = targetFn(...args);
                const outVal = result !== undefined ? formatOut(result) : (args.length > 0 ? formatOut(args[0]) : '');
                const ms = Number(process.hrtime.bigint() - t0) / 1e6;
                console.log('__CH_RES__:' + JSON.stringify({ i, ok: true, out: outVal, ms, err: null }));
            } catch (caseErr) {
                const ms = Number(process.hrtime.bigint() - t0) / 1e6;
                console.log('__CH_RES__:' + JSON.stringify({ i, ok: false, out: '', ms, err: caseErr?.message || String(caseErr) }));
            }
        }
`;

    return single.slice(0, idx) + batchLoop + single.slice(endIdx);
}

function buildPythonBatchHarness(userCode, fnName) {
    const single = buildPythonHarness(userCode, fnName);
    const marker = '        raw_in = sys.stdin.read()';
    const idx = single.indexOf(marker);
    if (idx === -1) return null;

    const endMarker = '    except Exception as e:';
    const endIdx = single.indexOf(endMarker, idx);
    if (endIdx === -1) return null;

    const batchLoop = `        import base64, time
        raw_lines = [l for l in sys.stdin.read().splitlines() if l.strip()]
        target_fn = None
        if 'Solution' in globals() and isinstance(Solution, type):
            sol = Solution()
            methods = [m for m in dir(sol) if not m.startswith('_') and callable(getattr(sol, m))]
            if '${fnName}' in methods:
                target_fn = getattr(sol, '${fnName}')
            elif methods:
                target_fn = getattr(sol, methods[0])
        if not target_fn and '${fnName}' in globals() and callable(globals()['${fnName}']):
            target_fn = globals()['${fnName}']
        if not target_fn:
            skip = {'TreeNode', 'ListNode', 'Solution', 'defaultdict', 'deque', 'Counter', 'lru_cache', 'cache'}
            user_funcs = [v for k, v in globals().items() if not k.startswith('_') and callable(v) and k not in skip]
            if user_funcs:
                target_fn = user_funcs[0]
        if not target_fn:
            sys.stderr.write("No executable function found\\n")
            sys.exit(1)

        sig_params = []
        try:
            sig_params = list(inspect.signature(target_fn).parameters.values())
        except Exception:
            pass
        is_tree_code = bool(re.search(r'\\bTreeNode\\b|\\.left\\b|\\.right\\b', __USER_CODE__))
        is_list_code = bool(re.search(r'\\bListNode\\b|\\.next\\b', __USER_CODE__))
        tree_names = {'root', 'p', 'q', 'subRoot', 't1', 't2', 'tree', 'node', 'arg0'}
        list_names = {'head', 'l1', 'l2', 'list1', 'list2', 'headA', 'headB', 'arg0'}

        for case_i, b64_line in enumerate(raw_lines):
            t0 = time.perf_counter()
            try:
                case_in = base64.b64decode(b64_line).decode('utf-8')
                parsed_args = __ch_parse_input(case_in)
                final_args = []
                for idx, (arg_name, arg_val) in enumerate(parsed_args):
                    param = sig_params[idx] if idx < len(sig_params) else None
                    ann_str = str(param.annotation) if param and param.annotation is not inspect.Parameter.empty else ''
                    p_name = param.name if param else arg_name
                    if isinstance(arg_val, list):
                        if 'TreeNode' in ann_str or (is_tree_code and (p_name in tree_names or idx == 0)):
                            arg_val = __ch_build_tree(arg_val)
                        elif 'ListNode' in ann_str or (is_list_code and (p_name in list_names or idx == 0)):
                            arg_val = __ch_build_list(arg_val)
                    final_args.append(arg_val)
                res = target_fn(*final_args)
                out_str = __ch_serialize_output(res) if res is not None else (__ch_serialize_output(final_args[0]) if len(final_args) > 0 else "")
                ms = (time.perf_counter() - t0) * 1000.0
                print('__CH_RES__:' + json.dumps({'i': case_i, 'ok': True, 'out': out_str, 'ms': ms, 'err': None}, separators=(',', ':')))
            except Exception as case_err:
                ms = (time.perf_counter() - t0) * 1000.0
                print('__CH_RES__:' + json.dumps({'i': case_i, 'ok': False, 'out': '', 'ms': ms, 'err': str(case_err)}, separators=(',', ':')))
`;

    return single.slice(0, idx) + batchLoop + single.slice(endIdx);
}

function buildJavaBatchHarness(userCode, fnName) {
    const single = buildJavaHarness(userCode, fnName);
    const startMarker = '        java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.InputStreamReader(System.in));';
    const endMarker = '    private static java.util.List<String> extractTokens(String input) {';
    const startIdx = single.indexOf(startMarker);
    const endIdx = single.indexOf(endMarker);
    if (startIdx === -1 || endIdx === -1) return null;

    const batchMain = `        java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.InputStreamReader(System.in));
        java.util.List<String> encodedCases = new java.util.ArrayList<>();
        String line;
        while ((line = reader.readLine()) != null) {
            if (!line.trim().isEmpty()) encodedCases.add(line.trim());
        }
        Class<?> clazz = Class.forName("Solution");
        java.lang.reflect.Method[] methods = clazz.getDeclaredMethods();
        java.io.PrintStream origOut = System.out;

        for (int caseIdx = 0; caseIdx < encodedCases.size(); caseIdx++) {
            long t0 = System.nanoTime();
            try {
                String input = new String(java.util.Base64.getDecoder().decode(encodedCases.get(caseIdx)), java.nio.charset.StandardCharsets.UTF_8).trim();
                java.util.List<String> rawTokens = extractTokens(input);
                int argCount = rawTokens.size();
                java.lang.reflect.Method targetMethod = null;
                for (java.lang.reflect.Method m : methods) {
                    if (java.lang.reflect.Modifier.isPublic(m.getModifiers()) && m.getName().equals("${fnName}") && m.getParameterCount() == argCount) {
                        targetMethod = m; break;
                    }
                }
                if (targetMethod == null) {
                    for (java.lang.reflect.Method m : methods) {
                        if (java.lang.reflect.Modifier.isPublic(m.getModifiers()) && !m.getName().startsWith("$") && m.getParameterCount() == argCount) {
                            targetMethod = m; break;
                        }
                    }
                }
                if (targetMethod == null) {
                    for (java.lang.reflect.Method m : methods) {
                        if (java.lang.reflect.Modifier.isPublic(m.getModifiers()) && m.getName().equals("${fnName}")) {
                            targetMethod = m; break;
                        }
                    }
                }
                if (targetMethod == null) {
                    for (java.lang.reflect.Method m : methods) {
                        if (java.lang.reflect.Modifier.isPublic(m.getModifiers()) && !m.getName().startsWith("$")) {
                            targetMethod = m; break;
                        }
                    }
                }
                if (targetMethod == null) throw new RuntimeException("No public method found in Solution class");

                Object instance = clazz.getDeclaredConstructor().newInstance();
                Class<?>[] paramTypes = targetMethod.getParameterTypes();
                java.lang.reflect.Type[] genericTypes = targetMethod.getGenericParameterTypes();
                Object[] invokeArgs = new Object[paramTypes.length];
                for (int i = 0; i < paramTypes.length; i++) {
                    String token = i < rawTokens.size() ? rawTokens.get(i) : "";
                    invokeArgs[i] = convertToken(token, paramTypes[i], genericTypes[i]);
                }

                java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
                System.setOut(new java.io.PrintStream(baos, true, java.nio.charset.StandardCharsets.UTF_8));
                Object result = targetMethod.invoke(instance, invokeArgs);
                if (result != null) {
                    printResult(result);
                } else if (targetMethod.getReturnType() == void.class && invokeArgs.length > 0) {
                    printResult(invokeArgs[0]);
                } else if (targetMethod.getReturnType() == TreeNode.class || targetMethod.getReturnType() == ListNode.class) {
                    System.out.println("[]");
                } else {
                    System.out.println("null");
                }
                System.setOut(origOut);
                String outStr = baos.toString(java.nio.charset.StandardCharsets.UTF_8).trim();
                double ms = (System.nanoTime() - t0) / 1_000_000.0;
                origOut.println("__CH_RES__:{\\"i\\":" + caseIdx + ",\\"ok\\":true,\\"out\\":\\"" + escapeJsonStr(outStr) + "\\",\\"ms\\":" + ms + ",\\"err\\":null}");
            } catch (Throwable ex) {
                System.setOut(origOut);
                Throwable cause = ex.getCause() != null ? ex.getCause() : ex;
                double ms = (System.nanoTime() - t0) / 1_000_000.0;
                String msg = cause.getMessage() != null ? cause.getMessage() : cause.toString();
                origOut.println("__CH_RES__:{\\"i\\":" + caseIdx + ",\\"ok\\":false,\\"out\\":\\"\\",\\"ms\\":" + ms + ",\\"err\\":\\"" + escapeJsonStr(msg) + "\\"}");
            }
        }
    }

    private static String escapeJsonStr(String s) {
        if (s == null) return "";
        return s.replace("\\\\", "\\\\\\\\").replace("\\"", "\\\\\\"").replace("\\n", "\\\\n").replace("\\r", "\\\\r").replace("\\t", "\\\\t");
    }

`;

    return single.slice(0, startIdx) + batchMain + single.slice(endIdx);
}

/**
 * Wraps user code in a single-process batch harness (JS, Python, Java) when supported.
 * Returns null if the code already has a custom main() or language doesn't use batch harness.
 */
codeDriver.wrapBatch = function (code, language) {
    if (!codeDriver.needsDriver(code, language)) {
        return null;
    }

    const lang = (language || '').toLowerCase().trim();
    const fnName = codeDriver.extractFunctionName(code, lang);

    if (lang === 'javascript' || lang === 'js') {
        return buildJsBatchHarness(code, fnName);
    }
    if (lang === 'python' || lang === 'py') {
        return buildPythonBatchHarness(code, fnName);
    }
    if (lang === 'java') {
        return buildJavaBatchHarness(code, fnName);
    }

    return null;
};

/**
 * Converts a problem title to camelCase identifier (e.g. "Two Sum" -> "twoSum")
 */
codeDriver.toCamelCase = function (str) {
    if (!str) return 'solution';
    const words = str
        .replace(/[^a-zA-Z0-9\s]/g, ' ')
        .trim()
        .split(/\s+/);
    if (!words.length || !words[0]) return 'solution';
    return words.map((w, i) => {
        const l = w.toLowerCase();
        return i === 0 ? l : l.charAt(0).toUpperCase() + l.slice(1);
    }).join('');
};

/**
 * Generates clean starter code for a problem on-the-fly.
 */
codeDriver.generateStarterCode = function (title, language, params = ['nums', 'target']) {
    const lang = (language || '').toLowerCase().trim();
    const fnName = codeDriver.toCamelCase(title) || 'solution';
    const paramList = params.join(', ');

    switch (lang) {
        case 'javascript':
        case 'js':
            return `/**\n * @param {any} ${params.join('\n * @param {any} ')}\n * @return {any}\n */\nfunction ${fnName}(${paramList}) {\n    // Write your code here\n    \n};`;

        case 'python':
        case 'py':
            return `class Solution:\n    def ${fnName}(self, ${paramList}):\n        # Write your code here\n        pass\n`;

        case 'java':
            return `class Solution {\n    public Object ${fnName}(${params.map(p => 'Object ' + p).join(', ')}) {\n        // Write your code here\n        return null;\n    }\n}`;

        case 'cpp':
        case 'c++':
            return `#include <iostream>\n#include <vector>\n#include <string>\n#include <algorithm>\n#include <unordered_map>\nusing namespace std;\n\nclass Solution {\npublic:\n    // Write your code here\n};\n`;

        default:
            return `// Write your solution here\n`;
    }
};

module.exports = codeDriver;
