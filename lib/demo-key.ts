// The demo key unlocks /api/order. It arrives as `?key=` in the demo link and is remembered for later launches:
// sessionStorage for the tab, localStorage for an installed PWA (which keeps its own storage on iOS).

export function demoKey(): string {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("key");
    if (fromUrl) {
      window.sessionStorage.setItem("demo-key", fromUrl);
      window.localStorage.setItem("demo-key", fromUrl);
      return fromUrl;
    }
    return window.sessionStorage.getItem("demo-key") ?? window.localStorage.getItem("demo-key") ?? "";
  } catch {
    return "";
  }
}
