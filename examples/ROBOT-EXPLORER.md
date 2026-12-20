# Робот-исследователь (Robot Explorer)
 
Оригинальная учебная игра E02, без NES ROM. Два мира Green Valley (24×15) и Crystal Base (28×15), 16×16 тайлы, 5 спрайтов 12×14 (кадры 0–1 робот, 2 кристалл, 3 сторож, 4 опасность), 5 тайлов (0 небо, 1 грунт, 2 платформа, 3 фон базы, 4 грунт базы), 4 звуковые последовательности. Цель: собрать кристалл в каждом мире и дойти до выхода. 
 
- [Играть и редактировать](https://pavelsunstar.github.io/VGA-Game-Constructor/) → Game Engine Pro → «Робот-исследователь»; офлайн открыть скачанный .nesvga.json обычным импортом.
- [Графический пакет Paint](https://pavelsunstar.github.io/VGA-Paint-Stidio/examples/robot-explorer-graphics.vgalink.json) — импорт VGA Link; сохраните .vgaproject, чтобы работать с графикой отдельно.
- [Урок](https://pavelsunstar.github.io/VGA-NES-Studio/book.html#robot-explorer) — от пикселя до физики и C++.
- [Задача E02](https://github.com/PavelSunStar/VGA-Game-Constructor/issues/1).
 
Управление: Enter в меню, A/D или стрелки, W/Space прыжок, P пауза. При передаче изменённых ресурсов в Game используйте обновление графики без логики, сохраняя количество/размер/порядок кадров; более крупные изменения требуют ручного переназначения. Исходное отсутствие проекта Paint в пакете не мешает импорту: сохраняемый пользователем .vgaproject будет полноценным документом Paint.
 
Звук — короткие события и финальная мелодия, не фоновый аудиодвижок. C++-экспорт использует текущий native platformer/runtime. Аппаратную проверку и профиль ESP32-S3 фиксируем в E03.

## E03 / E14: физика и компиляция

[Лаборатория прыжка и скетч Arduino](https://pavelsunstar.github.io/VGA-NES-Studio/book.html#robot-jump-lab) — 33 сочетания параметров сравниваются с реальным игровым движком. [Сборка ESP32-S3 и аппаратный чек-лист](../docs/ROBOT-ESP32-BUILD.md). Физическое испытание пока не проведено.

## E07 / E14: комната коллизий

[Учебная комната](robot-collision-room.nesvga.json) — независимый редактируемый проект с оригинальными ресурсами, ступенькой, платформой, кристаллом и выходом. [Лаборатория книги](https://pavelsunstar.github.io/VGA-NES-Studio/book.html#robot-collision-lab) показывает покадровую физику; [Paint-пакет](https://github.com/PavelSunStar/VGA-Paint-Stidio/blob/main/examples/robot-collision-room.vgalink.json) позволяет редактировать графику. Для сборки: `node tools/export-robot.cjs room-build --collision-room`. Два основных мира остаются неизменными.

## E06/E12/E14: анимация состояний

[Анимированный проект](robot-explorer-animation.nesvga.json) — два исходных мира, десять спрайтов, пять состояний героя. В Game Engine Pro кнопка «Робот · анимация», затем «Анимация состояний игрока»: назначаем первый кадр и число последовательных кадров, длительность кадра задаётся обычным параметром. Приоритет урона не меняет физику, жизни или неуязвимость. [Лаборатория](https://pavelsunstar.github.io/VGA-NES-Studio/book.html#robot-animation-lab), [Paint VGA Link](https://github.com/PavelSunStar/VGA-Paint-Stidio/blob/main/examples/robot-explorer-animation.vgalink.json). Сборка `node tools/export-robot.cjs animation-build --animation`. Стандартный C++ шаблон обязателен для опциональной анимации; старые проекты без поля playerAnimation сохраняют прежнее поведение.
