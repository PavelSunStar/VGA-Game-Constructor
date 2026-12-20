'use strict';
const assert = require('node:assert/strict');
const E = require('../src/platformer-core.js');
const O = E.objectEngine;
const L = require('../../VGA-NES-Studio/src/robot-guard-lab.js');
const p = require('../examples/robot-guard-room.nesvga.json');
const bundle = require('../../VGA-Paint-Stidio/examples/robot-guard-room.vgalink.json');
assert.deepEqual(bundle.documents.game,p);
const map = p.levels[0];
let comparisons = 0;
for (const radius of [16,48,96,128]) {
    for (const speed of [1,2,3,4]) {
        const o = structuredClone(p.platformer.levels[0].objects[1]);
        o.behavior.radius = radius;
        o.speed = speed;
        const actual = O.init(o,map,E.solid);
        const lesson = L.start();
        for (const x of [20,150,244,20,64,114]) {
            for(let t=0;t<100;t++){
                O.advance(map,o,actual,{x,y:114},E.solid);
                L.step(lesson,x,radius,speed);
                assert.deepEqual([actual.x,actual.y,actual.dir,actual.pose,actual.poseTick,O.frame(o,actual,{tick:0},8)],
                    [lesson.x,114,lesson.dir,lesson.pose,lesson.poseTick,L.frame(lesson)]);
                comparisons++;
            }
        }
    }
}
console.log('PASS '+comparisons+' real object-engine / book states, exact Paint game document');
