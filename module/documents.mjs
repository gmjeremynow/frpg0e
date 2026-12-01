import { SYSTEM_ID } from "./tables.mjs";
import * as Combat from "./combat.mjs";
import * as Rolls from "./rolls.mjs";

/* ================================================================== */
/*  Actor                                                               */
/* ================================================================== */
const RENAMED = new Map();

export class ZeroActor extends Actor {
  prepareDerivedData() {
    super.prepareDerivedData();
    if (this.type === "character") this.system.prepareItems?.(this.items.contents);
  }

  async _preCreate(data, options, user) {
    const allowed = await super._preCreate(data, options, user);
    if (allowed === false) return false;
    const update = {};
    if (data.prototypeToken?.displayBars === undefined) update["prototypeToken.displayBars"] = CONST.TOKEN_DISPLAY_MODES?.HOVER ?? 30;
    if (data.prototypeToken?.bar1?.attribute === undefined) update["prototypeToken.bar1.attribute"] = "hp";
    if (!data.img || data.img === "icons/svg/mystery-man.svg") update.img = this.type === "monster" ? "icons/svg/skull.svg" : "icons/svg/mystery-man.svg";
    if (this.type === "character") {
      if (data.prototypeToken?.actorLink === undefined) update["prototypeToken.actorLink"] = !data.system?.details?.hireling;
      if (data.prototypeToken?.disposition === undefined) update["prototypeToken.disposition"] = CONST.TOKEN_DISPOSITIONS.FRIENDLY;
    } else if (data.prototypeToken?.disposition === undefined) {
      update["prototypeToken.disposition"] = CONST.TOKEN_DISPOSITIONS.HOSTILE;
    }
    this.updateSource(update);
  }

  async _preUpdate(changes, options, user) {
    const allowed = await super._preUpdate(changes, options, user);
    if (allowed === false) return false;
    // Elves keep their Fighting-Man record in the main class fields (the Magic-User record is separate)
    if (this.type === "character" && changes.system?.details?.race === "elf" && this.system.cls !== "fighter") {
      foundry.utils.setProperty(changes, "system.cls", "fighter");
    }
    // Renaming the actor renames its prototype token, and later its tokens on scenes that still show the old name.
    if (!this.isToken && typeof changes.name === "string" && changes.name !== this.name && changes.prototypeToken?.name === undefined) {
      const protoName = this.prototypeToken?.name ?? "";
      if (this.type === "character" || !protoName || protoName === this.name) foundry.utils.setProperty(changes, "prototypeToken.name", changes.name);
      options.frpg0eOldName = this.name;
      RENAMED.set(this.id, this.name);
    }
  }

  _onUpdate(changed, options, userId) {
    super._onUpdate(changed, options, userId);
    if (userId !== game.user?.id || typeof changed.name !== "string") return;
    const oldName = options.frpg0eOldName ?? RENAMED.get(this.id), newName = changed.name;
    RENAMED.delete(this.id);
    if (oldName === undefined || this.isToken || this.pack) return;
    for (const scene of game.scenes ?? []) {
      const updates = scene.tokens
        .filter(t => t.actorId === this.id && (t.actorLink ? (this.type === "character" || t.name === oldName) : t.name === oldName))
        .filter(t => t.canUserModify(game.user, "update"))
        .map(t => ({ _id: t.id, name: newName }));
      if (updates.length) scene.updateEmbeddedDocuments("Token", updates).catch(e => console.warn(`${SYSTEM_ID} | token rename`, e));
    }
  }
}

/* ================================================================== */
/*  Item                                                                */
/* ================================================================== */
const ITEM_ICONS = {
  weapon: "icons/svg/sword.svg", armor: "icons/svg/shield.svg", spell: "icons/svg/book.svg", gear: "icons/svg/item-bag.svg",
  magic: "icons/svg/aura.svg", treasure: "icons/svg/item-bag.svg"
};
export class ZeroItem extends Item {
  async _preCreate(data, options, user) {
    const allowed = await super._preCreate(data, options, user);
    if (allowed === false) return false;
    if (!data.img || data.img === "icons/svg/item-bag.svg") this.updateSource({ img: ITEM_ICONS[this.type] ?? "icons/svg/item-bag.svg" });
  }
}

