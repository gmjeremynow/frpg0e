/**
 * Saving throws, turning undead, morale, reactions, hit points, ability scores, spells and items.
 */
import * as T from "./tables.mjs";
const { SYSTEM_ID } = T;
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const signed = n => (n > 0 ? `+${n}` : n < 0 ? `${n}` : "");

async function post(actor, title, body, rolls = [], extra = {}) {
  const msg = {
    speaker: actor ? ChatMessage.getSpeaker({ actor }) : { alias: "Referee" },
    content: `<div class="frpg0e-card"><header class="card-title">${esc(title)}</header>${body}</div>`,
    rolls, ...extra
  };
  ChatMessage.applyMode(msg);
  return ChatMessage.create(msg);
}
const diceText = r => r.dice.map(d => d.results.map(x => x.result).join(" + ")).join(" | ");

async function askNumber(title, label, value = 0, hint = "") {
  const out = await foundry.applications.api.DialogV2.prompt({
    window: { title }, classes: ["frpg0e-dialog"], rejectClose: false,
    content: `<div class="form-group"><label>${esc(label)}</label><input type="number" name="n" value="${value}"></div>${hint ? `<p class="hint">${esc(hint)}</p>` : ""}`,
    ok: { label: "Roll", callback: (event, button) => Number(button.form.elements.n.value) || 0 }
  });
  return out === null || out === undefined ? null : out;
}

/* ------------------------------------------------------------------ */
/*  Saving throws (Book I p.20)                                         */
/* ------------------------------------------------------------------ */
export async function rollSave(actor, key, { fast = false } = {}) {
  const need = actor.system.saves?.[key];
  if (!need) return;
  const mod = fast ? 0 : await askNumber(`${actor.name}: Saving Throw`, "Modifier (magic items, spells)", 0,
    "Protection from Evil +1, ring of protection +1, displacer cloak +2 and the like.");
  if (mod === null) return;
  const r = await new Roll(`1d20${mod ? signed(mod) : ""}`).evaluate();
  const ok = r.total >= need;
  const effect = ["breath", "wands"].includes(key) || key === "spells"
    ? "Made: no effect, or one-half damage from dragon breath, wands of cold, fire balls, lightning and staves."
    : key === "death" ? "Made: no effect, or one-half of the total possible damage from poison." : "Made: no effect.";
  return post(actor, `Save vs. ${T.SAVE_LABELS[key]}`,
    `<p class="roll-line"><span class="big">${r.total}</span> vs <strong>${need}</strong>${mod ? ` (modifier ${signed(mod)})` : ""}</p>
     <p class="verdict ${ok ? "kill" : "miss"}">${ok ? "Saved" : "Failed"}</p><p class="hint">${ok ? effect : "Failed: the attack has full effect."}</p>`, [r]);
}

/* ------------------------------------------------------------------ */
/*  Clerics versus undead (Book I p.22)                                 */
/* ------------------------------------------------------------------ */
export async function turnUndead(actor) {
  const s = actor.system;
  if (s.cls !== "cleric") return ui.notifications.warn("Only Clerics turn the undead.");
  if (s.details.anticleric) return ui.notifications.warn("Evil Clerics do not have this effect on the undead (Book I p.22).");
  const col = Math.min(8, Math.max(1, s.level)) - 1;
  const content = `<div class="form-group"><label>Undead type</label><select name="u">${T.UNDEAD.map((u, i) => `<option value="${i}">${u}</option>`).join("")}</select></div>`;
  const idx = await foundry.applications.api.DialogV2.prompt({
    window: { title: `${actor.name}: Turn Undead` }, classes: ["frpg0e-dialog"], rejectClose: false, content,
    ok: { label: "Roll", callback: (e, b) => Number(b.form.elements.u.value) }
  });
  if (idx === null || idx === undefined) return;
  const cell = T.TURN_TABLE[idx][col];
  const name = T.UNDEAD[idx];
  if (cell === "N") return post(actor, `Turn Undead: ${name}`, `<p class="verdict miss">No effect at this level.</p>`);
  const rolls = [];
  let lines = "";
  if (typeof cell === "number") {
    const r = await new Roll("2d6").evaluate(); rolls.push(r);
    const ok = r.total >= cell;
    lines += `<p class="roll-line"><span class="big">${r.total}</span> vs <strong>${cell}</strong></p>`;
    if (!ok) return post(actor, `Turn Undead: ${name}`, lines + `<p class="verdict miss">The undead are not turned.</p>`, rolls);
    const n = await new Roll("2d6").evaluate(); rolls.push(n);
    lines += `<p class="verdict kill">Turned away: up to ${n.total} ${esc(name)}${n.total > 1 ? "s" : ""}.</p>`;
  } else {
    const n = await new Roll("2d6").evaluate(); rolls.push(n);
    lines += `<p class="verdict kill">${cell === "D" ? "Dispelled (destroyed)" : "Turned away"} automatically: up to ${n.total} ${esc(name)}${n.total > 1 ? "s" : ""}.</p>`;
  }
  return post(actor, `Turn Undead: ${name}`, lines, rolls);
}

