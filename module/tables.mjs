/**
 * Book tables for 0e FRPG. Every table cites the book and page it comes from.
 * "Book I/II/III" are the three booklets; "MMR" is the medieval miniatures rules
 * whose man-to-man and fantasy rules the booklets use for combat.
 * null in a table means the books do not give the value.
 */

export const SYSTEM_ID = "frpg0e";

/* ------------------------------------------------------------------ */
/*  Classes (Book I p.16-18)                                            */
/* ------------------------------------------------------------------ */
export const CLASS_LABELS = { fighter: "Fighting-Man", magicuser: "Magic-User", cleric: "Cleric" };
export const PRIME = { fighter: "str", magicuser: "int", cleric: "wis" };

/** XP needed for each level (index = level). Beyond the last entry Book I gives no figure. */
export const XP_TABLE = {
  fighter: [null, 0, 2000, 4000, 8000, 16000, 32000, 64000, 120000, 240000],
  magicuser: [null, 0, 2500, 5000, 10000, 20000, 35000, 50000, 75000, 100000, 200000, 300000],
  cleric: [null, 0, 1500, 3000, 6000, 12000, 25000, 50000, 100000]
};

export const TITLES = {
  fighter: [null, "Veteran", "Warrior", "Swordsman", "Hero", "Swashbuckler", "Myrmidon", "Champion", "Superhero", "Lord"],
  magicuser: [null, "Medium", "Seer", "Conjurer", "Theurgist", "Thaumaturgist", "Magician", "Enchanter", "Warlock", "Sorcerer", "Necromancer", "Wizard"],
  cleric: [null, "Acolyte", "Adept", "Village Priest", "Vicar", "Curate", "Bishop", "Lama", "Patriarch"],
  anticleric: [null, "Evil Acolyte", "Evil Adept", "Shaman", "Evil Priest", "Evil Curate", "Evil Bishop", "Evil Lama", "Evil High Priest"]
};

