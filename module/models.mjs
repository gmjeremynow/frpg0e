/**
 * TypeDataModels for every Actor and Item type.
 */
import * as T from "./tables.mjs";

const f = foundry.data.fields;
const int = (initial = 0, opts = {}) => new f.NumberField({ required: true, integer: true, initial, ...opts });
const str = (initial = "", opts = {}) => new f.StringField({ required: true, blank: true, initial, ...opts });
const html = () => new f.HTMLField({ required: true, blank: true, initial: "" });
const bool = (initial = false) => new f.BooleanField({ required: true, initial });
const ability = () => new f.SchemaField({ value: int(10, { min: 1, max: 25 }) });
const hp = () => new f.SchemaField({ value: int(1), max: int(1, { min: 0 }) });

/** Dice rolls printed in a spell or magic item description. formula may use @L (caster level). */
export const rollsField = () => new f.ArrayField(new f.SchemaField({
  label: str(""),
  kind: str("other", { choices: ["dmg", "heal", "dur", "num", "other"] }),
  formula: str(""),
  save: str("", { choices: ["", "half", "neg"] }),
  note: str("")
}));

/** Parse a hit dice entry such as "6+3", "1/2", "1-1", "8-12+2". Returns { dice, pips, half, text }. */
export function parseHD(text) {
  const t = String(text ?? "").replace(/[–−]/g, "-").replace(/½/g, "1/2").trim();
  if (/^1\/2$/.test(t) || /^0?\.5$/.test(t)) return { dice: 0, pips: 0, half: true, text: t };
  const m = t.match(/^(\d+)(?:\s*-\s*\d+)?\s*([+-]\s*\d+)?/);
  if (!m) return { dice: 1, pips: 0, half: false, text: t };
  return { dice: Number(m[1]), pips: m[2] ? Number(m[2].replace(/\s/g, "")) : 0, half: false, text: t };
}
/** Hit point formula for a hit dice entry. Half a die is half of one six-sided die, rounded up (Book II p.7, kobolds). */
export function hdFormula(hd, conAdj = 0) {
  if (hd.half) return "ceil(1d6/2)";
  const n = Math.max(1, hd.dice);
  const per = conAdj ? `${n}d6${conAdj > 0 ? "+" : ""}${conAdj * n}` : `${n}d6`;
  return hd.pips ? `${per}${hd.pips > 0 ? "+" : ""}${hd.pips}` : per;
}

