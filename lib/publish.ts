/**
 * Zaara publish clients — YouTube Data API v3 + Instagram Graph API.
 *
 * Full Advanced build. These are REAL API clients, not mocks — but
 * they are HONEST about connection: with no OAuth token in the server
 * env they return { ok: false, detail: "not-connected" } and explain
 * exactly what SANNI must do once. They NEVER fake a successful post.
 *
 * - YouTube: Data API v3 videos.insert, scope youtube.upload, OAuth
 *   refresh token in YOUTUBE_REFRESH_TOKEN (server env only). Upload
 *   needs real video bytes — a URL alone cannot be uploaded to
 *   YouTube, so without file bytes it returns "no-video-file".
 *   Quota (2026): videos.insert 100 calls/day in its own bucket.
 * - Instagram: Graph API v25, container create → poll FINISHED →
 *   publish. Needs INSTAGRAM_USER_ID + INSTAGRAM_ACCESS_TOKEN
 *   (long-lived, 60 days). Account must be Business/Creator.
 *   Video must be a public MP4 URL. API Reels capped at 90s in
 *   some guides — the API, not Zaara, enforces that.
 *
 * No "@/..." imports — type-checkable and smoke-testable alone.
 * No password/OTP is ever read here. Tokens come only from env.
 */

export type PublishPlatform = "youtube" | "instagram";

export interface PublishStatus {
  platform: PublishPlatform;
  connected: boolean;
  /** Human-readable reason when not connected. */
  reason: string;
  /** What SANNI must do once to connect it. */
  connectStep: string;
}

export function youtubeStatus(env: Record<string, string | undefined> = process.env): PublishStatus {
  const hasToken = Boolean(env.YOUTUBE_REFRESH_TOKEN || env.GOOGLE_REFRESH_TOKEN);
  const hasClient = Boolean(env.YOUTUBE_CLIENT_ID && env.YOUTUBE_CLIENT_SECRET);
  if (hasToken && hasClient) {
    return {
      platform: "youtube",
      connected: true,
      reason: "YouTube OAuth token is set on the server.",
      connectStep: "",
    };
  }
  return {
    platform: "youtube",
    connected: false,
    reason: "YouTube account is not connected — no OAuth refresh token on the server.",
    connectStep:
      "SANNI, ek baar Google Cloud me YouTube Data API v3 enable karo, OAuth client banao, aur apne channel se sign in karke refresh token server env (YOUTUBE_REFRESH_TOKEN) me daalo. Password mujhe mat do — Google ki login screen par tum khud sign in karoge.",
  };
}

export function instagramStatus(env: Record<string, string | undefined> = process.env): PublishStatus {
  const hasToken = Boolean(env.INSTAGRAM_ACCESS_TOKEN);
  const hasUser = Boolean(env.INSTAGRAM_USER_ID);
  if (hasToken && hasUser) {
    return {
      platform: "instagram",
      connected: true,
      reason: "Instagram access token is set on the server.",
      connectStep: "",
    };
  }
  return {
    platform: "instagram",
    connected: false,
    reason: "Instagram account is not connected — no access token / user ID on the server.",
    connectStep:
      "SANNI, Instagram ko Business/Creator account banao (free, Settings me), Meta app me Instagram product jodo, aur apne Instagram se login karke long-lived token server env (INSTAGRAM_ACCESS_TOKEN + INSTAGRAM_USER_ID) me daalo. Password mujhe mat do — Meta/Instagram ki login screen par tum khud sign in karoge.",
  };
}

/* ------------------------------------------------------------------ */
/* YouTube upload — resumable, real API, honest failures               */
/* ------------------------------------------------------------------ */

export interface YoutubeUploadInput {
  title: string;
  description?: string;
  /** Real video bytes. YouTube cannot upload from a URL alone. */
  fileBytes?: Uint8Array;
  fileName?: string;
  privacy?: "private" | "unlisted" | "public";
}