/* ------------------------------------------------------------------ */
/*  Morale, reaction, loyalty                                           */
/* ------------------------------------------------------------------ */
export async function rollMorale(actor) {
  const s = actor.system;
  if (s.neverMorale) return post(actor, "Morale", `<p>${esc(actor.name)} never checks morale.</p>`);
  let target = s.moraleTarget, mod = 0;
  if (actor.type === "character") {
    const loy = s.details.loyalty;
    mod = loy ? (loy <= 3 ? null : loy <= 6 ? -2 : loy <= 8 ? -1 : loy <= 12 ? 0 : loy <= 14 ? 1 : loy <= 18 ? 2 : "never") : 0;
    if (mod === null) return post(actor, "Morale", `<p>Loyalty ${loy}: will desert at the first opportunity (Book I p.13).</p>`);
    if (mod === "never") return post(actor, "Morale", `<p>Loyalty ${loy}: need never check morale (Book I p.13).</p>`);
  }
  const out = await foundry.applications.api.DialogV2.prompt({
    window: { title: `${actor.name}: Morale` }, classes: ["frpg0e-dialog"], rejectClose: false,
    content: `<div class="form-group"><label>Score to stand (2d6)</label><input type="number" name="t" value="${target ?? 7}"></div>
      <div class="form-group"><label>Modifier</label><input type="number" name="m" value="${mod}"></div>
      <p class="hint">Score to remain by troop type from the medieval miniatures Loss Table (light 8, heavy foot 7, armored foot 6, heavy horse 6).
      Loyalty adjusts the dice for hirelings (Book I p.13); Bless adds +1.</p>`,
    ok: { label: "Roll", callback: (e, b) => ({ t: Number(b.form.elements.t.value) || 7, m: Number(b.form.elements.m.value) || 0 }) }
  });
  if (!out) return;
  const r = await new Roll(`2d6${out.m ? signed(out.m) : ""}`).evaluate();
  const ok = r.total >= out.t;
  return post(actor, "Morale", `<p class="roll-line"><span class="big">${r.total}</span> vs <strong>${out.t}</strong></p>
    <p class="verdict ${ok ? "kill" : "miss"}">${ok ? "Stands" : "Breaks: retreats, routs or surrenders as the referee rules"}</p>`, [r]);
}

