// The web manifest, served per request so the demo key can ride along in `start_url`.
// iOS gives an installed PWA its own storage and launches it at `start_url`, so without the key in that URL the
// installed app would open locked. The client points the <link rel="manifest"> here with `?key=` while the key is known.

export const dynamic = "force-dynamic";

const SAFE_KEY = /^[A-Za-z0-9_-]{1,64}$/;

export function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key") ?? "";
  const start = SAFE_KEY.test(key) ? `/?key=${key}` : "/";
  return Response.json(
    {
      id: "/",
      name: "Quick Order",
      short_name: "Quick Order",
      start_url: start,
      scope: "/",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#ffffff",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-store" } },
  );
}