export interface PublishResult {
  ok: boolean;
  /** "published" | "not-connected" | "no-video-file" | "api-error" | "draft" */
  detail: string;
  /** Real video/post ID when published, else undefined. */
  id?: string;
  /** Human-readable message, in the reply language. */
  message: string;
}

async function refreshYoutubeAccessToken(env: Record<string, string | undefined>): Promise<string | null> {
  const clientId = env.YOUTUBE_CLIENT_ID;
  const clientSecret = env.YOUTUBE_CLIENT_SECRET;
  const refreshToken = env.YOUTUBE_REFRESH_TOKEN || env.GOOGLE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) return null;
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token?: string };
    return data.access_token ?? null;
  } catch {
    return null;
  }
}

/**
 * Upload a video to YouTube. Without a connected account it returns
 * not-connected (never a fake "uploaded"). Without video bytes it
 * returns no-video-file — Zaara writes scripts/captions, she does not
 * shoot the video, and YouTube has no "upload from URL" API.
 */
export async function uploadToYouTube(
  input: YoutubeUploadInput,
  env: Record<string, string | undefined> = process.env,
): Promise<PublishResult> {
  const status = youtubeStatus(env);
  if (!status.connected) {
    return {
      ok: false,
      detail: "not-connected",
      message: `YouTube par upload nahi ho paya — account connect nahi hai. ${status.connectStep}`,
    };
  }
  if (!input.fileBytes || input.fileBytes.length === 0) {
    return {
      ok: false,
      detail: "no-video-file",
      message:
        "Video file nahi mili — YouTube par URL se upload nahi hota, asli video file chahiye. Script aur title taiyaar hai; video shoot karke file do, phir upload kar dungi.",
    };
  }
  const accessToken = await refreshYoutubeAccessToken(env);
  if (!accessToken) {
    return { ok: false, detail: "not-connected", message: "YouTube token refresh nahi hua — SANNI, dobara sign in karna hoga." };
  }
  try {
    // Step 1: resumable session.
    const init = await fetch(
      "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "X-Upload-Content-Length": String(input.fileBytes.length),
          "X-Upload-Content-Type": "video/mp4",
        },
        body: JSON.stringify({
          snippet: { title: input.title.slice(0, 100), description: (input.description ?? "").slice(0, 5000) },
          status: { privacyStatus: input.privacy ?? "private", selfDeclaredMadeForKids: false },
        }),
      },
    );
    const sessionUrl = init.headers.get("location");
    if (!init.ok || !sessionUrl) {
      return { ok: false, detail: "api-error", message: `YouTube upload start nahi hua (HTTP ${init.status}) — baad me phir koshish karungi.` };
    }
    // Step 2: upload the bytes.
    const put = await fetch(sessionUrl, {
      method: "PUT",
      headers: { "Content-Type": "video/mp4", "Content-Length": String(input.fileBytes.length) },
      body: input.fileBytes as unknown as BodyInit,
    });
    if (!put.ok) {
      return { ok: false, detail: "api-error", message: `YouTube upload fail hua (HTTP ${put.status}) — video file dobara do.` };
    }
    const data = (await put.json()) as { id?: string };
    return {
      ok: true,
      detail: "published",
      id: data.id,
      message: `YouTube par upload ho gaya! Video ID: ${data.id ?? "(pata nahi)"} — pehle private rakha hai, tum check karke public karo.`,
    };
  } catch {
    return { ok: false, detail: "api-error", message: "YouTube se connection nahi hua — baad me phir koshish karungi." };
  }
}

/* ------------------------------------------------------------------ */
/* Instagram Reel — container create → poll → publish                  */
/* ------------------------------------------------------------------ */

export interface InstagramPostInput {
  /** Public MP4 URL — Meta downloads the video from this URL. */
  videoUrl: string;
  caption: string;
}

async function instagramFetch(
  env: Record<string, string | undefined>,
  path: string,
  method: "GET" | "POST",
  body?: Record<string, string>,
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const token = env.INSTAGRAM_ACCESS_TOKEN as string;
  const base = "https://graph.instagram.com/v25.0";
  const url = `${base}${path}${path.includes("?") ? "&" : "?"}access_token=${encodeURIComponent(token)}`;
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: {} };
  }
}

