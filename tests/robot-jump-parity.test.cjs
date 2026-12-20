'use strict';
// Compare the book model with the real game at the first spawn point.
const assert = require('node:assert/strict');
const E = require('../src/platformer-core.js');
const project = require('../examples/robot-explorer.nesvga.json');
const Lab = require('../../VGA-NES-Studio/src/robot-jump-lab.js');

let cases = 0;
for (let jump = 4; jump <= 14; jump++) {
    for (let gravity = 1; gravity <= 3; gravity++) {
        const p = structuredClone(project);
        p.platformer.jump = jump;
        p.platformer.gravity = gravity;
        const game = E.start(p);
        const floor = game.y;
        let model = Lab.start();
        do {
            const pressed = model.tick === 0;
            model = Lab.step(model, pressed, jump, gravity);
            E.step(p, game, { jump: pressed });
            assert.deepEqual([game.tick, game.y - floor, game.vy, game.grounded],
                [model.tick, model.y, model.velocityY, model.grounded],
                'jump=' + jump + ', gravity=' + gravity + ', tick=' + model.tick);
            assert.equal(game.lives, 3);
            assert.ok(model.tick < 100);
            cases++;
        } while (!model.grounded);
    }
}
console.log('PASS: 33 jump/gravity combinations, ' + cases + ' book/game state comparisons');
