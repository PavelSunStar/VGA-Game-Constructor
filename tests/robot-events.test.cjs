'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),L=require('../vga-link.js');
const p=require('../examples/robot-event-room.nesvga.json'),I=E.inventory;
S.validate(p);assert.ok(E.diagnose(p).ok);
assert.deepEqual(S.load(S.serialize(p)).p,p);
const f=X.files(p);
for(const name of ['entity_types.h','game_events.h','inventory.h','audio_scheduler.h'])assert.ok(f['PlatformGame/'+name]);
assert.equal(JSON.parse(f['PlatformGame/project.nesvga.json']).romBase64,null);
assert.deepEqual(L.read(L.bundle('game',p,{game:p})).native,p);
const edit=structuredClone(p);edit.sprites[10].p[0]=5;
const merged=L.mergeGraphics(p,edit,true);
for(const k of ['inventory','eventSystem','entitySystem','platformer','tracks'])assert.deepEqual(merged[k],p[k]);

let s=E.start(p),savedBytes;
const commands=[],states=[],milestones=[];
function projection(){
    return [s.progress.qty[0],s.progress.qty[1],+s.eventDoors[0],+s.eventDoors[1],
        +!s.objects[0].alive,+!s.objects[2].alive,+(s.saved.x===15),s.hp,s.lives,+s.won,+s.over];
}
function mark(name){milestones.push({name,value:projection()});}
function record(e={}){
    states.push([s.x,s.y,s.vy,s.tick,s.sceneTick,s.score,s.remaining,s.invulnerability,
        +s.grounded,+s.won,+s.over,s.hp,s.lives,s.saved.x,s.saved.y,
        ...s.progress.qty.slice(0,2),...s.eventDoors.map(Number),...s.objects.map(a=>+a.alive),
        e.flags??0,e.sound??-1,e.itemsGranted??0,e.itemsSpent??0,e.unlocks??0,e.checkpointObject??-1,e.damageTaken??0].join(','));
}
function move(input={}){
    commands.push((input.left?1:0)|(input.right?2:0)|(input.jump?4:0));
    const e=E.step(p,s,input);record(e);return e;
}
function until(predicate,input={},max=400){
    for(let i=0;i<max&&!predicate();i++)move(typeof input==='function'?input():input);
    assert.ok(predicate(),'unreached game milestone');
}
function reset(){commands.push(8);s=E.start(p);record();}
function heal(){commands.push(16);assert.ok(I.useHeal(p,s));record();}
function save(){commands.push(32);savedBytes=I.encode(p,s);record();states.push(Buffer.from(savedBytes).toString('hex'));}
function load(){commands.push(64);E.loadProgress(p,s,savedBytes);record();}

// Skip the key with a jump: the locked door must stop the player.
move({right:true,jump:true});
for(let i=0;i<50;i++)move({right:true});
assert.equal(s.progress.qty[0],0);assert.equal(s.eventDoors[0],false);assert.equal(s.x,84);
reset();mark('reset');
until(()=>s.progress.qty[0]===1,{right:true});mark('key');
until(()=>s.eventDoors[0],{right:true});mark('door');assert.equal(s.progress.qty[0],0);
until(()=>s.eventDoors[1],{right:true});mark('switch');assert.equal(s.remaining,0);
until(()=>s.progress.qty[1]===1,{right:true});mark('repair');
until(()=>s.saved.x===15,{right:true});mark('checkpoint');save();
until(()=>s.hp===2,{right:true});mark('damage');heal();mark('heal');
until(()=>s.hp===2,{});mark('damage');
until(()=>s.hp===1,{});mark('damage');
until(()=>s.lives===2,{});mark('damage');
assert.equal(s.x,242);assert.equal(s.hp,3);assert.equal(s.progress.qty[1],1);
assert.deepEqual(s.eventDoors,[true,true]);
load();assert.equal(s.lives,3);mark('load');
until(()=>s.won,()=>({right:true,jump:s.grounded&&s.x>265&&s.x<280}));mark('exit');
assert.equal(s.lives,3);assert.equal(s.score,20);
assert.throws(()=>I.decode(p,Uint8Array.from(savedBytes,(b,i)=>i===20?b^1:b)));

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
SerialType Serial;
void setup();void loop();
using namespace Relay;
static void record(const State& s,const Events& e){
    std::cout<<s.x<<','<<s.y<<','<<s.vy<<','<<s.tick<<','<<s.sceneTick<<','<<s.score<<','<<int(s.remaining)<<','<<int(s.invulnerability)
        <<','<<s.grounded<<','<<s.won<<','<<s.over<<','<<int(s.hp)<<','<<int(s.lives)<<','<<int(s.saved.x)<<','<<int(s.saved.y)
        <<','<<int(s.progress.qty[0])<<','<<int(s.progress.qty[1])<<','<<s.eventDoors[0]<<','<<s.eventDoors[1];
    for(unsigned i=0;i<scenes[s.level].count;++i)std::cout<<','<<s.objects[i].alive;
    std::cout<<','<<int(e.flags)<<','<<int(e.sound)<<','<<e.itemsGranted<<','<<e.itemsSpent<<','<<int(e.unlocks)<<','<<int(e.checkpointObject)<<','<<e.damageTaken<<'\\n';
}
int main(){
    setup();loop();State s;reset(s);uint8_t bytes[SAVE_BYTES]={};
    const int commands[]={${commands.join(',')}};
    for(int cmd:commands){
        Events e={};e.sound=-1;e.checkpointObject=-1;
        switch(cmd){
            case 8:reset(s);break;
            case 16:if(!useHeal(s))return 2;break;
            case 32:if(!encodeProgress(s,bytes,sizeof(bytes)))return 3;break;
            case 64:if(!decodeProgress(s,bytes,sizeof(bytes)))return 4;break;
            default:e=step(s,{bool(cmd&1),bool(cmd&2),bool(cmd&4)});break;
        }
        record(s,e);
        if(cmd==32){
            for(auto b:bytes)std::cout<<std::hex<<std::setw(2)<<std::setfill('0')<<unsigned(b);
            std::cout<<std::dec<<'\\n';
        }
    }
}
`);
    const exe=path.join(temp,'test');
    cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),test,'-o',exe],{stdio:'pipe'});
    assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
    console.log('PASS '+states.length+' JS/C++ states including '+savedBytes.length+' exact save bytes; locked door, switch, healing, death, restore, victory');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
if(process.env.ROBOT_EVENT_MILESTONES)console.log(JSON.stringify(milestones));