/**
 * Post a Reel to Instagram. Without a connected account it returns
 * not-connected (never a fake "posted"). The real flow is
 * create container → poll until FINISHED → publish.
 */
export async function postInstagramReel(
  input: InstagramPostInput,
  env: Record<string, string | undefined> = process.env,
): Promise<PublishResult> {
  const status = instagramStatus(env);
  if (!status.connected) {
    return {
      ok: false,
      detail: "not-connected",
      message: `Instagram par post nahi ho paya — account connect nahi hai. ${status.connectStep}`,
    };
  }
  if (!/^https?:\/\//.test(input.videoUrl)) {
    return { ok: false, detail: "no-video-file", message: "Instagram ko video ka public MP4 link chahiye — pehle video upload karo, phir link do." };
  }
  const userId = env.INSTAGRAM_USER_ID as string;
  const created = await instagramFetch(env, `/${userId}/media`, "POST", {
    media_type: "REELS",
    video_url: input.videoUrl,
    caption: input.caption.slice(0, 2200),
  });
  const creationId = created.data.id as string | undefined;
  if (!created.ok || !creationId) {
    return { ok: false, detail: "api-error", message: `Instagram container nahi bana (HTTP ${created.status}) — video link aur account dobara check karo.` };
  }
  // Poll until FINISHED (max ~5 minutes, 15s apart).
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 15000));
    const polled = await instagramFetch(env, `/${creationId}?fields=status_code`, "GET");
    const code = polled.data.status_code as string | undefined;
    if (code === "FINISHED") break;
    if (code === "ERROR" || code === "EXPIRED") {
      return { ok: false, detail: "api-error", message: `Instagram ne video process nahi kiya (status ${code}) — MP4/H.264 format check karo.` };
    }
    if (i === 19) {
      return { ok: false, detail: "api-error", message: "Instagram video abhi process kar raha hai — thodi der baad phir publish karungi." };
    }
  }
  const published = await instagramFetch(env, `/${userId}/media_publish`, "POST", {
    creation_id: creationId,
  });
  const postId = published.data.id as string | undefined;
  if (!published.ok || !postId) {
    return { ok: false, detail: "api-error", message: `Instagram publish fail hua (HTTP ${published.status}) — baad me phir koshish karungi.` };
  }
  return { ok: true, detail: "published", id: postId, message: `Instagram Reel post ho gaya! Post ID: ${postId}` };
}

/* ------------------------------------------------------------------ */
/* Intent detection — "youtube par upload karo" / "instagram par post" */
/* ------------------------------------------------------------------ */

export type PublishIntent =
  | { platform: "youtube"; kind: "upload" }
  | { platform: "instagram"; kind: "reel" }
  | null;

/** Strong phrases only — "youtube" alone in a question is not a post request. */
export function detectPublishIntent(text: string): PublishIntent {
  const lower = (text ?? "").toLowerCase();
  if (!lower.trim()) return null;
  if (
    lower.includes("youtube par upload") || lower.includes("youtube pe upload") ||
    lower.includes("youtube par post") || lower.includes("youtube pe post") ||
    lower.includes("youtube par daal") || lower.includes("youtube par dal") ||
    lower.includes("upload karo youtube") || lower.includes("youtube par video daal")
  ) return { platform: "youtube", kind: "upload" };
  if (
    lower.includes("instagram par post") || lower.includes("instagram pe post") ||
    lower.includes("instagram par reel") || lower.includes("instagram pe reel") ||
    lower.includes("reel post karo") || lower.includes("instagram par daal")
  ) return { platform: "instagram", kind: "reel" };
  return null;
}

/** One-line status for the chat reply — connected or what is missing. */
export function publishStatusText(platform: PublishPlatform, env: Record<string, string | undefined> = process.env): string {
  const s = platform === "youtube" ? youtubeStatus(env) : instagramStatus(env);
  return s.connected ? `${platform}: connected ✅` : `${platform}: NOT connected — ${s.reason}`;
}