export async function rollReaction(actor, { hire = false } = {}) {
  const out = await foundry.applications.api.DialogV2.prompt({
    window: { title: hire ? "Offer of Service" : "Monster Reaction" }, classes: ["frpg0e-dialog"], rejectClose: false,
    content: `<div class="form-group"><label>Modifier</label><input type="number" name="m" value="0"></div>
      <p class="hint">${hire ? "Adjust for the offer and the hirer's charisma loyalty base (Book I p.11-12)." : "Adjust for bribes, fear, alignment and so on (Book III p.11)."}</p>`,
    ok: { label: "Roll", callback: (e, b) => Number(b.form.elements.m.value) || 0 }
  });
  if (out === null || out === undefined) return;
  const r = await new Roll(`2d6${out ? signed(out) : ""}`).evaluate();
  const text = T.lookup(hire ? T.HIRE_REACTION : T.MONSTER_REACTION, r.total);
  return post(actor, hire ? "Offer of Service" : "Reaction", `<p class="roll-line"><span class="big">${r.total}</span></p><p class="verdict">${esc(text)}</p>
    ${hire && r.total >= 6 && r.total <= 8 ? `<p class="hint">Uncertain: further offers may be made. Scores under 6 do not allow them.</p>` : ""}`, [r]);
}

export async function rollLoyalty(actor) {
  const s = actor.system;
  const out = await askNumber(`${actor.name}: Loyalty`, "Adjustment (employer's charisma, pay offered)", 0, "3d6, adjusted (Book I p.13). The result is noted on the sheet; the player is not told.");
  if (out === null) return;
  const r = await new Roll(`3d6${out ? signed(out) : ""}`).evaluate();
  if (actor.isOwner) await actor.update({ "system.details.loyalty": r.total });
  return post(actor, "Loyalty", `<p class="roll-line"><span class="big">${r.total}</span></p><p class="verdict">${esc(T.lookup(T.LOYALTY, r.total))}</p>`, [r], { whisper: ChatMessage.getWhisperRecipients("GM") });
}

/* ------------------------------------------------------------------ */
/*  Hit points, ability scores, experience                              */
/* ------------------------------------------------------------------ */
export async function rollHitPoints(actor) {
  const s = actor.system;
  const isChar = actor.type === "character";
  const hd = isChar ? s.hd : s.hdParsed;
  if (!s.hpFormula || (isChar && !hd?.dice)) return ui.notifications.warn("Book I gives no hit dice for this level; set hit points by hand.");
  let r, total, shown;
  if (!isChar || hd.half) {
    r = await new Roll(s.hpFormula).evaluate();
    total = Math.max(1, r.total);
    shown = s.hpFormula;
  } else {
    // each die adjusted for constitution, minimum 1 on any die; pips added to the total (Book I p.11, p.18)
    r = await new Roll(`${hd.dice}d6`).evaluate();
    const adj = s.conHD;
    const per = r.dice[0].results.map(x => Math.max(1, x.result + adj));
    total = per.reduce((a, b) => a + b, 0) + (hd.pips || 0);
    shown = `${hd.dice}d6${adj ? ` (${adj > 0 ? "+1" : "−1"} each, minimum 1)` : ""}${hd.pips ? ` + ${hd.pips}` : ""}: ${per.join(" + ")}${hd.pips ? ` + ${hd.pips}` : ""}`;
  }
  const btn = actor.isOwner ? `<div class="card-buttons"><button type="button" data-card-action="roll" data-fn="setHP" data-actor="${actor.uuid}" data-amount="${total}">Set maximum hit points to ${total}</button></div>` : "";
  return post(actor, "Hit Points", `<p class="roll-line">${esc(shown)} = <span class="big">${total}</span></p>
    <p class="hint">Dice for accumulative hits: pips are added to the total, not to each die (Book I p.18).${isChar && s.conHD ? ` Constitution: ${esc(s.conNote)}.` : ""}</p>${btn}`, [r]);
}

export async function rollAbilityScores(actor) {
  const rolls = [], lines = [];
  const upd = {};
  for (const k of T.ABILITIES) {
    const r = await new Roll("3d6").evaluate(); rolls.push(r);
    lines.push(`<tr><td>${T.ABILITY_LABELS[k]}</td><td class="big">${r.total}</td></tr>`);
    upd[`system.abilities.${k}.value`] = r.total;
  }
  const g = await new Roll("3d6").evaluate(); rolls.push(g);
  lines.push(`<tr><td>Starting gold (×10)</td><td class="big">${g.total * 10}</td></tr>`);
  upd["system.coins.gp"] = g.total * 10;
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: "Roll Abilities" }, rejectClose: false,
    content: "<p>Roll 3d6 for each ability in order, and 3d6 × 10 for starting gold pieces (Book I p.10), replacing the scores on this sheet?</p>"
  });
  if (!ok) return;
  await actor.update(upd);
  return post(actor, "Abilities", `<table class="kv">${lines.join("")}</table>`, rolls);
}

