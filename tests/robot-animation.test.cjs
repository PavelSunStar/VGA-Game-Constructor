'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js');
const L=require("../vga-link.js"),p=require("../examples/robot-explorer-animation.nesvga.json"),c=E.config(p),d=E.diagnose(p);
assert.ok(d.ok,d.issues.join('; '));assert.equal(d.objects,6);assert.equal(p.levels.length,2);assert.equal(p.sprites.length,10);assert.equal(p.romBase64,null);assert.equal(p.gui.screens.title.title,"ROBOT EXPLORER");
const G=E.gui,m=G.start(p);assert.equal(m.screen,"title");assert.deepEqual(G.command(p,m,"ok"),{start:0});assert.equal(m.screen,"game");
const saved=S.load(S.serialize(p));assert.deepEqual(saved.p.platformer,c);assert.equal(saved.bytes,null);
const bad=structuredClone(p);bad.platformer.levels[0].sx=127;assert.equal(E.diagnose(bad).ok,false);assert.throws(()=>X.files(bad));
const invalid=structuredClone(p);invalid.platformer.frames=9;assert.throws(()=>S.validate(invalid));
const map=S.level('Wall',4,4);map.col[2*4+2]=1;assert.equal(E.solid(map,20,34),false);assert.equal(E.solid(map,21,34),true);assert.equal(E.solid(map,0,64),false);assert.equal(E.solid(map,-1,0),true);
let s=E.start(p),flags=0;const actions=[],states=[],poses=new Set();
function move(input){
 actions.push((input.left?1:0)|(input.right?2:0)|(input.jump?4:0));const e=E.step(p,s,input);flags|=e.flags;poses.add(E.playerPose(p,s));
 const cam=E.camera(p,s),q=E.level(p,s.level);
 states.push([s.level,s.x,s.y,s.vy,s.lives,s.score,s.checkpoint,s.remaining,+s.grounded,+s.moving,+s.won,+s.over,s.tick,e.flags,e.sound,cam.x,cam.y,E.playerFrame(p,s),...s.objects.flatMap((a,i)=>[a.x,a.y,+a.alive,a.dir,E.frame(q.objects[i].sprite,q.objects[i].frames,s.tick,c.animTicks)])].join(','));
}
for(let t=0;t<1000&&!s.won&&!s.over;t++){
 let jump=false;
 if(s.grounded){const l=p.levels[s.level],q=E.level(p,s.level);
 for(let dx=12;dx<=27;dx+=3)if(!E.solid(l,s.x+dx,s.y+1)){jump=true;break;}
 for(let i=0;i<q.objects.length;i++){const o=q.objects[i],a=s.objects[i];if(a.alive&&['enemy','hazard'].includes(o.type)&&a.x-s.x>0&&a.x-s.x<32)jump=true;}}
 move({right:true,jump});
}
assert.ok(s.won);assert.equal(s.lives,3);assert.equal(s.score,20);assert.equal(s.tick,239);
assert.equal(flags,1|2|16|32);move({left:true});assert.equal(s.tick,239);
actions.push(8);s=E.start(p);flags=0;
for(let t=0;t<1000&&!s.over;t++)move({right:true});
assert.ok(s.over);assert.equal(s.lives,0);assert.ok(flags&E.EVENTS.hurt);assert.ok(flags&E.EVENTS.over);
move({jump:true});
assert.deepEqual([...poses].sort(),['fall','hurt','idle','jump','walk']);
assert.equal(E.playerFrame(p,{tick:8,grounded:true,moving:true}),6);
assert.equal(E.playerPose(p,{tick:11,hurtUntil:12,grounded:false,vy:-2}),'hurt');
assert.equal(E.playerPose(p,{tick:12,hurtUntil:12,grounded:false,vy:-2}),'jump');
const invalidPose=structuredClone(p);invalidPose.platformer.playerAnimation.hurt.sprite=99;assert.throws(()=>S.validate(invalidPose));
const f=X.files(p),zip=X.zip(p);assert.equal(Object.keys(f).length,15);assert.ok(!Object.keys(f).some(x=>x.endsWith('.nes')));assert.equal(JSON.parse(f['PlatformGame/project.nesvga.json']).romBase64,null);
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
  for(int i=0;i<q.count;i++){const Actor& a=s.objects[i];const ObjectDef& o=q.objects[i];std::cout<<','<<a.x<<','<<a.y<<','<<a.alive<<','<<int(a.dir)<<','<<int(frameAt(o.sprite,o.frames,s.tick));}
  std::cout<<std::endl;
 }
}
`);
 const exe=path.join(temp,'platformer-test');cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),test,'-o',exe],{stdio:'pipe'});
 assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 // A portable clip from NES/Paint binds by name, not a contiguous sprite range.
 const timed=structuredClone(p);
 timed.spriteClips=[{name:'Recovered walk',mode:'loop',frames:[
  {sprite:5,durationMs:133},{sprite:6,durationMs:83},{sprite:5,durationMs:50}]}];
 timed.platformer.playerAnimation.walk.clip='Recovered walk';
 assert.ok(E.diagnose(timed).ok);
 assert.deepEqual(S.load(S.serialize(timed)).p.spriteClips,timed.spriteClips);
 const tf=X.files(timed);
 assert.ok(tf['PlatformGame/animation_clips.h']);
 for(const [name,content] of Object.entries(tf))fs.writeFileSync(path.join(temp,name),content);
 fs.writeFileSync(test,`#include <Arduino.h>
#include <iostream>
#include "game_engine.h"
SerialType Serial;
int main(){
 using namespace Relay;
 State s; reset(s); s.grounded=true; s.moving=true;
 for(uint32_t tick=0;tick<600;++tick){
  s.tick=tick; std::cout<<int(playerFrame(s))<<'\\n';
 }
}`);
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,
  path.join(dir,'game_engine.cpp'),test,'-o',exe],{stdio:'pipe'});
 const native=cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n').map(Number);
 const expected=Array.from({length:600},(_,tick)=>E.playerFrame(timed,{grounded:true,moving:true,tick,hurtUntil:0}));
 assert.deepEqual(native,expected);
 console.log('PASS timed sprite clips: 600 native C++ / JS states; nonuniform 133/83/50 ms');
 fs.writeFileSync(path.join(temp,'PlatformGame.zip'),zip);
 cp.execFileSync('python',['-c','import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert len(z.namelist())==15',path.join(temp,'PlatformGame.zip')]);
 console.log('PASS: five player poses, two levels, '+states.length+' JS/C++ state comparisons, win/loss and jump/score events, VGA API shim, valid ZIP, no ROM');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
