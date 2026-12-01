import * as T from "./tables.mjs";
import * as Combat from "./combat.mjs";
import * as Rolls from "./rolls.mjs";
import { rollSwordMind, swordText } from "./treasure.mjs";
const { SYSTEM_ID } = T;

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2, ItemSheetV2 } = foundry.applications.sheets;
const TextEditor = { enrichHTML: (...a) => (foundry.applications.ux?.TextEditor?.implementation ?? globalThis.TextEditor).enrichHTML(...a) };
const ORD = ["", "1st", "2nd", "3rd", "4th", "5th", "6th"];
const signed = n => (n > 0 ? `+${n}` : n < 0 ? `${n}` : "0");
const choices = (obj, cur) => Object.entries(obj).map(([value, label]) => ({ value, label, selected: String(value) === String(cur) }));

/** Text editors built with Foundry's HTMLProseMirrorElement (the template's slot is replaced). */
function mountEditors(root, doc, context) {
  const PM = foundry.applications?.elements?.HTMLProseMirrorElement;
  if (!PM?.create) return;
  for (const slot of root.querySelectorAll(".pm-slot[data-pm-name]")) {
    const name = slot.dataset.pmName;
    try {
      const el = PM.create({ name, value: foundry.utils.getProperty(doc._source, name) ?? "", enriched: context[slot.dataset.pmEnriched] ?? "",
        toggled: true, collaborate: false, documentUUID: doc.uuid });
      slot.replaceChildren(el);
    } catch (err) { console.warn(`${SYSTEM_ID} | editor for ${name}`, err); }
  }
}

/* ================================================================== */
/*  Shared actor sheet                                                  */
/* ================================================================== */
class ZeroActorSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["frpg0e", "sheet", "actor"],
    form: { submitOnChange: true },
    window: { resizable: true },
    actions: {
      sheetTab: ZeroActorSheet.#onTab,
      melee: ZeroActorSheet.#onMelee,
      missile: ZeroActorSheet.#onMissile,
      save: function (event, target) { return Rolls.rollSave(this.actor, target.dataset.save, { fast: event.shiftKey }); },
      morale: function () { return Rolls.rollMorale(this.actor); },
      reaction: function () { return Rolls.rollReaction(this.actor); },
      rollHP: function () { return Rolls.rollHitPoints(this.actor); },
      itemCreate: ZeroActorSheet.#onItemCreate,
      itemEdit: ZeroActorSheet.#onItemEdit,
      itemDelete: ZeroActorSheet.#onItemDelete,
      itemToggle: ZeroActorSheet.#onItemToggle,
      itemChat: ZeroActorSheet.#onItemChat,
      cast: ZeroActorSheet.#onCast,
      useItem: ZeroActorSheet.#onUseItem
    }
  };
  _tab = "main";

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const actor = this.actor;
    ctx.actor = actor;
    ctx.system = actor.system;
    ctx.isGM = game.user.isGM;
    ctx.tab = this._tab;
    ctx.saves = T.SAVE_KEYS.map(k => ({ key: k, label: T.SAVE_LABELS[k], short: T.SAVE_SHORT[k], value: actor.system.saves[k] }));
    ctx.altCombat = game.settings.get(SYSTEM_ID, "combatSystem") === "alternative";
    const byType = t => actor.items.filter(i => i.type === t).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
    ctx.weapons = byType("weapon").map(i => {
      const s = i.system;
      const mw = T.MELEE_WEAPONS[s.melee], ms = T.MISSILE_WEAPONS[s.missile];
      return {
        item: i, s,
        cls: mw ? `${mw.cls}` : "",
        canMelee: !!mw, canMissile: !!ms || s.hurled,
        range: s.range || ms?.range || "",
        bonus: s.bonus ? signed(s.bonus) : "",
        tag: [s.ammo && "ammunition", s.hurled && "may be thrown", s.magic && "magic", s.silver && "silver"].filter(Boolean).join(", ")
      };
    });
    ctx.armor = byType("armor");
    ctx.gear = byType("gear");
    ctx.magic = byType("magic");
    ctx.treasure = byType("treasure");
    return ctx;
  }

  _onRender(context, options) {
    super._onRender(context, options);
    mountEditors(this.element, this.actor, context);
    this.#applyTab();
    this.element.querySelectorAll("[data-item-field]").forEach(el => {
      el.addEventListener("change", ev => {
        ev.stopPropagation();
        const item = this.actor.items.get(el.closest("[data-item-id]")?.dataset.itemId);
        if (!item) return;
        const value = el.type === "checkbox" ? el.checked : (el.dataset.dtype === "Number" ? Number(el.value) || 0 : el.value);
        item.update({ [el.dataset.itemField]: value });
      });
    });
  }

  #applyTab() {
    const root = this.element;
    root.querySelectorAll(".sheet-tabs [data-tab]").forEach(b => b.classList.toggle("active", b.dataset.tab === this._tab));
    root.querySelectorAll(".tab-body[data-tab]").forEach(s => s.classList.toggle("active", s.dataset.tab === this._tab));
  }
  static #onTab(event, target) { this._tab = target.dataset.tab; this.#applyTab(); }
  #item(target) { return this.actor.items.get(target.closest("[data-item-id]")?.dataset.itemId); }
  static #onMelee(event, target) {
    return Combat.attack(this.actor, { item: this.#item(target) ?? null, mode: "melee", fast: event.shiftKey });
  }
  static #onMissile(event, target) {
    return Combat.attack(this.actor, { item: this.#item(target) ?? null, mode: "missile", fast: event.shiftKey });
  }
  static async #onItemCreate(event, target) {
    const type = target.dataset.type;
    const data = { name: `New ${type}`, type, system: {} };
    if (target.dataset.list) Object.assign(data.system, { list: target.dataset.list, level: Number(target.dataset.level) || 1 });
    if (target.dataset.kind) data.system.kind = target.dataset.kind;
    const [it] = await this.actor.createEmbeddedDocuments("Item", [data]);
    it?.sheet.render(true);
  }
  static #onItemEdit(event, target) { this.#item(target)?.sheet.render(true); }
  static async #onItemDelete(event, target) {
    const item = this.#item(target);
    if (!item) return;
    const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Delete" }, rejectClose: false, content: `<p>Delete ${foundry.utils.escapeHTML(item.name)}?</p>` });
    if (ok) await item.delete();
  }
  static #onItemToggle(event, target) {
    const item = this.#item(target);
    const key = target.dataset.field;
    if (item && key) return item.update({ [key]: !foundry.utils.getProperty(item, key) });
  }
  static #onItemChat(event, target) { const it = this.#item(target); if (it) return Rolls.showItem(this.actor, it); }
  static #onCast(event, target) { const it = this.#item(target); if (it) return Rolls.castSpell(this.actor, it); }
  static #onUseItem(event, target) { const it = this.#item(target); if (it) return Rolls.useMagicItem(this.actor, it); }
}

