import type { Locale } from "@/lib/types";
/**
 * Zaara Code Assistant — Step 8 (OpenJarvis native_openhands / CodeAct
 * pattern, re-implemented in TypeScript, OWNER-ONLY, sandboxed).
 *
 * What it is:
 * - Write / explain / fix code in Python, JavaScript, TypeScript, Java,
 *   C/C++, Go, Rust, SQL, HTML/CSS — complete code in a fenced block,
 *   with a short explanation in the user's own language.
 * - Run SMALL safe snippets in a pure-TypeScript sandbox interpreter
 *   (lib/code.ts, no eval(), no Function(), no shell, no file system,
 *   no network). Only a tiny safe subset runs: assignments, print(),
 *   arithmetic, strings, len(), range() loops. Anything else is
 *   refused honestly as "unsupported in the sandbox", never faked.
 *
 * What it is NOT:
 * - Not a full Python/Node runtime, not Docker, not a shell. It cannot
 *   install packages, read/write files, call APIs, or run a whole app.
 *   Full CodeAct on the owner's own machine (Docker --network none)
 *   is the OpenJarvis pattern for that — this is the safe web version.
 * - Never runs code that deletes files, reads env/secrets, or calls
 *   external APIs. Unsafe requests are refused plainly with a safe
 *   alternative.
 */

export type CodeIntentKind = "write" | "explain" | "fix" | "run" | null;

export interface CodeIntent {
  kind: Exclude<CodeIntentKind, null>;
  language: string;
  /** Fenced ``` code block from the user's message, if any. */
  code?: string;
  /** The task in the user's own words (code block removed). */
  task: string;
}

const LANGUAGES: { id: string; aliases: string[] }[] = [
  { id: "python", aliases: ["python", "py", "पाइथन"] },
  { id: "javascript", aliases: ["javascript", "js", "node", "nodejs"] },
  { id: "typescript", aliases: ["typescript", "ts"] },
  { id: "java", aliases: ["java"] },
  { id: "c++", aliases: ["c++", "cpp", "c plus plus"] },
  { id: "c", aliases: ["\bc\b", "c language"] },
  { id: "go", aliases: ["golang", "go language"] },
  { id: "rust", aliases: ["rust"] },
  { id: "sql", aliases: ["sql", "mysql", "postgres"] },
  { id: "html", aliases: ["html", "css", "web page", "website"] },
];

const WRITE_SIGNALS = [
  "code likho", "code likh", "code banao", "code bana", "program likho",
  "program banao", "function likho", "function banao", "write code",
  "write a program", "write a function", "code likh do", "code bana do",
  "script likho", "script banao", "code chahiye", "code de do",
];
const EXPLAIN_SIGNALS = [
  "code samjhao", "code ko samjhao", "is code ko samjhao", "ye code samjhao",
  "explain this code", "explain the code", "code ka matlab", "code kya karta",
  "ye code kya karta", "code samjha do", "samjhao ye code", "bug samjhao",
  "output batao aur samjhao", "output bhi batao", "samjha kar batao",
];
const FIX_SIGNALS = [
  "error fix karo", "error theek karo", "bug fix karo", "code fix karo",
  "is code me error", "code me error hai", "fix this code", "fix the code",
  "code theek karo", "galti theek karo", "debug karo", "bug theek",
  "bug sahi karo", "theek karke samjhao", "theek karke batao",
  "sahi karke samjhao", "galti batao aur theek",
];
/** Explicit "run it" asks — these go to the safe sandbox. */
const RUN_SIGNALS = [
  "code chalao", "ye code chalao", "is code ko chalao", "run this code",
  "run the code", "code run karo", "code chala do", "chala kar dikhao",
  "run karke dikhao",
];
/**
 * "Tell me the output" asks — with code pasted these are trace/explain
 * asks for the model, NOT sandbox runs (live failure 2026-12-14:
 * "Is Python code ka output batao aur bug theek karke samjhao" hit
 * the run branch and Zaara only asked for the code to be resent).
 */
const OUTPUT_SIGNALS = [
  "output dikhao", "code ka output", "output batao", "output kya",
  "kya output aayega", "output hoga",
];

/** Extract the first fenced ``` code block, if the user pasted one. */
export function extractCodeBlock(text: string): { language: string; code: string } | null {
  const m = /```(\w*)\s*\n([\s\S]*?)```/.exec(text ?? "");
  if (!m) return null;
  return { language: (m[1] ?? "").toLowerCase(), code: (m[2] ?? "").trim() };
}

