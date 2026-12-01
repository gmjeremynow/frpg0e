/**
 * 0e FRPG for Foundry VTT (V14).
 * The three original booklets, with combat by the medieval miniatures rules
 * (Man-to-Man Melee, Individual Missile Fire and the Fantasy Combat Table).
 */
import { CharacterData, MonsterData, WeaponData, ArmorData, SpellData, GearData, MagicData, TreasureData } from "./module/models.mjs";
import { ZeroActor, ZeroItem, ZeroChatMessage, ZeroCombat } from "./module/documents.mjs";
import { CharacterSheet, MonsterSheet, ZeroItemSheet } from "./module/sheets.mjs";
import * as Tables from "./module/tables.mjs";
import * as Combat from "./module/combat.mjs";
import * as Rolls from "./module/rolls.mjs";
import * as Treasure from "./module/treasure.mjs";
import { importCompendia, offerImport } from "./module/compendia.mjs";

const ID = "frpg0e";

Hooks.once("init", () => {
  console.log(`${ID} | Initializing 0e FRPG`);
  CONFIG.Actor.documentClass = ZeroActor;
  CONFIG.Item.documentClass = ZeroItem;
  CONFIG.ChatMessage.documentClass = ZeroChatMessage;
  CONFIG.Combat.documentClass = ZeroCombat;
  CONFIG.Actor.dataModels = { character: CharacterData, monster: MonsterData };
  CONFIG.Item.dataModels = { weapon: WeaponData, armor: ArmorData, spell: SpellData, gear: GearData, magic: MagicData, treasure: TreasureData };
  CONFIG.Actor.trackableAttributes = { character: { bar: ["hp"], value: [] }, monster: { bar: ["hp"], value: [] } };
  CONFIG.Combat.initiative = { formula: "1d6", decimals: 0 };

  // Sheets first, each step guarded, so one failure cannot leave the world on Foundry's placeholder sheet.
  const DSC = foundry.applications.apps?.DocumentSheetConfig ?? globalThis.DocumentSheetConfig;
  const step = (label, fn) => { try { fn(); } catch (err) { console.error(`${ID} | ${label} failed`, err); } };
  step("register character sheet", () => DSC.registerSheet(Actor, ID, CharacterSheet, { types: ["character"], makeDefault: true, label: "0e FRPG Character" }));
  step("register monster sheet", () => DSC.registerSheet(Actor, ID, MonsterSheet, { types: ["monster"], makeDefault: true, label: "0e FRPG Monster" }));
  step("register item sheet", () => DSC.registerSheet(Item, ID, ZeroItemSheet, { makeDefault: true, label: "0e FRPG Item" }));
  step("unregister core actor sheet", () => { const c = foundry.appv1?.sheets?.ActorSheet; if (c) DSC.unregisterSheet(Actor, "core", c); });
  step("unregister core item sheet", () => { const c = foundry.appv1?.sheets?.ItemSheet; if (c) DSC.unregisterSheet(Item, "core", c); });

  step("helpers", () => Handlebars.registerHelper("zero-eq", (a, b) => a === b));
  step("settings", () => registerSettings());
  game.frpg0e = {
    Tables, Combat, Rolls, Treasure, importCompendia,
    attack: Combat.attack, rollTreasure: Treasure.treasureDialog, rollWanderingMonster: Rolls.rollWanderingMonster, rollSurprise: Rolls.rollSurprise
  };
});

Hooks.once("ready", async () => {
  console.log(`${ID} | ready; character sheets:`, Object.keys(CONFIG.Actor.sheetClasses?.character ?? {}));
  if (game.user.isGM) await offerImport().catch(err => console.error(`${ID} | compendia`, err));
});

/* Referee tools above the Actors directory */
Hooks.on("renderActorDirectory", (app, html) => {
  if (!game.user.isGM) return;
  const root = html instanceof HTMLElement ? html : html[0];
  if (!root || root.querySelector(".frpg0e-tools")) return;
  const bar = document.createElement("div");
  bar.className = "frpg0e-tools";
  bar.innerHTML = `<button type="button" data-t="treasure"><i class="fa-solid fa-gem"></i> Treasure</button>
    <button type="button" data-t="wander"><i class="fa-solid fa-dungeon"></i> Wandering</button>
    <button type="button" data-t="surprise"><i class="fa-solid fa-eye"></i> Surprise</button>`;
  bar.addEventListener("click", ev => {
    const t = ev.target.closest("[data-t]")?.dataset.t;
    if (t === "treasure") Treasure.treasureDialog();
    if (t === "wander") Rolls.rollWanderingMonster();
    if (t === "surprise") Rolls.rollSurprise();
  });
  (root.querySelector(".header-actions, .directory-header") ?? root).append(bar);
});

function registerSettings() {
  game.settings.register(ID, "combatSystem", {
    name: "Combat system",
    hint: "The medieval miniatures rules (Man-to-Man, missile and Fantasy Combat tables, 2d6), or Book I's Alternative Combat System (d20 attack matrices).",
    scope: "world", config: true, type: String, default: "mmr",
    choices: { mmr: "Medieval miniatures rules (Book I's default)", alternative: "Alternative Combat System (Book I p.19)" }
  });
  game.settings.register(ID, "magicArmorM2M", {
    name: "Magic armor on the Man-to-Man and missile tables",
    hint: "Book II: armor subtracts its bonus from opponents' dice. The miniatures rules instead take 3 from Man-to-Man attacks against magic armor of any bonus.",
    scope: "world", config: true, type: String, default: "book",
    choices: { book: "Subtract the armor's bonus (Book II p.30)", mmr: "Subtract 3 for any magic armor (miniatures rules p.38)" }
  });
  game.settings.register(ID, "inchScale", {
    name: "Scene units per inch",
    hint: "Ranges are in inches. Underground an inch is 10 feet (Book III p.8); outdoors use 10 yards. Used to find short, medium and long range from token distance.",
    scope: "world", config: true, type: Number, default: 10
  });
  game.settings.register(ID, "compendiaVersion", { scope: "world", config: false, type: String, default: "" });
  game.settings.registerMenu(ID, "importMenu", {
    name: "Book compendia", label: "Import Book Compendia", hint: "Create or rebuild the world compendia from the system's data.",
    icon: "fa-solid fa-book", type: ImportLauncher, restricted: true
  });
}

/** A settings-menu entry that runs the import instead of opening a form. */
class ImportLauncher extends foundry.applications.api.ApplicationV2 {
  async render() { await importCompendia({ confirm: true }); return this; }
}
