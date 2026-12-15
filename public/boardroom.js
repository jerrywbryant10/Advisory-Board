// Boardroom: a playful illustrated meeting room for the board view.
// Pure SVG/CSS, drawn in the browser — no images, no API calls, no tokens.
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);

const SKIN = ["#f6d3b8", "#eab691", "#cf9468", "#a86b43", "#74492c"];
const HAIR = ["#2b1d14", "#5a3a22", "#a0522d", "#dcb26a", "#9aa0a6", "#1d1d1f"];
// Named looks a cast member can fix (netlify/lib/cast.mts); otherwise both come from the name.
const SKIN_TONES = { light: SKIN[0], fair: SKIN[1], medium: SKIN[2], brown: SKIN[3], deep: SKIN[4] };
const HAIR_COLORS = { black: "#1d1d1f", dark_brown: "#2b1d14", auburn: "#a0522d", blonde: "#dcb26a", gray: "#9aa0a6" };

// 3D look: neutral light/shadow overlays laid over flat shapes, so any skin, hair
// or clothing colour gets the same top-left key light, soft edge shadow and specular.
// Every character SVG carries its own copy (identical ids, so duplicates are harmless).
const LIGHT = `<defs>
  <radialGradient id="ab-sph" cx=".36" cy=".3" r=".78">
    <stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".32" stop-color="#fff" stop-opacity=".08"/>
    <stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/>
  </radialGradient>
  <linearGradient id="ab-cyl" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".3" stop-color="#fff" stop-opacity=".2"/>
    <stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/>
  </linearGradient>
  <linearGradient id="ab-top" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity=".22"/>
  </linearGradient>
  <filter id="ab-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.6"/></filter>
</defs>`;

