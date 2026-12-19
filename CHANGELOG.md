# VGA Link — проверка совместимости

- Исправлен совместный импорт RGB332/RGB565 sprite и tile контейнеров `.h`: общая индексная палитра.
- Обновлены регрессионные тесты после разделения IDE; проверяется связь Paint / Game / NES.
- NES сохраняет исходный снимок ROM при обновлении только графики.

# Changelog

## 0.33.0 — standalone migration

Extracted from NES_VGA_Studio commit d7221267d1ea975eb736f898e259f3b9cab82fd2. Existing Indexed8 resource and project formats remain compatible.

## История до разделения

## 0.33.0 — GUI & HUD Designer

- Opt-in title/level selection, pause, read-only inventory, victory and game-over screens; editable Indexed8 layout, titles, fixed action labels and palette indexes.
- Five HUD fields (HP, score, lives, level, item total) and a 97-character original 5×7 Cyrillic/Latin uppercase bitmap font with per-glyph editing.
- Original Lantern Station demo, gui.h / hud.h / fonts.h and native C++ integration. Six host build variants (raw/RLE with base, NPC and cutscene projects); GUI leaves checkpoint fingerprint unchanged. Handbook 1.27. Physical hardware validation pending.

## 0.32.0 — Cutscene & Animation Studio

- Optional 32 scene-entry clips of up to 3600 ticks and 64 keys each, five tracks: camera, animated overlay actor, ASCII caption, sound, scene variable. Integer linear interpolation and frame playback; deterministic 60 Hz cutscene freezes gameplay.
- Timeline transport, scrub, key inspector, Original Beacon Courier two-level demo, selected level launch, direct cutscenes.h and animations.h and full PlatformGame export.
- Host C++/JS parity for raw/RLE and NPC/world/checkpoint combinations; existing non-cutscene checkpoint ABI preserved. Handbook 1.26. Physical ESP32-S3 verification pending.

## 0.31.0 — NPC & Quest System

- 32 static NPC actors, 128 editable branching dialogue nodes, 32 quest records, stable IDs and up to four conditions/actions per dialogue node (one condition/action per choice).
- Item/flag/quest conditions, accept/complete actions, atomic barter, single-use rewards and story flags. Dialogue pauses the simulation; successful transactions checkpoint at the NPC. Quest journal persists through rooms and rollback.
- Original Lantern Station, authoring forms, branching table, playable bench, Game Engine Pro controls T/1–4, local save/load, native NPC/dialogue/quest headers, VGA journal and serial controls. ASCII text for native VGA. Handbook 1.25. Host tests raw/RLE share exact checkpoint bytes; real ESP32-S3 validation pending.

## 0.30.0 — World & Scene Graph

- Optional directed graph with selectable start, up to 128 routes, return and same-room teleport, item cost, flag/gate conditions, explicit FINISH.
- Scene-local variables, gate, timer and once flags survive room transitions; retired actors and doors remain persistent, living actor motion resets. Graph-aware checkpoint codec extends 842 bytes to 2410 without changing non-graph projects.
- Visual graph and topology diagnostics, source/destination map picking, step bench, original Crystal Circuit demo, browser/portable checkpoint and native world_graph.h/PlatformGame.zip. Handbook 1.24; JS/C++ tick and save parity for raw/RLE. Physical ESP32-S3 verification pending.

## 0.29.0 — Game Inventory System

- Bounded item library, collectible bindings, stack capacity, weapon selection and bonus damage, explicit healing, consumable/nonconsumable key locks.
- Persistent door/lock state, retired pickups and defeated typed enemies, 16 world flags, item/flag event conditions and actions. Scene-entry and trigger checkpoints restore progress and position; transient actors/projectiles reset.
- Browser inventory editor and bench, full-game controls E/H/S/L, browser slot scoped to project signature, portable 842-byte save file with validation and checksum. Native inventory.h, codec and opt-in ESP32 Preferences/NVS save/load commands.
- Original two-scene relay, host JS/C++ parity for 249 ticks in each raw/RLE build, exact JS save-byte import/export, malformed save checks and host NVS shim compile, Handbook 1.23. Actual hardware/NVS verification remains open.

## 0.28.0 — Game Event System

- Ordered autonomous transitions per enemy type: proximity, ground/air, wall, contact, hit, low HP, elapsed state age; fall back to authored input transitions.
- Ordered scene events, periodic timers, shared variables, goal gate, sound and dynamic tile/door collision overlays; occupied doors refuse closure.
- Editor, original event lab, deterministic tick bench, game_events.h and PlatformGame ZIP, raw/RLE native parity, Handbook 1.22. Scene-local state, fixed tables; no automatic semantic recovery or board validation.

## 0.27.0 — Game Entity System

