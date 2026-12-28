import { cityQuery, coverOf } from "@/lib/cover";

/** The photo behind a city on the home page. */
export async function GET(request: Request) {
  const q = cityQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!q.success) return Response.json({ error: "Which city?" }, { status: 400 });
  return Response.json({ cover: await coverOf(q.data) }, { headers: { "cache-control": "public, max-age=3600, s-maxage=604800" } });
}
