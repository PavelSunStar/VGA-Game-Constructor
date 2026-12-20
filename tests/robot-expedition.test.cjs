'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),L=require('../vga-link.js');
const p=require('../examples/robot-expedition.nesvga.json'),I=E.inventory;
S.validate(p);assert.ok(E.diagnose(p).ok);assert.equal(I.size(p),890);
assert.equal(I.size(require('../examples/robot-event-room.nesvga.json')),842);
assert.deepEqual(S.load(S.serialize(p)).p,p);
const graphics=structuredClone(p);graphics.sprites[14].p[16]=6;
const merged=L.mergeGraphics(p,graphics,true);
for(const k of ['platformer','entitySystem','eventSystem','inventory','tracks'])assert.deepEqual(merged[k],p[k]);
const blocked=structuredClone(p);
blocked.platformer.levels[0].platforms[1]={...blocked.platformer.levels[0].platforms[1],x:176,y:192,toX:176,toY:192};
assert.ok(E.diagnose(blocked).issues.some(x=>x.includes('двери')));
let s=E.start(p),savedBytes;
const commands=[],states=[],bossStates=new Set(),bossShots=[];
function record(e={}){
    states.push([s.level,s.x,s.y,s.vy,s.tick,s.sceneTick,s.score,s.remaining,s.invulnerability,
        +s.grounded,+s.won,+s.over,s.hp,s.lives,s.saved.level,s.saved.x,s.saved.y,+s.gate,s.vars[0],
        ...s.progress.qty.slice(0,2),...s.eventDoors.map(Number),...s.platforms.flatMap(a=>[a.x,a.y,a.dir,+a.active]),
        ...s.objects.flatMap(a=>[a.x,a.y,+a.alive,a.hp,a.action?.fsm.value??-1]),
        e.flags??0,e.sound??-1,e.itemsGranted??0,e.unlocks??0,e.checkpointObject??-1,e.damageTaken??0,e.enemyDamage??0,e.entityDeaths??0,e.enemyShots??0].join(','));
}
function move(input={}){
    commands.push((input.left?1:0)|(input.right?2:0)|(input.jump?4:0)|(input.fire?8:0));
    const e=E.step(p,s,input);record(e);
    if(s.level===1){bossStates.add(s.objects[0].action.fsm.value);if(e.enemyShots)bossShots.push(e.enemyShots);}
    return e;
}
function until(predicate,input={},max=500){for(let i=0;i<max&&!predicate();i++)move(typeof input==='function'?input(i):input);assert.ok(predicate(),'unreached game milestone');}
function save(){commands.push(32);savedBytes=I.encode(p,s);record();states.push(Buffer.from(savedBytes).toString('hex'));}
function load(){commands.push(64);E.loadProgress(p,s,savedBytes);record();}
function condition(){
    const a=s.platforms[0];
    const input={right:true};
    if(s.x>=242&&s.x<336&&s.grounded){
        if(s.x<256){if(a.x<=270)input.jump=true;else input.right=false;}
        else if(s.x+12>=a.x+32-4&&a.x<300)input.right=false;
        else if(a.x>=300)input.jump=true;
    }
    if(s.x>=360&&s.x<382&&s.grounded)input.jump=true;
    return input;
}
// Collect key, switch and repair; the switch both opens a door and starts the ferry and lift.
until(()=>s.saved.x===15,{right:true});
assert.equal(s.vars[0],1);assert.deepEqual(s.eventDoors,[true,true,false]);
assert.notEqual(s.saved.platforms[0].x,256);assert.equal(s.saved.platforms.length,2);
save();const snapshot=structuredClone(s.saved.platforms);
assert.equal(savedBytes.length,890);
assert.deepEqual(I.decode(p,savedBytes).platforms,snapshot);
// Reject a forged platform outside the authored route even with a recomputed checksum.
const corrupt=Uint8Array.from(savedBytes);const view=new DataView(corrupt.buffer);
view.setInt16(838,999,true);view.setUint32(corrupt.length-4,I.hash(corrupt,corrupt.length-4),true);
assert.throws(()=>I.decode(p,corrupt));
for(let i=0;i<12;i++)move();
assert.notDeepEqual(s.platforms,snapshot);load();assert.deepEqual(s.platforms,snapshot);
assert.equal(s.x,242);assert.equal(s.sceneTick,s.saved.sceneTick);
// Fall into the gap with a test position; death must restore the exact checkpoint and platform phase.
commands.push(80);s.x=280;s.y=240;s.vy=0;move();
assert.equal(s.lives,2);assert.deepEqual(s.platforms,snapshot);
load();assert.equal(s.lives,3);
until(()=>s.level===1,condition);
assert.equal(s.platforms.length,1);assert.equal(s.saved.level,1);
move();assert.equal(s.gate,false);assert.equal(s.eventDoors[2],false);
// Get close enough to activate boss, without touching it. Wait for its charge/fire cycle.
until(()=>s.x>=148,{right:true});
until(()=>s.objects[0].action.fsm.value===2,{});
assert.ok(bossShots.length);
until(()=>s.objects[0].hp<=3,i=>({fire:i%10===0,jump:s.grounded&&s.hostileShots.some(b=>b.ttl&&b.x>s.x&&b.x-s.x<42)}));
until(()=>bossStates.has(3),()=>({jump:s.grounded&&s.hostileShots.some(b=>b.ttl&&b.x>s.x&&b.x-s.x<42)}));
until(()=>!s.objects[0].alive,i=>({fire:i%10===0,jump:s.grounded&&s.hostileShots.some(b=>b.ttl&&b.x>s.x&&b.x-s.x<42)}));
assert.equal(s.eventDoors[2],true);assert.equal(s.gate,true);
until(()=>s.won,{right:true});
assert.deepEqual([...bossStates].sort(),[0,1,2,3]);assert.equal(s.score,270);
const f=X.files(p);assert.equal(JSON.parse(f['PlatformGame/project.nesvga.json']).romBase64,null);
const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'robot-events-'));
try{
    for(const [name,content] of Object.entries(f)){
        const dest=path.join(temp,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,content);
    }
    const dir=path.join(temp,'PlatformGame'),inc=path.join(temp,'include');fs.mkdirSync(inc);
 fs.writeFileSync(path.join(inc,'Arduino.h'),`#pragma once
#include <stdint.h>
#include <stddef.h>
#define PROGMEM
#define INPUT_PULLUP 2
#define LOW 0
struct SerialType { void begin(int){} void println(const char*){} int available(){return 0;} int read(){return 0;} };
extern SerialType Serial;
inline void delay(unsigned){} inline uint32_t millis(){return 0;} inline uint32_t micros(){return 0;}
inline void pinMode(int,int){} inline int digitalRead(int){return 1;}
inline void tone(int,unsigned){} inline void noTone(int){}
`);
 fs.writeFileSync(path.join(inc,'VGA_esp32.h'),`#pragma once
#include <Arduino.h>
enum ScreenMode {Mode320x240}; enum ColorDepth {BPP_8=8};
class VGA_esp32 {public: bool init(ScreenMode,ColorDepth,bool,bool){return true;} void paletteLoad(uint8_t,uint16_t,const uint16_t*){} void cls(uint16_t){} void rect(int,int,int,int,uint16_t){} void fillRect(int,int,int,int,uint16_t){} void putPrintf(int,int,uint16_t,const char*,...){} void putString(int,int,const char*,uint16_t){} void swap(){} };
`);
 fs.writeFileSync(path.join(inc,'Sprite.h'),`#pragma once
#include <VGA_esp32.h>
#include <initializer_list>
class Sprite {public: Sprite(VGA_esp32&){} bool loadSprites(const uint8_t*,std::initializer_list<uint8_t> = {}){return true;} void prepareMask(uint16_t){} int Width(uint8_t){return 12;} int Height(uint8_t){return 12;} void putSprite(int,int,uint16_t,uint8_t){} };
`);
 fs.writeFileSync(path.join(inc,'TileMap.h'),`#pragma once
#include <Sprite.h>
class TileMap {public: TileMap(VGA_esp32&,Sprite&){} bool begin(uint8_t*,int,int){return true;} void setWrap(bool,bool){} void setCamera(int32_t,int32_t){} void draw(int=0,int=0,bool=false,uint16_t=0){} };
`);
    const test=path.join(temp,'test.cpp');
    fs.writeFileSync(test,`#include <Arduino.h>
#include <iostream>
#include <iomanip>
#include "game_engine.h"
#include "game_config.h"
#include "inventory.h"
#include "moving_platforms.h"
SerialType Serial;
void setup();void loop();
using namespace Relay;
static void record(const State& s,const Events& e){
    std::cout<<int(s.level)<<','<<s.x<<','<<s.y<<','<<s.vy<<','<<s.tick<<','<<s.sceneTick<<','<<s.score<<','<<int(s.remaining)<<','<<int(s.invulnerability)
        <<','<<s.grounded<<','<<s.won<<','<<s.over<<','<<int(s.hp)<<','<<int(s.lives)<<','<<int(s.saved.level)<<','<<int(s.saved.x)<<','<<int(s.saved.y)<<','<<s.gate<<','<<s.vars[0]
        <<','<<int(s.progress.qty[0])<<','<<int(s.progress.qty[1])<<','<<s.eventDoors[0]<<','<<s.eventDoors[1]<<','<<s.eventDoors[2];
    for(unsigned i=0;i<platformCounts[s.level];++i){
        const auto& a=s.platforms[i];std::cout<<','<<a.x<<','<<a.y<<','<<int(a.dir)<<','<<a.active;
    }
    for(unsigned i=0;i<scenes[s.level].count;++i){
        const auto& a=s.objects[i];std::cout<<','<<a.x<<','<<a.y<<','<<a.alive<<','<<int(a.hp)<<','<<(s.level==1?int(a.action.fsm.value):-1);
    }
    std::cout<<','<<int(e.flags)<<','<<int(e.sound)<<','<<e.itemsGranted<<','<<int(e.unlocks)<<','<<int(e.checkpointObject)<<','<<e.damageTaken<<','<<e.enemyDamage<<','<<e.entityDeaths<<','<<int(e.enemyShots)<<'\n';
}
int main(){
    setup();loop();State s;reset(s);uint8_t bytes[SAVE_BYTES]={};
    const int commands[]={${commands.join(',')}};
    for(int cmd:commands){
        Events e={};e.sound=-1;e.checkpointObject=-1;
        switch(cmd){
            case 32:if(!encodeProgress(s,bytes,sizeof(bytes)))return 3;break;
            case 64:if(!decodeProgress(s,bytes,sizeof(bytes)))return 4;break;
            case 80:s.x=280;s.y=240;s.vy=0;continue;
            default:e=step(s,{bool(cmd&1),bool(cmd&2),bool(cmd&4),bool(cmd&8)});break;
        }
        record(s,e);
        if(cmd==32){
            for(auto b:bytes)std::cout<<std::hex<<std::setw(2)<<std::setfill('0')<<unsigned(b);
            std::cout<<std::dec<<'\n';
        }
    }
}
`.replaceAll("'\n'","'\\n'"));
    const exe=path.join(temp,'test');
    cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),test,'-o',exe],{stdio:'pipe'});
    const actual=cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n');
    const diff=actual.findIndex((a,i)=>a!==states[i]);
    if(diff>=0)console.error('First mismatch',diff,'native:',actual[diff],'JS:',states[diff]);
    assert.deepEqual(actual,states);
    console.log('PASS '+states.length+' campaign JS/C++ states, '+savedBytes.length+' exact save bytes, two worlds, boss phases, death, restore, victory');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
