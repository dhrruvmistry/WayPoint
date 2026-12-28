import { LIVERIES, LIVERY_COOKIE, liveryVars } from "./liveries";

/** Runs before the first paint, so the page never flashes the wrong colours. */
export const liveryScript = `(()=>{try{const a=${JSON.stringify(Object.fromEntries(LIVERIES.map((l) => [l.id, liveryVars(l)])))};const m=document.cookie.match(/(?:^|; )${LIVERY_COOKIE}=(\\w+)/);const id=m&&a[m[1]]?m[1]:"${LIVERIES[0].id}";const r=document.documentElement;r.dataset.livery=id;for(const k in a[id])r.style.setProperty(k,a[id][k])}catch{}})()`;