/** Dice for accumulative hits [dice, pips] (Book I p.17-18, with the higher levels from p.18). */
export const HIT_DICE = {
  fighter: [null, [1, 1], [2, 0], [3, 0], [4, 0], [5, 1], [6, 0], [7, 1], [8, 2], [9, 3], [10, 1], [10, 3], [11, 1], [11, 3]],
  magicuser: [null, [1, 0], [1, 1], [2, 0], [2, 1], [3, 0], [3, 1], [4, 0], [5, 0], [6, 1], [7, 0], [8, 1], [8, 2], [8, 3], [8, 4], [9, 1], [9, 2], [9, 3], [10, 1]],
  cleric: [null, [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [5, 0], [6, 0], [7, 0], [7, 1], [7, 2], [7, 3], [8, 1], [8, 2]]
};

/**
 * Fighting capability (Book I p.17-18): the key used with the medieval miniatures rules.
 * Written as in the book; parsed by parseCapability().
 */
export const FIGHTING_CAPABILITY = {
  fighter: [null, "Man + 1", "2 Men + 1", "3 Men or Hero - 1", "Hero", "Hero + 1 or 5 Men", "Hero + 1 or 6 Men", "Superhero - 1",
    "Superhero", "Superhero + 1", "Superhero + 1", "Superhero + 1", "Superhero + 2", "Superhero + 2"],
  magicuser: [null, "Man", "Man + 1", "2 Men", "2 Men + 1", "3 Men", "3 Men + 1", "Hero - 1", "Hero", "Hero + 1", "Wizard", "Wizard",
    "Wizard", "Wizard", "Wizard + 1", "Wizard + 1", "Wizard + 2", "Wizard + 2", "Wizard + 2", "Wizard + 3"],
  cleric: [null, "Man", "Man + 1", "2 Men", "3 Men", "3 Men + 1", "Hero - 1", "Hero", "Hero + 1", "Superhero - 1", "Superhero - 1",
    "Superhero - 1", "Superhero - 1", "Superhero", "Superhero", "Superhero", "Superhero"]
};

/**
 * How many figures a fantastic type counts as against normal men (MMR Fantasy Reference Table:
 * Heroes "4 men", Super heroes "8 men"; Wizards "fight as two Armored Foot").
 */
export const TYPE_MEN = { hero: 4, superhero: 8, wizard: 2 };

/**
 * Parse a fighting capability. Returns
 * { text, men, menBonus, fant, fantBonus }:
 *  men/menBonus: attack rolls against normal men and the bonus added to one of them;
 *  fant/fantBonus: the Fantasy Combat Table row used against fantastic opponents (null = none).
 */
export function parseCapability(text) {
  const out = { text: text ?? "", men: 1, menBonus: 0, fant: null, fantBonus: 0 };
  if (!text) return out;
  const t = text.replace(/[–−]/g, "-").replace(/\s+/g, " ").trim();
  const parts = t.split(/ or /i);
  for (const p of parts) {
    let m;
    if ((m = p.match(/^(\d+)?\s*Men?\s*([+-]\s*\d+)?$/i))) {
      out.men = Number(m[1] ?? 1);
      out.menBonus = m[2] ? Number(m[2].replace(/\s/g, "")) : 0;
      out.menExplicit = true;
    } else if ((m = p.match(/^(Hero|Superhero|Super Hero|Wizard)\s*([+-]\s*\d+)?$/i))) {
      const key = m[1].toLowerCase().replace(/\s/g, "");
      out.fant = key;
      out.fantBonus = m[2] ? Number(m[2].replace(/\s/g, "")) : 0;
    }
  }
  // A capability given only as a fantastic type uses that type's figure count against normal men,
  // with the same bonus on one roll (e.g. Hero + 1 = four rolls, one at +1).
  if (out.fant && !out.menExplicit) { out.men = TYPE_MEN[out.fant] ?? 1; out.menBonus = out.fantBonus; }
  return out;
}

/** Spells per level (Book I p.17-19). Index = character level; entries are slots for spell levels 1..6. */
export const SPELL_SLOTS = {
  magicuser: [null, [1], [2], [3, 1], [4, 2], [4, 2, 1], [4, 2, 2], [4, 3, 2, 1], [4, 3, 3, 2], [4, 3, 3, 2, 1], [4, 4, 3, 3, 2],
    [4, 4, 4, 3, 3], [4, 4, 4, 4, 4, 1], [5, 5, 5, 4, 4, 2], [5, 5, 5, 4, 4, 3], [5, 5, 5, 4, 4, 4], [5, 5, 5, 5, 5, 5],
    [6, 6, 6, 5, 5, 5], [6, 6, 6, 6, 6, 6]],
  cleric: [null, [], [1], [2], [2, 1], [2, 2], [2, 2, 1, 1], [2, 2, 2, 1, 1], [2, 2, 2, 2, 2], [3, 3, 3, 2, 2], [3, 3, 3, 3, 3],
    [4, 4, 4, 3, 3], [4, 4, 4, 4, 4], [5, 5, 5, 4, 4]]
};

/** Race limits (Book I p.6-8). */
export const RACES = {
  human: { label: "Human", classes: ["fighter", "magicuser", "cleric"], max: {}, saveLevels: 0 },
  dwarf: { label: "Dwarf", classes: ["fighter"], max: { fighter: 6 }, saveLevels: 4 },
  elf: { label: "Elf", classes: ["fighter", "magicuser"], max: { fighter: 4, magicuser: 8 }, saveLevels: 0 },
  halfling: { label: "Halfling", classes: ["fighter"], max: { fighter: 4 }, saveLevels: 4 }
};

/* ------------------------------------------------------------------ */
/*  Saving throws (Book I p.20)                                         */
/* ------------------------------------------------------------------ */
export const SAVE_KEYS = ["death", "wands", "stone", "breath", "spells"];
export const SAVE_LABELS = {
  death: "Death Ray or Poison", wands: "All Wands (including Polymorph or Paralysis)", stone: "Stone",
  breath: "Dragon Breath", spells: "Staves & Spells"
};
export const SAVE_SHORT = { death: "Death/Poison", wands: "Wands", stone: "Stone", breath: "Breath", spells: "Staves/Spells" };
/** [max level of band, [death, wands, stone, breath, spells]] */
export const SAVES = {
  fighter: [[3, [12, 13, 14, 15, 16]], [6, [10, 11, 12, 13, 14]], [9, [8, 9, 10, 10, 12]], [12, [6, 7, 8, 8, 10]], [Infinity, [4, 5, 5, 5, 8]]],
  magicuser: [[5, [13, 14, 13, 16, 15]], [10, [11, 12, 11, 14, 12]], [15, [8, 9, 8, 11, 8]], [Infinity, [5, 6, 5, 8, 3]]],
  cleric: [[4, [11, 12, 14, 16, 15]], [8, [9, 10, 12, 14, 12]], [12, [6, 7, 9, 11, 9]], [Infinity, [3, 5, 7, 8, 7]]]
};
export function savesFor(cls, level) {
  const rows = SAVES[cls] ?? SAVES.fighter;
  const lv = Math.max(1, level || 1);
  return (rows.find(r => lv <= r[0]) ?? rows.at(-1))[1];
}

/* ------------------------------------------------------------------ */
/*  Clerics versus undead (Book I p.22)                                 */
/* ------------------------------------------------------------------ */
export const UNDEAD = ["Skeleton", "Zombie", "Ghoul", "Wight", "Wraith", "Mummy", "Spectre", "Vampire"];
/** rows: undead; columns: cleric level 1..8 (Patriarch and above use column 8). number = 2d6 score needed. */
export const TURN_TABLE = [
  [7, "T", "T", "D", "D", "D", "D", "D"],
  [9, 7, "T", "T", "D", "D", "D", "D"],
  [11, 9, 7, "T", "T", "D", "D", "D"],
  ["N", 11, 9, 7, "T", "T", "D", "D"],
  ["N", "N", 11, 9, 7, "T", "T", "D"],
  ["N", "N", "N", 11, 9, 7, "T", "T"],
  ["N", "N", "N", "N", 11, 9, 7, "T"],
  ["N", "N", "N", "N", "N", 11, 9, 7]
];

/* ------------------------------------------------------------------ */
/*  Abilities (Book I p.10-12)                                          */
/* ------------------------------------------------------------------ */
export const ABILITIES = ["str", "int", "wis", "con", "dex", "cha"];
export const ABILITY_LABELS = { str: "Strength", int: "Intelligence", wis: "Wisdom", con: "Constitution", dex: "Dexterity", cha: "Charisma" };
export function xpBonus(prime) {
  if (prime >= 15) return 10;
  if (prime >= 13) return 5;
  if (prime >= 9) return 0;
  if (prime >= 7) return -10;
  return -20;
}
export function conHitDie(con) { return con >= 15 ? 1 : con <= 6 ? -1 : 0; }
export function conNote(con) {
  if (con >= 15) return "+1 to each hit die";
  if (con >= 13) return "Will withstand adversity";
  if (con >= 9) return "60% to 90% chance of survival";
  if (con >= 7) return "40% to 50% chance of survival";
  return "-1 from each hit die (minimum 1 per die)";
}
export function dexMissile(dex) { return dex > 12 ? 1 : dex < 9 ? -1 : 0; }
/** [max score, hirelings, loyalty] */
export const CHARISMA = [[4, 1, -2], [6, 2, -1], [9, 3, 0], [12, 4, 0], [15, 5, 1], [17, 6, 2], [Infinity, 12, 4]];
export function charisma(cha) { const r = CHARISMA.find(x => cha <= x[0]) ?? CHARISMA.at(-1); return { hirelings: r[1], loyalty: r[2] }; }
/** Languages: common, alignment tongue, plus one per Intelligence point above 10 (Book I p.12). */
export function languages(int) { return 2 + Math.max(0, int - 10); }

/* ------------------------------------------------------------------ */
/*  Reaction, loyalty and monster actions                               */
/* ------------------------------------------------------------------ */
/** Book I p.12: reaction to an offer of service (2d6, adjusted for charisma). */
export const HIRE_REACTION = [[2, "Attempts to attack"], [5, "Hostile reaction"], [8, "Uncertain"], [11, "Accepts offer"], [Infinity, "Enthusiast, loyalty +3"]];
/** Book III p.11: random actions of the more intelligent monsters (2d6). */
export const MONSTER_REACTION = [[5, "Negative reaction"], [8, "Uncertain reaction"], [Infinity, "Positive reaction"]];
/** Book I p.13: loyalty score (3d6, adjusted). */
export const LOYALTY = [[3, "Will desert at first opportunity"], [6, "-2 on morale dice"], [8, "-1 on morale dice"], [12, "Average morale dice"],
  [14, "+1 on morale dice"], [18, "+2 on morale dice"], [Infinity, "Need never check morale"]];
export const lookup = (rows, n) => (rows.find(r => n <= r[0]) ?? rows.at(-1))[1];

/**
 * MMR Loss Table (score to remain on 2d6 when a unit's casualties reach the stated share).
 * Used as the morale target for men and monsters; fantastic creatures use their own entries.
 */
export const MORALE_TYPES = {
  light: { label: "Light foot, peasants or levies (25%)", score: 8 },
  heavyFoot: { label: "Heavy foot (33%)", score: 7 },
  armoredFoot: { label: "Elite heavy foot, armored foot (33%)", score: 6 },
  mediumHorse: { label: "Medium horse (33%)", score: 7 },
  heavyHorse: { label: "Heavy horse (50%)", score: 6 },
  knights: { label: "Mounted knights (50%)", score: 4 },
  never: { label: "Never checks morale", score: null },
  custom: { label: "Set by the referee", score: null }
};

/* ------------------------------------------------------------------ */
/*  MMR man-to-man combat (Appendix B)                                  */
/* ------------------------------------------------------------------ */
/** Defender's armor protection type columns. */
export const ARMOR_TYPES = {
  none: "No armor", leather: "Leather or padded", shield: "Shield only", leatherShield: "Leather + shield",
  chain: "Chain, banded, studded or splint", chainShield: "Chain + shield", plate: "Plate", plateShield: "Plate + shield",
  horse: "Horse, no armor", barded: "Horse, barded"
};
export const ARMOR_COLS = ["none", "leather", "shield", "leatherShield", "chain", "chainShield", "plate", "plateShield", "horse", "barded"];
/** Book I armor classes and the matching armor type (Book I p.19 Attack Matrix descriptions). */
export const AC_TO_ARMOR = { 9: "none", 8: "shield", 7: "leather", 6: "leatherShield", 5: "chain", 4: "chainShield", 3: "plate", 2: "plateShield" };
export const ARMOR_TO_AC = { none: 9, shield: 8, leather: 7, leatherShield: 6, chain: 5, chainShield: 4, plate: 3, plateShield: 2, horse: 7, barded: 5 };

/** Weapon classes and the Man-to-Man Melee Table (2d6, score equal or greater kills). "*" = 7 kills a dismounted, prone man. */
export const MELEE_WEAPONS = {
  dagger: { cls: 1, label: "Dagger", row: [6, 7, 8, 8, 9, 10, "12*", "12*", 8, 10] },
  handAxe: { cls: 2, label: "Hand Axe", row: [7, 7, 8, 9, 10, 10, 11, 12, 9, 11] },
  mace: { cls: 3, label: "Mace", row: [8, 8, 8, 9, 8, 8, 7, 8, 10, 12] },
  sword: { cls: 4, label: "Sword", row: [7, 8, 8, 9, 8, 9, "10*", "11*", 8, 10] },
  battleAxe: { cls: 5, label: "Battle Axe", row: [8, 8, 8, 8, 7, 7, 9, 10, 7, 9] },
  morningStar: { cls: 6, label: "Morning Star", row: [6, 6, 7, 7, 6, 7, 8, 8, 8, 8] },
  flail: { cls: 7, label: "Flail", row: [7, 7, 7, 7, 6, 7, 6, 7, 6, 8] },
  spear: { cls: 8, label: "Spear", row: [8, 8, 9, 9, 10, 10, "11*", "12*", 7, 9] },
  poleArm: { cls: 9, label: "Pole Arm", row: [6, 6, 6, 7, 7, 8, "9*", "10*", 6, 8] },
  halberd: { cls: 9, label: "Halberd", row: [8, 8, 8, 7, 6, 6, 7, 8, 7, 9] },
  twoHandedSword: { cls: 10, label: "Two-Handed Sword", row: [6, 6, 6, 6, 5, 5, 6, 7, 6, 8] },
  lance: { cls: 11, label: "Mounted Lance", row: [5, 5, 5, 5, 6, 7, 8, 9, 5, 7] },
  pike: { cls: 12, label: "Pike", row: [8, 8, 8, 8, 8, 8, 9, 10, 5, 7] }
};

/**
 * Individual Fires With Missiles (MMR Appendix B). Max range in inches; for each defender column
 * [short, medium, long] score needed on 2d6 (null = cannot kill). Columns as ARMOR_COLS.
 */
export const MISSILE_WEAPONS = {
  shortBow: { label: "Short Bow", range: 15, row: [[6, 7, 8], [6, 7, 8], [6, 7, 8], [7, 8, 9], [8, 9, 10], [9, 10, 11], [11, 12, null], [12, null, null], [10, 12, null], [12, null, null]] },
  horseBow: { label: "Horsebow", range: 18, row: [[5, 6, 7], [5, 6, 8], [5, 6, 8], [6, 7, 8], [8, 9, 10], [9, 10, 11], [11, 12, null], [12, null, null], [9, 10, 11], [12, null, null]] },
  lightCrossbow: { label: "Light Crossbow", range: 18, row: [[5, 6, 7], [5, 7, 8], [5, 7, 8], [6, 7, 9], [8, 9, 10], [10, 11, null], [11, 12, null], [12, null, null], [9, 10, null], [12, null, null]] },
  longBow: { label: "Longbow", range: 21, row: [[5, 6, 7], [5, 6, 7], [5, 6, 7], [5, 6, 8], [6, 7, 9], [8, 9, 10], [9, 11, null], [11, 12, null], [7, 9, 12], [9, 11, null]] },
  compositeBow: { label: "Composite Bow", range: 24, row: [[5, 6, 7], [5, 6, 7], [5, 6, 7], [5, 7, 8], [6, 8, 10], [8, 10, 11], [9, 12, null], [11, null, null], [7, 10, 12], [10, 12, null]] },
  heavyCrossbow: { label: "Heavy Crossbow", range: 24, row: [[4, 5, 6], [4, 6, 7], [4, 6, 7], [5, 7, 8], [6, 8, 9], [7, 9, 10], [8, 10, 11], [10, 11, 12], [7, 9, 12], [9, 11, null]] },
  arquebus: { label: "Arquebus", range: 18, row: [[5, 6, 8], [5, 6, 8], [5, 6, 8], [5, 6, 8], [6, 7, 8], [6, 8, 9], [7, 9, 10], [8, 10, 12], [6, 9, 11], [8, 10, 12]] }
};
/** MMR p.25: hand-hurled weapons use the short bow row for hit probability (not range). */
export const HURLED_ROW = "shortBow";

/* ------------------------------------------------------------------ */
/*  MMR Fantasy Combat Table (Appendix E)                               */
/* ------------------------------------------------------------------ */
export const FCT_TYPES = ["dragon", "elemental", "treant", "giant", "hero", "lycanthrope", "roc", "superhero", "troll", "wight", "wizard", "wraith"];
export const FCT_LABELS = {
  dragon: "Dragon", elemental: "Elemental", treant: "Treant", giant: "Giant", hero: "Hero", lycanthrope: "Lycanthrope", roc: "Roc",
  superhero: "Super Hero", troll: "Troll, Ogre", wight: "Wight, Ghoul", wizard: "Wizard", wraith: "Wraith"
};
/** FCT[attacker][defender]: 2d6 total. Under = no effect; equal = defender falls back 1 move; over = defender killed. */
export const FCT = {
  dragon: [8, 10, 6, 9, 5, 4, 8, 8, 5, 2, 10, 7],
  elemental: [10, 11, 7, 9, 4, 4, 7, 7, 7, 2, 8, 10],
  treant: [12, 12, 7, 8, 4, 4, 11, 7, 7, 3, 10, 10],
  giant: [9, 10, 7, 9, 6, 5, 7, 9, 6, 4, 10, 10],
  hero: [12, 10, 12, 11, 7, 8, 10, 10, 9, 6, 11, 11],
  lycanthrope: [12, 12, 12, 10, 7, 9, 10, 10, 8, 6, 10, 12],
  roc: [12, 12, 9, 10, 5, 6, 9, 8, 6, 5, 10, 9],
  superhero: [10, 8, 11, 9, 5, 6, 8, 8, 5, 4, 9, 8],
  troll: [12, 11, 10, 9, 8, 8, 9, 11, 7, 10, 11, 12],
  wight: [12, 12, 12, 11, 9, 8, 11, 12, 9, 8, 10, 7],
  wizard: [9, 6, 10, 11, 8, 7, 9, 10, 8, 6, 10, 5],
  wraith: [12, 7, 12, 12, 8, 9, 10, 10, 9, 11, 12, 7]
};
/** Rows marked * on the table: may withdraw from combat if the opponent's roll is No Effect. */
export const FCT_WITHDRAW = ["hero", "superhero", "wizard", "wraith"];
export function fctScore(att, def) {
  const i = FCT_TYPES.indexOf(def);
  return FCT[att] && i >= 0 ? FCT[att][i] : null;
}
/** MMR p.29: Elves with magical weapons against fantastic creatures (score on the FCT). */
export const ELF_MAGIC_SCORES = { hero: 9, superhero: 11, wizard: 10, wraith: 8, wight: 6, lycanthrope: 9, ogre: 7, giant: 10 };
/** MMR p.34: true trolls can only be killed by these (score to kill). */
export const TRUE_TROLL = { hero: 10, superhero: 8, elemental: 6, giant: 10, magic: 8 };

/* ------------------------------------------------------------------ */
/*  Book I p.19-20: Alternative combat system                           */
/* ------------------------------------------------------------------ */
/** Attack Matrix I: d20 needed vs AC 2..9 by level band (index 0..5 = 1-3, 4-6, 7-9, 10-12, 13-15, 16+). */
export const MATRIX_I = {
  2: [17, 15, 12, 10, 8, 5], 3: [16, 14, 11, 9, 7, 4], 4: [15, 13, 10, 8, 6, 3], 5: [14, 12, 9, 7, 5, 2],
  6: [13, 11, 8, 6, 4, 1], 7: [12, 10, 7, 5, 3, 1], 8: [11, 9, 6, 4, 2, 1], 9: [10, 8, 5, 3, 1, 1]
};
/** Fighters step every 3 levels, magic-users every 5, clerics every 4 (Book I p.19 note). Normal men = 1st-level fighters. */
export function matrixIBand(cls, level) {
  const step = cls === "magicuser" ? 5 : cls === "cleric" ? 4 : 3;
  return Math.min(5, Math.floor((Math.max(1, level) - 1) / step));
}
/** Attack Matrix II: columns by monster hit dice: up to 1, 1+1, 2-3, 3-4, 4-6, 6-8, 9-10, 11+. */
export const MATRIX_II = {
  2: [17, 16, 15, 13, 12, 11, 9, 7], 3: [16, 15, 14, 12, 11, 10, 8, 6], 4: [15, 14, 13, 11, 10, 9, 7, 5], 5: [14, 13, 12, 10, 9, 8, 6, 4],
  6: [13, 12, 11, 9, 8, 7, 5, 3], 7: [12, 11, 10, 8, 7, 6, 4, 2], 8: [11, 10, 9, 7, 6, 5, 3, 1], 9: [10, 9, 8, 6, 5, 4, 2, 0]
};
/**
 * Matrix II column for a monster. The printed bands overlap (2-3 / 3-4, 4-6 / 6-8); a whole number of dice
 * with no pips takes the lower band, and dice with pips the next band up (3+1 -> "3-4").
 */
export function matrixIIBand(dice, pips) {
  if (dice < 1 || (dice === 1 && pips <= 0)) return 0;
  if (dice === 1) return 1;
  if (dice === 2 || (dice === 3 && pips <= 0)) return 2;
  if (dice === 3 || (dice === 4 && pips <= 0)) return 3;
  if (dice <= 5 || (dice === 6 && pips <= 0)) return 4;
  if (dice <= 8) return 5;
  if (dice <= 10) return 6;
  return 7;
}
/** Book I p.20: matrix score for a 2..9 armor class, extended past the printed columns. */
export function matrixScore(matrix, ac, band) {
  const a = Math.max(2, Math.min(9, ac));
  const base = matrix[a][band];
  return base - (ac > 9 ? ac - 9 : 0) + (ac < 2 ? 2 - ac : 0);
}

/* ------------------------------------------------------------------ */
/*  Encumbrance (Book I p.15)                                           */
/* ------------------------------------------------------------------ */
export function moveFromLoad(load) {
  if (load <= 750) return { move: 12, label: "Light foot (12\")" };
  if (load <= 1000) return { move: 9, label: "Heavy foot (9\")" };
  if (load <= 1500) return { move: 6, label: "Armored foot (6\")" };
  if (load <= 3000) return { move: 3, label: "Over 1,500: half speed (3\")" };
  return { move: 0, label: "Over the 3,000 maximum load" };
}
export const MISC_EQUIPMENT_WEIGHT = 80;

/* ------------------------------------------------------------------ */
/*  Book III p.9-11: underworld                                         */
/* ------------------------------------------------------------------ */
/** Monster Determination and Level of Monster Matrix: dungeon level -> [[maxDie, table], ...] */
export const MONSTER_LEVEL_MATRIX = [
  [1, [[2, 1], [4, 2], [5, 3], [6, 4]]],
  [2, [[1, 1], [2, 2], [4, 3], [5, 4], [6, 5]]],
  [3, [[1, 2], [2, 3], [4, 4], [5, 5], [6, 6]]],
  [5, [[1, 3], [3, 4], [5, 5], [6, 6]]],
  [7, [[1, 4], [4, 5], [6, 6]]],
  [9, [[2, 5], [6, 6]]],
  [12, [[1, 5], [6, 6]]],
  [Infinity, [[6, 6]]]
];
export const MONSTER_LEVEL_TABLES = {
  1: { die: "1d10", list: ["Kobolds", "Goblins", "Skeletons", "Orcs", "Giant Rats", "Centipedes", "Bandits", "Spiders", "Berserkers", "Theurgists"] },
  2: { die: "1d8", list: ["Hobgoblins", "Zombies", "Lizards", "Warriors", "Conjurers", "Gnolls", "Thouls", "Ghouls"] },
  3: { die: "1d10", list: ["Wights", "Heroes", "Giant Hogs", "Giant Ants", "Ochre Jelly", "Thaumaturgists", "Swashbucklers", "Magicians", "Giant Snakes", "Giant Weasels"] },
  4: { die: "1d10", list: ["Wraiths", "Ogres", "Evil Priests", "Myrmidons", "Giant Beetles", "Giant Scorpions", "Lycanthropes", "Gargoyles", "White Apes", "Enchanters"] },
  5: { die: "1d12", list: ["Trolls", "Superheroes", "Wyverns", "Spectres", "Mummies", "Minotaurs", "Manticores", "Cockatrices", "Sorcerers", "Wyverns", "Hydra (6-8 heads)", "Medusae"] },
  6: { die: "1d12", list: ["Giants", "Hydra (9-12 heads)", "Dragons", "Basilisks", "Gorgons", "Chimeras", "Vampires", "Lords", "Spectres", "Wizards*", "Evil High Priests*", "Purple Worms"] }
};

/* ------------------------------------------------------------------ */
/*  Book II p.22, p.39-40: treasure                                     */
/* ------------------------------------------------------------------ */
/** Each entry: [chance %, dice] in thousands of coins; gems/jewelry counts. magic: [chance, text, spec]. */
export const TREASURE_TYPES = {
  "A (Land)": { cp: [25, "1d6"], sp: [30, "1d6"], gp: [35, "2d6"], gems: [50, "6d6"], jewelry: [50, "6d6"], magic: [40, "Any 3", { any: 3 }] },
  "A (Desert)": { cp: [20, "1d4"], sp: [25, "1d4"], gp: [30, "1d6"], gems: [50, "10d4"], jewelry: [50, "10d4"], magic: [60, "3 magic", { any: 3, magicOnly: true }] },
  "A (Water)": { gp: [60, "5d6"], gems: [60, "10d6"], jewelry: [60, "10d6"], magic: [50, "1 map", { map: 1 }] },
  B: { cp: [50, "1d8"], sp: [25, "1d6"], gp: [25, "1d3"], gems: [25, "1d6"], jewelry: [25, "1d6"], magic: [10, "Weapon, armor or misc. weapon", { weaponArmor: 1 }] },
  C: { cp: [20, "1d12"], sp: [30, "1d4"], gems: [25, "1d4"], jewelry: [25, "1d4"], magic: [10, "Any 2", { any: 2 }] },
  D: { cp: [10, "1d8"], sp: [15, "1d12"], gp: [60, "1d6"], gems: [30, "1d8"], jewelry: [30, "1d8"], magic: [20, "Any 2 + 1 potion", { any: 2, potion: 1 }] },
  E: { cp: [5, "1d10"], sp: [30, "1d12"], gp: [25, "1d8"], gems: [10, "1d10"], jewelry: [10, "1d10"], magic: [30, "Any 3 + 1 scroll", { any: 3, scroll: 1 }] },
  F: { sp: [10, "2d10"], gp: [45, "1d12"], gems: [20, "2d12"], jewelry: [20, "2d12"], magic: [35, "No weapons, any other 3 + 1 potion and 1 scroll", { any: 3, noWeapons: true, potion: 1, scroll: 1 }] },
  G: { gp: [75, "10d4"], gems: [25, "3d6"], jewelry: [25, "1d10"], magic: [40, "Any 4 + 1 scroll", { any: 4, scroll: 1 }] },
  H: { cp: [25, "3d8"], sp: [50, "1d100"], gp: [75, "10d6"], gems: [50, "1d100"], jewelry: [50, "10d4"], magic: [20, "Any 4 + 1 potion and 1 scroll", { any: 4, potion: 1, scroll: 1 }] },
  I: { gems: [50, "2d8"], jewelry: [50, "2d8"], magic: [20, "Any 1", { any: 1 }] }
};
export const GEM_BASE = [[10, 10], [25, 50], [75, 100], [90, 500], [100, 1000]];
export const GEM_STEPS = [10, 50, 100, 500, 1000, 5000, 10000, 25000, 50000, 100000, 500000];
export const JEWELRY = [[20, "3d6*100"], [80, "1d6*1000"], [100, "1d10*1000"]];

/** Book II p.23-26 magic determination tables: [max d100, name]. */
export const MAGIC_CATEGORY = [[20, "sword"], [35, "armor"], [40, "weapon"], [65, "potion"], [85, "scroll"], [90, "ring"], [95, "wand"], [100, "misc"]];
export const MAGIC_TABLES = {
  sword: [[35, "Sword +1"], [40, "Sword +1, +2 vs. Lycanthropes"], [45, "Sword +1, +2 vs. Magic-Users and Enchanted Monsters"],
    [50, "Sword +1, Locating Objects Ability"], [60, "Sword +1, +3 vs. Trolls"], [65, "Sword, Flaming: +1, +2 vs. Trolls, +3 vs. Undead"],
    [70, "Sword +1, Wishes Included"], [75, "Sword +1, +3 vs. Dragons"], [78, "Sword +2"], [80, "Sword +2, Charm Person Ability"],
    [82, "Sword +3"], [83, "Sword, One Life Energy Draining Ability"], [100, "Sword -2 (Cursed)"]],
  armor: [[30, "Shield +1"], [60, "Armor +1"], [75, "Armor & Shield +1"], [83, "Shield +2"], [90, "Armor +2"], [97, "Armor & Shield +2"], [100, "Shield +3"]],
  weapon: [[25, "10 Magic Arrows"], [40, "Magic Arrows (3-30)"], [55, "Dagger +1, +2 vs. Goblins and Kobolds"],
    [60, "Dagger +2, +3 vs. Orcs, Goblins and Kobolds"], [65, "Magic Bow"], [70, "Axe +1"], [80, "Mace +2"], [85, "War Hammer +1"],
    [89, "War Hammer +2"], [90, "War Hammer +3"], [96, "Spear +1"], [99, "Spear +2"], [100, "Spear +3"]],
  potion: [[4, "Potion of Growth"], [8, "Potion of Diminution"], [12, "Potion of Giant Strength"], [16, "Potion of Invisibility"],
    [20, "Potion of Gaseous Form"], [24, "Potion of Polymorph (Self)"], [28, "Potion of Speed"], [32, "Potion of Levitation"],
    [36, "Potion of Flying"], [38, "Potion of ESP"], [40, "Potion of Delusion"], [44, "Potion of Healing"], [48, "Potion of Longevity"],
    [52, "Potion of Clairvoyance"], [55, "Potion of Clairaudience"], [60, "Potion of Animal Control"], [64, "Potion of Undead Control"],
    [68, "Potion of Plant Control"], [72, "Potion of Human Control"], [76, "Potion of Giant Control"], [80, "Potion of Dragon Control"],
    [84, "Potion of Poison"], [88, "Potion of Invulnerability"], [92, "Potion of Fire Resistance"], [96, "Potion of Treasure Finding"],
    [100, "Potion of Heroism"]],
  scroll: [[20, "Scroll: 1 Spell"], [35, "Scroll: 2 Spells"], [45, "Scroll: 3 Spells"], [50, "Scroll: 7 Spells"], [60, "Scroll: Curse"],
    [70, "Scroll: Protection from Lycanthropes"], [80, "Scroll: Protection from Undead"], [90, "Scroll: Protection from Elementals"],
    [100, "Scroll: Protection from Magic"]],
  ring: [[9, "Ring of Invisibility"], [15, "Ring of Mammal Control"], [21, "Ring of Human Control"], [30, "Ring of Weakness"],
    [39, "Ring of Protection"], [49, "Ring of Three Wishes"], [60, "Ring of Delusion"], [70, "Ring of Water Walking"],
    [80, "Ring of Fire Resistance"], [85, "Ring of Protection, 5' radius"], [90, "Ring of Regeneration"], [92, "Ring of Djinn Summoning"],
    [94, "Ring of Telekinesis"], [96, "Ring of X-Ray Vision"], [98, "Ring of Spell Turning"], [99, "Ring of Spell Storing"],
    [100, "Ring of Many Wishes"]],
  wand: [[15, "Wand of Metal Detection"], [20, "Wand of Enemy Detection"], [25, "Wand of Magic Detection"],
    [30, "Wand of Secret Doors & Traps Detection"], [35, "Wand of Illusion"], [40, "Wand of Fear"], [45, "Wand of Cold"],
    [50, "Wand of Paralyzation"], [55, "Wand of Fire Balls"], [60, "Wand of Lightning Bolts"], [65, "Wand of Polymorph"],
    [70, "Wand of Negation"], [80, "Staff of Healing"], [85, "Staff of Commanding"], [90, "Snake Staff"], [95, "Staff of Striking"],
    [97, "Staff of Withering"], [99, "Staff of Power"], [100, "Staff of Wizardry"]],
  misc: [[4, "Crystal Ball"], [6, "Crystal Ball with Clairaudience"], [7, "Crystal Ball with ESP"], [12, "Medallion of ESP, 3\" range"],
    [15, "Medallion of ESP, 9\" range"], [18, "Amulet vs. Crystal Balls and ESP"], [24, "Scarab of Protection from Evil High Priests"],
    [29, "Bag of Holding"], [30, "Censer Controlling Air Elementals"], [31, "Stone Controlling Earth Elementals"],
    [32, "Brazier Commanding Fire Elementals"], [33, "Bowl Commanding Water Elementals"], [35, "Efreet Bottle"], [38, "Displacer Cloak"],
    [47, "Elven Cloak and Boots"], [52, "Boots of Speed"], [57, "Boots of Levitation"], [62, "Boots of Traveling and Leaping"],
    [67, "Broom of Flying"], [72, "Helm of Reading Magic and Languages"], [75, "Helm of Telepathy"], [76, "Helm of Teleportation"],
    [87, "Helm of Chaos (Law)"], [88, "Flying Carpet"], [89, "Drums of Panic"], [90, "Horn of Blasting"], [97, "Gauntlets of Ogre Power"],
    [99, "Girdle of Giant Strength"], [100, "Mirror of Life Trapping"]]
};
export const MAP_TABLE = [[60, "Treasure Map"], [90, "Magic Map"], [100, "Magic & Treasure Map"]];
export const TREASURE_MAP = ["10,000-40,000 silver", "5,000-30,000 gold", "#1 and #2", "#1 + 2-20 gems", "#2 + 5-30 gems", "#3 + 1-100 gems", "10-60 gems, 2-20 jewelry", "#3 and #7"];
export const MAGIC_MAP = ["Any 1 item", "Any 1 item", "Any 1 item", "Any 2 items", "Any 2 items", "3 items, no swords", "4 items, 1 a potion", "5 items, 1 a scroll and 1 a potion"];
export const MAGIC_TREASURE_MAP = ["#1 treasure and #1 magic", "#2 treasure and #1 magic", "#3 treasure and #4 magic", "Map to #7 treasure and #6 magic (already there)",
  "#5 treasure and #4 magic", "Map to #1 treasure and #1 magic (already there)", "#6 treasure and #8 magic", "#8 treasure and #7 magic"];

/** Book II p.27-29: swords' alignment, intelligence, powers and egoism. */
export const SWORD_ALIGNMENT = [[65, "Lawful"], [90, "Neutral"], [100, "Chaotic"]];
export const SWORD_INTELLIGENCE = {
  7: ["One primary power", "Empathy"], 8: ["Two primary powers", "Empathy"], 9: ["Three primary powers", "Empathy"],
  10: ["Three primary powers and languages", "Speech"], 11: ["As 10, and reads magic", "Speech"], 12: ["As 11, and one extraordinary ability", "Telepathy"]
};
export const SWORD_PRIMARY = [[15, "Note shifting walls & rooms"], [30, "Detect sloping passages"], [40, "Locate secret doors"], [50, "Detect traps"],
  [60, "See invisible objects"], [70, "Detect evil and/or gold"], [80, "Detect metal & what kind"], [90, "Detect magic"], [95, "Detect gems (number and size)"],
  [99, "TWO"], [100, "EXTRA"]];
export const SWORD_LANGUAGES = [[50, 1], [70, 2], [85, 3], [95, 4], [99, 5], [100, "TWO"]];
export const SWORD_EXTRAORDINARY = [[10, "Clairaudience"], [20, "Clairvoyance"], [30, "ESP"], [40, "Telepathy"], [50, "Telekinesis"], [59, "Teleportation"],
  [68, "X-ray vision"], [77, "Illusion generation"], [82, "Levitation"], [87, "Flying"], [92, "Healing (1 point/6 turns or 6 points/day)"],
  [97, "1-4 times normal strength for 1-10 turns, once a day"], [99, "TWO"], [100, "THREE"]];
export const SWORD_PURPOSES = ["Slay Magic-Users", "Slay Clerics", "Slay Fighting-Men", "Slay Monsters", "Defeat Law", "Defeat Chaos"];
export const SWORD_PURPOSE_POWER = { Lawful: "Paralyze Chaotic opponents", Neutral: "+1 to all saving throws", Chaotic: "Disintegrate Lawful opponents" };