/* ================================================================== */
/*  Character                                                           */
/* ================================================================== */
export class CharacterSheet extends ZeroActorSheet {
  static DEFAULT_OPTIONS = {
    classes: ["frpg0e", "sheet", "actor", "character"],
    position: { width: 820, height: 800 },
    actions: {
      turn: function () { return Rolls.turnUndead(this.actor); },
      rollAbilities: function () { return Rolls.rollAbilityScores(this.actor); },
      loyalty: function () { return Rolls.rollLoyalty(this.actor); },
      hire: function () { return Rolls.rollReaction(this.actor, { hire: true }); },
      rest: function () { return Rolls.restSpells(this.actor); }
    }
  };
  static PARTS = { sheet: { template: `systems/${SYSTEM_ID}/templates/actor/character.hbs`, scrollable: [".tab-scroll"] } };

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const s = this.actor.system, a = s.abilities;
    ctx.isElf = s.details.race === "elf";
    ctx.races = options_(T.RACES, s.details.race, r => r.label);
    ctx.classes = choices(T.CLASS_LABELS, s.cls);
    ctx.alignments = choices({ Law: "Law", Neutrality: "Neutrality", Chaos: "Chaos" }, s.details.alignment);
    ctx.elfActive = choices({ fighter: "Fighting-Man", magicuser: "Magic-User" }, s.elf.active);
    const notes = {
      str: s.cls === "fighter" ? "Prime requisite" : s.cls === "cleric" ? "Counts 3 for 1 toward wisdom (experience only)" : "",
      int: `${s.languages} languages${s.cls === "magicuser" ? " · prime requisite" : s.cls === "fighter" ? " · counts 2 for 1 toward strength" : " · counts 2 for 1 toward wisdom"}`,
      wis: s.cls === "cleric" ? "Prime requisite" : s.cls === "fighter" ? "Counts 3 for 1 toward strength" : "Counts 2 for 1 toward intelligence",
      con: s.conNote,
      dex: s.dexMissile ? `Fires any missile at ${signed(s.dexMissile)}` : "No missile adjustment",
      cha: `Up to ${s.cha.hirelings} hireling${s.cha.hirelings > 1 ? "s" : ""}; loyalty base ${signed(s.cha.loyalty)}`
    };
    ctx.abilities = T.ABILITIES.map(k => ({ key: k, label: T.ABILITY_LABELS[k], value: a[k].value, note: notes[k] }));
    const cap = s.capability;
    ctx.cap = {
      text: cap.text || "Not given in Book I",
      normal: `${cap.men} roll${cap.men > 1 ? "s" : ""} on the Man-to-Man table${cap.menBonus ? `, one at ${signed(cap.menBonus)}` : ""}`,
      fant: cap.fant ? `${T.FCT_LABELS[cap.fant]}${cap.fantBonus ? ` ${signed(cap.fantBonus)}` : ""} on the Fantasy Combat Table` : "None: fights fantastic creatures on the Man-to-Man table",
      given: cap.given
    };
    ctx.xpNextText = s.xpNext === null ? "Not given in Book I" : s.xpNext.toLocaleString();
    ctx.elfMuNextText = ctx.isElf ? (s.elfMu.next === null ? "Not given (8th is the elf limit)" : s.elfMu.next.toLocaleString()) : "";