/* ------------------------------------------------------------------ */
/*  Spells and magic items                                              */
/* ------------------------------------------------------------------ */
function rollButtons(item, actor, level) {
  const rolls = item.system.rolls ?? [];
  return rolls.map((r, i) => `<button type="button" data-card-action="roll" data-fn="itemRoll" data-item="${item.uuid}" data-index="${i}" data-level="${level ?? 0}" data-actor="${actor?.uuid ?? ""}">
    <i class="fa-solid fa-dice"></i> ${esc(r.label || "Roll")}: ${esc(r.formula.replace(/@L/g, level ?? "level"))}</button>`).join("");
}

export async function castSpell(actor, item) {
  const s = item.system;
  if (actor && s.prepared > 0 && s.cast >= s.prepared) {
    const go = await foundry.applications.api.DialogV2.confirm({ window: { title: "Cast" }, rejectClose: false,
      content: `<p>${esc(item.name)} has been used as many times as it was remembered today. Cast it anyway?</p>` });
    if (!go) return;
  }
  const level = actor?.type === "character" ? (s.list === "magicuser" && actor.system.details.race === "elf" ? actor.system.elf.muLevel : actor.system.level) : 0;
  if (actor?.isOwner && s.prepared > 0) await item.update({ "system.cast": s.cast + 1 });
  const desc = await (foundry.applications.ux?.TextEditor?.implementation ?? globalThis.TextEditor).enrichHTML(s.description, { relativeTo: item });
  const meta = [s.range && `Range: ${s.range}`, s.duration && `Duration: ${s.duration}`].filter(Boolean).join(" · ");
  return post(actor, item.name, `<p class="sub">${s.list === "cleric" ? "Cleric" : "Magic-User"} spell, level ${s.level}${s.reversible ? " (reversible)" : ""}</p>
    ${meta ? `<p class="meta">${esc(meta)}</p>` : ""}<div class="desc">${desc}</div>
    ${s.rolls?.length ? `<div class="card-buttons">${rollButtons(item, actor, level)}</div>` : ""}`);
}

export async function useMagicItem(actor, item) {
  const s = item.system;
  if (s.charges?.max && actor?.isOwner) {
    if (s.charges.value <= 0) return ui.notifications.warn(`${item.name} has no charges left.`);
    await item.update({ "system.charges.value": s.charges.value - 1 });
  }
  const desc = await (foundry.applications.ux?.TextEditor?.implementation ?? globalThis.TextEditor).enrichHTML(s.description, { relativeTo: item });
  return post(actor, item.name, `${s.charges?.max ? `<p class="meta">Charges: ${s.charges.value - 1} of ${s.charges.max} left</p>` : ""}
    <div class="desc">${desc}</div>${s.rolls?.length ? `<div class="card-buttons">${rollButtons(item, actor, 0)}</div>` : ""}`);
}

export async function showItem(actor, item) {
  const desc = await (foundry.applications.ux?.TextEditor?.implementation ?? globalThis.TextEditor).enrichHTML(item.system.description ?? "", { relativeTo: item });
  return post(actor, item.name, `<div class="desc">${desc}</div>`);
}