function hash(str) {
  let h = 2166136261;
  for (const ch of String(str)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** What a person wears, guessed from their title. */
function outfit(role = "", name = "") {
  const r = `${role} ${name}`;
  if (/\b(cmio|cmo|physician|clinic|nurse|doctor|surgeon|medical officer|hospitalist|pharmacist|md)\b|^dr\.?\s/i.test(r)) return "coat";
  if (/attorney|counsel|lawyer|legal|compliance|regulat/i.test(r)) return "lawyer";
  if (/investor|venture|vc\b|founder|operator|ceo|entrepreneur/i.test(r)) return "vest";
  if (/patient|advocate|equity|community|caregiver/i.test(r)) return "heart";
  if (/cfo|financ|revenue|controller|treasur|account/i.test(r)) return "tie";
  return "badge";
}

/**
 * Hairstyles. Every style is a full head of hair that covers the crown and the sides
 * down to the ears. `back` is drawn behind the head and shoulders, `front` over the head.
 * The board generator picks one per advisor; "Change look" on a card cycles them.
 */
export const HAIR_STYLES = ["long", "bob", "ponytail", "bun", "curly", "side_part", "short", "locs", "locs_up"];
const HAIR_LABELS = { long: "Long", bob: "Bob", ponytail: "Ponytail", bun: "Bun", curly: "Curly", side_part: "Side part", short: "Short", locs: "Locs", locs_up: "Locs, pinned up" };
const LOC_CAP = "M21.5 40C19 22 29.5 15 40 15S61 22 58.5 40C57 31 53 25 40 25S23 31 21.5 40Z";
export const hairLabel = (k) => HAIR_LABELS[k] ?? k;

function hairShapes(style) {
  switch (style) {
    case "short":
      return { front: "M22.5 37C20.5 22 29 16.5 40 16.5S59.5 22 57.5 37C56 31 54 27.5 50.5 26.5 45 28 35 28 29.5 26.5 26 27.5 24 31 22.5 37Z" };
    case "side_part":
      return { front: "M22 39C19.5 21.5 29.5 15.5 41 15.5S60.5 22 58 39C57 32 55 28 52 26.5 46.5 26.5 40 28 32.5 32 34.5 29 35.5 27 35.5 25.5 29.5 27 25 31.5 22 39Z" };
    case "curly":
      return { curls: [[25.5, 31, 6], [30.5, 23.5, 6.5], [40, 20, 7.5], [49.5, 23.5, 6.5], [54.5, 31, 6], [23, 38, 4.6], [57, 38, 4.6], [35, 21, 5], [45, 21, 5]] };
    case "bun":
      return { bun: true, front: "M22 38.5C20 22 29.5 16.5 40 16.5S60 22 58 38.5C56.5 31 52.5 26 40 26S23.5 31 22 38.5Z" };
    case "ponytail":
      return { tail: true, front: "M22 38.5C20 22 29.5 16.5 40 16.5S60 22 58 38.5C56.5 31 52.5 26 40 26S23.5 31 22 38.5Z" };
    case "locs": // shoulder-length locs hanging behind, face left open
      return {
        front: LOC_CAP, grooves: true,
        backLocs: [[19, 31, 60], [22.5, 28, 63], [57.5, 28, 63], [61, 31, 60]],
      };
    case "locs_up": // locs gathered into a high bun, a couple left down
      return { front: LOC_CAP, grooves: true, locBun: true, frontLocs: [[22.5, 34, 54], [57.5, 34, 50]] };
    case "bob":
      return {
        back: "M19.5 31C18.5 43 19.5 51 22.5 56H57.5C60.5 51 61.5 43 60.5 31Z",
        front: "M21.5 46C19 23 29 15.5 40 15.5S61 23 58.5 46C57.5 39.5 57 34 55.5 30.5 50 29.5 30 29.5 24.5 30.5 23 34 22.5 39.5 21.5 46Z",
      };
    case "long":
      return {
        back: "M18.5 33C16.5 50 17 63 21 70H59C63 63 63.5 50 61.5 33Z",
        front: "M21.5 46C19 22.5 29 15.5 40 15.5S61 22.5 58.5 46C57.5 37 55 29.5 49.5 26 45.5 26.5 42.5 28 40 31 37.5 28 34.5 26.5 30.5 26 25 29.5 22.5 37 21.5 46Z",
        strands: true,
      };
    default: // "receding": fallback only; no advisor or the Chair uses it now
      return { front: "M22.5 39C22 33 23 29.5 25.5 27.5L28 36ZM57.5 39C58 33 57 29.5 54.5 27.5L52 36Z" };
  }
}

/** Layers for one hairstyle: [behind the body, over the head]. */
function hairLayers(style, color) {
  const sh = hairShapes(style);
  const shade = (d) => `<path d="${d}" fill="${color}"/><path d="${d}" fill="url(#ab-sph)"/>`;
  let back = "", front = "";
  if (sh.back) back += `<path d="${sh.back}" fill="${color}"/><path d="${sh.back}" fill="#000" opacity=".2"/>`;
  if (sh.tail) back += `<path d="M53 30C64 31 66 46 60 60 57 52 56 42 53 36Z" fill="${color}"/><path d="M53 30C64 31 66 46 60 60 57 52 56 42 53 36Z" fill="#000" opacity=".18"/>`;
  if (sh.bun) front += `<circle cx="40" cy="14.5" r="7.5" fill="${color}"/><circle cx="40" cy="14.5" r="7.5" fill="url(#ab-sph)"/>`;
  if (sh.curls) front += sh.curls.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#ab-sph)"/>`).join("");
  const loc = ([x, y1, y2]) => `<rect x="${x - 1.8}" y="${y1}" width="3.6" height="${y2 - y1}" rx="1.8" fill="${color}"/><rect x="${x - 1.8}" y="${y1}" width="3.6" height="${y2 - y1}" rx="1.8" fill="url(#ab-cyl)"/>` +
    Array.from({ length: Math.floor((y2 - y1) / 4.5) }, (_, k) => `<path d="M${x - 1.5} ${y1 + 3 + k * 4.5}q1.5 1.2 3 0" stroke="#fff" stroke-width=".5" fill="none" opacity=".22"/>`).join("");
  if (sh.backLocs) back += sh.backLocs.map(loc).join("");
  if (sh.locBun) front += `<circle cx="40" cy="14.5" r="8" fill="${color}"/><circle cx="40" cy="14.5" r="8" fill="url(#ab-sph)"/>` +
    [[35, 13.5, 3.8], [40, 10.5, 3.8], [45, 13.5, 3.8], [37.5, 18, 3.4], [42.5, 18, 3.4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width=".6" opacity=".25"/>`).join("");
  if (sh.front) front += shade(sh.front);
  if (sh.grooves) front += [[29, 26.5, 27, 37], [34.5, 25.5, 33.5, 30], [40, 25, 40, 30], [45.5, 25.5, 46.5, 30], [51, 26.5, 53, 37], [31.5, 18, 27.5, 24], [40, 16, 40, 24], [48.5, 18, 52.5, 24]]
    .map(([x1, y1, x2, y2]) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#000" stroke-width=".9" opacity=".35" stroke-linecap="round"/>`).join("");
  if (sh.frontLocs) front += sh.frontLocs.map(loc).join("");
  if (sh.strands) front += `<path d="M21.5 46C21 52 22 57 24.5 61L28 60C26 55 25 50 25.5 44ZM58.5 46C59 52 58 57 55.5 61L52 60C54 55 55 50 54.5 44Z" fill="${color}"/>`;
  if (sh.tail) front += `<rect x="52" y="29" width="4" height="5" rx="1.5" fill="#c8a860" transform="rotate(-20 54 31)"/>`;
  if (!["receding", "curly", "locs", "locs_up"].includes(style)) front += `<path d="M30.5 21.5q8-5 17-1" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".3"/>`;
  return [back, front];
}

/** A short boxed beard and moustache, open around the mouth, with fuller brows. */
function beard(color) {
  const jaw = "M24 41C24.5 51 31 56.5 40 56.5S55.5 51 56 41C55 43.5 53.5 45.5 51.5 46.5 49 50.5 45 52 40 52S31 50.5 28.5 46.5C26.5 45.5 25 43.5 24 41Z";
  return `<path d="${jaw}" fill="${color}"/><path d="${jaw}" fill="url(#ab-sph)" opacity=".6"/>
    <path d="M35.6 42.7q4.4-2 8.8 0" stroke="${color}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M40 47.6v2.6" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M30.5 32.4l6-.8M43.5 31.6l6 .8" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`;
}

/** The hairstyle an advisor is drawn with: their saved choice, else one picked from their name. */
export function hairOf(person) {
  return HAIR_STYLES.includes(person.hair) ? person.hair : HAIR_STYLES[(hash(person.name) >>> 3) % HAIR_STYLES.length];
}

/** The short title shown on a nameplate, e.g. "Chief Nursing Officer". */
export function shortTitle(a) {
  const t = (typeof a.short_title === "string" && a.short_title.trim()) || String(a.role ?? "").split(/[,;(]| at | for /)[0].trim();
  return t.length > 34 ? t.slice(0, 33).replace(/\s+\S*$/, "") + "…" : t;
}

function face(stance, skin) {
  const eye = (x) => `<ellipse cx="${x}" cy="37" rx="2.9" ry="3.3" fill="#fff"/><circle cx="${x + 0.5}" cy="37.6" r="2.1" fill="#1f2328"/><circle cx="${x + 1.2}" cy="36.5" r=".8" fill="#fff"/>`;
  const eyes = `<g class="eyes">${eye(34)}${eye(46)}</g>`;
  const nose = `<ellipse cx="40.6" cy="41.6" rx="2.3" ry="1.7" fill="#000" opacity=".13"/><circle cx="39.6" cy="40.4" r="1" fill="#fff" opacity=".55"/>`;
  const cheeks = `<circle cx="30" cy="42" r="2.6" fill="#ff8a80" opacity=".35"/><circle cx="50" cy="42" r="2.6" fill="#ff8a80" opacity=".35"/>`;
  let mouth, brows = "";
  switch (stance) {
    case "champion":
      mouth = `<path d="M34 43q6 7 12 0z" fill="#7a2e2a"/>`;
      break;
    case "skeptic":
      mouth = `<path d="M35 45h10" stroke="#1f2328" stroke-width="1.8" stroke-linecap="round"/>`;
      brows = `<path d="M31 32l6 1M43 31l6-2" stroke="#1f2328" stroke-width="1.6" stroke-linecap="round"/>`;
      break;
    case "devil's advocate":
      mouth = `<path d="M35 45q5 1 10-3" stroke="#1f2328" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
      brows = `<path d="M31 31l6 2M43 33l6-2" stroke="#1f2328" stroke-width="1.6" stroke-linecap="round"/>`;
      break;
    default: // pragmatist, chair
      mouth = `<path d="M35 44q5 3 10 0" stroke="#1f2328" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  }
  const ear = (x) => `<circle cx="${x}" cy="40" r="4" fill="${skin}"/><circle cx="${x}" cy="40" r="4" fill="url(#ab-sph)"/>`;
  return `${ear(23.5)}${ear(56.5)}<circle cx="40" cy="38" r="17" fill="${skin}"/><circle cx="40" cy="38" r="17" fill="url(#ab-sph)"/>
    ${cheeks}${eyes}${brows}${nose}${mouth}`;
}

function clothes(kind, color) {
  const torso = `<rect x="19" y="54" width="42" height="34" rx="15" fill="${color}"/>`;
  const collar = `<path d="M33 54l7 9 7-9z" fill="#fff"/>`;
  switch (kind) {
    case "coat":
      return `<rect x="19" y="54" width="42" height="34" rx="15" fill="#f4f6f8" stroke="#d5dbe0"/>
        <path d="M33 54l7 11 7-11z" fill="${color}"/>
        <path d="M30 56c-4 8-2 16 6 17" stroke="#3b4148" stroke-width="2" fill="none"/><circle cx="36" cy="73" r="2.6" fill="#9aa4ad"/>`;
    case "lawyer":
      return `${torso}${collar}<path d="M40 61l-3 4 3 13 3-13z" fill="#7f1d1d"/>`;
    case "tie":
      return `${torso}${collar}<path d="M40 61l-2.6 4 2.6 12 2.6-12z" fill="#1e3a8a"/><rect x="48" y="62" width="2" height="7" rx="1" fill="#facc15"/>`;
    case "vest":
      return `<rect x="19" y="54" width="42" height="34" rx="15" fill="#e2e8f0"/>
        <path d="M21 62q2-8 12-8l7 10 7-10q10 0 12 8v22H21z" fill="${color}"/><path d="M40 64v22" stroke="#cbd5e1" stroke-width="1.4"/>`;
    case "heart":
      return `${torso}${collar}<path d="M50 66c-2-3-6-1-4 2l4 4 4-4c2-3-2-5-4-2z" fill="#ef4444"/>`;
    case "chair":
      return `<rect x="19" y="54" width="42" height="34" rx="15" fill="#1f2a44"/>${collar}<path d="M40 61l-2.6 4 2.6 12 2.6-12z" fill="#b45309"/>`;
    default: // badge on a lanyard
      return `${torso}${collar}<path d="M34 56l6 12 6-12" stroke="#0f766e" stroke-width="1.4" fill="none"/><rect x="36" y="67" width="8" height="10" rx="1.5" fill="#fff" stroke="#94a3b8"/>`;
  }
}

/**
 * An original cartoon person. headOnly crops to the face for small avatars.
 * person: { name, role, stance, color, hair?, military? }  (veterans get a gold lapel pin)
 */
export function character(person, { headOnly = false, chair = false } = {}) {
  const h = hash(person.name);
  const skin = SKIN_TONES[person.skin] ?? SKIN[h % SKIN.length];
  const hairStyle = chair ? "bob" : hairOf(person);
  const hair = chair ? "#c7ccd1" : HAIR_COLORS[person.hair_color] ?? HAIR[(h >>> 7) % HAIR.length];
  const kind = chair ? "chair" : outfit(person.role, person.name);
  const glasses = chair || kind === "lawyer" || (h >>> 11) % 4 === 0
    ? `<g stroke="#1f2328" stroke-width="1.4"><circle cx="34" cy="37" r="4.4" fill="#fff" fill-opacity=".12"/><circle cx="46" cy="37" r="4.4" fill="#fff" fill-opacity=".12"/><path d="M38.4 37h3.2" fill="none"/></g>
       <path d="M31.5 34.5l2-1.5M43.5 34.5l2-1.5" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".7"/>`
    : "";
  const [hairBack, hairFront] = hairLayers(hairStyle, hair);
  const chairBack = headOnly ? "" : `
    <rect x="12" y="31" width="56" height="52" rx="12" fill="#000" opacity=".28"/>
    <rect x="12" y="28" width="56" height="52" rx="12" fill="var(--chair)"/>
    <rect x="12" y="28" width="56" height="52" rx="12" fill="url(#ab-cyl)"/>
    <rect x="16" y="29.5" width="48" height="5" rx="2.5" fill="#fff" opacity=".16"/>
    <ellipse cx="41" cy="62" rx="21" ry="24" fill="#000" opacity=".3" filter="url(#ab-soft)"/>`;
  const body = headOnly ? "" : `${clothes(kind, person.color)}
    <rect x="19" y="54" width="42" height="34" rx="15" fill="url(#ab-cyl)"/>
    <rect x="19" y="54" width="42" height="34" rx="15" fill="url(#ab-top)"/>
    <ellipse cx="40" cy="56.5" rx="12" ry="3.6" fill="#000" opacity=".22" filter="url(#ab-soft)"/>
    ${[27, 53].map((x) => `<circle cx="${x}" cy="84" r="4.6" fill="${skin}"/><circle cx="${x}" cy="84" r="4.6" fill="url(#ab-sph)"/>`).join("")}
    ${chair || person.military ? `<path d="M30 60.6l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z" fill="#e0b84c" stroke="#7a5a1c" stroke-width=".4"/>` : ""}`;
  const viewBox = headOnly ? "18 12 44 44" : "0 6 80 84";
  return `<svg class="char" viewBox="${viewBox}" aria-hidden="true" focusable="false">
    ${LIGHT}${chairBack}${hairBack}${body}
    ${face(chair ? "pragmatist" : person.stance, skin)}${!chair && person.beard ? beard(hair) : ""}${hairFront}${glasses}
  </svg>`;
}

/** Seat layout in viewBox units (360 x 460): head, foot, and both long sides. */
function seats(n) {
  const left = Math.ceil(n / 2);
  const right = n - left;
  const ys = (k) => (k === 1 ? [258] : Array.from({ length: k }, (_, i) => 190 + (i * 150) / (k - 1)));
  const L = ys(left).map((y) => ({ x: 74, y, side: "left" }));
  const R = ys(right).map((y) => ({ x: 286, y, side: "right" }));
  const out = [];
  for (let i = 0; i < n; i++) out.push(i % 2 === 0 ? L[i / 2] : R[(i - 1) / 2]);
  return out;
}

const W = 360, H = 460;
const pct = (v, of) => `${((v / of) * 100).toFixed(2)}%`;
const fx = (x) => pct(x, W);              // floor x → % of floor width
const fy = (y) => pct(y - 80, H - 80);    // floor y → % of floor depth

/** Props on the table in front of a seat: papers, a mug, sometimes a laptop. */
function props(seat, i, color) {
  const dir = seat.side === "left" ? 1 : -1;
  const x = seat.x + dir * 62;
  const y = seat.y + 4;
  const paper = `<rect x="${x - 12}" y="${y - 14}" width="22" height="28" rx="2" fill="#fff" transform="rotate(${dir * (6 + i * 3)} ${x} ${y})"/>
    <path d="M${x - 7} ${y - 6}h12M${x - 7} ${y - 1}h12M${x - 7} ${y + 4}h8" stroke="#cbd5e1" stroke-width="1.6" transform="rotate(${dir * (6 + i * 3)} ${x} ${y})"/>`;
  const mx = x + dir * 22, my = y + 16;
  const mug = `<ellipse cx="${mx + 1.5}" cy="${my + 3}" rx="7" ry="5" fill="#000" opacity=".22"/>
    <circle cx="${mx}" cy="${my}" r="6.5" fill="${color}"/><circle cx="${mx}" cy="${my}" r="6.5" fill="url(#sheen)"/>
    <circle cx="${mx}" cy="${my}" r="4.2" fill="#4a2c1d"/><circle cx="${mx - 1.4}" cy="${my - 1.4}" r="1.2" fill="#fff" opacity=".35"/>`;
  return paper + mug;
}

export function boardroom(entry, { chatCounts = {} } = {}) {
  const { board } = entry;
  const advisors = board.advisors;
  const layout = seats(advisors.length);
  const title = board.title.length > 34 ? board.title.slice(0, 33) + "…" : board.title;
  const fit = title.length > 20 ? ` textLength="118" lengthAdjust="spacingAndGlyphs"` : "";

  const latMark = `<svg x="306" y="17" width="30" height="30" viewBox="0 0 100 100">
      <defs><linearGradient id="latT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fe0d3"/><stop offset="1" stop-color="#2a9d92"/></linearGradient>
      <linearGradient id="latG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ead39a"/><stop offset="1" stop-color="#a8874a"/></linearGradient></defs>
      <path d="M3 3h11v83H3z" fill="url(#latT)"/><path d="M47 3h50l-5 10H60L25 88H10z" fill="url(#latT)"/>
      <path d="M64 27L95 97H14l4-8h64L64 48z" fill="url(#latG)"/><path d="M64 27l-6 13-21 49h9l18-41z" fill="url(#latG)" opacity=".9"/>
      <path d="M57 58l-9 25h8l5-13z" fill="url(#latT)"/>
    </svg>`;

  // Back wall: stands upright at the far edge of the floor.
  const wall = `<svg class="room-wall" viewBox="0 -34 ${W} 114" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4f4"/><stop offset="1" stop-color="#cdebff"/></linearGradient>
      <linearGradient id="wallshade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".6" stop-color="#000" stop-opacity="0"/></linearGradient></defs>
    <rect y="-34" width="${W}" height="114" fill="var(--room-wall)"/><rect y="-34" width="${W}" height="114" fill="url(#wallshade)"/>
    <rect y="72" width="${W}" height="8" fill="var(--room-trim)"/><rect y="78" width="${W}" height="2" fill="#000" opacity=".25"/>
    <rect x="226" y="10" width="64" height="50" rx="4" fill="url(#sky)" stroke="var(--room-trim)" stroke-width="4"/>
    <path d="M258 10v50M226 35h64" stroke="var(--room-trim)" stroke-width="3"/>
    <circle cx="242" cy="27" r="6" fill="#fff" opacity=".85"/><circle cx="250" cy="27" r="5" fill="#fff" opacity=".85"/>
    <rect x="4" y="4" width="132" height="60" rx="4" fill="#fbfdff" stroke="#9aa4ad" stroke-width="3"/>
    <text x="70" y="22" text-anchor="middle" font-size="8.5" font-weight="700" fill="#157a72" letter-spacing="1.5">TODAY'S AGENDA</text>
    <text x="70" y="41" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1f2328"${fit}>${esc(title)}</text>
    <path d="M20 53h26M54 53h20M82 53h38" stroke="#ef4444" stroke-width="2" stroke-linecap="round" opacity=".55"/>
    <rect x="298" y="12" width="46" height="46" rx="5" fill="#05112b" stroke="var(--room-trim)" stroke-width="3"/>
    ${latMark}
    <text x="321" y="54" text-anchor="middle" font-size="4.6" font-weight="700" fill="#c8a860" letter-spacing=".6">LAT</text>
  </svg>`;

  // Floor plane (tilted back): tiles, rug, the table's shadow.
  const floor = `<svg class="room-floor" viewBox="0 80 ${W} ${H - 80}" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern id="tiles" width="40" height="40" patternUnits="userSpaceOnUse">
        <rect width="40" height="40" fill="var(--room-floor)"/><path d="M0 0h20v20H0zM20 20h20v20H20z" fill="var(--room-floor-2)"/>
      </pattern>
      <filter id="room-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
    </defs>
    <rect y="80" width="${W}" height="${H - 80}" fill="url(#tiles)"/>
    <ellipse cx="180" cy="262" rx="150" ry="182" fill="var(--rug)" opacity=".55"/>
    <rect x="110" y="128" width="140" height="270" rx="28" fill="#000" opacity=".3" filter="url(#room-soft)"/>
  </svg>`;

  // Tabletop (raised off the floor) with everything on it.
  const top = `<svg class="table-top" viewBox="114 124 132 264" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".35" stop-color="#fff" stop-opacity=".04"/>
      <stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/>
    </linearGradient></defs>
    <rect x="114" y="124" width="132" height="264" rx="22" fill="var(--wood)"/>
    <rect x="114" y="124" width="132" height="264" rx="22" fill="url(#sheen)"/>
    <rect x="124" y="134" width="112" height="244" rx="16" fill="none" stroke="var(--wood-edge)" stroke-width="1.5" opacity=".35"/>
    <rect x="160" y="140" width="40" height="26" rx="3" fill="#334155"/><rect x="163" y="143" width="34" height="19" rx="2" fill="#93c5fd"/>
    <rect x="198" y="150" width="20" height="5" rx="2.5" fill="#78350f" transform="rotate(-25 208 152)"/>
    <rect x="212" y="144" width="7" height="12" rx="2" fill="#92400e" transform="rotate(-25 208 152)"/>
    <circle cx="180" cy="262" r="15" fill="#e2e8f0" opacity=".9"/>
    ${layout.map((s, i) => props(s, i, advisors[i].color)).join("")}
    <rect x="166" y="352" width="28" height="22" rx="2" fill="#fff"/><path d="M171 359h18M171 364h14" stroke="#cbd5e1" stroke-width="1.6"/>
  </svg>`;

  // Upright cut-outs standing on the floor: centrepiece vase on the table, corner plant.
  const vase = `<svg viewBox="0 0 40 52" aria-hidden="true">
    <circle cx="20" cy="12" r="9" fill="#22c55e"/><circle cx="12" cy="18" r="7" fill="#16a34a"/><circle cx="28" cy="18" r="7" fill="#16a34a"/>
    <rect x="13" y="22" width="14" height="28" rx="5" fill="#bfdbfe" opacity=".95"/><rect x="15" y="25" width="3" height="20" rx="1.5" fill="#fff" opacity=".6"/>
  </svg>`;
  const plant = `<svg viewBox="0 0 44 64" aria-hidden="true">
    <defs><radialGradient id="leaf" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient></defs>
    <circle cx="22" cy="24" r="15" fill="#15803d"/><circle cx="12" cy="14" r="10" fill="#22c55e"/><circle cx="31" cy="11" r="9" fill="#16a34a"/>
    <circle cx="22" cy="24" r="15" fill="url(#leaf)"/><circle cx="12" cy="14" r="10" fill="url(#leaf)"/><circle cx="31" cy="11" r="9" fill="url(#leaf)"/>
    <path d="M9 38h26l-3 24H12z" fill="#b45309"/><path d="M9 38h26l-3 24H12z" fill="url(#leaf)"/><rect x="7" y="36" width="30" height="5" rx="2" fill="#92400e"/>
  </svg>`;

  const seat = (s, a, i) => {
    const n = chatCounts[a.id] ?? 0;
    return `<a class="seat seat-${s.side}" href="#/b/${esc(entry.id)}/${esc(a.id)}" style="left:${fx(s.x)};top:${fy(s.y)};--c:${esc(a.color)};--d:${(i * 0.7).toFixed(1)}s"
        aria-label="Talk to ${esc(a.name)}, ${esc(a.role)}${n ? `, ${n} messages so far` : ""}">
      ${n ? `<span class="bubble" aria-hidden="true">${n}</span>` : ""}
      ${character(a)}
      <span class="nameplate"><strong>${esc(a.name.replace(/^(dr|mr|ms|mrs)\.?\s+/i, "").split(" ")[0])}</strong><span>${esc(shortTitle(a))}</span></span>
    </a>`;
  };

  const chairPerson = { name: "Evelyn Grant", role: "Board chair", stance: "pragmatist", color: "#1f2a44" };
  return `<div class="boardroom">
    <div class="room-cam"><div class="room-stage">
      ${floor}
      ${wall}
      <div class="table" style="left:${fx(114)};top:${fy(124)};width:${pct(132, W)};height:${pct(264, H - 80)}">
        ${top}<span class="table-front"></span>
        <span class="bill vase" style="left:50%;top:52%">${vase}</span>
      </div>
      <span class="bill plant" style="left:${fx(334)};top:${fy(446)}">${plant}</span>
      <button class="seat seat-head" id="chairSeat" type="button" style="left:50%;top:${fy(112)};--c:#b08d4c;--d:0s" aria-label="Colonel Grant, the Chair: open the agenda and verdict">
        ${character(chairPerson, { chair: true })}
        <span class="nameplate"><strong>Col. Grant</strong><span>Board Chair</span></span>
      </button>
      ${layout.map((s, i) => seat(s, advisors[i], i)).join("")}
      <div class="seat seat-foot" style="left:50%;top:${fy(452)}" aria-hidden="true">
        <span class="you-chair"></span><span class="nameplate"><strong>You</strong></span>
      </div>
    </div></div>
  </div>`;
}
