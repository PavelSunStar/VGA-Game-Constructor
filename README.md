# VGA Game Constructor

Standalone browser IDE for creating original 2D VGA games on ESP32-S3. Migrated from NES_VGA_Studio 0.33.0. No emulator or NES ROM required.

[Open online](https://pavelsunstar.github.io/VGA-Game-Constructor/) · [NES analysis and textbook](https://github.com/PavelSunStar/VGA-NES-Studio)

- Indexed8 sprite/tile, palette, tilemap and collision editors; melody/MIDI and C++ header export.
- Native Game Builder, Game Engine Pro, visual logic, FSM, objects, actions, entities, events, inventory, scene graph, NPC quests, cutscenes, GUI/HUD and bitmap fonts.
- Runtime map loader, raw/RLE, editable Arduino ESP32-S3 C++ ZIP export for VGA_esp32s3.

## Import
Open a .nesvga.json saved by either studio. The constructor keeps authored assets, native logic and kernels and strips embedded ROM and ROM-analysis metadata. The old schema name remains for compatibility. No ROM processing runs here. Native FSM JSON editor uses the shared machine schema.

## Formats and guides
- [asset-format.md](docs/asset-format.md)
- [cutscene-animation-v032.md](docs/cutscene-animation-v032.md)
- [engine-v012.md](docs/engine-v012.md)
- [game-actions-v026.md](docs/game-actions-v026.md)
- [game-entities-v027.md](docs/game-entities-v027.md)
- [game-events-v028.md](docs/game-events-v028.md)
- [game-inventory-v029.md](docs/game-inventory-v029.md)
- [gui-hud-v033.md](docs/gui-hud-v033.md)
- [native-v011.md](docs/native-v011.md)
- [npc-quest-system-v031.md](docs/npc-quest-system-v031.md)
- [object-engine-v023.md](docs/object-engine-v023.md)
- [runtime-loader-v022.md](docs/runtime-loader-v022.md)
- [visual-v013.md](docs/visual-v013.md)
- [world-scene-graph-v030.md](docs/world-scene-graph-v030.md)

MIT. Original demos; hardware validation pending.

## VGA Link 1.0

Единая экосистема Paint / Game / NES: файл `.vgalink.json`, локальная передача и обмен ресурсами. [Руководство](docs/VGA-LINK.md).

## Единая экосистема
[Состав трёх студий и архивы оригиналов](docs/CONSOLIDATION.md).

[Классические SFX, MIDI и Logic Studio](docs/legacy-tools.md).

## Единая стратегия и roadmap

[Общая концепция, этапы E00–E15 и критерии готовности](docs/ECOSYSTEM-ROADMAP.md) · [Интерактивный учебник](https://pavelsunstar.github.io/VGA-NES-Studio/book.html) · [VGA Link](docs/VGA-LINK.md).

Цель: создавать оригинальные самостоятельные игры для ESP32-S3 с нуля или на основе разрешённого исследования, свободно редактировать миры, графику, персонажей, механику, музыку и звуки. Исходный ROM и эмулятор не нужны конечной игре.

## Учебный проект: Робот-исследователь

[Открыть редактор](https://pavelsunstar.github.io/VGA-Game-Constructor/) → Game Engine Pro → «Робот-исследователь» · [Проект JSON](examples/robot-explorer.nesvga.json) · [Руководство](examples/ROBOT-EXPLORER.md).

## Читаемый C++

Встроенные шаблоны Native Game Builder и Game Engine Pro отображаются и экспортируются с отступами 4 пробела, отдельными инструкциями и блоками. Форматирование применяется после всех подстановок, в том числе к игровому движку, скетчу и конфигурации. Числовые ресурсы (тайлы, спрайты, карты) остаются компактными массивами. Введённый пользователем C++ сохраняется буквально; «Вернуть шаблон» возвращает стандартный читаемый вариант. Проверки CI включают неизменность токенов, форматирование, компиляцию на ПК и сравнение поведения JS/C++.

## Редактор кода

Редакторы C++ и JSON, предпросмотр C++: общая тёмная подсветка синтаксиса, номера строк, моноширинный шрифт и синхронная прокрутка. Исходный текст остаётся в обычном textarea/pre; подсветка не изменяет сохраняемый код. Для очень больших исходников подсветка отключается, чтобы не перегружать браузер. Общий модуль `code-editor.js` / `code-editor.css` не требует сети и зависимостей.

## Единый стандарт разработки и обучения

[Читаемый код, интерактивные уроки и проверка готовности](docs/DEVELOPMENT-STANDARD.md) — обязательные правила всех трёх проектов.
