'use strict';
const assert=require('node:assert/strict'),cp=require('node:child_process'),path=require('node:path');
const L=require('../../VGA-NES-Studio/src/robot-events-lab.js');
const p=require('../examples/robot-event-room.nesvga.json');
const bundle=require('../../VGA-Paint-Stidio/examples/robot-event-room.vgalink.json');
assert.deepEqual(bundle.documents.game,p);
const output=cp.execFileSync(process.execPath,[path.join(__dirname,'robot-events.test.cjs')],{
    env:{...process.env,ROBOT_EVENT_MILESTONES:'1'},encoding:'utf8'
});
const milestones=JSON.parse(output.trim().split('\n').at(-1));
let state=L.fresh(),disk;
for(const {name,value} of milestones){
    // Explicit load uses the earlier portable save, unlike losing a life.
    if(name==='load')state=structuredClone(disk);
    else assert.equal(L.act(state,name),true,name);
    if(name==='checkpoint')disk=structuredClone(state);
    const actual=[state.key,state.repair,+state.door,+state.switchOn,+state.keyTaken,+state.repairTaken,
        +state.checkpoint,state.hp,state.lives,+state.won,+state.over];
    assert.deepEqual(actual,value,name);
}
console.log('PASS '+milestones.length+' book/actual game milestones; exact Paint game document');
