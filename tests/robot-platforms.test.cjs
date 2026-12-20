'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),L=require('../vga-link.js');
const p=require('../examples/robot-platform-room.nesvga.json');
assert.ok(E.diagnose(p).ok);
assert.deepEqual(S.load(S.serialize(p)).p,p);
assert.deepEqual(L.read(L.bundle('game',p,{game:p})).native,p);
const edit=structuredClone(p);edit.tiles[5].p[0]=6;
assert.deepEqual(L.mergeGraphics(p,edit,true).platformer,p.platformer);
const invalid=structuredClone(p);invalid.platformer.levels[0].platforms[0].toY=160;
assert.throws(()=>S.validate(invalid));
const blocked=structuredClone(p);blocked.platformer.levels[0].platforms[0].toX=128;
assert.equal(E.diagnose(blocked).ok,false);
assert.throws(()=>X.files(blocked));

let s=E.start(p);
const actions=[],states=[];
function move(input={}){
    actions.push((input.left?1:0)|(input.right?2:0)|(input.jump?4:0));
    const e=E.step(p,s,input);
    states.push([s.x,s.y,s.vy,s.lives,s.score,+s.grounded,+s.won,+s.over,s.tick,s.vars[0],
        e.flags,e.sound,...s.platforms.flatMap(a=>[a.x,a.y,a.dir,+a.active])].join(','));
}
function reset(){actions.push(8);s=E.start(p);}
function place(x,y){actions.push(9,x,y);s.x=x;s.y=y;s.vy=0;}
assert.equal(s.grounded,true);
for(let i=0;i<40;i++)move();
assert.equal(s.x,98);assert.equal(s.y,194);assert.equal(s.platforms[0].dir,-1);
assert.equal(s.platforms[1].y,192);
for(let i=0;i<100&&!s.won;i++)move({right:true,jump:s.grounded&&s.x>=100&&s.x<128});
assert.equal(s.won,true);assert.equal(s.lives,4);assert.equal(s.vars[0],1);
// Independent physical cases: stand on an activated lift, then jump upward through its surface.
reset();place(162,194);move();assert.equal(s.vars[0],1);
place(194,178);move();assert.equal(s.y,176);assert.equal(s.platforms[1].y,190);
for(let i=0;i<31;i++)move();assert.equal(s.platforms[1].y,128);assert.equal(s.y,114);
move({jump:true});assert.ok(s.y<114);assert.equal(s.grounded,false);
// Blink: disappears beneath the rider and returns after the exact off interval.
reset();place(274,162);
for(let i=0;i<60;i++)move();
assert.equal(s.platforms[2].active,true);assert.equal(s.y,162);
move();assert.equal(s.platforms[2].active,false);assert.equal(s.y,163);
for(let i=0;i<45;i++)move();assert.equal(s.platforms[2].active,true);
// Upward jump from underneath, then land on top.
reset();place(274,194);move({jump:true});
for(let i=0;i<35;i++)move();
assert.equal(s.y,162);assert.equal(s.grounded,true);
// Loss resets the position and direction of all platforms.
reset();place(0,240);move();assert.equal(s.lives,2);assert.equal(s.platforms[0].x,16);
const f=X.files(p);
assert.ok(f['PlatformGame/moving_platforms.h']);
assert.equal(JSON.parse(f['PlatformGame/project.nesvga.json']).romBase64,null);
const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'platformer-'));
try{
 for(const [name,content] of Object.entries(f)){const dest=path.join(temp,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,content);}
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
 const test=path.join(temp,'test.cpp');fs.writeFileSync(test,`#include <Arduino.h>
#include <iostream>
#include "game_engine.h"
#include "moving_platforms.h"
SerialType Serial;
void setup();void loop();
int main(){
    setup();loop();using namespace Relay;
    State s;reset(s);
    const int commands[]={${actions.join(',')}};
    for(unsigned i=0;i<sizeof(commands)/sizeof(commands[0]);++i){
        const int cmd=commands[i];
        if(cmd==8){reset(s);continue;}
        if(cmd==9){s.x=commands[++i];s.y=commands[++i];s.vy=0;continue;}
        auto e=step(s,{bool(cmd&1),bool(cmd&2),bool(cmd&4)});
        std::cout<<s.x<<','<<s.y<<','<<s.vy<<','<<int(s.lives)<<','<<s.score<<','<<s.grounded<<','<<s.won<<','<<s.over<<','<<s.tick<<','<<s.vars[0]<<','<<int(e.flags)<<','<<int(e.sound);
        for(unsigned j=0;j<platformCounts[s.level];++j){
            const auto& a=s.platforms[j];
            std::cout<<','<<a.x<<','<<a.y<<','<<int(a.dir)<<','<<a.active;
        }
        std::cout<<std::endl;
    }
}
`);
 const exe=path.join(temp,'test');
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),test,'-o',exe],{stdio:'pipe'});
 assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 console.log('PASS '+states.length+' JS/C++ platform states: ride, lift switch, blink, jump, bonus life, reset, full VGA sketch');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
