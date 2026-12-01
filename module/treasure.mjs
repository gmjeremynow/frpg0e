/**
 * Treasure types, gems, jewelry and magic determination (Book II p.22-29, p.39-40).
 */
import * as T from "./tables.mjs";
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const d = async f => (await new Roll(f).evaluate()).total;
const pick = (rows, n) => (rows.find(r => n <= r[0]) ?? rows.at(-1))[1];

/* ------------------------------------------------------------------ */
/*  Swords (Book II p.27-30)                                            */
/* ------------------------------------------------------------------ */
export async function rollSwordMind({ drainer = false } = {}) {
  const out = { alignment: "", intelligence: 0, ego: 0, communication: "None", powers: [], languages: 0, purpose: "" };
  let a = await d("1d100");
  if (drainer) a = 101 - a;   // percentages reversed for the life-draining sword
  out.alignment = pick(T.SWORD_ALIGNMENT, a);
  out.intelligence = await d("1d12");
  if (await d("1d100") >= 91) {
    out.purpose = T.SWORD_PURPOSES[(await d("1d6")) - 1];
    out.intelligence = 12; out.ego = 12;
    out.powers.push(`Purpose power: ${T.SWORD_PURPOSE_POWER[out.alignment]}`);
  }
  if (out.intelligence >= 7) {
    const [desc, comm] = T.SWORD_INTELLIGENCE[out.intelligence];
    out.communication = comm;
    if (!out.ego) out.ego = await d("1d12");
    const nPrimary = Math.min(3, out.intelligence - 6);
    out.powers.push(...await primaryPowers(nPrimary));
    if (out.intelligence >= 10) out.languages = await languageCount();
    if (out.intelligence >= 11) out.powers.push("Reads magic");
    if (out.intelligence >= 12) out.powers.push(...await extraordinary(1));
    out.summary = desc;
  } else out.summary = "No powers of mind; cannot communicate";
  return out;
}
async function primaryPowers(n) {
  const got = [];
  let left = n, guard = 0;
  while (left > 0 && guard++ < 20) {
    const r = await d("1d100");
    const p = pick(T.SWORD_PRIMARY, r);
    if (p === "TWO") { left += 1; continue; }        // take two rolls instead of this one (scores 96-99 ignored after)
    if (p === "EXTRA") { got.push(...await extraordinary(1)); left--; continue; }
    const i = got.indexOf(p);
    if (i >= 0) got[i] = `${p} (twice normal strength)`; else got.push(p);
    left--;
  }
  return got;
}
async function extraordinary(n) {
  const got = [];
  let left = n, guard = 0;
  while (left > 0 && guard++ < 20) {
    const p = pick(T.SWORD_EXTRAORDINARY, await d("1d100"));
    if (p === "TWO") { left += 1; continue; }
    if (p === "THREE") { left += 2; continue; }
    const i = got.indexOf(p);
    if (i >= 0) got[i] = `${p} (twice normal strength)`; else got.push(p);
    left--;
  }
  return got.map(x => `Extraordinary: ${x}`);
}
async function languageCount() {
  let n = pick(T.SWORD_LANGUAGES, await d("1d100"));
  if (n === "TWO") {
    let a, b;
    do { a = pick(T.SWORD_LANGUAGES, await d("1d100")); } while (a === "TWO");
    do { b = pick(T.SWORD_LANGUAGES, await d("1d100")); } while (b === "TWO");
    n = a + b;
  }
  return n;
}
export function swordText(m) {
  return [`${m.alignment}`, `Intelligence ${m.intelligence}${m.ego ? `, Egoism ${m.ego}` : ""}`, `Communicates: ${m.communication}`,
    m.languages ? `Languages: alignment tongue + ${m.languages}` : "", m.purpose ? `Special purpose: ${m.purpose}` : "", ...m.powers].filter(Boolean).join("; ");
}

