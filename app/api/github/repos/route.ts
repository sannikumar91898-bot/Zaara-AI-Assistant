import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/github/repos — the USER's repos, newest first (Bearer token). */
function bearerToken(req: NextRequest): string | null {
  const match = /^Bearer\s+(.+)$/.exec(req.headers.get("authorization") ?? "");
  return match?.[1] ?? null;
}

export async function GET(req: NextRequest) {
  const token = bearerToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "github-not-connected", message: "GitHub connect karo pehle." },
      { status: 401 },
    );
  }
  let res: Response;
  try {
    res = await fetch("https://api.github.com/user/repos?sort=updated&per_page=10", {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    });
  } catch {
    return NextResponse.json({ error: "github-error", message: "GitHub ne jawab nahi diya." }, { status: 502 });
  }
  if (!res.ok) {
    return NextResponse.json(
      { error: res.status === 401 ? "github-token-expired" : "github-error", message: "GitHub ne mana kar diya — dobara connect karo." },
      { status: res.status === 401 ? 401 : 502 },
    );
  }
  const repos = (await res.json()) as {
    name?: string;
    full_name?: string;
    html_url?: string;
    private?: boolean;
    updated_at?: string;
    open_issues_count?: number;
  }[];
  return NextResponse.json({
    repos: repos.map((r) => ({
      name: r.name ?? "",
      fullName: r.full_name ?? "",
      url: r.html_url ?? "",
      isPrivate: Boolean(r.private),
      updatedAt: r.updated_at ?? "",
      openIssues: r.open_issues_count ?? 0,
    })),
  });
}
