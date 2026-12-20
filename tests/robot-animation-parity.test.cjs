'use strict';
const assert=require('node:assert/strict');
const p=require('../examples/robot-explorer-animation.nesvga.json');
const E=require('../src/platformer-core.js');
const L=require('../../VGA-NES-Studio/src/robot-animation-lab.js');
assert.deepEqual(p.platformer.playerAnimation,L.poses);
for(const f of L.frames)assert.deepEqual(p.sprites[f.id].p,f.p);
let count=0;
for(const grounded of [false,true])for(const moving of [false,true])for(const vy of [-5,0,5])for(const hurt of [false,true]){
 for(let tick=0;tick<24;tick++){
    const s={grounded,moving,vy,tick,hurtUntil:hurt?tick+1:0};
    assert.equal(E.playerPose(p,s),L.pose({grounded,moving,vy,hurt}));
    assert.equal(E.playerFrame(p,s),L.frame({grounded,moving,vy,hurt},tick));
    count++;
 }
}
console.log('PASS: '+count+' book/game pose and frame choices; exact source sprite pixels');
