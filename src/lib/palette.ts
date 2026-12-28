export type Theme = "light" | "dark";
export type Palette = { page: string; ink: string; panel: string; accent: string; accentInk: string; water: string; park: string };

/** Every colour on the site, the maps included. Contrast is checked in tests/lib.test.ts. */
export const PALETTES: Record<Theme, Palette> = {
  light: { page: "#f3f5f6", ink: "#12181b", panel: "#ffffff", accent: "#2443d6", accentInk: "#ffffff", water: "#c5d6e0", park: "#dde6dc" },
  dark: { page: "#14191c", ink: "#eef2f3", panel: "#1c2327", accent: "#9db1ff", accentInk: "#0f1530", water: "#24404f", park: "#1f2f2a" },
};

const vars = (p: Palette) => Object.entries(p).map(([k, v]) => `--${k.replace("I", "-i")}:${v}`).join(";");
export const themeCss = `:root{color-scheme:light;${vars(PALETTES.light)}}:root[data-theme=dark]{color-scheme:dark;${vars(PALETTES.dark)}}`;

/** Runs before the first paint, so the page never flashes the wrong theme. */
export const themeScript = `(()=>{let t;try{t=localStorage.getItem("theme")}catch{}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")})()`;