/* ================================================================== */
/*  Character                                                           */
/* ================================================================== */
export class CharacterData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      details: new f.SchemaField({
        race: str("human", { choices: Object.keys(T.RACES) }),
        alignment: str("Law", { choices: ["Law", "Neutrality", "Chaos"] }),
        anticleric: bool(false),
        player: str(""),
        sex: str(""),
        age: str(""),
        hireling: bool(false),
        loyalty: int(0),
        biography: html(),
        notes: html()
      }),
      abilities: new f.SchemaField(Object.fromEntries(T.ABILITIES.map(k => [k, ability()]))),
      primeAdjusted: new f.NumberField({ required: false, nullable: true, integer: true, initial: null, min: 0, max: 25 }),
      cls: str("fighter", { choices: Object.keys(T.CLASS_LABELS) }),
      level: int(1, { min: 0 }),
      xp: int(0, { min: 0 }),
      /** Elves keep a second record for magic-user and choose which class they adventure in (Book I p.8). */
      elf: new f.SchemaField({
        muLevel: int(1, { min: 0 }),
        muXp: int(0, { min: 0 }),
        active: str("fighter", { choices: ["fighter", "magicuser"] })
      }),
      hp: hp(),
      coins: new f.SchemaField({ cp: int(0, { min: 0 }), sp: int(0, { min: 0 }), ep: int(0, { min: 0 }), gp: int(0, { min: 0 }), pp: int(0, { min: 0 }) }),
      combat: new f.SchemaField({
        capOverride: str(""),       // a fighting capability written as in Book I, replacing the class table
        menOverride: new f.NumberField({ required: false, nullable: true, integer: true, initial: null, min: 0 }),
        meleeMod: int(0),
        missileMod: int(0),
        mounted: bool(false)
      }),
      moveOverride: new f.NumberField({ required: false, nullable: true, integer: true, initial: null, min: 0 })
    };
  }

  /** The class whose tables apply now (an elf's active class). */
  get activeClass() { return this.details.race === "elf" ? this.elf.active : this.cls; }
  get activeLevel() {
    return this.details.race === "elf" && this.elf.active === "magicuser" ? this.elf.muLevel : this.level;
  }

  prepareDerivedData() {
    const a = this.abilities;
    const race = T.RACES[this.details.race] ?? T.RACES.human;
    const cls = this.activeClass, lv = Math.max(0, this.activeLevel);
    const titleTable = cls === "cleric" && this.details.anticleric ? T.TITLES.anticleric : T.TITLES[cls];
    this.title = lv === 0 ? "Normal man" : titleTable[lv] ?? `${titleTable.at(-1)}, ${lv}th level`;
    this.classLabel = cls === "cleric" && this.details.anticleric ? "Anti-Cleric" : T.CLASS_LABELS[cls];

    // Experience (prime requisite on the class's own record)
    const recCls = this.cls;
    const prime = this.primeAdjusted || a[T.PRIME[recCls]].value;
    this.prime = { key: T.PRIME[recCls], label: T.ABILITY_LABELS[T.PRIME[recCls]], score: prime, bonus: T.xpBonus(prime) };
    const next = T.XP_TABLE[recCls][this.level + 1];
    this.xpNext = next ?? null;
    if (this.details.race === "elf") {
      const mp = this.primeAdjusted && recCls === "magicuser" ? this.primeAdjusted : a.int.value;
      this.elfMu = { prime: mp, bonus: T.xpBonus(mp), next: T.XP_TABLE.magicuser[this.elf.muLevel + 1] ?? null, title: T.TITLES.magicuser[this.elf.muLevel] ?? "" };
    }
    // Race level limits
    this.levelWarning = "";
    const max = race.max?.[recCls];
    if (!race.classes.includes(recCls)) this.levelWarning = `${race.label}s cannot be ${T.CLASS_LABELS[recCls]}s (Book I p.6).`;
    else if (max && this.level > max) this.levelWarning = `${race.label}s may not progress beyond ${max}th level as ${T.CLASS_LABELS[recCls]}s (Book I p.7-8).`;
    if (this.details.race === "elf" && this.elf.muLevel > 8) this.levelWarning = "Elves may not progress beyond 8th level Magic-User (Book I p.8).";

    // Hit dice and fighting capability
    const hd = T.HIT_DICE[cls]?.[lv];
    this.hd = lv === 0 ? { dice: 1, pips: 0, text: "1" } : hd ? { dice: hd[0], pips: hd[1], text: `${hd[0]}${hd[1] ? ` + ${hd[1]}` : ""}` } : { dice: null, pips: null, text: "Not given" };
    const table = T.FIGHTING_CAPABILITY[cls] ?? [];
    let capText = this.combat.capOverride || (lv === 0 ? "Man" : table[lv]) || "";
    let beyond = false;
    if (!capText && lv > 0) { capText = table.at(-1) ?? "Man"; beyond = true; }
    this.capability = T.parseCapability(capText);
    this.capability.given = !beyond;
    this.capability.beyondNote = beyond ? `Book I gives no fighting capability for level ${lv}; the ${table.length - 1}th-level entry is used until you set one below.` : "";
    if (this.combat.menOverride) this.capability.men = this.combat.menOverride;

    // Saving throws (dwarves and halflings add four levels)
    const saveLv = Math.max(1, lv) + race.saveLevels;
    const sv = T.savesFor(cls, saveLv);
    this.saves = Object.fromEntries(T.SAVE_KEYS.map((k, i) => [k, sv[i]]));
    this.saveNote = race.saveLevels ? `${race.label}s add ${race.saveLevels} levels to saving throws (Book I p.7-8): saving as level ${saveLv}.` : "";

    // Spells
    const slots = (src, l) => (T.SPELL_SLOTS[src]?.[l] ?? (l > 0 && T.SPELL_SLOTS[src] ? null : []));
    this.spellSlots = { magicuser: null, cleric: null };
    if (this.cls === "magicuser") this.spellSlots.magicuser = slots("magicuser", this.level);
    if (this.details.race === "elf") this.spellSlots.magicuser = slots("magicuser", this.elf.muLevel);
    if (this.cls === "cleric") this.spellSlots.cleric = slots("cleric", this.level);

    // Abilities
    this.conHD = T.conHitDie(a.con.value);
    this.conNote = T.conNote(a.con.value);
    this.dexMissile = T.dexMissile(a.dex.value);
    this.cha = T.charisma(a.cha.value);
    this.languages = T.languages(a.int.value);
    this.hpFormula = this.hd.dice ? hdFormula({ dice: this.hd.dice, pips: this.hd.pips }, this.conHD) : "";
  }

  /** Armor, encumbrance and movement need the actor's items (called from the Actor). */
  prepareItems(items) {
    const worn = items.filter(i => i.type === "armor" && i.system.equipped);
    const body = worn.filter(i => i.system.kind === "armor").sort((x, y) => (ARMOR_RANK[y.system.type] ?? 0) - (ARMOR_RANK[x.system.type] ?? 0))[0];
    const shield = worn.find(i => i.system.kind === "shield");
    const bt = body?.system.type ?? "none";
    const col = bt === "none" ? (shield ? "shield" : "none") : shield ? `${bt}Shield` : bt;
    const armorBonus = body?.system.bonus ?? 0, shieldBonus = shield?.system.bonus ?? 0;
    const other = items.filter(i => i.type === "magic" && i.system.equipped && i.system.defense).reduce((s, i) => s + i.system.defense, 0);
    this.armor = {
      col, label: T.ARMOR_TYPES[col], ac: T.ARMOR_TO_AC[col],
      armorBonus, shieldBonus, otherBonus: other,
      bonus: armorBonus + other,
      shieldChance: shieldBonus > armorBonus,   // Book II p.30: one-third chance the shield takes the blow
      magic: armorBonus > 0 || shieldBonus > 0
    };
    this.armor.acAdj = this.armor.ac - this.armor.bonus;

    // Encumbrance (Book I p.15)
    let load = 0, misc = false;
    for (const i of items) {
      const s = i.system;
      if (s.location === "stored") continue;
      const q = s.quantity ?? 1;
      if (s.misc) { misc = true; continue; }
      load += (s.weight ?? 0) * (i.type === "weapon" && s.perUnit === false ? 1 : q);
    }
    const c = this.coins;
    const coins = c.cp + c.sp + c.ep + c.gp + c.pp;
    load += coins + (misc ? T.MISC_EQUIPMENT_WEIGHT : 0);
    const mv = T.moveFromLoad(load);
    this.encumbrance = { load, coins, misc, ...mv };
    this.move = this.moveOverride || mv.move;
    this.meleeWeapons = items.filter(i => i.type === "weapon" && i.system.equipped && i.system.melee);
  }
}
const ARMOR_RANK = { leather: 1, chain: 2, plate: 3 };

