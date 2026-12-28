export type Theme = "light" | "dark";
export type Palette = { page: string; ink: string; panel: string; accent: string; accentInk: string; mist: string; water: string; park: string };

/** Every colour on the site, the maps included. Contrast is checked in tests/lib.test.ts. */
export const PALETTES: Record<Theme, Palette> = {
  light: { page: "#ffffff", ink: "#25292b", panel: "#ffffff", accent: "#25292b", accentInk: "#ffffff", mist: "#e9efed", water: "#b9d6dd", park: "#d6e6d2" },
  dark: { page: "#1c1f20", ink: "#ffffff", panel: "#25292b", accent: "#cdd8d4", accentInk: "#25292b", mist: "#2c3133", water: "#25434d", park: "#273630" },
};

const vars = (p: Palette) => Object.entries(p).map(([k, v]) => `--${k.replace("I", "-i")}:${v}`).join(";");
export const themeCss = `:root{color-scheme:light;${vars(PALETTES.light)}}:root[data-theme=dark]{color-scheme:dark;${vars(PALETTES.dark)}}`;

/** Runs before the first paint, so the page never flashes the wrong theme. */
export const themeScript = `(()=>{let t;try{t=localStorage.getItem("theme")}catch{}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")})()`;
