// Muscle maps for the exercise pages (brand/muscles/<lift>.svg). Run by hand:
//   npm i --ignore-scripts body-muscles@1.0.0 (in a scratch folder), then node src/figures/muscles.mjs <that folder>
// Body artwork: body-muscles by Ivan Vulovic, Apache-2.0 (license and notice next to this file). Recolored for Kedge.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const M = createRequire(import.meta.url)(path.resolve(process.argv[2], "node_modules/body-muscles")).MUSCLE_MAP;
// The artwork's own names are off in places (checked by eye, Dec 23, 2026), so regions are grouped here by where they sit.
// "lats-upper" is one shape over the rear shoulder and the upper lat: it is split at the armpit (SPLIT).
const PARTS = {
  chest: ["chest-"], shoulders: ["shoulder-side"], abs: ["serratus-anterior", "obliques", "abs-lower"], quads: ["quads"], innerThighs: ["adductors"],
  biceps: ["biceps"], triceps: ["triceps"], grip: ["forearm"], upperTraps: ["shoulder-front", "traps-upper"], midBack: ["traps-mid", "traps-lower"],
  rearShoulders: ["deltoid-rear", "lats-upper:out"], lats: ["lats-upper:in", "lats-mid", "lats-lower"], lowerBack: ["lower-back"],
  glutes: ["gluteus"], hamstrings: ["hamstrings"],
};
const SPLIT = [44.1, 61.0]; // left and right armpit, in the artwork's units
const LIFTS = { // [does most of the work], [helps]. Keep in step with the caption on each page.
  "barbell-back-squat": [["quads", "glutes"], ["innerThighs", "hamstrings", "lowerBack"]],
  "deadlift": [["glutes", "hamstrings", "lowerBack"], ["quads", "upperTraps", "midBack", "lats", "grip"]],
  "bench-press": [["chest"], ["shoulders", "triceps"]],
  "overhead-press": [["shoulders", "triceps"], ["upperTraps", "midBack", "abs"]],
  "romanian-deadlift": [["hamstrings", "glutes"], ["lowerBack", "innerThighs", "grip"]],
  "barbell-row": [["lats", "midBack"], ["rearShoulders", "biceps", "lowerBack", "grip"]],
  "pull-up": [["lats"], ["biceps", "midBack", "rearShoulders", "grip"]],
};
const has = (groups, id) => groups.some(g => PARTS[g].some(s => id.startsWith(s) || (s.includes(":") && id === s)));
for (const [lift, [main, help]] of Object.entries(LIFTS)) {
  const color = id => has(main, id) ? "#2450DE" : has(help, id) ? "#9DB4F5" : "#C2C4BD";
  const draw = m => {
    const d = m.path.replace(/(\.\d{2})\d+/g, "$1");
    if (!m.id.startsWith("lats-upper")) return `<path d="${d}" fill="${color(m.id)}"/>`;
    const left = m.id.endsWith("left");
    return `<path d="${d}" fill="${color("lats-upper:out")}" clip-path="url(#${left ? "lo" : "ro"})"/><path d="${d}" fill="${color("lats-upper:in")}" clip-path="url(#in)"/>`;
  };
  const side = v => M.filter(m => m.view === v).map(draw).join("");
  const [a, b] = SPLIT, r = (id, x, w) => `<clipPath id="${id}"><path d="M${x} 0h${w}v93h-${w}z"/></clipPath>`;
  fs.writeFileSync(new URL(`../../brand/muscles/${lift}.svg`, import.meta.url),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -1 78 95" width="780" height="950"><!-- Body artwork: body-muscles, (c) Ivan Vulovic, Apache-2.0, recolored --><defs>${r("lo", 37, (a - 37.1).toFixed(1))}${r("ro", b + .1, 12)}${r("in", a + .1, (b - a - .2).toFixed(1))}</defs>${side("FRONT")}<g transform="translate(5)">${side("BACK")}</g></svg>\n`);
}