/* ------------------------------------------------------------------ */
/*  Magic items                                                         */
/* ------------------------------------------------------------------ */
export async function rollMagicItem({ category = null, noWeapons = false, weaponArmor = false } = {}) {
  let cat = category;
  let guard = 0;
  while (!cat && guard++ < 50) {
    const r = weaponArmor ? await d("1d40") : await d("1d100");
    const c = pick(T.MAGIC_CATEGORY, r);
    if (noWeapons && (c === "sword" || c === "weapon")) continue;
    cat = c;
  }
  const name = pick(T.MAGIC_TABLES[cat], await d("1d100"));
  let detail = "";
  if (cat === "sword") {
    const m = await rollSwordMind({ drainer: /Energy Draining/.test(name) });
    detail = swordText(m);
    if (/Wishes/.test(name)) detail = `${await d("2d4")} wishes; ` + detail;
  } else if (name === "Magic Arrows (3-30)") detail = `${await d("3d10")} arrows`;
  else if (name === "Ring of Many Wishes") detail = `${await d("4d6")} wishes`;
  else if (name === "Potion of Dragon Control") detail = ["White", "Black", "Green", "Blue", "Red", "Golden"][(await d("1d6")) - 1] + " dragons";
  else if (/^Scroll: (\d) Spell/.test(name)) {
    const n = Number(name.match(/(\d)/)[1]);
    const cleric = (await d("1d100")) <= 25;
    const levels = [];
    for (let i = 0; i < n; i++) levels.push(await d("1d6"));
    detail = `${cleric ? "Clerical" : "Magic-User"} spells of levels ${levels.join(", ")}`;
    if (cleric && levels.includes(6)) detail += " (clerics have no 6th-level spells: the referee rerolls those)";
  } else if (name === "Scroll: Curse") {
    const c = await d("1d8");
    detail = ["Any monster of the referee's choice", "Any monster of the referee's choice", "Disease, fatal in 3 turns unless healed", "Disease, fatal in 3 turns unless healed",
      "Polymorph to insect of the referee's choice", "Polymorph to insect of the referee's choice", "Transportation 1,000 miles, random direction", "Transportation to another planet"][c - 1];
  } else if (name === "Ring of Spell Storing") {
    const n = await d("1d6");
    const cleric = (await d("1d100")) <= 20;
    detail = `${n} spells, levels 1-6${cleric ? `, clerical${(await d("1d100")) <= 50 ? " (chaotic)" : ""}` : ""}`;
  }
  return { cat, name, detail };
}
async function rollMap() {
  const kind = pick(T.MAP_TABLE, await d("1d100"));
  const r = await d("1d8");
  const text = kind === "Treasure Map" ? T.TREASURE_MAP[r - 1] : kind === "Magic Map" ? T.MAGIC_MAP[r - 1] : T.MAGIC_TREASURE_MAP[r - 1];
  return { cat: "map", name: kind, detail: `${r}: ${text}. Guarded by appropriate monsters.` };
}

/* ------------------------------------------------------------------ */
/*  Gems and jewelry (Book II p.40)                                     */
/* ------------------------------------------------------------------ */
async function gemValues(count) {
  const group = count > 50 ? 10 : count > 20 ? 5 : 1;
  const out = new Map();
  for (let left = count; left > 0; left -= group) {
    const n = Math.min(group, left);
    let v = pick(T.GEM_BASE, await d("1d100"));
    let i = T.GEM_STEPS.indexOf(v);
    while (i < T.GEM_STEPS.length - 1 && (await d("1d6")) === 1) i++;
    v = T.GEM_STEPS[i];
    out.set(v, (out.get(v) ?? 0) + n);
  }
  return [...out.entries()].sort((a, b) => a[0] - b[0]);
}
async function jewelryValues(count) {
  const vals = [];
  for (let i = 0; i < count; i++) vals.push(await d(pick(T.JEWELRY, await d("1d100"))));
  return vals;
}