/* ================================================================== */
/*  Chat messages: card buttons                                         */
/* ================================================================== */
export class ZeroChatMessage extends ChatMessage {
  async renderHTML(options = {}) {
    const html = await super.renderHTML(options);
    html.querySelectorAll("[data-card-action]").forEach(btn => btn.addEventListener("click", ev => this.#onCardAction(ev)));
    return html;
  }

  async #onCardAction(event) {
    event.preventDefault();
    const btn = event.currentTarget;
    btn.disabled = true;
    try {
      const d = btn.dataset;
      switch (d.cardAction) {
        case "damage": await Combat.applyToTarget(d.uuid, { damage: Number(d.amount) || 0 }); break;
        case "heal": await Combat.applyToTarget(d.uuid, { damage: -(Number(d.amount) || 0) }); break;
        case "kill": await Combat.applyToTarget(d.uuid, { kill: true }); break;
        case "roll": await Rolls.rollFromCard(this, d); break;
        case "apply-selected": await Combat.applyToSelected(Number(d.amount) || 0); break;
      }
    } finally {
      btn.disabled = false;
    }
  }
}

/* ================================================================== */
/*  Combat: side initiative (MMR turn sequence, one die per side)        */
/* ================================================================== */
export class ZeroCombat extends Combat {
  static sideOf(c) {
    if (c.hasPlayerOwner) return "party";
    const d = c.token?.disposition;
    return d === CONST.TOKEN_DISPOSITIONS.FRIENDLY ? "party" : "foes";
  }

  async rollInitiative(ids, { updateTurn = true } = {}) {
    ids = typeof ids === "string" ? [ids] : ids;
    const sides = new Map();
    for (const id of ids) {
      const c = this.combatants.get(id);
      if (!c?.isOwner) continue;
      const side = ZeroCombat.sideOf(c);
      if (!sides.has(side)) sides.set(side, []);
      sides.get(side).push(c);
    }
    const updates = [], rolled = [];
    for (const [side, list] of sides) {
      const existing = this.combatants.find(c => ZeroCombat.sideOf(c) === side && c.initiative !== null && !list.includes(c));
      let score = existing?.initiative;
      if (score === undefined || score === null) {
        const roll = await new Roll("1d6").evaluate();
        score = roll.total;
        rolled.push({ side, roll });
      }
      for (const c of list) updates.push({ _id: c.id, initiative: score });
    }
    if (!updates.length) return this;
    const current = this.combatant?.id;
    await this.updateEmbeddedDocuments("Combatant", updates);
    if (updateTurn && current) {
      const turn = this.turns.findIndex(t => t.id === current);
      if (turn >= 0) await this.update({ turn });
    }
    if (rolled.length) {
      const all = new Map(rolled.map(r => [r.side, r.roll.total]));
      for (const s of ["party", "foes"]) if (!all.has(s)) {
        const c = this.combatants.find(x => ZeroCombat.sideOf(x) === s && x.initiative !== null);
        if (c) all.set(s, c.initiative);
      }
      let verdict = "";
      if (all.has("party") && all.has("foes")) {
        const p = all.get("party"), q = all.get("foes");
        verdict = p === q ? "Tied: roll again to decide who chooses." : `${p > q ? "The party" : "The monsters"} may choose to move first or last.`;
      }
      const lines = rolled.map(r => `<li><strong>${r.side === "party" ? "Party" : "Monsters"}</strong> <span class="big">${r.roll.total}</span></li>`).join("");
      const msg = {
        speaker: { alias: `Initiative, round ${this.round || 1}` },
        content: `<div class="frpg0e-card"><header class="card-title">Move / Counter-move</header><ul class="init-list">${lines}</ul>${verdict ? `<p class="verdict">${verdict}</p>` : ""}<p class="hint">In melee the attacker strikes first, unless the defender's weapon is two or more classes higher or he fights from above (man-to-man rules).</p></div>`,
        rolls: rolled.map(r => r.roll)
      };
      ChatMessage.applyMode(msg);
      await ChatMessage.create(msg);
    }
    return this;
  }

  /** A new round clears the side rolls so the next round is rolled again. */
  async nextRound() {
    const r = await super.nextRound();
    const ups = this.combatants.filter(c => c.initiative !== null).map(c => ({ _id: c.id, initiative: null }));
    if (ups.length && game.user.isGM) await this.updateEmbeddedDocuments("Combatant", ups);
    return r;
  }
}
