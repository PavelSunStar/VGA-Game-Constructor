'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js');
const L=require('../vga-link.js'),p=require('../examples/robot-guard-room.nesvga.json'),c=E.config(p),d=E.diagnose(p),O=E.objectEngine;
assert.ok(d.ok,d.issues.join('; '));assert.equal(p.romBase64,null);
assert.equal(p.sprites.length,12);assert.equal(c.levels[0].objects[1].behavior.ai,'guard');
assert.deepEqual(S.load(S.serialize(p)).p.platformer,c);
let s=E.start(p);
const actions=[],states=[],frames=new Set();
function move(input){
    actions.push((input.left?1:0)|(input.right?2:0)|(input.jump?4:0));
    const e=E.step(p,s,input),cam=E.camera(p,s),q=E.level(p,s.level);
    frames.add(O.frame(q.objects[1],s.objects[1],s,c.animTicks));
    states.push([s.level,s.x,s.y,s.vy,s.lives,s.score,s.checkpoint,s.remaining,+s.grounded,+s.moving,+s.won,+s.over,s.tick,e.flags,e.sound,cam.x,cam.y,E.playerFrame(p,s),...s.objects.flatMap((a,i)=>[a.x,a.y,+a.alive,a.dir,+a.grounded,+a.moving,a.vy,a.age,a.pose,a.poseTick,O.frame(q.objects[i],a,s,c.animTicks)])].join(','));
}
for(let t=0;t<200&&!s.won&&!s.over;t++){
    let jump=false;
    if(s.grounded&&s.x<218){
        const l=p.levels[0],a=s.objects[1];
        for(let dx=12;dx<=27;dx+=3)if((s.remaining===0&&E.solid(l,s.x+dx,s.y))||!E.solid(l,s.x+dx,s.y+1))jump=true;
        if(a.x-s.x>0&&a.x-s.x<35)jump=true;
    }
    move({right:s.x<226,jump});
}
assert.equal(s.won,true);assert.equal(s.lives,3);assert.equal(s.score,10);assert.equal(s.tick,74);
actions.push(8);s=E.start(p);
for(let t=0;t<200;t++)move({});
for(let t=0;t<15;t++)move({right:true,jump:t===4});
for(let t=0;t<150&&!s.over;t++)move({right:true});
assert.ok(frames.has(10)&&frames.has(11));
const f=X.files(p),zip=X.zip(p);assert.equal(Object.keys(f).length,16);assert.ok(!Object.keys(f).some(x=>x.endsWith('.nes')));assert.equal(JSON.parse(f['PlatformGame/project.nesvga.json']).romBase64,null);
const bundled=L.read(L.bundle('game',p,{game:p}));assert.deepEqual(bundled.native,p);
const revised=structuredClone(p);revised.sprites[0].p[0]=3;const merged=L.mergeGraphics(p,revised,true);
assert.equal(merged.sprites[0].p[0],3);assert.deepEqual(merged.platformer,p.platformer);assert.deepEqual(merged.tracks,p.tracks);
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
#include "game_config.h"
SerialType Serial;
void setup(); void loop();
int main(){
 setup();loop();using namespace Relay;
 State s;reset(s);
 const int commands[]={${actions.join(',')}};
 for(int cmd:commands){
  if(cmd==8){reset(s);continue;}
  auto e=step(s,{bool(cmd&1),bool(cmd&2),bool(cmd&4)});auto cam=camera(s);
  std::cout<<int(s.level)<<','<<s.x<<','<<s.y<<','<<s.vy<<','<<int(s.lives)<<','<<s.score<<','<<s.checkpoint<<','<<int(s.remaining)<<','<<s.grounded<<','<<s.moving<<','<<s.won<<','<<s.over<<','<<s.tick<<','<<int(e.flags)<<','<<int(e.sound)<<','<<cam.x<<','<<cam.y<<','<<int(playerFrame(s));
  const SceneDef& q=scenes[s.level];
  for(int i=0;i<q.count;i++){const Actor& a=s.objects[i];std::cout<<','<<a.x<<','<<a.y<<','<<a.alive<<','<<int(a.dir)<<','<<a.grounded<<','<<a.moving<<','<<a.vy<<','<<a.age<<','<<int(a.pose)<<','<<a.poseTick<<','<<int(objectFrame(s,q,i));}
  std::cout<<std::endl;
 }
}
`);
 const exe=path.join(temp,'platformer-test');cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),test,'-o',exe],{stdio:'pipe'});
 assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 fs.writeFileSync(path.join(temp,'PlatformGame.zip'),zip);
 cp.execFileSync('python',['-c','import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert len(z.namelist())==16',path.join(temp,'PlatformGame.zip')]);
 console.log('PASS: guard room, '+states.length+' JS/C++ state comparisons, win, actual guard animation, VGA API shim, valid ZIP, no ROM');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