    // Spells by list and level
    const spells = this.actor.items.filter(i => i.type === "spell");
    ctx.spellLists = [];
    for (const list of ["magicuser", "cleric"]) {
      const slots = s.spellSlots[list];
      const have = spells.filter(i => i.system.list === list);
      if (!slots && !have.length) continue;
      const max = Math.max(slots?.length ?? 0, ...have.map(i => i.system.level), 1);
      const levels = [];
      for (let l = 1; l <= Math.min(6, max); l++) {
        const items = have.filter(i => i.system.level === l).sort((x, y) => x.name.localeCompare(y.name));
        const prepared = items.reduce((n, i) => n + i.system.prepared, 0);
        const slot = slots?.[l - 1] ?? 0;
        levels.push({ level: l, label: `${ORD[l]} level`, slots: slot, prepared, over: prepared > slot, items });
      }
      ctx.spellLists.push({ list, label: list === "cleric" ? "Cleric spells" : "Magic-User spells", levels, slotsGiven: slots !== null,
        note: slots === null ? "Book I gives no spells for this level." : "" });
    }
    ctx.isCleric = s.cls === "cleric";
    ctx.enrichedBio = await TextEditor.enrichHTML(s.details.biography, { relativeTo: this.actor });
    ctx.enrichedNotes = await TextEditor.enrichHTML(s.details.notes, { relativeTo: this.actor });
    ctx.encumbrance = s.encumbrance;
    return ctx;
  }
}
function options_(obj, cur, label) { return Object.entries(obj).map(([value, v]) => ({ value, label: label(v), selected: value === cur })); }

/* ================================================================== */
/*  Monster                                                             */
/* ================================================================== */
export class MonsterSheet extends ZeroActorSheet {
  static DEFAULT_OPTIONS = {
    classes: ["frpg0e", "sheet", "actor", "monster"],
    position: { width: 700, height: 760 }
  };
  static PARTS = { sheet: { template: `systems/${SYSTEM_ID}/templates/actor/monster.hbs`, scrollable: [".tab-scroll"] } };

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const s = this.actor.system;
    ctx.fctOptions = choices({ "": "None (Man-to-Man only)", ...Object.fromEntries(T.FCT_TYPES.map(k => [k, T.FCT_LABELS[k]])), ogre: "Ogre (Troll, Ogre column)" }, s.fct);
    ctx.weaponOptions = choices({ "": "Not given: choose when attacking", ...Object.fromEntries(Object.entries(T.MELEE_WEAPONS).map(([k, w]) => [k, `${w.cls}. ${w.label}`])) }, s.weapon);
    ctx.armorOptions = choices({ "": `From armor class (${T.ARMOR_TYPES[T.AC_TO_ARMOR[Math.max(2, Math.min(9, s.ac))]] ?? "none"})`, ...T.ARMOR_TYPES }, s.armorCol);
    ctx.hitOptions = choices({ "": "Any weapon", magic: "Magical weapons or attacks only", silver: "Silver or magical weapons only", noNormalMissiles: "Not by normal missiles" }, s.hitOnlyBy);
    ctx.moraleOptions = choices(Object.fromEntries(Object.entries(T.MORALE_TYPES).map(([k, v]) => [k, v.label])), s.morale.type);
    ctx.saveClsOptions = choices(T.CLASS_LABELS, s.saveAs.cls);
    ctx.enrichedDesc = await TextEditor.enrichHTML(s.description, { relativeTo: this.actor });
    ctx.enrichedNotes = await TextEditor.enrichHTML(s.notes, { relativeTo: this.actor });
    ctx.capText = s.capability.text ?? "";
    ctx.capSource = s.capability.source ?? "";
    return ctx;
  }
}