/** Buttons on chat cards: item rolls and setting hit points. */
export async function rollFromCard(message, d) {
  if (d.fn === "setHP") {
    const a = await fromUuid(d.actor);
    if (!a?.isOwner) return ui.notifications.warn("You do not own that character.");
    const n = Number(d.amount) || 1;
    return a.update({ "system.hp.max": n, "system.hp.value": n });
  }
  if (d.fn === "itemRoll") {
    const item = await fromUuid(d.item);
    const r = item?.system.rolls?.[Number(d.index)];
    if (!r) return;
    const level = Number(d.level) || 0;
    let formula = r.formula.replace(/@L/g, String(level));
    if (/@L/.test(r.formula) && !level) {
      const n = await askNumber(item.name, "Caster level", 1);
      if (n === null) return;
      formula = r.formula.replace(/@L/g, String(n));
    }
    const roll = await new Roll(formula).evaluate();
    const actor = d.actor ? await fromUuid(d.actor) : null;
    const btns = r.kind === "dmg" ? `<div class="card-buttons"><button type="button" data-card-action="apply-selected" data-amount="${roll.total}">Apply ${roll.total} to selected tokens</button>
      ${r.save === "half" ? `<button type="button" data-card-action="apply-selected" data-amount="${Math.floor(roll.total / 2)}">Apply ½ (${Math.floor(roll.total / 2)})</button>` : ""}</div>`
      : r.kind === "heal" ? `<div class="card-buttons"><button type="button" data-card-action="apply-selected" data-amount="${-roll.total}">Heal selected tokens by ${roll.total}</button></div>` : "";
    return post(actor, `${item.name}: ${r.label}`, `<p class="roll-line">${esc(formula)}: <span class="big">${roll.total}</span></p>${r.note ? `<p class="hint">${esc(r.note)}</p>` : ""}${btns}`, [roll]);
  }
}

/** Morning: spells remembered again (one use each per day, Book I p.19). */
export async function restSpells(actor) {
  const ups = actor.items.filter(i => i.type === "spell" && i.system.cast).map(i => ({ _id: i.id, "system.cast": 0 }));
  if (ups.length) await actor.updateEmbeddedDocuments("Item", ups);
  ui.notifications.info(`${actor.name}: spells ready again.`);
}

/* ------------------------------------------------------------------ */
/*  Underworld (Book III)                                               */
/* ------------------------------------------------------------------ */
export async function rollWanderingMonster() {
  const lv = await askNumber("Wandering Monster", "Dungeon level beneath the surface", 1, "Book III p.10-11: the die picks the monster level table, then the table picks the monster.");
  if (lv === null) return;
  const row = T.MONSTER_LEVEL_MATRIX.find(r => Math.max(1, lv) <= r[0])[1];
  const d = await new Roll("1d6").evaluate();
  const table = row.find(x => d.total <= x[0])?.[1];
  const tdef = T.MONSTER_LEVEL_TABLES[table];
  const m = await new Roll(tdef.die).evaluate();
  const name = tdef.list[m.total - 1];
  const dist = await new Roll("2d4").evaluate();
  return post(null, "Wandering Monster", `<p>Dungeon level ${lv}: die <strong>${d.total}</strong> → Monster Level Table ${table}; ${tdef.die} <strong>${m.total}</strong></p>
    <p class="verdict">${esc(name)}</p><p class="hint">Seen at ${dist.total * 10} feet unless surprise is rolled (1-2 on a d6 for each party surprised; then 10-30 feet).
    ${name.endsWith("*") ? "Accompanied by 1-4 apprentices and 1-6 bodyguards (fighters of levels 4-6)." : ""}</p>`, [d, m, dist],
  { whisper: ChatMessage.getWhisperRecipients("GM") });
}

export async function rollSurprise() {
  const a = await new Roll("1d6").evaluate(), b = await new Roll("1d6").evaluate();
  return post(null, "Surprise", `<p>Party: <span class="big">${a.total}</span> ${a.total <= 2 ? "<strong>surprised</strong>" : "not surprised"}</p>
    <p>Monsters: <span class="big">${b.total}</span> ${b.total <= 2 ? "<strong>surprised</strong>" : "not surprised"}</p>
    <p class="hint">Only when one or both parties are unaware of the other; light, noise or ESP negate surprise. Surprise gives a free move segment (Book III p.9).</p>`, [a, b]);
}
