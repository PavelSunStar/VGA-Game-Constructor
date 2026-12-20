'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),L=require('../vga-link.js');
const p=require('../examples/robot-campaign.nesvga.json'),I=E.inventory;
S.validate(p);assert.ok(E.diagnose(p).ok);assert.equal(I.size(p),890);
assert.equal(I.size(require('../examples/robot-event-room.nesvga.json')),842);
assert.deepEqual(S.load(S.serialize(p)).p,p);
const graphics=structuredClone(p);graphics.sprites[14].p[16]=6;
const merged=L.mergeGraphics(p,graphics,true);
for(const k of ['platformer','entitySystem','eventSystem','inventory','tracks'])assert.deepEqual(merged[k],p[k]);
const blocked=structuredClone(p);
blocked.platformer.levels[2].platforms[1]={...blocked.platformer.levels[2].platforms[1],x:176,y:192,toX:176,toY:192};
assert.ok(E.diagnose(blocked).issues.some(x=>x.includes('двери')));
// The derived capacity is capped, and duplicate upgrades and full-health repairs are rejected.
const upgrade=E.start(p);
assert.equal(I.maxHealth(p,upgrade),3);
assert.ok(I.change(p,upgrade,3,1));
assert.equal(upgrade.hp,4);
assert.ok(!I.change(p,upgrade,3,1));
assert.ok(I.change(p,upgrade,1,1));
assert.ok(!I.useHeal(p,upgrade));
upgrade.hp=2;
assert.ok(I.useHeal(p,upgrade));
assert.equal(upgrade.hp,4);
assert.ok(I.change(p,upgrade,3,-1));
assert.equal(upgrade.hp,3);
let s=E.start(p),savedBytes;
const commands=[],states=[],visited=new Set();
function record(e={}){
    states.push([s.level,s.x,s.y,s.vy,s.tick,s.sceneTick,s.score,s.remaining,s.invulnerability,
        +s.grounded,+s.won,+s.over,s.hp,s.lives,s.saved.level,s.saved.x,s.saved.y,+s.gate,s.vars[0],
        ...s.progress.qty.slice(0,5),s.progress.equipped,I.maxHealth(p,s),I.damage(p,s),...s.eventDoors.map(Number),...(s.platforms||[]).flatMap(a=>[a.x,a.y,a.dir,+a.active]),
        ...s.objects.flatMap(a=>[a.x,a.y,+a.alive,a.hp,a.action?.fsm.value??-1]),
        e.flags??0,e.sound??-1,e.itemsGranted??0,e.unlocks??0,e.checkpointObject??-1,e.damageTaken??0,e.enemyDamage??0,e.entityDeaths??0,e.enemyShots??0].join(','));
}
function move(input){
    commands.push((input.left?1:0)|(input.right?2:0)|(input.jump?4:0)|(input.fire?8:0));
    record(E.step(p,s,input));visited.add(s.level);
}
let saved=false;
for(let t=0;t<2000&&!s.won&&!s.over;t++){
    const input={right:true,fire:t%10===0},q=E.level(p,s.level);
    if(s.level<2){
        input.jump=s.grounded&&q.objects.some((o,i)=>o.type==='hazard'&&s.objects[i].alive&&s.objects[i].x-s.x>0&&s.objects[i].x-s.x<35);
        if(s.level===1&&s.progress.qty[4]&&s.progress.equipped!==4){
            commands.push(16);assert.ok(I.cycleWeapon(p,s));record();
        }
    }else if(s.level===2){
        if(!saved&&s.saved.x===15){
            commands.push(32);savedBytes=I.encode(p,s);record();states.push(Buffer.from(savedBytes).toString('hex'));
            assert.equal(I.decode(p,savedBytes).progress.qty[3],1);
            commands.push(64);E.loadProgress(p,s,savedBytes);record();
            assert.equal(s.hp,4);assert.equal(I.damage(p,s),3);saved=true;
        }
        const a=s.platforms[0];
        if(s.x>=242&&s.x<336&&s.grounded){
            if(s.x<256){if(a.x<=270)input.jump=true;else input.right=false;}
            else if(s.x+12>=a.x+32-4&&a.x<300)input.right=false;
            else if(a.x>=300)input.jump=true;
        }
        if(s.x>=360&&s.x<382&&s.grounded)input.jump=true;
    }else if(s.objects[0].alive&&s.x>=148){
        input.right=false;input.jump=s.grounded&&s.hostileShots.some(b=>b.ttl&&b.x>s.x&&b.x-s.x<42);
    }
    move(input);
}
assert.ok(s.won);assert.deepEqual([...visited],[0,1,2,3]);assert.equal(s.lives,3);
assert.equal(s.score,405);assert.equal(I.maxHealth(p,s),4);assert.equal(I.damage(p,s),3);assert.ok(saved);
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
        <<','<<int(s.progress.qty[0])<<','<<int(s.progress.qty[1])<<','<<int(s.progress.qty[2])<<','<<int(s.progress.qty[3])<<','<<int(s.progress.qty[4])<<','<<int(s.progress.equipped)<<','<<inventoryMaxHealth(s)<<','<<inventoryDamage(s)<<','<<s.eventDoors[0]<<','<<s.eventDoors[1]<<','<<s.eventDoors[2];
    for(unsigned i=0;i<platformCounts[s.level];++i){
        const auto& a=s.platforms[i];std::cout<<','<<a.x<<','<<a.y<<','<<int(a.dir)<<','<<a.active;
    }
    for(unsigned i=0;i<scenes[s.level].count;++i){
        const auto& a=s.objects[i];std::cout<<','<<a.x<<','<<a.y<<','<<a.alive<<','<<int(a.hp)<<','<<((s.level==1&&i==1)||(s.level==3&&i==0)?int(a.action.fsm.value):-1);
    }
    std::cout<<','<<int(e.flags)<<','<<int(e.sound)<<','<<e.itemsGranted<<','<<int(e.unlocks)<<','<<int(e.checkpointObject)<<','<<e.damageTaken<<','<<e.enemyDamage<<','<<e.entityDeaths<<','<<int(e.enemyShots)<<'\n';
}
int main(){
    setup();loop();State s;reset(s);uint8_t bytes[SAVE_BYTES]={};
    const int commands[]={${commands.join(',')}};
    for(int cmd:commands){
        Events e={};e.sound=-1;e.checkpointObject=-1;
        switch(cmd){
            case 16:if(!cycleWeapon(s))return 5;break;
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
    console.log('PASS '+states.length+' campaign JS/C++ states, '+savedBytes.length+' exact save bytes, four worlds, weapon switch, capacity, checkpoint, victory');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