/* ================================================================== */
/*  Items                                                               */
/* ================================================================== */
export class ZeroItemSheet extends HandlebarsApplicationMixin(ItemSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["frpg0e", "sheet", "item"],
    position: { width: 560, height: 600 },
    form: { submitOnChange: true },
    window: { resizable: true },
    actions: {
      rollAdd: ZeroItemSheet.#onRollAdd,
      rollRemove: ZeroItemSheet.#onRollRemove,
      swordMind: ZeroItemSheet.#onSwordMind
    }
  };
  static PARTS = { sheet: { template: `systems/${SYSTEM_ID}/templates/item/item.hbs`, scrollable: [".tab-scroll"] } };

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const item = this.item, s = item.system;
    ctx.item = item;
    ctx.system = s;
    ctx.type = item.type;
    ctx.is = Object.fromEntries(["weapon", "armor", "spell", "gear", "magic", "treasure"].map(t => [t, item.type === t]));
    ctx.hasWeight = !["spell"].includes(item.type);
    ctx.meleeOptions = choices({ "": "Not a melee weapon", ...Object.fromEntries(Object.entries(T.MELEE_WEAPONS).map(([k, w]) => [k, `${w.cls}. ${w.label}`])) }, s.melee);
    ctx.missileOptions = choices({ "": "Not a bow or crossbow", ...Object.fromEntries(Object.entries(T.MISSILE_WEAPONS).map(([k, w]) => [k, `${w.label} (${w.range}")`])) }, s.missile);
    ctx.kindOptions = choices({ armor: "Body armor", shield: "Shield", helmet: "Helmet", barding: "Barding" }, s.kind);
    ctx.armorTypeOptions = choices({ leather: "Leather", chain: "Chain-type mail", plate: "Plate mail" }, s.type);
    ctx.listOptions = choices({ magicuser: "Magic-User", cleric: "Cleric" }, s.list);
    ctx.magicCatOptions = choices({ potion: "Potion", scroll: "Scroll", ring: "Ring", wand: "Wand", staff: "Staff", misc: "Miscellaneous magic" }, s.category);
    ctx.treasureKindOptions = choices({ gem: "Gem", jewelry: "Jewelry", other: "Other" }, s.kind);
    ctx.locationOptions = choices({ carried: "Carried", stored: "Stored (not carried)" }, s.location);
    ctx.rollKinds = { dmg: "Damage", heal: "Healing", dur: "Duration", num: "Number affected", other: "Other" };
    ctx.saveKinds = { "": "No save", half: "Save for half", neg: "Save negates" };
    ctx.rolls = (s.rolls ?? []).map((r, i) => ({ ...r, i, kindOpts: choices(ctx.rollKinds, r.kind), saveOpts: choices(ctx.saveKinds, r.save) }));
    ctx.isSword = item.type === "weapon" && s.melee === "sword";
    ctx.enrichedDesc = await TextEditor.enrichHTML(s.description ?? "", { relativeTo: item });
    return ctx;
  }

  _onRender(context, options) {
    super._onRender(context, options);
    mountEditors(this.element, this.item, context);
    this.element.querySelectorAll("[data-roll-index]").forEach(el => {
      el.addEventListener("change", ev => {
        ev.stopPropagation();
        const list = foundry.utils.deepClone(this.item._source.system.rolls ?? []);
        const row = list[Number(el.dataset.rollIndex)];
        if (!row) return;
        row[el.dataset.rollField] = el.value;
        this.item.update({ "system.rolls": list });
      });
    });
  }
  static #onRollAdd() {
    const list = foundry.utils.deepClone(this.item._source.system.rolls ?? []);
    list.push({ label: "Roll", kind: "other", formula: "1d6", save: "", note: "" });
    return this.item.update({ "system.rolls": list });
  }
  static #onRollRemove(event, target) {
    const list = foundry.utils.deepClone(this.item._source.system.rolls ?? []);
    list.splice(Number(target.dataset.index), 1);
    return this.item.update({ "system.rolls": list });
  }
  static async #onSwordMind() {
    const m = await rollSwordMind({ drainer: /drain/i.test(this.item.name) });
    await this.item.update({
      "system.sword": { intelligent: m.intelligence >= 7, alignment: m.alignment, intelligence: m.intelligence, ego: m.ego,
        communication: m.communication, powers: m.powers.join("; "), languages: m.languages ? `Alignment tongue + ${m.languages}` : "", purpose: m.purpose }
    });
    ChatMessage.create({ speaker: { alias: this.item.name }, whisper: ChatMessage.getWhisperRecipients("GM"),
      content: `<div class="frpg0e-card"><header class="card-title">${foundry.utils.escapeHTML(this.item.name)}</header><p>${foundry.utils.escapeHTML(swordText(m))}</p></div>` });
  }
}