/* ================================================================== */
/*  Monster                                                             */
/* ================================================================== */
export class MonsterData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      ac: int(7),
      armorCol: str(""),                 // "" = from AC; or an ARMOR_COLS key (horses)
      move: str("12"),
      hd: str("1"),
      hp: hp(),
      numberAppearing: str(""),
      lair: str(""),
      treasure: str(""),
      alignment: str(""),
      damage: str("1d6"),
      weapon: str(""),                   // MELEE_WEAPONS key the monster fights with on the Man-to-Man table ("" = choose)
      fightsAs: int(0, { min: 0 }),      // fights as a fighter of this level (hydras, cavemen)
      rolls: int(0, { min: 0 }),         // rolls against normal men, set by the description (war horses); 0 = by hit dice
      fct: str(""),                      // Fantasy Combat Table type
      trueTroll: bool(false),
      clumsy: bool(false),               // ogres, giants and the like score half damage on dwarves (Book II p.16)
      hitOnlyBy: str("", { choices: ["", "magic", "silver", "noNormalMissiles"] }),
      attackBonus: int(0),
      defenseBonus: int(0),
      morale: new f.SchemaField({ type: str("custom"), score: int(0) }),
      saveAs: new f.SchemaField({ cls: str("fighter", { choices: ["fighter", "magicuser", "cleric"] }), level: int(0, { min: 0 }) }),
      special: str(""),
      source: str(""),
      description: html(),
      notes: html()
    };
  }

  prepareDerivedData() {
    const hd = parseHD(this.hd);
    this.hdParsed = hd;
    this.hpFormula = hdFormula(hd);
    this.level = hd.half ? 1 : Math.max(1, hd.dice + (hd.pips > 0 ? 1 : 0));
    this.killValue = this.level * 100;
    this.armorColumn = this.armorCol || T.AC_TO_ARMOR[Math.max(2, Math.min(9, this.ac))] || "none";
    if (this.fightsAs) {
      this.capability = T.parseCapability(T.FIGHTING_CAPABILITY.fighter[Math.min(this.fightsAs, 13)]);
      this.capability.source = `fights as a ${this.fightsAs}th-level Fighting-Man`;
    } else if (this.rolls) {
      this.capability = { men: this.rolls, menBonus: 0, fant: null, fantBonus: 0, text: `${this.rolls} roll${this.rolls > 1 ? "s" : ""}`, source: "set from the description" };
    } else {
      // Book II p.5: one roll as a man-type for every hit die, any bonus given to only one of the attacks
      this.capability = { men: Math.max(1, hd.dice), menBonus: hd.pips, fant: null, fantBonus: 0, text: `${Math.max(1, hd.dice)} roll${hd.dice > 1 ? "s" : ""}${hd.pips ? `, one at ${hd.pips > 0 ? "+" : ""}${hd.pips}` : ""}`, source: "one roll per hit die (Book II p.5)" };
    }
    const sl = this.saveAs.level || Math.max(1, hd.dice);
    const sv = T.savesFor(this.saveAs.cls, sl);
    this.saves = Object.fromEntries(T.SAVE_KEYS.map((k, i) => [k, sv[i]]));
    this.saveLevel = sl;
    const mt = T.MORALE_TYPES[this.morale.type];
    this.moraleTarget = mt?.score ?? (this.morale.score || null);
    this.neverMorale = this.morale.type === "never";
  }
}

