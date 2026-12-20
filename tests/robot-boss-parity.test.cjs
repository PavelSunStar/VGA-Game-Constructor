'use strict';
const assert=require('node:assert/strict');
const E=require('../src/platformer-core.js'),L=require('../../VGA-NES-Studio/src/robot-boss-lab.js');
const p=require('../examples/robot-expedition.nesvga.json'),bundle=require('../../VGA-Paint-Stidio/examples/robot-expedition.vgalink.json');
assert.deepEqual(bundle.documents.game,p);
let n=0;
for(const pace of [10,23,50]){
 const s=E.start(p,1),b=L.fresh();
 for(let t=0;t<1000&&s.objects[0].alive;t++){
    // Isolate the same boss FSM from contact damage while exercising real projectiles.
    s.x=t<25?34:148;s.y=194;s.vy=0;s.invulnerability=120;
    const e=E.step(p,s,{fire:t>=85&&t%pace===0});
    const a=s.objects[0],near=Math.abs(s.x-a.x)<=160&&Math.abs(s.y-a.y)<=160;
    const shot=L.step(b,near,e.enemyDamage);
    assert.deepEqual([a.hp,a.action.fsm.value,a.action.fsm.age,+s.eventDoors[2],e.enemyShots],
        [b.hp,b.state,b.age,+b.open,+shot]);
    n++;
 }
 assert.equal(b.open,true);
}
console.log('PASS '+n+' book / actual boss FSM states, door and attack events; exact Paint document');
