/**
 * Phase 22 — Coding Sandbox Gehra (2026-12-13).
 * Project scaffold (file list + starter content), test loop on the
 * existing safe snippet runner (run -> compare expected -> repair ->
 * run again), honest scope: small safe snippets run here; a full
 * repo agent / arbitrary code execution does NOT run on Vercel.
 */
import { extractCodeBlock, runSafeSnippetWithRepair } from "./code";

export interface ScaffoldFile { path: string; content: string; }
export interface ProjectScaffold { name: string; files: ScaffoldFile[]; runSteps: string[]; }

export function buildScaffold(task: string): ProjectScaffold {
  const name = (task.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "") || "zaara-project").slice(0, 40).toLowerCase();
  return {
    name,
    files: [
      { path: "README.md", content: `# ${name}\n\n${task.trim()}\n\nCreated & Architected by Sanni Thakur | Assisted by Zaara AI\n` },
      { path: "main.py", content: `"""${task.trim().slice(0, 80)}"""\n\n\ndef main():\n    print("Namaste, ${name} shuru!")\n\n\nif __name__ == "__main__":\n    main()\n` },
      { path: "test_main.py", content: `from main import main\n\n\ndef test_main_runs():\n    main()  # should not raise\n` },
    ],
    runSteps: ["python main.py", "python -m pytest -q  (agar pytest installed hai)"],
  };
}

export interface TestLoopResult {
  ok: boolean;
  attempts: { output: string; repaired: boolean; passed: boolean }[];
  finalOutput: string;
  note: string;
}

/** Run -> compare with expected (if given) -> repair typos -> run again. Max 3 attempts. */
export function runTestLoop(code: string, language = "python", expected?: string): TestLoopResult {
  const attempts: TestLoopResult["attempts"] = [];
  let current = code;
  for (let i = 0; i < 3; i++) {
    const run = runSafeSnippetWithRepair(current, language);
    const output = (run.output ?? "").trim();
    const passed = expected ? output.includes(expected.trim()) : run.ok;
    attempts.push({ output, repaired: Boolean(run.repaired), passed });
    if (passed) return { ok: true, attempts, finalOutput: output, note: `Test pass attempt ${i + 1} me.` };
    if (!run.repaired && i > 0) break;
    current = run.ranCode ?? current;
    if (run.ok && expected) break; // ran fine, output differs — honest stop
  }
  const last = attempts[attempts.length - 1];
  return {
    ok: false,
    attempts,
    finalOutput: last?.output ?? "",
    note: expected
      ? "Output expected se nahi mila — imaandaari se bata rahi hoon, andaza nahi. Code badal kar phir test karo."
      : "Snippet safe sandbox me nahi chala — poora project apne computer/Colab par chalao, main script taiyaar dungi.",
  };
}

export type CodingCommand =
  | { kind: "scaffold"; task: string }
  | { kind: "test-loop"; code: string; expected?: string };

export function detectCodingCommand(text: string): CodingCommand | null {
  const t = text.toLowerCase();
  if (/(coding sandbox|project scaffold|project structure|poora project).*(banao|banana|chahiye|do)|scaffold banao/.test(t)) {
    const task = text.replace(/.*?(banao|banana|chahiye|do)[:\s-]*/i, "").trim();
    return { kind: "scaffold", task: task || "mera project" };
  }
  if (/(test chalao|test loop|sandbox me chalao|run (the )?tests?)/.test(t)) {
    const block = extractCodeBlock(text);
    if (block) {
      const exp = text.match(/expected[:\s]+(.+)/i)?.[1]?.trim();
      return { kind: "test-loop", code: block.code, expected: exp };
    }
    return { kind: "test-loop", code: "" };
  }
  return null;
}

export function codingReply(cmd: CodingCommand, locale: "hi" | "en"): string {
  if (cmd.kind === "scaffold") {
    const s = buildScaffold(cmd.task);
    const files = s.files.map((f) => `### ${f.path}\n\`\`\`\n${f.content}\`\`\``).join("\n\n");
    return locale === "hi"
      ? `Project scaffold taiyaar hai — "${s.name}" (${s.files.length} file). Imaandaari: poora repo agent yahan nahi chalta; ye file apne computer par banao, phir chalao:\n${s.runSteps.map((r) => `• ${r}`).join("\n")}\n\n${files}`
      : `Project scaffold ready — "${s.name}" (${s.files.length} files). Honestly: a full repo agent does not run here; create these files on your computer, then run:\n${s.runSteps.map((r) => `• ${r}`).join("\n")}\n\n${files}`;
  }
  if (!cmd.code)
    return locale === "hi"
      ? "Test chalane ke liye code bhejo — code block me, aur chaaho to \"expected: <output>\" bhi likho. Chhota safe snippet main yahi chala kar test kar dungi."
      : "Send the code in a code block to run the test — add \"expected: <output>\" if you like. I run small safe snippets right here.";
  const r = runTestLoop(cmd.code, "python", cmd.expected);
  const tries = r.attempts.map((a, i) => `Attempt ${i + 1}: ${a.passed ? "✅ pass" : "❌ fail"}${a.repaired ? " (typo repair hua)" : ""} — output: ${a.output || "(khaali)"}`).join("\n");
  return `${r.ok ? "✅" : "⚠️"} ${r.note}\n${tries}`;
}

export const CODING_GUIDANCE_EN = `Coding sandbox (Phase 22): project scaffolds and a run-compare-repair test loop on small safe snippets run in chat; a full repo agent or arbitrary execution does not run on Vercel — say so plainly and give the local/Colab steps. Never claim a test passed unless the sandbox output proves it.`;
export const CODING_GUIDANCE_HI = `Coding sandbox (Phase 22): project scaffold aur chhote safe snippet par run-compare-repair test loop chat me chalta hai; poora repo agent ya manchaaha code Vercel par nahi chalta — saaf bolo aur local/Colab steps do. Test pass ka daava tabhi karo jab sandbox output saabit kare.`;
