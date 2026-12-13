/**
 * Phase 17 — Photo-to-video test pack (2026-12-13).
 * In-app checklist so the first real generation test is calm and
 * diagnosable from the phone itself. Generation is real fal.ai
 * only, own photo only, credits are the owner's — nothing here
 * spends anything, fakes a result, or claims a test passed.
 */
export const FAL_TEST_SAMPLE_PROMPT_VIDEO =
  "video banao — meri photo se, halki muskurahat, camera ki taraf dekho, background wahi rakho";
export const FAL_TEST_SAMPLE_PROMPT_IMAGE =
  "image banao — meri photo se, saaf roshni, wahi chehra, wahi kapde";

export const FAL_TEST_CHECKLIST_EN: string[] = [
  "Hard-refresh Zaara so the newest version is running.",
  "Check the fal.ai status below — Connected means the owner key is in Vercel. Not connected = add FAL_KEY in Vercel env first (never in chat).",
  "In chat, attach YOUR OWN clear photo (face visible, good light). Never someone else's face.",
  "Send the sample prompt below exactly, then keep the chat open — progress shows queued → rendering → almost with seconds.",
  "Wait for the video to appear in chat. A real render usually takes about 1–5 minutes on fal.ai.",
  "If it fails, read the real reason Zaara shows (credits, key, refused, too large) and follow the recovery steps below — then write \"video banao\" again; the same photo is reused.",
  "Tell SANNI the result honestly: video aaya ya nahi, kitna waqt laga, galti aayi to exact shabdon me kya likha tha.",
];

export const FAL_TEST_RECOVERY_EN: { code: string; meaning: string; action: string }[] = [
  { code: "no-key", meaning: "No fal.ai key on the server.", action: "Owner adds FAL_KEY in Vercel env, redeploys, hard-refresh, retry." },
  { code: "credits", meaning: "fal.ai balance/credits finished.", action: "Owner tops up fal.ai himself — Zaara never spends or asks for payment details." },
  { code: "bad-key", meaning: "Key rejected by fal.ai.", action: "Owner re-checks FAL_KEY in Vercel env (no spaces), redeploys, retry." },
  { code: "content-refused", meaning: "Model refused this photo/prompt.", action: "Use a clearer own photo, simpler prompt, no other person in frame." },
  { code: "image-too-large", meaning: "Photo file too large.", action: "Send a smaller photo (screenshot of the photo usually works)." },
  { code: "network", meaning: "Render took too long, queue busy, or network dropped.", action: "Wait a few minutes, write \"video banao\" again — same photo is reused." },
];

export const FAL_TEST_NOTE_EN =
  "This pack never spends credits by itself. A video is made only when you send your own photo with a video request in chat, and fal.ai bills the owner's account per generation.";

export const FAL_TEST_GUIDANCE_EN = `Photo-to-video test (Phase 17): if asked how to test video generation, give the Settings checklist: own clear photo, sample prompt, keep chat open, read the real error reason, retry with "video banao". Never claim a generation succeeded without seeing the video; never use another person's face; credits/key are the owner's, never asked in chat.`;
export const FAL_TEST_GUIDANCE_HI = `Photo-to-video test (Phase 17): video test poochhe to Settings checklist batao: apni saaf photo, sample prompt, chat khula rakho, galti ka asli kaaran padho, "video banao" se dobara koshish. Video dekhe bina safalta ka daava kabhi mat karo; dusre ka chehra kabhi nahi; credits/key owner ke hain, chat me kabhi mat mango.`;
