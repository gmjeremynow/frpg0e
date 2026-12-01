/**
 * Combat by the medieval miniatures rules (MMR), as Book I directs:
 *  - Man-to-Man Melee Table (2d6 by weapon and armor type),
 *  - Individual Fires With Missiles,
 *  - Fantasy Combat Table for heroes, wizards and fantastic creatures,
 * with Book I's Alternative Combat System as a world setting.
 * A Man-to-Man or missile "kill" is a hit doing 1-6 points of damage (Book I p.19). A Fantasy Combat Table result
 * over the score kills the defender; equal makes him fall back one move.
 */
import * as T from "./tables.mjs";
const { SYSTEM_ID } = T;

const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const signed = n => (n > 0 ? `+${n}` : n < 0 ? `${n}` : "±0");
const setting = k => game.settings.get(SYSTEM_ID, k);
const fctKey = k => (k === "ogre" ? "troll" : k);
const FCT_CHOICES = { "": "None (normal man or creature)", ...Object.fromEntries(T.FCT_TYPES.map(k => [k, T.FCT_LABELS[k]])), ogre: "Ogre (Troll, Ogre column)" };

/* ------------------------------------------------------------------ */
/*  Profiles                                                            */
/* ------------------------------------------------------------------ */
function attackerProfile(actor, item) {
  const s = actor.system, isChar = actor.type === "character";
  const cap = s.capability ?? { men: 1, menBonus: 0, fant: null, fantBonus: 0 };
  const w = item?.type === "weapon" ? item.system : null;
  return {
    actor, item, isChar,
    name: actor.name,
    cap,
    fant: isChar ? cap.fant : (s.fct || cap.fant || null),
    fantBonus: isChar ? cap.fantBonus : (s.fct ? 0 : cap.fantBonus),
    weapon: w?.melee || (!isChar ? s.weapon : "") || "",
    missile: w?.missile || (w?.hurled ? T.HURLED_ROW : ""),
    hurled: !!w?.hurled && !w?.missile,
    range: w?.range || (w?.missile ? T.MISSILE_WEAPONS[w.missile]?.range : 0) || 0,
    bonus: (w?.bonus ?? 0) + (isChar ? 0 : s.attackBonus ?? 0),
    dmgBonus: w?.dmgBonus ?? 0,
    damage: (w?.damage || (!isChar ? s.damage : "") || "1d6"),
    magic: !!w?.magic,
    silver: !!w?.silver,
    race: isChar ? s.details.race : null,
    clumsy: !isChar && s.clumsy,
    meleeMod: isChar ? s.combat.meleeMod : 0,
    missileMod: isChar ? s.combat.missileMod + s.dexMissile : 0,
    mounted: isChar ? s.combat.mounted : false,
    altBand: isChar ? T.matrixIBand(actor.system.activeClass, Math.max(1, actor.system.activeLevel)) : null,
    hd: isChar ? null : s.hdParsed,
    clsLevel: isChar ? `${actor.system.classLabel} ${actor.system.activeLevel}` : `${s.hd} HD`
  };
}

function defenderProfile(actor) {
  if (!actor) return null;
  const s = actor.system;
  if (actor.type === "character") {
    const w = s.meleeWeapons?.[0]?.system;
    return {
      actor, name: actor.name, isChar: true,
      col: s.armor.col, bonus: s.armor.bonus, shieldChance: s.armor.shieldChance, shieldBonus: s.armor.shieldBonus + s.armor.otherBonus,
      magicArmor: s.armor.magic, fant: s.capability.fant, ac: s.armor.ac, weapon: w?.melee ?? "",
      race: s.details.race, mounted: s.combat.mounted, hitOnlyBy: "", trueTroll: false
    };
  }
  return {
    actor, name: actor.name, isChar: false,
    col: s.armorColumn, bonus: s.defenseBonus, shieldChance: false, shieldBonus: 0, magicArmor: s.defenseBonus > 0,
    fant: s.fct || (s.fightsAs ? s.capability.fant : null) || null, ac: s.ac, weapon: s.weapon, race: null, mounted: false, hitOnlyBy: s.hitOnlyBy, trueTroll: s.trueTroll
  };
}

