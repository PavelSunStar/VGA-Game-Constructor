'use strict';
const assert = require('node:assert/strict');
const E = require('../src/platformer-core.js');
const X = require('../src/platformer-export.js');
const project = require('../examples/robot-collision-room.nesvga.json');
const L = require('../../VGA-NES-Studio/src/robot-collision-lab.js');

assert.equal(E.diagnose(project).ok, true);
assert.deepEqual(project.levels[0].col, L.ROOM.join('').split('').map(c => +(c === '#')));
assert.equal(project.romBase64, null);
assert.ok(X.files(project)['PlatformGame/game_engine.cpp']);
let comparisons = 0;
for (let speed = 1; speed <= 8; speed++) {
    const p = structuredClone(project);
    p.platformer.speed = speed;
    for (const x of [18, 130]) {
        const game = E.start(p);
        game.x = x;
        let model = { ...L.start(), x };
        for (let tick = 0; tick < 100; tick++) {
            const direction = tick < 24 ? 1 : tick < 55 ? 0 : -1;
            const jump = tick === 0 || tick === 25 || tick === 65;
            E.step(p, game, { right: direction === 1, left: direction === -1, jump });
            model = L.step(model, direction, jump, speed);
            assert.deepEqual([game.x, game.y, game.vy, game.grounded],
                [model.x, model.y, model.vy, model.grounded], 'speed=' + speed + ', tick=' + tick);
            assert.equal(L.solid(model.x, model.y), false);
            comparisons++;
            if (game.won) break;
        }
    }
}
const game = E.start(project);
for (let tick = 0; tick < 80 && !game.won; tick++) {
    E.step(project, game, { right: tick < 66, left: tick >= 66, jump: tick === 22 });
}
assert.equal(game.score, 10);
assert.equal(game.won, true);
assert.equal(game.lives, 3);
console.log('PASS: ' + comparisons + ' book/game collision states and playable crystal/exit room');