- Reusable named enemy, coin, hazard and trigger archetypes, stable IDs, same-role scene bindings, transactional propagation of shared sprite/AI settings, independent HP and FSM state per instance.
- Per-type machine/action JSON authoring, copy existing ROM-derived FSM, reusable compiled tables, hit and death phases. Player HP per life, configurable contact and pulse damage, timed invulnerability and rewards.
- Original Game Entity Lab, native entity_types.h / multi-FSM game_actions.h, raw/compressed C++11 parity over 592 ticks; mixed legacy/type spawn and entity-only builds, browser-script and UI regression, Handbook 1.21.
- Authored enemy FSM only; fixed actor/projectile pools, no arbitrary ROM semantic conversion or physical ESP32-S3 validation.

## 0.26.0 — Game Action Engine

- Bind a shared authored FSM to independent native enemy instances; ordered enter/tick/exit/hit actions, grounded/airborne/near conditions; movement, animation overrides, sound, disable, hostile shots, preallocated dormant-slot spawn.
- Eight bounded hostile shots, swept tile/player collision, damage and scene reset; profile and state reference validation, object deletion remapping, editor with 1/30-tick preview.
- Original Game Action Lab, raw/compressed C++11 export with game_actions.h and state_machine.h, 588 exact host JS/C++ tick comparisons, editor regression and Handbook 1.20. Authored geometry and action mapping; no arbitrary object allocation or hardware verification.

## 0.23.0 — Native Object Engine

- Optional authored object profiles with five AI modes, camera + margin activation, suspended local timers, swept tile movement/gravity, guard return and hopper, idle/move/air animation ranges.
- New desktop IDE editor and deterministic 60 Hz test bench: select scene/object, copy and paste profiles, inspect actor state, preview step inputs and export `object_behaviors.h` or PlatformGame.zip.
- Existing visual rules can select modes 3/4 for profiled enemies; invalid profile removals are rejected. Compressed and raw game exports share the same native behavior logic; old exports unchanged without profiles.
- Original lab: 10 authored objects, 6 profiles, 102 logical bytes; 684 state comparisons in host C++ and JS, UI and persistence tests, Handbook 1.17. Camera activation uses fixed 64 actor slots, not a dynamic allocation system. No arbitrary 6502 routine-to-class translation or physical board verification.

## 0.22.0 — Native Runtime Loader

- Optional raw/RLE per-level map and collision streams, Auto codec selection, exact-output library bindings, reusable active map/collision/object buffers, validated record loading and clean failure handling.
- Runtime Loader IDE tab, persistent selections, stale binding diagnostics, example, ZIP/C++/memory JSON exports, backwards-compatible raw export.
- Original two-level lab: 2548 → 89 bytes (88 Auto); active map/collision buffers 1408 bytes. 621 native/JS states and 120 states with recovered kernels, malformed codec and UI tests. Handbook 1.16.
- Estimates exclude compiled metadata and code; no actual device link, timing or PSRAM verification. Custom C++ requires standard raw export.

## 0.13.0 — Visual Game Logic
- Add a visual event/condition/action editor with ordered rules, 8 variables, one-shot behavior, conditional exit lock, object activation, patrol/idle/chase, score/life bonuses and sounds.
- Abstract F-key pulses with bounded lifetime, wall collision, enemy hit events and configurable hit actions; original Relay Rules example and runtime inspection.
- Generate native C++ RuleDef arrays; validate references and reindex rules on object deletion. Preserve old projects and explicitly reject mixed custom C++/visual-rule export.
- Compare 665 full JS/C++ states with a 30-rule test fixture; host VGA API shim, ZIP integrity, UI tests and Handbook 1.7. No physical board test.

## 0.12.0 — Game Engine Pro
- Add a platform game authoring tab, configurable 60 Hz integer physics, collision, camera, animation, lives, score, patrol enemies, hazards, one-shot tokens/triggers and gated exits.
- Original playable two-level Skyline Relay demo, object editing, preview/pause/tick, event log and project persistence.
- Export independent PlatformGame Arduino C++ ZIP with unchanged Indexed8 VGA resource headers and optional disabled-by-default GPIO audio/input.
- Compare 621 browser/native state ticks, all seven event flags, host VGA API shim build and archive integrity; expand Handbook chapter 12. No hardware test or automatic semantic ROM translation.

## 0.11.0 — Native Game Builder
- Configure spawn/exit, player sprite and goal sound across editable levels; check collision reachability and report known buffer sizes.
- Original two-level Beacon Trail grid-game demo and native-rule preview with keyboard, collision, level changes, camera scrolling and goal sound.
- Edit and persist C++ rules. Export a full ROM-free Arduino project ZIP with separate VGA_esp32s3 adapter, platform configuration, native logic and existing resource headers. Serial input works without selecting GPIO; optional buttons/buzzer are disabled by default.
- Host C++11 build against VGA API shims, full two-level JS/C++ state comparison, ZIP CRC and UI tests. No general automatic semantic ROM translation or hardware validation claimed.
- Handbook chapter 12 expanded with native builder exercise.


## VGA Link 1.0

- Общий формат обмена, локальная передача между студиями и совместимая проекция ресурсов.
- Сохранение исходников, безопасное обновление графики и импорт VGA .h.

## Консолидация

- Полный файловый снимок оригиналов в архивных ветках трёх студий.
- Классические инструменты управления звуком, логикой и захватом NES распределены по профильным проектам.