/* ================================================================== */
/*  Items                                                               */
/* ================================================================== */
const common = () => ({
  description: html(),
  quantity: int(1, { min: 0 }),
  cost: str(""),
  weight: int(0, { min: 0 }),
  weightSource: str(""),
  misc: bool(false),          // part of the 80-coin "miscellaneous equipment" allowance (Book I p.15)
  location: str("carried", { choices: ["carried", "stored"] }),
  source: str("")
});

export class WeaponData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      ...common(),
      melee: str(""),             // MELEE_WEAPONS key
      missile: str(""),           // MISSILE_WEAPONS key (bows and crossbows)
      ammo: bool(false),          // arrows, quarrels
      hurled: bool(false),        // may be thrown
      range: int(0, { min: 0 }),  // inches; thrown range, or a launcher's range in place of the table's
      damage: str("1d6"),
      bonus: int(0),              // to hit
      dmgBonus: int(0),
      magic: bool(false),
      silver: bool(false),
      special: str(""),           // bonuses against particular foes, in words
      equipped: bool(true),
      perUnit: bool(true),
      sword: new f.SchemaField({
        intelligent: bool(false), alignment: str(""), intelligence: int(0), ego: int(0),
        communication: str(""), powers: str(""), languages: str(""), purpose: str("")
      })
    };
  }
}

export class ArmorData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      ...common(),
      kind: str("armor", { choices: ["armor", "shield", "helmet", "barding"] }),
      type: str("leather", { choices: ["leather", "chain", "plate"] }),
      bonus: int(0),
      equipped: bool(false)
    };
  }
}

export class SpellData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      description: html(),
      list: str("magicuser", { choices: ["magicuser", "cleric"] }),
      level: int(1, { min: 1, max: 6 }),
      range: str(""),
      duration: str(""),
      reversible: bool(false),
      prepared: int(0, { min: 0 }),
      cast: int(0, { min: 0 }),
      rolls: rollsField(),
      source: str("")
    };
  }
}

export class GearData extends foundry.abstract.TypeDataModel {
  static defineSchema() { return { ...common(), category: str("") }; }
}

export class MagicData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      ...common(),
      category: str("misc", { choices: ["potion", "scroll", "ring", "wand", "staff", "misc"] }),
      usableBy: str(""),
      charges: new f.SchemaField({ value: int(0, { min: 0 }), max: int(0, { min: 0 }) }),
      defense: int(0),
      save: int(0),
      equipped: bool(false),
      identified: bool(true),
      rolls: rollsField()
    };
  }
}

export class TreasureData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return { ...common(), kind: str("gem", { choices: ["gem", "jewelry", "other"] }), value: int(0, { min: 0 }) };
  }
}