/** The Fantasy Combat Table score for this pair, or null if the table does not apply. */
function fantasyScore(att, def, { magicWeapon = false } = {}) {
  if (!def?.fant) return null;
  if (def.trueTroll) {
    const a = fctKey(att.fant);
    if (T.TRUE_TROLL[a] !== undefined) return { score: T.TRUE_TROLL[a], bonus: magicWeapon ? 2 : 0, why: "True troll: killed only by heroes, elementals, giants or magical weapons (miniatures rules p.34)" };
    if (magicWeapon) return { score: T.TRUE_TROLL.magic, bonus: 0, why: "True troll struck with a magical weapon (miniatures rules p.34)" };
    return { score: null, why: "A true troll can be killed only by heroes, elementals, giants or magical weapons (miniatures rules p.34)." };
  }
  if (att.fant) {
    const sc = T.fctScore(fctKey(att.fant), fctKey(def.fant));
    if (sc !== null) return { score: sc, bonus: 0, why: `${T.FCT_LABELS[fctKey(att.fant)]} vs ${T.FCT_LABELS[fctKey(def.fant)]}` };
  }
  // Elves with magical weapons (miniatures rules p.29)
  if (att.race === "elf" && magicWeapon) {
    const k = def.fant === "troll" ? null : def.fant;
    if (k && T.ELF_MAGIC_SCORES[k] !== undefined) return { score: T.ELF_MAGIC_SCORES[k], bonus: 0, why: `Elf with a magical weapon vs ${T.FCT_LABELS[fctKey(k)] ?? k} (miniatures rules p.29)` };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/*  Target and range                                                    */
/* ------------------------------------------------------------------ */
function firstTarget() {
  const t = [...(game.user.targets ?? [])][0];
  return t ? { token: t, actor: t.actor, uuid: t.document.uuid } : null;
}
function attackerToken(actor) {
  return actor.token?.object ?? actor.getActiveTokens?.()[0] ?? null;
}
function inchesBetween(a, b) {
  if (!a || !b || !canvas?.grid) return null;
  try {
    const d = canvas.grid.measurePath([a.center, b.center]).distance;
    return d / (setting("inchScale") || 10);
  } catch (e) { return null; }
}
function rangeBand(inches, max) {
  if (inches === null || !max) return "short";
  const third = max / 3;
  if (inches <= third) return "short";
  if (inches <= third * 2) return "medium";
  return inches <= max ? "long" : "beyond";
}

/* ------------------------------------------------------------------ */
/*  The attack dialog                                                   */
/* ------------------------------------------------------------------ */
const opts = (obj, cur) => Object.entries(obj).map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${esc(l)}</option>`).join("");
const WEAPON_OPTS = { "": "Choose a weapon class", ...Object.fromEntries(Object.entries(T.MELEE_WEAPONS).map(([k, w]) => [k, `${w.cls}. ${w.label}`])) };
const DEF_WEAPON_OPTS = { "": "Unknown / none", ...Object.fromEntries(Object.entries(T.MELEE_WEAPONS).map(([k, w]) => [k, `${w.cls}. ${w.label}`])) };
const MISSILE_OPTS = Object.fromEntries(Object.entries(T.MISSILE_WEAPONS).map(([k, w]) => [k, `${w.label} (${w.range}")`]));

/**
 * Make an attack. mode: "melee" or "missile". Opens the dialog unless fast (shift-click), then rolls and posts the card.
 */
export async function attack(actor, { item = null, mode = null, fast = false } = {}) {
  const att = attackerProfile(actor, item);
  mode = mode ?? (att.missile && !att.weapon ? "missile" : "melee");
  const tgt = firstTarget();
  const def = defenderProfile(tgt?.actor);
  const alt = setting("combatSystem") === "alternative";
  const inches = tgt ? inchesBetween(attackerToken(actor), tgt.token) : null;
  const ammoItems = mode === "missile" && att.missile && !att.hurled ? actor.items.filter(i => i.type === "weapon" && i.system.ammo && (i.system.quantity ?? 0) > 0) : [];

  // Default method. Enchanted arrows against fantastic opponents use the Fantasy Combat Table, and elves with them
  // count as Hero-types for this (miniatures rules p.38).
  const magicAmmo = ammoItems.some(i => i.system.magic) || (att.hurled && att.magic);
  if (mode === "missile" && magicAmmo && !att.fant && att.race === "elf") att.fant = "hero";
  const fs = mode === "melee" ? fantasyScore(att, def, { magicWeapon: att.magic })
    : (magicAmmo && def?.fant ? fantasyScore(att, def, { magicWeapon: true }) : null);
  let method = alt ? "alt" : (fs && fs.score !== null && fs.score !== undefined) ? "fct" : mode === "missile" ? "missile" : "m2m";

  const st = {
    method, mode,
    weapon: att.weapon, missile: att.missile || "shortBow",
    defCol: def?.col ?? "none", defWeapon: def?.weapon ?? "", defFant: def?.fant ?? "", attFant: att.fant ?? "",
    rolls: def?.fant && mode === "missile" ? 1 : att.cap.men, capBonus: method === "fct" ? att.fantBonus : att.cap.menBonus,
    round: "1", attMounted: att.mounted, defMounted: def?.mounted ?? false, rear: false, flank: false, above: false, parry: false, prone: false,
    band: rangeBand(inches, att.range), cover: 0, mod: 0, ammo: ammoItems.find(i => i.system.magic)?.id ?? ammoItems[0]?.id ?? "",
    defBonus: def?.bonus ?? 0, defAC: def?.ac ?? 9, remember: true
  };
  if (!fast || (method === "m2m" && !st.weapon)) {
    const res = await attackDialog(att, def, st, { tgt, inches, ammoItems, fs, alt });
    if (!res) return null;
    Object.assign(st, res);
  }
  if (st.method === "m2m" && !st.weapon) return ui.notifications.warn("Choose the attacker's weapon class for the Man-to-Man table.");
  if (st.remember && !att.isChar && !item && st.method === "m2m" && st.weapon !== actor.system.weapon && actor.isOwner) {
    await actor.update({ "system.weapon": st.weapon });
  }
  const ammo = st.ammo ? actor.items.get(st.ammo) : null;
  return resolve(att, def, st, { tgt, ammo, inches });
}

async function attackDialog(att, def, st, { tgt, inches, ammoItems, fs, alt }) {
  const missile = st.mode === "missile";
  const methods = alt ? { alt: "Alternative combat (d20 matrices)" }
    : missile ? { missile: "Individual missile fire", fct: "Fantasy Combat Table (enchanted missiles)" }
      : { m2m: "Man-to-Man Melee Table", fct: "Fantasy Combat Table" };
  const tgtLine = tgt ? `<p class="tgt"><strong>Target:</strong> ${esc(tgt.actor?.name)}${inches !== null ? ` · ${inches.toFixed(1)}"` : ""}</p>`
    : `<p class="hint">No target selected: set the defender below, or target a token first (T key).</p>`;
  const why = fs?.why ? `<p class="hint">${esc(fs.why)}${fs.score === null ? "" : `: score ${fs.score}`}.</p>` : "";
  const html = `<div class="frpg0e-attack">
    ${tgtLine}
    <div class="form-group"><label>Resolve with</label><select name="method">${opts(methods, st.method)}</select></div>
    ${why}
    <fieldset class="m2m-only"><legend>Man-to-Man</legend>
      <div class="form-group"><label>Attacker's weapon</label><select name="weapon">${opts(WEAPON_OPTS, st.weapon)}</select></div>
      ${!att.isChar ? `<label class="check"><input type="checkbox" name="remember" ${st.remember ? "checked" : ""}> Remember this weapon class for ${esc(att.name)}</label>` : ""}
      <div class="form-group"><label>Defender's weapon</label><select name="defWeapon">${opts(DEF_WEAPON_OPTS, st.defWeapon)}</select></div>
      <div class="form-group"><label>Melee round</label><select name="round">${opts({ 1: "First round", 2: "Second round or later" }, st.round)}</select></div>
      <div class="checks">
        <label><input type="checkbox" name="attMounted" ${st.attMounted ? "checked" : ""}> Attacker mounted</label>
        <label><input type="checkbox" name="defMounted" ${st.defMounted ? "checked" : ""}> Defender mounted</label>
        <label><input type="checkbox" name="rear" ${st.rear ? "checked" : ""}> Attack from the rear</label>
        <label><input type="checkbox" name="flank" ${st.flank ? "checked" : ""}> From the left flank</label>
        <label><input type="checkbox" name="above" ${st.above ? "checked" : ""}> Defender fights from above</label>
        <label><input type="checkbox" name="parry" ${st.parry ? "checked" : ""}> Defender parries</label>
        <label><input type="checkbox" name="prone" ${st.prone ? "checked" : ""}> Defender dismounted and prone</label>
      </div>
    </fieldset>
    <fieldset class="missile-only"><legend>Missile</legend>
      <div class="form-group"><label>Fires as</label><select name="missile">${opts(MISSILE_OPTS, st.missile)}</select></div>
      ${att.hurled ? `<p class="hint">Hurled weapons use the Short Bow line for hit probability (miniatures rules p.25); range ${att.range || "not set"}".</p>` : ""}
      ${ammoItems.length ? `<div class="form-group"><label>Ammunition</label><select name="ammo">${opts(Object.fromEntries(ammoItems.map(i => [i.id, `${i.name} (${i.system.quantity})`])), st.ammo)}</select></div>` : ""}
      <div class="form-group"><label>Range</label><select name="band">${opts({ short: "Short (first third)", medium: "Medium (second third)", long: "Long (last third)", beyond: "Beyond range" }, st.band)}</select></div>
      <div class="form-group"><label>Cover (subtract)</label><input type="number" name="cover" value="${st.cover}" min="0"></div>
    </fieldset>
    <fieldset><legend>Defender</legend>
      <div class="form-group m2m-only missile-only"><label>Armor type</label><select name="defCol">${opts(T.ARMOR_TYPES, st.defCol)}</select></div>
      <div class="form-group"><label>Magic armor bonus</label><input type="number" name="defBonus" value="${st.defBonus}"></div>
      <div class="form-group alt-only"><label>Armor class</label><input type="number" name="defAC" value="${st.defAC}"></div>
      <div class="form-group fct-only"><label>Attacker type</label><select name="attFant">${opts(FCT_CHOICES, st.attFant)}</select></div>
      <div class="form-group fct-only"><label>Defender type</label><select name="defFant">${opts(FCT_CHOICES, st.defFant)}</select></div>
    </fieldset>
    <fieldset><legend>Rolls</legend>
      <div class="form-group m2m-only missile-only"><label>Number of rolls</label><input type="number" name="rolls" value="${st.rolls}" min="1" max="40"></div>
      <div class="form-group"><label>Fighting capability bonus</label><input type="number" name="capBonus" value="${st.capBonus}"></div>
      <div class="form-group"><label>Other modifier</label><input type="number" name="mod" value="${st.mod}"></div>
      <p class="hint">${esc(att.cap.text ? `Fighting capability: ${att.cap.text}${att.cap.source ? ` (${att.cap.source})` : ""}.` : "")} The capability bonus is added to one roll only.</p>
    </fieldset>
  </div>`;
  const out = await foundry.applications.api.DialogV2.wait({
    window: { title: `${att.name}: ${missile ? "Missile attack" : "Melee attack"}` },
    classes: ["frpg0e-dialog"], rejectClose: false, content: html,
    render: (event, dlg) => {
      const root = dlg instanceof HTMLElement ? dlg : (dlg?.element ?? event?.target?.element);
      const form = root?.querySelector?.("form") ?? root;
      if (!form) return;
      const sync = () => {
        const m = form.querySelector("[name=method]")?.value;
        form.querySelectorAll(".m2m-only,.missile-only,.fct-only,.alt-only").forEach(el => {
          const show = (el.classList.contains("m2m-only") && m === "m2m") || (el.classList.contains("missile-only") && m === "missile")
            || (el.classList.contains("fct-only") && m === "fct") || (el.classList.contains("alt-only") && m === "alt");
          el.style.display = show ? "" : "none";
        });
      };
      form?.querySelector("[name=method]")?.addEventListener("change", sync);
      sync();
    },
    buttons: [{
      action: "roll", label: "Roll", default: true,
      callback: (event, button) => {
        const el = button.form.elements;
        const v = n => el[n]?.value;
        const c = n => !!el[n]?.checked;
        return {
          method: v("method"), weapon: v("weapon") ?? st.weapon, defWeapon: v("defWeapon") ?? "", round: v("round") ?? "1",
          attMounted: c("attMounted"), defMounted: c("defMounted"), rear: c("rear"), flank: c("flank"), above: c("above"), parry: c("parry"), prone: c("prone"),
          missile: v("missile") ?? st.missile, ammo: v("ammo") ?? "", band: v("band") ?? "short", cover: Number(v("cover")) || 0,
          defCol: v("defCol") ?? st.defCol, defBonus: Number(v("defBonus")) || 0, defAC: Number(v("defAC") ?? st.defAC),
          attFant: v("attFant") ?? "", defFant: v("defFant") ?? "",
          rolls: Math.max(1, Number(v("rolls")) || 1), capBonus: Number(v("capBonus")) || 0, mod: Number(v("mod")) || 0,
          remember: c("remember")
        };
      }
    }, { action: "cancel", label: "Cancel" }]
  });
  return out && out !== "cancel" ? out : null;
}

/* ------------------------------------------------------------------ */
/*  Resolution                                                          */
/* ------------------------------------------------------------------ */
async function resolve(att, def, st, { tgt, ammo, inches }) {
  const rolls = [], rows = [], notes = [];
  let damageTotal = 0, killed = false, fellBack = false;
  const defName = def?.name ?? "the defender";
  let methodLine = "";

  // Immunities (Book II)
  const weaponMagic = att.magic || !!ammo?.system.magic;
  const weaponSilver = att.silver || !!ammo?.system.silver;
  let immune = false;
  if (def?.hitOnlyBy === "magic" && !weaponMagic) { immune = true; notes.push(`${defName} is harmed only by magical weapons or attacks (Book II).`); }
  if (def?.hitOnlyBy === "silver" && !weaponMagic && !weaponSilver) { immune = true; notes.push(`${defName} is harmed only by silver or magical weapons (Book II p.14).`); }
  if (def?.hitOnlyBy === "noNormalMissiles" && st.method === "missile" && !weaponMagic && !weaponSilver) { immune = true; notes.push(`${defName} cannot be harmed by normal missile fire (Book II p.9).`); }

  const dmgFormula = () => {
    const base = (st.method === "missile" || st.method === "fct-missile") && ammo ? (ammo.system.damage || "1d6") : att.damage;
    const b = att.dmgBonus + (ammo?.system.dmgBonus ?? 0);
    return b ? `${base}${b > 0 ? "+" : ""}${b}` : base;
  };
  const halveForDwarf = att.clumsy && def?.race === "dwarf";
  if (halveForDwarf) notes.push("Dwarves are hard for clumsy large monsters to hit: half damage (Book II p.16).");

  const rollDamage = async () => {
    const r = await new Roll(dmgFormula()).evaluate();
    rolls.push(r);
    let d = Math.max(1, r.total);
    if (halveForDwarf) d = Math.max(1, Math.floor(d / 2));
    return { r, d };
  };

  if (st.method === "fct") {
    /* ---------------- Fantasy Combat Table ---------------- */
    const aT = st.attFant || att.fant, dT = st.defFant || def?.fant;
    const fs = fantasyScore({ ...att, fant: aT }, { ...(def ?? {}), fant: dT, trueTroll: def?.trueTroll }, { magicWeapon: weaponMagic });
    if (!fs || fs.score === null || fs.score === undefined) {
      notes.push(fs?.why ?? "The Fantasy Combat Table has no line for this pair; use the Man-to-Man table.");
      methodLine = "Fantasy Combat Table";
    } else {
      const magicBonus = weaponMagic ? Math.max(1, att.bonus + (ammo?.system.bonus ?? 0)) : 0;
      const armorPen = (def?.magicArmor || st.defBonus > 0) ? -1 : 0;
      const mod = st.capBonus + magicBonus + armorPen + (fs.bonus ?? 0) + st.mod;
      const r = await new Roll(`2d6${mod ? (mod > 0 ? `+${mod}` : `${mod}`) : ""}`).evaluate();
      rolls.push(r);
      const parts = [st.capBonus && `capability ${signed(st.capBonus)}`, magicBonus && `magic weapon ${signed(magicBonus)}`, armorPen && "magic armor −1",
        fs.bonus && `${signed(fs.bonus)} (can kill it unaided)`, st.mod && `other ${signed(st.mod)}`].filter(Boolean).join(", ");
      let result;
      if (r.total > fs.score) { result = "Killed"; killed = !immune; }
      else if (r.total === fs.score) { result = "Falls back 1 move"; fellBack = true; }
      else result = "No effect";
      methodLine = `Fantasy Combat Table: ${fs.why}. Needs over ${fs.score} to kill, exactly ${fs.score} to drive back.`;
      rows.push({ dice: r.dice[0]?.results.map(x => x.result).join(" + "), total: r.total, need: `>${fs.score}`, result, cls: killed ? "kill" : fellBack ? "back" : "miss", mods: parts });
      if (result === "No effect" && T.FCT_WITHDRAW.includes(fctKey(dT))) notes.push(`${defName} may withdraw from combat (No Effect result, Fantasy Combat Table).`);
    }
  } else if (st.method === "alt") {
    /* ---------------- Alternative combat (Book I p.19-20) ---------------- */
    const isMissile = st.mode === "missile";
    const ac = st.defAC;
    let need;
    if (att.isChar) need = T.matrixScore(T.MATRIX_I, ac, att.altBand);
    else need = T.matrixScore(T.MATRIX_II, ac, T.matrixIIBand(att.hd.half ? 0 : att.hd.dice, att.hd.pips));
    const rangeAdj = isMissile ? ({ short: 2, medium: 1, long: 0 }[st.band] ?? 0) : 0;
    const mod = att.bonus + (ammo?.system.bonus ?? 0) - st.defBonus + st.mod + rangeAdj + (isMissile ? att.missileMod : att.meleeMod);
    const r = await new Roll(`1d20${mod ? (mod > 0 ? `+${mod}` : `${mod}`) : ""}`).evaluate();
    rolls.push(r);
    const hit = r.total >= need && st.band !== "beyond";
    methodLine = `Alternative combat, ${att.isChar ? "Attack Matrix I" : "Attack Matrix II"}: needs ${need} against armor class ${ac}.`;
    const row = { dice: r.dice[0]?.results[0]?.result, total: r.total, need, result: hit ? "Hit" : "Miss", cls: hit ? "kill" : "miss",
      mods: [mod && `modifiers ${signed(mod)}`, rangeAdj && `range ${signed(rangeAdj)}`].filter(Boolean).join(", ") };
    if (hit && !immune) { const { d } = await rollDamage(); row.damage = d; damageTotal += d; }
    rows.push(row);
    if (isMissile) notes.push("Missiles use the matrix at long range, one step easier at medium and two at short (Book I p.20, read as easier to hit at closer range).");
  } else {
    /* ---------------- Man-to-Man melee or missile ---------------- */
    const isMissile = st.method === "missile";
    const colIdx = T.ARMOR_COLS.indexOf(st.defCol);
    let need, base;
    if (isMissile) {
      const m = T.MISSILE_WEAPONS[st.missile];
      const bandIdx = { short: 0, medium: 1, long: 2 }[st.band];
      need = bandIdx === undefined ? null : m.row[colIdx]?.[bandIdx] ?? null;
      methodLine = `Individual missile fire, ${m.label} line, ${st.band} range vs ${T.ARMOR_TYPES[st.defCol]}: ${need === null ? "cannot kill" : `${need} or better kills`}.`;
      if (att.hurled) methodLine += " (Hurled weapon: short bow line.)";
      if (st.band === "beyond") notes.push("The target is beyond the weapon's range.");
      if (ammo) {
        if (ammo.system.quantity > 0 && ammo.isOwner) await ammo.update({ "system.quantity": Math.max(0, ammo.system.quantity - st.rolls) });
      }
    } else {
      const w = T.MELEE_WEAPONS[st.weapon];
      base = w.row[colIdx];
      const star = typeof base === "string";
      need = star ? (st.prone ? 7 : Number(base.replace("*", ""))) : base;
      methodLine = `Man-to-Man: ${w.cls}. ${w.label} vs ${T.ARMOR_TYPES[st.defCol]}: ${need} or better kills.${star && st.prone ? " (Dismounted and prone: 7 kills.)" : ""}`;
    }

    // Weapon class comparison: blows, first blow and parry (miniatures rules p.25)
    let blows = 1, parryMod = 0;
    if (!isMissile) {
      const aCls = T.MELEE_WEAPONS[st.weapon]?.cls, dCls = T.MELEE_WEAPONS[st.defWeapon]?.cls;
      if (aCls && dCls) {
        const d = dCls - aCls;
        if (d >= 8) blows = 3; else if (d >= 4) blows = 2;
        if (blows > 1) notes.push(`${att.name}'s weapon is ${d} classes lower: ${blows} blows each melee round.`);
        // first blow
        if (st.round === "1") {
          const defFirst = d >= 2 || st.above;
          notes.push(st.rear ? `Attacked from the rear: ${defName} returns no blow this round.` :
            defFirst ? `${defName} strikes the first blow (${st.above ? "fighting from above" : "weapon two or more classes higher"}).` : `${att.name} strikes the first blow.`);
          if (st.flank) notes.push(`Attacked from the left flank: ${defName} takes the second blow position this round.`);
        } else {
          const swap = d <= -2 || st.above;
          notes.push(swap ? `First blow passes to ${defName} if ${att.name} struck first last round (${st.above ? "fighting from above" : "opponent's weapon two or more classes lower"}).`
            : "The side that struck first last round strikes first again.");
        }
        if (st.parry) {
          if (d >= 2) notes.push(`${defName}'s weapon is two or more classes higher: no parry is possible.`);
          else if (d >= -3) { parryMod = -2; notes.push(`${defName} parries (−2) and has no counter blow.`); }
          else if (d >= -7) { parryMod = -2; notes.push(`${defName} parries (−2), or could instead have struck first. A roll exactly equal to ${need} before the parry breaks ${defName}'s weapon; a successful parry earns one counter blow.`); }
          else { parryMod = -1; notes.push(`${defName} strikes first and parries the second blow (−1). A roll exactly equal to ${need} before the parry breaks the weapon.`); }
        }
      } else if (st.parry) {
        parryMod = -2;
        notes.push("Parry −2 applied; set both weapons to check the weapon class rules.");
      }
    }

    const mounted = !isMissile ? (st.attMounted && !st.defMounted ? (st.round === "1" ? 2 : 1) : (!st.attMounted && st.defMounted ? -1 : 0)) : 0;
    const rear = !isMissile && st.rear ? 1 : 0;
    const ammoBonus = isMissile ? (ammo?.system.bonus ?? 0) : 0;
    const personal = isMissile ? att.missileMod : att.meleeMod;
    const armorRule = setting("magicArmorM2M");
    const defPenalty = armorRule === "mmr" ? ((def?.magicArmor || st.defBonus > 0) ? 3 : 0) : st.defBonus;
    const total = st.rolls * blows;
    for (let i = 0; i < total; i++) {
      let shield = "";
      let defPen = defPenalty;
      if (armorRule !== "mmr" && def?.shieldChance) {
        const sr = await new Roll("1d6").evaluate();
        rolls.push(sr);
        if (sr.total <= 2) { defPen = Math.max(defPenalty, def.shieldBonus); shield = " (shield takes the blow)"; }
      }
      const capB = i === 0 ? st.capBonus : 0;
      const mod = capB + att.bonus + ammoBonus + personal + mounted + rear + parryMod - defPen - (isMissile ? st.cover : 0) + st.mod;
      const r = await new Roll(`2d6${mod ? (mod > 0 ? `+${mod}` : `${mod}`) : ""}`).evaluate();
      rolls.push(r);
      const ok = need !== null && st.band !== "beyond" && r.total >= need;
      const mods = [capB && `capability ${signed(capB)}`, att.bonus && `weapon ${signed(att.bonus)}`, ammoBonus && `ammunition ${signed(ammoBonus)}`,
        personal && `${isMissile ? "dexterity/missile" : "melee"} ${signed(personal)}`, mounted && `mounted ${signed(mounted)}`, rear && "rear +1",
        parryMod && `parry ${parryMod}`, defPen && `magic armor −${defPen}${shield}`, isMissile && st.cover && `cover −${st.cover}`, st.mod && `other ${signed(st.mod)}`].filter(Boolean).join(", ");
      const row = { dice: r.dice[0]?.results.map(x => x.result).join(" + "), total: r.total, need: need ?? "—", result: ok ? "Kill" : "Miss", cls: ok ? "kill" : "miss", mods };
      if (ok && !immune) { const { d } = await rollDamage(); row.damage = d; damageTotal += d; }
      if (!isMissile && st.parry && parryMod && need !== null && r.total - parryMod === need && (parryMod === -1 || parryMod === -2) && T.MELEE_WEAPONS[st.defWeapon] && (T.MELEE_WEAPONS[st.defWeapon].cls - T.MELEE_WEAPONS[st.weapon].cls) <= -4) {
        row.result += " · weapon broken"; notes.push(`${defName}'s weapon breaks.`);
      }
      rows.push(row);
    }
    if (st.rolls > 1 || blows > 1) methodLine += ` ${total} roll${total > 1 ? "s" : ""}${st.capBonus ? `, capability bonus on the first` : ""}.`;
  }

  /* ---------------- Card ---------------- */
  const target = tgt?.uuid ?? "";
  const canApply = !!target && !immune;
  const buttons = [];
  if (canApply && damageTotal > 0) buttons.push(`<button type="button" data-card-action="damage" data-uuid="${esc(target)}" data-amount="${damageTotal}"><i class="fa-solid fa-heart-crack"></i> Apply ${damageTotal} damage to ${esc(defName)}</button>`);
  if (canApply && killed) buttons.push(`<button type="button" data-card-action="kill" data-uuid="${esc(target)}"><i class="fa-solid fa-skull"></i> ${esc(defName)} is killed (hit points to 0)</button>`);
  if (!target && damageTotal > 0) buttons.push(`<button type="button" data-card-action="apply-selected" data-amount="${damageTotal}"><i class="fa-solid fa-heart-crack"></i> Apply ${damageTotal} damage to selected tokens</button>`);
  const rowHtml = rows.map(r => `<tr class="${r.cls}"><td class="dice">${esc(r.dice)}</td><td class="total">${r.total}</td><td class="need">${esc(r.need)}</td><td class="res">${esc(r.result)}${r.damage ? ` <span class="dmg">${r.damage}</span>` : ""}</td></tr>${r.mods ? `<tr class="mods"><td colspan="4">${esc(r.mods)}</td></tr>` : ""}`).join("");
  const content = `<div class="frpg0e-card attack-card">
    <header class="card-title">${esc(att.name)} ${st.mode === "missile" ? "shoots at" : "attacks"} ${esc(defName)}</header>
    <p class="sub">${esc(att.item?.name ?? (att.isChar ? "Unarmed" : "Natural attack"))} · ${esc(att.clsLevel)}</p>
    <p class="method">${esc(methodLine)}</p>
    ${rows.length ? `<table class="roll-table"><thead><tr><th>Dice</th><th>Total</th><th>Need</th><th>Result</th></tr></thead><tbody>${rowHtml}</tbody></table>` : ""}
    ${damageTotal ? `<p class="dmg-total">Damage: <strong>${damageTotal}</strong>${immune ? " (no effect)" : ""}</p>` : ""}
    ${killed ? `<p class="verdict kill">${esc(defName)} is killed.</p>` : fellBack ? `<p class="verdict back">${esc(defName)} must fall back one move.</p>` : ""}
    ${notes.length ? `<ul class="notes">${notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
    ${buttons.length ? `<div class="card-buttons">${buttons.join("")}</div>` : ""}
  </div>`;
  const msg = { speaker: ChatMessage.getSpeaker({ actor: att.actor }), content, rolls, flags: { [SYSTEM_ID]: { card: "attack", target } } };
  ChatMessage.applyMode(msg);
  return ChatMessage.create(msg);
}

/* ------------------------------------------------------------------ */
/*  Applying results                                                    */
/* ------------------------------------------------------------------ */
export async function applyToTarget(uuid, { damage = 0, kill = false } = {}) {
  const doc = uuid ? await fromUuid(uuid) : null;
  const actor = doc?.actor ?? (doc?.documentName === "Actor" ? doc : null);
  if (!actor) return ui.notifications.warn("That token is no longer on the scene.");
  if (!actor.isOwner) return ui.notifications.warn(`You cannot change ${actor.name}'s hit points.`);
  const hp = actor.system.hp;
  const value = kill ? 0 : Math.min(hp.max, hp.value - damage);
  await actor.update({ "system.hp.value": value });
  ui.notifications.info(`${actor.name}: ${hp.value} → ${value} hit points.`);
}

export async function applyToSelected(amount) {
  const toks = canvas?.tokens?.controlled ?? [];
  if (!toks.length) return ui.notifications.warn("Select one or more tokens first.");
  for (const t of toks) if (t.actor?.isOwner) await applyToTarget(t.document.uuid, { damage: amount });
}