/* ------------------------------------------------------------------ */
/*  Treasure types                                                      */
/* ------------------------------------------------------------------ */
export async function rollTreasure(typeKey) {
  const t = T.TREASURE_TYPES[typeKey];
  const lines = [], items = [];
  let total = 0;
  for (const [k, label, mult] of [["cp", "copper", 1 / 50], ["sp", "silver", 1 / 10], ["gp", "gold", 1]]) {
    if (!t[k]) continue;
    const [pct, dice] = t[k];
    if ((await d("1d100")) <= pct) {
      const n = (await d(dice)) * 1000;
      lines.push(`<li>${n.toLocaleString()} ${label} pieces</li>`);
      total += n * mult;
    }
  }
  if (t.gems && (await d("1d100")) <= t.gems[0]) {
    const n = await d(t.gems[1]);
    const g = await gemValues(n);
    const sum = g.reduce((s, [v, c]) => s + v * c, 0);
    total += sum;
    lines.push(`<li>${n} gems worth ${sum.toLocaleString()} gp: ${g.map(([v, c]) => `${c} × ${v.toLocaleString()}`).join(", ")}</li>`);
  }
  if (t.jewelry && (await d("1d100")) <= t.jewelry[0]) {
    const n = await d(t.jewelry[1]);
    const v = await jewelryValues(n);
    const sum = v.reduce((s, x) => s + x, 0);
    total += sum;
    lines.push(`<li>${n} pieces of jewelry worth ${sum.toLocaleString()} gp: ${v.map(x => x.toLocaleString()).join(", ")}</li>`);
  }
  if (t.magic && (await d("1d100")) <= t.magic[0]) {
    const spec = t.magic[2];
    for (let i = 0; i < (spec.any ?? 0); i++) {
      if (!spec.magicOnly && (await d("1d100")) > 75) items.push(await rollMap());
      else items.push(await rollMagicItem({ noWeapons: spec.noWeapons }));
    }
    for (let i = 0; i < (spec.map ?? 0); i++) items.push(await rollMap());
    for (let i = 0; i < (spec.weaponArmor ?? 0); i++) items.push(await rollMagicItem({ weaponArmor: true }));
    for (let i = 0; i < (spec.potion ?? 0); i++) items.push(await rollMagicItem({ category: "potion" }));
    for (let i = 0; i < (spec.scroll ?? 0); i++) items.push(await rollMagicItem({ category: "scroll" }));
  }
  return { lines, items, total };
}

export async function treasureDialog() {
  const types = Object.keys(T.TREASURE_TYPES);
  const k = await foundry.applications.api.DialogV2.prompt({
    window: { title: "Roll Treasure" }, classes: ["frpg0e-dialog"], rejectClose: false,
    content: `<div class="form-group"><label>Treasure type</label><select name="t">${types.map(x => `<option>${x}</option>`).join("")}</select></div>
      <div class="form-group"><label>Or a magic item category</label><select name="m"><option value="">—</option>${["any", ...Object.keys(T.MAGIC_TABLES)].map(x => `<option>${x}</option>`).join("")}</select></div>
      <p class="hint">Treasure is found only in the lair (Book II p.22). Copper, silver and gold are in thousands of coins.</p>`,
    ok: { label: "Roll", callback: (e, b) => ({ t: b.form.elements.t.value, m: b.form.elements.m.value }) }
  });
  if (!k) return;
  let body;
  if (k.m) {
    const it = await rollMagicItem({ category: k.m === "any" ? null : k.m });
    body = `<ul class="treasure"><li><strong>${esc(it.name)}</strong>${it.detail ? `: ${esc(it.detail)}` : ""}</li></ul>`;
  } else {
    const r = await rollTreasure(k.t);
    body = `<p class="sub">Type ${esc(k.t)}</p>${r.lines.length ? `<ul class="treasure">${r.lines.join("")}</ul>` : "<p>No coins, gems or jewelry.</p>"}
      ${r.items.length ? `<p><strong>Magic and maps</strong></p><ul class="treasure">${r.items.map(i => `<li><strong>${esc(i.name)}</strong>${i.detail ? `: ${esc(i.detail)}` : ""}</li>`).join("")}</ul>` : ""}
      <p class="dmg-total">Coins, gems and jewelry: about <strong>${Math.round(r.total).toLocaleString()}</strong> gp in value</p>`;
  }
  const msg = { speaker: { alias: "Treasure" }, content: `<div class="frpg0e-card"><header class="card-title">Treasure</header>${body}</div>`, whisper: ChatMessage.getWhisperRecipients("GM") };
  return ChatMessage.create(msg);
}
