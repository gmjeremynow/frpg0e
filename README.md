# 0e FRPG for Foundry VTT V14

A game system (v0.1.1) for the original three booklets of the 0e Fantasy RPG (Book I: Men & Magic, Book II: Monsters & Treasure, Book III: The Underworld & Wilderness Adventures), with combat run the way Book I sets it up: through the medieval miniatures rules' man-to-man and fantasy combat. Book I's Alternative Combat System (the d20 attack matrices) is a world setting.

## Install

**From a manifest URL:** in Foundry's setup screen, go to Game Systems → Install System and paste:

```
https://github.com/gmjeremynow/frpg0e/releases/latest/download/system.json
```

**By hand (Molten or any self-hosted Foundry):** unzip `frpg0e.zip` so the folder lands at `Data/systems/frpg0e/`, restart Foundry, and create a world with **0e FRPG**.

On first launch the GM is offered the book compendia. They can be rebuilt from *Configure Settings → 0e FRPG → Import Book Compendia*.

## How combat works

Book I gives each level a **fighting capability** ("Man + 1", "3 Men or Hero − 1", "Superhero", "Wizard + 2"). The system reads it and picks the table:

- **Man-to-Man Melee Table.** Against normal men and creatures, roll 2d6 once per figure in the capability (a Hero rolls four times, a Superhero eight), with the capability's bonus on one roll. The score needed comes from the attacker's weapon class and the defender's armor type. A kill is a hit for 1d6 damage (Book I p.19). Weapon class differences give extra blows, decide who strikes first, and govern parrying; mounted, rear and flank attacks are on the dialog.
- **Individual Fires With Missiles.** Bows and crossbows use their own line by armor type and range band (short, medium, long thirds). Thrown weapons use the short bow line. Dexterity adds or subtracts 1.
- **Fantasy Combat Table.** When both sides are fantastic (a Hero, Superhero or Wizard against a dragon, troll, wight, giant and so on), one 2d6 roll: under the score, no effect; equal, the defender falls back a move; over, the defender is killed. The card has a button that sets the defender's hit points to 0.
- **Monsters** roll once as a man-type per hit die, any bonus pips on one roll (Book II p.5). Hydras and cavemen fight as Fighting-Men of a given level; war horses fight as maces or flails.

Target a token (T) and click a weapon's attack button. The dialog shows the table chosen and why, and lets you change any part of it. Shift-click skips the dialog.

## Features

**Characters:** Fighting-Men, Magic-Users and Clerics (with anti-clerics); dwarves, elves (with separate Fighting-Man and Magic-User records and a choice of which to adventure as) and halflings, with their level limits and saving throw bonus. Titles, hit dice, fighting capability, saving throws, spells per level, prime requisite experience adjustment, constitution, dexterity and charisma effects, languages, encumbrance and movement from Book I's weights, turning undead, morale, loyalty and hireling reactions.

**Monsters:** a compact sheet with armor class, move, hit dice, number appearing, lair, treasure, Fantasy Combat Table type, weapon class, immunities (magic only, silver, not by normal missiles), half damage against dwarves, morale, saves and kill value.

**Compendia:** Book I's equipment (with weapon classes and weights), all 96 spells, 91 monsters from Book II and 135 magic items, all in plain words with every number kept.

**Referee tools** (buttons above the Actors list): treasure types A-I with gems, jewelry, magic items, maps and intelligent swords; wandering monsters by dungeon level (Book III); surprise. Side initiative (a d6 per side) in the combat tracker.

## More

- [REFERENCE.md](REFERENCE.md): every rule the system automates, where it comes from, and the rulings made where the books are silent.
- [CHANGELOG.md](CHANGELOG.md)
