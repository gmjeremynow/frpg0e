# Changelog

## 0.1.2

- Fixed: the system did not start. The combat rules were imported under the name Combat, hiding Foundry's Combat class, so loading stopped with an error and no sheets were registered.

## 0.1.1

- Sheets register before anything else at startup, and each setup step is guarded, so an error cannot leave actors on Foundry's placeholder sheet.
- The startup log lists the registered character sheets.

## 0.1.0

First release.

- Characters: Fighting-Men, Magic-Users, Clerics and anti-clerics; dwarves, elves (two class records) and halflings; titles, hit dice, fighting capability, saving throws, spells per level, ability effects, encumbrance, turning undead, morale, loyalty and hireling reactions.
- Combat by the medieval miniatures rules: Man-to-Man Melee Table, Individual Fires With Missiles and the Fantasy Combat Table, with weapon class blows, first blow, parry, mounted, rear and flank rules. Book I's Alternative Combat System as a setting.
- Monster sheet with Fantasy Combat Table type, weapon class, immunities, morale and saves.
- Compendia: 65 equipment items, 96 spells, 91 monsters, 135 magic items, in plain words.
- Referee tools: treasure types, magic items and intelligent swords, wandering monsters, surprise; side initiative.
- Renaming an actor renames its tokens.
