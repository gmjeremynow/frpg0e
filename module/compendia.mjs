/**
 * Builds world compendia from the JSON data shipped with the system
 * (V11+ packs are databases; building them in the world keeps the data plain and easy to check).
 */
import { SYSTEM_ID } from "./tables.mjs";
export const DATA_VERSION = "1";
const ORD = ["", "1st", "2nd", "3rd", "4th", "5th", "6th"];

const PACKS = [
  { name: "frpg0e-equipment", label: "Equipment (Book I)", file: "equipment.json", folder: d => ({ weapon: "Weapons", armor: "Armor", gear: "Equipment" })[d.type] ?? null },
  { name: "frpg0e-spells", label: "Spells (Book I)", file: "spells.json", folder: d => [d.system.list === "cleric" ? "Cleric" : "Magic-User", `${ORD[d.system.level]} level`] },
  { name: "frpg0e-magic", label: "Magic Items (Book II)", file: "magic-items.json", folder: d => d.folder },
  { name: "frpg0e-monsters", label: "Monsters (Book II)", file: "monsters.json", type: "Actor", folder: d => d.folder }
];

async function makeFolders(paths, type, pack) {
  const byPath = new Map();
  const all = [...new Set(paths.filter(Boolean).map(p => [].concat(p).join("/")))];
  const depthMax = Math.max(0, ...all.map(p => p.split("/").length));
  for (let depth = 1; depth <= depthMax; depth++) {
    const want = [...new Set(all.filter(p => p.split("/").length >= depth).map(p => p.split("/").slice(0, depth).join("/")))].filter(p => !byPath.has(p)).sort();
    if (!want.length) continue;
    const created = await Folder.createDocuments(want.map(p => {
      const parts = p.split("/");
      return { name: parts.at(-1), type, folder: depth === 1 ? null : byPath.get(parts.slice(0, -1).join("/")), sorting: "a" };
    }), { pack });
    want.forEach((p, i) => byPath.set(p, created[i].id));
  }
  return byPath;
}

export async function offerImport() {
  if (game.settings.get(SYSTEM_ID, "compendiaVersion") === DATA_VERSION) return;
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: "0e FRPG: Book Compendia" },
    content: `<p>Create world compendia with the equipment, spells, magic items and monsters?</p>
      <p class="hint">You can do this later from <em>Game Settings → Configure Settings → 0e FRPG</em>.</p>`,
    rejectClose: false
  });
  if (ok) await importCompendia();
  else await game.settings.set(SYSTEM_ID, "compendiaVersion", DATA_VERSION);
}

export async function importCompendia({ confirm = false } = {}) {
  if (!game.user.isGM) return;
  if (confirm) {
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Import Book Compendia" }, rejectClose: false,
      content: "<p>Rebuild the 0e FRPG compendia? Existing copies in this world are replaced.</p>"
    });
    if (!ok) return;
  }
  const CC = foundry.documents.collections.CompendiumCollection;
  for (const def of PACKS) {
    const data = await (await fetch(`systems/${SYSTEM_ID}/data/${def.file}`)).json();
    const type = def.type ?? "Item";
    const existing = game.packs.get(`world.${def.name}`);
    if (existing) await existing.deleteCompendium();
    const pack = await CC.createCompendium({ name: def.name, label: def.label, type });
    let docs = data.map(d => { const c = { ...d }; delete c.folder; return c; });
    if (def.folder) {
      const byPath = await makeFolders(data.map(def.folder), type, pack.collection);
      docs = data.map((d, i) => { const f = def.folder(d); return { ...docs[i], folder: f ? byPath.get([].concat(f).join("/")) ?? null : null }; });
    }
    const cls = type === "Actor" ? Actor : Item;
    for (let i = 0; i < docs.length; i += 100) await cls.createDocuments(docs.slice(i, i + 100), { pack: pack.collection });
    ui.notifications.info(`${def.label}: ${docs.length} entries.`);
  }
  await game.settings.set(SYSTEM_ID, "compendiaVersion", DATA_VERSION);
}