const CODE_LINE_RE =
  /^\s*(def\s+\w+\s*\(|class\s+\w+|function\s+\w+\s*\(|import\s+[\w.]+|from\s+[\w.]+\s+import|print\s*\(|console\.log\s*\(|return\b|if\s+.+:\s*$|elif\s+.+:\s*$|else\s*:\s*$|for\s+.+:\s*$|while\s+.+:\s*$|try\s*:\s*$|except\b.*:\s*$|with\s+.+:\s*$|[A-Za-z_]\w*(?:\.\w+)?\s*(?:\+=|-=|\*=|\/=|=)\s*\S|.*\.\w+\s*\(.*\)\s*$|[}\])]+\s*;?\s*$)/;

/**
 * Extract pasted code that has NO ``` fence (live failure
 * 2026-12-14: the mutable-default question pasted raw Python lines,
 * extractCodeBlock found nothing, and Zaara asked for a resend).
 * Finds the first..last code-looking line, keeps indentation and
 * order exactly, and returns the surrounding prose as the task.
 * Needs at least two code lines so ordinary chat never matches.
 */
export function extractUnfencedCode(
  text: string,
): { language: string; code: string; task: string } | null {
  const lines = (text ?? "").split("\n");
  const codeIdx: number[] = [];
  lines.forEach((line, i) => {
    if (line.trim() && CODE_LINE_RE.test(line)) codeIdx.push(i);
  });
  if (codeIdx.length < 2) return null;
  const start = codeIdx[0];
  const end = codeIdx[codeIdx.length - 1];
  const code = lines.slice(start, end + 1).join("\n").trim();
  if (code.length < 15) return null;
  const task = [...lines.slice(0, start), ...lines.slice(end + 1)]
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  const language = /\bdef\s+\w+\s*\(|\bprint\s*\(/.test(code)
    ? "python"
    : /console\.log|function\s+\w+\s*\(/.test(code)
      ? "javascript"
      : "";
  return { language, code, task };
}

export function detectCodeLanguage(text: string): string {
  const lower = (text ?? "").toLowerCase();
  const block = extractCodeBlock(text);
  if (block?.language) return block.language;
  for (const lang of LANGUAGES) {
    if (lang.aliases.some((a) => lower.includes(a))) return lang.id;
  }
  return "python";
}

/** True when the message is a code request (write / explain / fix / run). */
export function detectCodeIntent(text: string): CodeIntent | null {
  const lower = (text ?? "").toLowerCase();
  const block = extractCodeBlock(text);
  const unfenced = block ? null : extractUnfencedCode(text);
  const code = block?.code ?? unfenced?.code;
  const task = block
    ? (text ?? "").replace(/```[\s\S]*?```/g, " ").replace(/\s+/g, " ").trim()
    : unfenced
      ? unfenced.task
      : (text ?? "").replace(/\s+/g, " ").trim();
  const language =
    block?.language || unfenced?.language || detectCodeLanguage(text);
  const has = (signals: string[]) => signals.some((s) => lower.includes(s));
  // Generic fix/explain wording ("theek karke batao") only counts as
  // a code ask when code is pasted or code words are present — a
  // science "samjha kar batao" must never become a code request.
  const codeContext = Boolean(code) || /\b(code|python|program|bug|debug)\b/i.test(lower);
  // Precedence (live failure 2026-12-14): fix/explain BEAT run/output.
  // "code ka output batao aur bug theek karke samjhao" is a fix ask
  // that also wants the traced output — the model answers it with
  // the code instruction, never the sandbox resend request.
  if (codeContext && has(FIX_SIGNALS)) {
    return { kind: "fix", language, ...(code ? { code } : {}), task };
  }
  if (codeContext && has(EXPLAIN_SIGNALS)) {
    return { kind: "explain", language, ...(code ? { code } : {}), task };
  }
  if (has(RUN_SIGNALS)) {
    return { kind: "run", language, ...(code ? { code } : {}), task };
  }
  if (has(OUTPUT_SIGNALS)) {
    // Output ask WITH pasted code = trace it (explain). Without code
    // there is nothing to trace — ask for the code via the run path.
    return code
      ? { kind: "explain", language, code, task }
      : { kind: "run", language, task };
  }
  if (has(WRITE_SIGNALS)) {
    return { kind: "write", language, task };
  }
  // Pasted code (fenced or raw) + a question about it = explain.
  if (code && code.length > 20 && /kya|kaise|kyun|why|how|what|samjhao|explain|matlab|output|bug/i.test(task)) {
    return { kind: "explain", language, code, task };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Safety — unsafe code is refused, never run                          */
/* ------------------------------------------------------------------ */

const UNSAFE_PATTERNS: { re: RegExp; why: string }[] = [
  { re: /\brm\s+-rf\b|os\.remove|os\.unlink|shutil\.rmtree|fs\.unlink|del\s+\//, why: "delete files" },
  { re: /subprocess|os\.system|os\.popen|child_process|exec\(|eval\(|__import__|import\s+os\b|import\s+sys\b|import\s+subprocess/, why: "shell / system access" },
  { re: /process\.env|os\.environ|getenv|\.env|OPENAI_API_KEY|GROQ_API_KEY|password|secret/i, why: "env / secrets" },
  { re: /fetch\(|axios|requests\.|urllib|socket|http\.request|XMLHttpRequest/, why: "network calls" },
  { re: /keylogger|steal|hack|phishing|malware|virus|ransomware|password\s+steal/i, why: "malware / hacking" },
  { re: /open\([^)]*["'][wa]["']|writeFile|createWriteStream/, why: "file writes" },
];

export function checkCodeSafety(code: string): { safe: boolean; reason?: string } {
  for (const p of UNSAFE_PATTERNS) {
    if (p.re.test(code ?? "")) return { safe: false, reason: p.why };
  }
  return { safe: true };
}

export function unsafeCodeReply(locale: Locale, reason: string): string {
  return locale === "hi"
    ? `Ye code main nahi chala sakti — isme ${reason} wali cheez hai, jo mere sandbox me mana hai. Main tumhare file, password ya paise ko khatre me nahi daal sakti. Batao, iska safe wala version likh dun?`
    : `I can't run this code — it involves ${reason}, which is not allowed in my sandbox. I won't risk your files, passwords or money. Shall I write a safe version of it instead?`;
}

/* ------------------------------------------------------------------ */
/* Safe sandbox — pure TS interpreter, NO eval / Function / shell      */
/* ------------------------------------------------------------------ */

export interface RunResult {
  ok: boolean;
  output: string;
  /** "ok" | "unsafe" | "unsupported" | "too-long" | "error" */
  detail: string;
}

const RUN_MAX_LINES = 50;
const RUN_MAX_CHARS = 2000;
const RUN_MAX_OUTPUT_CHARS = 1000;
const RUN_MAX_LOOP = 1000;

type Value = number | string | boolean | number[];

function isNum(v: Value): v is number {
  return typeof v === "number";
}

function isList(v: Value): v is number[] {
  return Array.isArray(v);
}

/** Statistics over a number list — the Coder's analysis tools. */
export function listStats(values: number[]): {
  count: number;
  sum: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  stdev: number;
} {
  const clean = values.filter((v) => Number.isFinite(v));
  const count = clean.length;
  if (count === 0) return { count: 0, sum: 0, mean: 0, median: 0, min: 0, max: 0, stdev: 0 };
  const sum = clean.reduce((a, b) => a + b, 0);
  const mean = sum / count;
  const sorted = [...clean].sort((a, b) => a - b);
  const mid = Math.floor(count / 2);
  const median = count % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const variance = clean.reduce((a, b) => a + (b - mean) ** 2, 0) / count;
  return {
    count,
    sum,
    mean,
    median,
    min: sorted[0],
    max: sorted[count - 1],
    stdev: Math.sqrt(variance),
  };
}

function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(4)));
}

/**
 * Deterministic data analysis the Coder can show its working for:
 * count/sum/mean/median/min/max/stdev as a small table. Pure maths
 * on numbers the user/task actually gave — nothing invented.
 */
export function analyzeNumbers(values: number[]): string {
  const s = listStats(values);
  if (s.count === 0) return "No numbers to analyse.";
  return [
    `count = ${s.count}`,
    `sum = ${fmtNum(s.sum)}`,
    `mean = ${fmtNum(s.mean)}`,
    `median = ${fmtNum(s.median)}`,
    `min = ${fmtNum(s.min)}`,
    `max = ${fmtNum(s.max)}`,
    `stdev = ${fmtNum(s.stdev)}`,
  ].join("\n");
}

/**
 * Pull a number list out of a task ("data: 12, 15, 9, 21 analyse
 * karo" / "[3, 5, 8]"). Returns [] when there is no clear list —
 * the Coder never invents data to analyse.
 */
export function extractNumberList(text: string): number[] {
  const bracket = /\[([\d\s.,-]+)\]/.exec(text ?? "");
  const source = bracket?.[1] ?? "";
  const fromBracket = source
    .split(/[,\s]+/)
    .map((s) => Number(s))
    .filter((n) => Number.isFinite(n));
  if (fromBracket.length >= 3) return fromBracket.slice(0, 200);
  const runs = (text ?? "").match(/(?:-?\d+(?:\.\d+)?\s*,\s*){2,}-?\d+(?:\.\d+)?/g) ?? [];
  let best: number[] = [];
  for (const run of runs) {
    const nums = run.split(",").map((s) => Number(s.trim())).filter((n) => Number.isFinite(n));
    if (nums.length > best.length) best = nums;
  }
  return best.length >= 3 ? best.slice(0, 200) : [];
}

/**
 * Tiny expression evaluator: numbers, strings, number lists
 * ([1, 2, 3] — data analysis), variables, + - * / % **, brackets,
 * len()/str()/int() and statistics: sum/mean/median/min/max/stdev
 * over a list, sqrt/abs/round over a number. Still no eval, no
 * imports, no files, no network — only these tokens exist.
 */
function evalExpr(expr: string, vars: Map<string, Value>): Value {
  const tokens: string[] = [];
  const re = /\s*(\d+\.\d+|\d+|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[A-Za-z_][A-Za-z0-9_]*|\*\*|[+\-*/%(),[\].])/g;
  let m: RegExpExecArray | null;
  let last = 0;
  while ((m = re.exec(expr)) !== null) {
    if (m.index !== last) throw new Error("unsupported expression");
    tokens.push(m[1]);
    last = m.index + m[0].length;
  }
  if (last !== expr.trim().length && expr.trim() !== "") throw new Error("unsupported expression");
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  function parsePrimary(): Value {
    const t = next();
    if (t === undefined) throw new Error("empty expression");
    if (t === "(") {
      const v = parseAdd();
      if (next() !== ")") throw new Error("missing )");
      return v;
    }
    if (t === "-") {
      const v = parsePrimary();
      if (!isNum(v)) throw new Error("minus needs a number");
      return -v;
    }
    if (/^\d/.test(t)) return Number(t);
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      return t.slice(1, -1);
    }
    if (t === "[") {
      // Number list literal: [1, 2.5, -3] — analysis data only.
      const items: number[] = [];
      if (peek() === "]") {
        next();
        return items;
      }
      for (;;) {
        const item = parseAdd();
        if (!isNum(item)) throw new Error("list holds numbers only");
        items.push(item);
        if (items.length > 500) throw new Error("list too long");
        const sep = next();
        if (sep === "]") break;
        if (sep !== ",") throw new Error("missing , or ] in list");
      }
      return items;
    }
    // np.linspace(a, b, n) / np.arange(a, b, step) / np.array([...]) /
    // np.median/mean/std/sum/min/max(list) / np.pi — the exoplanet
    // feedback bug (2026-12-13) was generated code writing
    // np.np.linspace; the repair pass fixes the typo and this
    // sandbox now really runs the corrected numpy basics.
    if (t === "np" && peek() === ".") {
      next(); // .
      const fn = next() ?? "";
      if (fn === "pi") return Math.PI;
      if (fn === "e") return Math.E;
      if (next() !== "(") throw new Error("missing (");
      const args: Value[] = [];
      if (peek() !== ")") {
        for (;;) {
          args.push(parseAdd());
          if (peek() === ",") { next(); continue; }
          break;
        }
      }
      if (next() !== ")") throw new Error("missing )");
      const nums = args.map((a) => (isNum(a) ? a : NaN));
      const needNums = () => {
        if (nums.some((n) => !Number.isFinite(n))) throw new Error(`np.${fn}() needs numbers`);
      };
      if (fn === "linspace") {
        needNums();
        const [a, b, nRaw] = nums;
        const n = Math.floor(nRaw ?? 50);
        if (a === undefined || b === undefined || n < 1 || n > 500) throw new Error("np.linspace needs start, stop, 1-500 points");
        if (n === 1) return [a];
        return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
      }
      if (fn === "arange") {
        needNums();
        const [a, b, stepRaw] = nums.length === 1 ? [0, nums[0], 1] : nums;
        const step = stepRaw ?? 1;
        if (a === undefined || b === undefined || step === 0) throw new Error("np.arange needs start, stop, step");
        const out: number[] = [];
        for (let v = a; step > 0 ? v < b : v > b; v += step) {
          out.push(Number(v.toFixed(10)));
          if (out.length > 500) throw new Error("np.arange result too long");
        }
        return out;
      }
      if (fn === "array") {
        if (!isList(args[0])) throw new Error("np.array needs a number list");
        return args[0];
      }
      if (fn === "median" || fn === "mean" || fn === "std" || fn === "sum" || fn === "min" || fn === "max") {
        if (!isList(args[0])) throw new Error(`np.${fn}() needs a number list`);
        const st = listStats(args[0]);
        return fn === "std" ? st.stdev : st[fn];
      }
      if (fn === "sqrt" || fn === "exp" || fn === "log" || fn === "sin" || fn === "cos") {
        needNums();
        if (nums[0] === undefined) throw new Error(`np.${fn}() needs a number`);
        return Math[fn](nums[0]);
      }
      throw new Error(`unsupported numpy function: ${fn}`);
    }
    // math.exp(x) / math.sqrt(x) / math.pi — FIX (live failure
    // 2026-12-12): protein-folding code used math.exp, the sandbox
    // knew no dotted names, nothing ran, and a guessed energy range
    // was delivered. The safe maths library is now real.
    if (t === "math" && peek() === ".") {
      next(); // .
      const fn = next() ?? "";
      if (fn === "pi") return Math.PI;
      if (fn === "e") return Math.E;
      const MATH_FNS: Record<string, (n: number) => number> = {
        exp: Math.exp, log: Math.log, log10: Math.log10, sqrt: Math.sqrt,
        sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin,
        acos: Math.acos, atan: Math.atan, floor: Math.floor,
        ceil: Math.ceil, fabs: Math.abs, abs: Math.abs,
      };
      const f = MATH_FNS[fn];
      if (!f) throw new Error(`unsupported math function: ${fn}`);
      if (next() !== "(") throw new Error("missing (");
      const arg = parseAdd();
      if (next() !== ")") throw new Error("missing )");
      const n = Number(arg);
      if (!Number.isFinite(n)) throw new Error(`math.${fn}() needs a number`);
      return f(n);
    }
    if (t === "pi") return Math.PI;
    if (
      t === "len" || t === "str" || t === "int" || t === "float" ||
      t === "sum" || t === "mean" || t === "median" || t === "min" ||
      t === "max" || t === "stdev" || t === "sqrt" || t === "abs" || t === "round" ||
      t === "exp" || t === "log" || t === "sin" || t === "cos" || t === "tan" ||
      t === "floor" || t === "ceil"
    ) {
      if (next() !== "(") throw new Error("missing (");
      const arg = parseAdd();
      if (next() !== ")") throw new Error("missing )");
      if (t === "len") return typeof arg === "string" || isList(arg) ? arg.length : 0;
      if (t === "str") return isList(arg) ? `[${arg.join(", ")}]` : String(arg);
      if (t === "sum" || t === "mean" || t === "median" || t === "min" || t === "max" || t === "stdev") {
        if (!isList(arg)) throw new Error(`${t}() needs a number list`);
        return listStats(arg)[t === "sum" ? "sum" : t];
      }
      const n = Number(arg);
      if (!Number.isFinite(n)) throw new Error(`${t}() needs a number`);
      if (t === "int") return Math.trunc(n);
      if (t === "float") return n;
      if (t === "exp") return Math.exp(n);
      if (t === "log") return Math.log(n);
      if (t === "sin") return Math.sin(n);
      if (t === "cos") return Math.cos(n);
      if (t === "tan") return Math.tan(n);
      if (t === "floor") return Math.floor(n);
      if (t === "ceil") return Math.ceil(n);
      if (t === "sqrt") {
        if (n < 0) throw new Error("sqrt of negative");
        return Math.sqrt(n);
      }
      if (t === "abs") return Math.abs(n);
      return Math.round(n * 10000) / 10000;
    }
    if (/^[A-Za-z_]/.test(t)) {
      if (!vars.has(t)) throw new Error(`unknown name: ${t}`);
      return vars.get(t) as Value;
    }
    throw new Error(`unsupported token: ${t}`);
  }
  function parsePow(): Value {
    let left = parsePrimary();
    while (peek() === "**") {
      next();
      const right = parsePrimary();
      if (!isNum(left) || !isNum(right)) throw new Error("** needs numbers");
      left = Math.pow(left, right);
    }
    return left;
  }
  function parseMul(): Value {
    let left = parsePow();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = next();
      const right = parsePow();
      if (op === "*" && typeof left === "string" && isNum(right)) {
        left = left.repeat(Math.max(0, Math.floor(right)));
      } else if (op === "+" && (typeof left === "string" || typeof right === "string")) {
        left = String(left) + String(right);
      } else if (!isNum(left) || !isNum(right)) {
        throw new Error("maths needs numbers");
      } else if (op === "*") left = left * right;
      else if (op === "/") left = left / right;
      else left = left % right;
    }
    return left;
  }
  function parseAdd(): Value {
    let left = parseMul();
    while (peek() === "+" || peek() === "-") {
      const op = next();
      const right = parseMul();
      if (op === "+" && (typeof left === "string" || typeof right === "string")) {
        left = String(left) + String(right);
      } else if (!isNum(left) || !isNum(right)) {
        throw new Error("maths needs numbers");
      } else if (op === "+") left = left + right;
      else left = left - right;
    }
    return left;
  }
  const v = parseAdd();
  if (pos !== tokens.length) throw new Error("extra tokens");
  return v;
}

function formatValue(v: Value): string {
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(6)));
  if (Array.isArray(v)) return `[${v.map((n) => formatValue(n)).join(", ")}]`;
  return String(v);
}

/**
 * Run a small safe snippet. Supported: `x = <expr>`, `print(<expr>)`,
 * `print("text", x)`, number lists with statistics
 * (`data = [4, 8, 15]`, `print(mean(data))`), `for i in range(n):`
 * with indented body lines.
 * Everything else → unsupported (honest, never faked). No eval, no
 * shell, no FS, no network, no imports — the interpreter only knows
 * the tokens above.
 */
export function runSafeSnippet(code: string, language: string): RunResult {
  const lang = (language ?? "python").toLowerCase();
  if (lang !== "python" && lang !== "javascript" && lang !== "js") {
    return { ok: false, output: "", detail: "unsupported" };
  }
  const lines = (code ?? "").split("\n");
  if (lines.length > RUN_MAX_LINES) return { ok: false, output: "", detail: "too-long" };
  if ((code ?? "").length > RUN_MAX_CHARS) return { ok: false, output: "", detail: "too-long" };
  const safety = checkCodeSafety(code);
  if (!safety.safe) return { ok: false, output: "", detail: "unsafe" };
  // Real Python honesty: math.* without `import math` crashes in
  // real Python, so the sandbox refuses it too — the repair pass
  // (runSafeSnippetWithRepair) adds the import and runs for real.
  if (/\bmath\./.test(code ?? "") && !/^\s*(import\s+math|from\s+math\s+import)/m.test(code ?? "")) {
    return { ok: false, output: "missing import math", detail: "missing-import" };
  }
  // Same honesty for numpy: np.* without the import crashes in real
  // Python; the repair pass adds it and runs for real.
  if (/\bnp\./.test(code ?? "") && !/^\s*import\s+numpy/m.test(code ?? "")) {
    return { ok: false, output: "missing import numpy as np", detail: "missing-import" };
  }

  const vars = new Map<string, Value>();
  const out: string[] = [];
  const pushOut = (s: string) => {
    out.push(s);
    if (out.join("\n").length > RUN_MAX_OUTPUT_CHARS) throw new Error("output too long");
  };

  const runLine = (line: string): void => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("//")) return;
    // import math / from math import exp, sqrt — the safe maths
    // library is built in; the import line is honoured, not refused.
    if (/^import\s+math\s*;?$/.test(trimmed)) return;
    if (/^from\s+math\s+import\s+[A-Za-z_,\s*]+;?$/.test(trimmed)) return;
    // import numpy as np — the sandbox np.* basics are built in.
    if (/^import\s+numpy(\s+as\s+np)?\s*;?$/.test(trimmed)) return;
    // x += expr / x -= expr / x *= expr / x /= expr
    const aug = /^([A-Za-z_][A-Za-z0-9_]*)\s*(\+|-|\*|\/)\=\s*(.+?)\s*;?$/.exec(trimmed);
    if (aug) {
      const cur = vars.get(aug[1]);
      if (cur === undefined || !isNum(cur)) throw new Error(`unknown name: ${aug[1]}`);
      const rhs = evalExpr(aug[3], vars);
      if (!isNum(rhs)) throw new Error("maths needs numbers");
      vars.set(
        aug[1],
        aug[2] === "+" ? cur + rhs : aug[2] === "-" ? cur - rhs : aug[2] === "*" ? cur * rhs : cur / rhs,
      );
      return;
    }
    // print(...) — possibly several comma-separated values.
    const printMatch = /^print\s*\((.*)\)\s*;?\s*$/.exec(trimmed) ?? /^console\.log\s*\((.*)\)\s*;?\s*$/.exec(trimmed);
    if (printMatch) {
      const inner = printMatch[1] ?? "";
      // Split on top-level commas.
      const parts: string[] = [];
      let depth = 0;
      let cur = "";
      for (const ch of inner) {
        if (ch === "(" || ch === "[") depth++;
        if (ch === ")" || ch === "]") depth--;
        if (ch === "," && depth === 0) {
          parts.push(cur);
          cur = "";
        } else cur += ch;
      }
      if (cur.trim()) parts.push(cur);
      pushOut(parts.map((p) => formatValue(evalExpr(p.trim(), vars))).join(" "));
      return;
    }
    // x = <expr>  (also let/const/var x = <expr> for JS)
    const assign = /^(?:let\s+|const\s+|var\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+?)\s*;?$/.exec(trimmed);
    if (assign) {
      vars.set(assign[1], evalExpr(assign[2], vars));
      return;
    }
    throw new Error(`unsupported line: ${trimmed.slice(0, 60)}`);
  };

  try {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      const forMatch = /^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+range\(\s*(\d+)\s*\)\s*:\s*$/.exec(trimmed);
      if (forMatch) {
        const count = Number(forMatch[2]);
        if (count > RUN_MAX_LOOP) return { ok: false, output: "", detail: "too-long" };
        // Body = following indented lines (at least one).
        const body: string[] = [];
        let j = i + 1;
        while (j < lines.length && /^\s+/.test(lines[j]) && lines[j].trim()) {
          body.push(lines[j]);
          j++;
        }
        if (body.length === 0) throw new Error("empty for loop");
        for (let k = 0; k < count; k++) {
          vars.set(forMatch[1], k);
          for (const b of body) runLine(b);
        }
        i = j - 1;
        continue;
      }
      runLine(line);
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "error";
    if (msg === "output too long") return { ok: false, output: "", detail: "too-long" };
    return { ok: false, output: msg, detail: msg.startsWith("unsupported") || msg.startsWith("unknown") ? "unsupported" : "error" };
  }
  return { ok: true, output: out.join("\n").slice(0, RUN_MAX_OUTPUT_CHARS), detail: "ok" };
}

/* ------------------------------------------------------------------ */
/* Static explain — works with NO provider key (no LLM call)           */
/* ------------------------------------------------------------------ */

export function staticExplain(code: string, language: string, locale: Locale): string {
  const lines = code.split("\n").filter((l) => l.trim());
  const funcs = [...code.matchAll(/(?:def|function|const\s+\w+\s*=|let\s+\w+\s*=|public\s+\w+\s+)\s*([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1]);
  const prints = (code.match(/print\(|console\.log\(/g) ?? []).length;
  const loops = (code.match(/\bfor\b|\bwhile\b/g) ?? []).length;
  const head =
    locale === "hi"
      ? `Ye ${language} ka code hai — kul ${lines.length} lines.`
      : `This is ${language} code — ${lines.length} lines in total.`;
  const parts = [head];
  if (funcs.length) {
    parts.push(
      locale === "hi"
        ? `Isme ye function hain: ${[...new Set(funcs)].join(", ")}.`
        : `It defines these functions: ${[...new Set(funcs)].join(", ")}.`,
    );
  }
  if (loops) parts.push(locale === "hi" ? `Isme ${loops} loop hai.` : `It has ${loops} loop(s).`);
  if (prints) parts.push(locale === "hi" ? `Isme ${prints} print/output wali line hai.` : `It has ${prints} print/output line(s).`);
  parts.push(
    locale === "hi"
      ? "Gehri line-by-line samajh ke liye mujhe batao — main poori detail me samjha dungi."
      : "Tell me if you want a deeper line-by-line explanation — I'll go through it in full detail.",
  );
  return parts.join(" ");
}

/* ------------------------------------------------------------------ */
/* Built-in templates — common requests, NO provider key needed        */
/* ------------------------------------------------------------------ */

const TEMPLATES: { match: RegExp; python: string; javascript: string; title: string }[] = [
  {
    match: /fibonacci/i,
    title: "Fibonacci",
    python: `def fibonacci(n):\n    a, b = 0, 1\n    for _ in range(n):\n        print(a, end=" ")\n        a, b = b, a + b\n\nfibonacci(10)`,
    javascript: `function fibonacci(n) {\n  let a = 0, b = 1;\n  for (let i = 0; i < n; i++) {\n    console.log(a);\n    [a, b] = [b, a + b];\n  }\n}\n\nfibonacci(10);`,
  },
  {
    match: /hello|namaste|hi\b/i,
    title: "Hello World",
    python: `print("Hello, Sanni!")`,
    javascript: `console.log("Hello, Sanni!");`,
  },
  {
    match: /calculator|jod|guna|hisab|add|sum/i,
    title: "Simple Calculator",
    python: `def add(a, b):\n    return a + b\n\ndef subtract(a, b):\n    return a - b\n\nprint(add(12, 8))\nprint(subtract(12, 8))`,
    javascript: `function add(a, b) {\n  return a + b;\n}\n\nfunction subtract(a, b) {\n  return a - b;\n}\n\nconsole.log(add(12, 8));\nconsole.log(subtract(12, 8));`,
  },
  {
    match: /prime/i,
    title: "Prime Check",
    python: `def is_prime(n):\n    if n < 2:\n        return False\n    for i in range(2, int(n ** 0.5) + 1):\n        if n % i == 0:\n            return False\n    return True\n\nprint(is_prime(17))`,
    javascript: `function isPrime(n) {\n  if (n < 2) return false;\n  for (let i = 2; i * i <= n; i++) {\n    if (n % i === 0) return false;\n  }\n  return true;\n}\n\nconsole.log(isPrime(17));`,
  },
];

export function templateFor(task: string, language: string): { title: string; code: string } | null {
  for (const t of TEMPLATES) {
    if (t.match.test(task ?? "")) {
      return { title: t.title, code: language === "javascript" || language === "js" || language === "typescript" ? t.javascript : t.python };
    }
  }
  return null;
}

/** System-prompt line for the model when it writes code. */
export function codeSystemInstruction(language: string, kind: string, locale: Locale): string {
  const explainLang = locale === "hi" ? "Hindi (user ki bhasha me)" : "English";
  return (
    `You are also Zaara's code assistant. Task type: ${kind}, language: ${language}. ` +
    `Return COMPLETE runnable code in ONE fenced block (\`\`\`${language} ... \`\`\`), never half-finished, ` +
    `never cut off mid-line. Then give a SHORT explanation in ${explainLang} (2-4 lines): what the code does, ` +
    `how to run it. Keep the code compact so it fits. If the user asked to explain/fix pasted code, ` +
    `quote the fixed code fully in the block. Never run shell commands, never access files/env/secrets. ` +
    `Python/numpy care: write np.linspace / np.arange / np.median — NEVER a doubled module prefix ` +
    `like np.np.linspace (a real bug a user caught, 2026-12-13), and never range() with a float step. ` +
    // Benchmark round 2 (2026-12-14): Zaara stated [10, 20] for BOTH
    // prints (first was [10]) and broke indentation after
    // "if readings is None:". Simulate, don't guess.
    `OUTPUT ACCURACY (benchmark bug, 2026-12-14): before stating any output, silently simulate the ` +
    `code line by line in order and write each print's output separately, exactly as it appears at ` +
    `that moment — a list/dict printed early shows its state THEN, not after later appends/mutations ` +
    `(first print [10], second [10, 20] — never repeat the final state for every print). ` +
    `INDENTATION: exact 4 spaces per level; the line after def/if/elif/else/for/while/try/with is ` +
    `always indented one more level, and dedent only when the block truly ends — re-scan the whole ` +
    `block once before answering. Warm Hinglish explanation stays, but inside the code block only ` +
    `exact syntax matters; explain with one simple everyday example when the user seems to be learning.`
  );
}

/**
 * Missing-import repair — the exact protein-folding failure
 * (2026-12-12): code used math.exp with no `import math`, so in real
 * Python it would crash, and nothing verified the numbers. If a
 * snippet uses math.* without importing math, prepend the import and
 * run the repaired code for real; the repair is reported honestly.
 */
/**
 * Doubled-module-prefix repair — the exact exoplanet feedback bug
 * (2026-12-13): generated code wrote `np.np.linspace`, which crashes
 * in real Python. Collapse np.np. / pd.pd. / plt.plt. / math.math. /
 * lk.lk. back to the single prefix. Safe on prose too, so every
 * model reply passes through it before reaching the user.
 */
export function repairCodeTypos(text: string): string {
  return (text ?? "").replace(/\b(np|pd|plt|math|lk)\.\1\./g, "$1.");
}

/**
 * Reply-level guard: repair the typo inside code fences and inline
 * code only, so a sentence DISCUSSING the np.np.linspace bug keeps
 * its meaning while generated code leaves here runnable.
 */
export function repairCodeTyposInReply(text: string): string {
  const parts = (text ?? "").split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return parts
    .map((part) => (part.startsWith("`") ? repairCodeTypos(part) : part))
    .join("");
}

export function repairSnippet(code: string): { code: string; repaired: boolean; note: string } {
  const notes: string[] = [];
  let src = repairCodeTypos(code ?? "");
  if (src !== (code ?? "")) notes.push("doubled module prefix (np.np. style) was fixed");
  if (/\bmath\./.test(src) && !/^\s*(import\s+math|from\s+math\s+import)/m.test(src)) {
    src = `import math\n${src}`;
    notes.push("missing 'import math' was added before running");
  }
  if (/\bnp\./.test(src) && !/^\s*import\s+numpy/m.test(src)) {
    src = `import numpy as np\n${src}`;
    notes.push("missing 'import numpy as np' was added before running");
  }
  return { code: src, repaired: notes.length > 0, note: notes.join("; ") };
}

export interface RepairedRunResult extends RunResult {
  repaired: boolean;
  repairNote: string;
  /** The exact code that ran (after any repair). */
  ranCode: string;
}

/** Run with one honest repair pass (missing import) before giving up. */
export function runSafeSnippetWithRepair(code: string, language: string): RepairedRunResult {
  const first = runSafeSnippet(code, language);
  if (first.ok) return { ...first, repaired: false, repairNote: "", ranCode: code };
  const fix = repairSnippet(code);
  if (fix.repaired) {
    const second = runSafeSnippet(fix.code, language);
    if (second.ok) {
      return { ...second, repaired: true, repairNote: fix.note, ranCode: fix.code };
    }
    return { ...second, repaired: true, repairNote: fix.note, ranCode: fix.code };
  }
  return { ...first, repaired: false, repairNote: "", ranCode: code };
}

/**
 * Deterministic Critic guard: a computed-result claim (final/minimum
 * energy, result, output + a number or range) with NO verified code
 * run behind it is a guessed number — reject the draft. This is the
 * "Final Minimum Energy: -5 to -7" failure, caught in code, not by
 * hoping the model behaves.
 */
export function guessedResultReject(draft: string, verified: boolean): string | null {
  if (verified) return null;
  const claim =
    /(final|minimum|min\.?|result|output|energy|ऊर्जा|परिणाम)[^\n]{0,50}?(-?\d+(?:\.\d+)?\s*(?:to|-|–|—|se)\s*-?\d+(?:\.\d+)?|:\s*-?\d+(?:\.\d+)?|=\s*-?\d+(?:\.\d+)?)/i;
  if (claim.test(draft ?? "")) {
    return "computed numeric result stated without verified code execution — remove the guessed number, show formula/assumptions only, or state honestly that it could not be run";
  }
  return null;
}
