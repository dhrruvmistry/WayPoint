/** Each livery repaints the plane, the globe and every page. Text colours are checked against their backgrounds in liveries.test.ts. */
export type Livery = {
  id: string;
  name: string;
  sky: string; // page background
  ink: string; // text on the sky
  sea: string;
  land: [string, string, string, string, string];
  night: string;
  body: string; // plane body
  belly: string;
  stripes: [string, string, string, string]; // the ribbon behind the plane
  paper: string; // panels
  paperInk: string;
  action: string; // main button
  actionInk: string;
};

export const LIVERIES: Livery[] = [
  {
    id: "vermilion", name: "Vermilion",
    sky: "#f23b22", ink: "#24062f", sea: "#f9a9cb", land: ["#fff6ee", "#ff8a1f", "#24062f", "#ffd9e6", "#f23b22"], night: "#5a1a63",
    body: "#ffffff", belly: "#ff8a1f", stripes: ["#ff8a1f", "#ffd23c", "#fff6ee", "#24062f"],
    paper: "#fff6ee", paperInk: "#24062f", action: "#24062f", actionInk: "#ffd9e6",
  },
  {
    id: "lagoon", name: "Lagoon",
    sky: "#12a5d8", ink: "#071c44", sea: "#0a2f7a", land: ["#ff7a1a", "#c9a4f2", "#d3ea3c", "#ffb35c", "#f4f7ff"], night: "#04123a",
    body: "#ff7a1a", belly: "#f4f7ff", stripes: ["#d3ea3c", "#c9a4f2", "#ff7a1a", "#071c44"],
    paper: "#f4f7ff", paperInk: "#071c44", action: "#071c44", actionInk: "#d3ea3c",
  },
  {
    id: "canary", name: "Canary",
    sky: "#ffce0a", ink: "#2b1605", sea: "#ff7d12", land: ["#fff9e0", "#ffe264", "#2b1605", "#ffb600", "#ffffff"], night: "#7c2408",
    body: "#ffe264", belly: "#ffffff", stripes: ["#2b1605", "#ff7d12", "#fff9e0", "#e8420f"],
    paper: "#fffae6", paperInk: "#2b1605", action: "#2b1605", actionInk: "#ffe264",
  },
  {
    id: "rainbow", name: "Rainbow",
    sky: "#10265a", ink: "#ffffff", sea: "#24499a", land: ["#e8274b", "#ff7d1c", "#ffc917", "#86c440", "#23b2d6"], night: "#060f2c",
    body: "#ffffff", belly: "#ffc917", stripes: ["#e8274b", "#ffc917", "#86c440", "#23b2d6"],
    paper: "#ffffff", paperInk: "#10265a", action: "#ffc917", actionInk: "#10265a",
  },
  {
    id: "orchid", name: "Orchid",
    sky: "#cba6f0", ink: "#2c0d52", sea: "#5c2ba6", land: ["#ff5f8f", "#ffd545", "#f7efff", "#ff9c6b", "#8fe0c8"], night: "#240a4a",
    body: "#ff5f8f", belly: "#f7efff", stripes: ["#ffd545", "#ff5f8f", "#f7efff", "#5c2ba6"],
    paper: "#fbf6ff", paperInk: "#2c0d52", action: "#2c0d52", actionInk: "#ffd545",
  },
];

export const LIVERY_COOKIE = "livery";
export const liveryById = (id?: string | null) => LIVERIES.find((l) => l.id === id) ?? LIVERIES[0];

export const liveryVars = (l: Livery) => ({
  "--sky": l.sky, "--ink": l.ink, "--sea": l.sea, "--night": l.night, "--paper": l.paper, "--paper-ink": l.paperInk,
  "--action": l.action, "--action-ink": l.actionInk,
  "--s1": l.stripes[0], "--s2": l.stripes[1], "--s3": l.stripes[2], "--s4": l.stripes[3],
});
