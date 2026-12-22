/* NES VGA Studio v0.3 — editable authorized ROM projects and Indexed8 assets. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./visual-rules.js'):root.NESVisualRules,typeof module==='object'&&module.exports?require('./porting-schema.js'):root.NESPortSchema,typeof module==='object'&&module.exports?require('./native-kernels.js'):root.NESNativeKernels,typeof module==='object'&&module.exports?require('./runtime-loader.js'):root.NESRuntimeLoader,typeof module==='object'&&module.exports?require('./object-engine.js'):root.NESObjectEngine,typeof module==='object'&&module.exports?require('./behavior-schema.js'):root.NESBehaviorSchema,typeof module==='object'&&module.exports?require('./fsm-schema.js'):root.NESFSM,typeof module==='object'&&module.exports?require('./action-engine.js'):root.NESActionEngine,typeof module==='object'&&module.exports?require('./entity-system.js'):root.NESEntities,typeof module==='object'&&module.exports?require('./game-events.js'):root.NESGameEvents,typeof module==='object'&&module.exports?require('./inventory.js'):root.NESInventory,typeof module==='object'&&module.exports?require('./world-graph.js'):root.NESWorldGraph,typeof module==='object'&&module.exports?require('./npc-quests.js'):root.NESNPC,typeof module==='object'&&module.exports?require('./cutscenes.js'):root.NESCutscenes,typeof module==='object'&&module.exports?require('./gui-system.js'):root.NESGUI);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.NESStudio=api;
})(typeof globalThis==='object'?globalThis:this,function(V,P,K,R,O,Q,F,J,G,U,I,W,N,Cut,Gui){
'use strict';
const MAX_ROM=64*1024*1024, MAX_PROJECT=96*1024*1024;
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const hex=(n,w=4)=>Number(n).toString(16).toUpperCase().padStart(w,'0'), C=(n,w=4)=>'0x'+hex(n,w);
const array=(v,min,max)=>Array.isArray(v)&&int(v.length,min,max);
const validName=v=>typeof v==='string'&&v.length<=80;
const validPixels=(a,n,max)=>Array.isArray(a)&&a.length===n&&a.every(x=>int(x,0,max));
function palette(){const p=Array.from({length:256},(_,i)=>'#'+[Math.round(((i>>5)&7)*255/7),Math.round(((i>>2)&7)*255/7),Math.round((i&3)*255/3)].map(x=>hex(x,2)).join(''));p.splice(0,4,'#101923','#68d9b6','#ffca74','#e7ecff');return p;}
function blank(w,h){check(int(w,1,64)&&int(h,1,64),'Invalid image dimensions');return {w,h,p:Array(w*h).fill(0)};}
function level(name,w,h){check(validName(name)&&int(w,1,128)&&int(h,1,128),'Invalid level');return {name,w,h,map:Array(w*h).fill(0),col:Array(w*h).fill(0)};}
function project(){return {schema:'NES-VGA-Studio',version:3,name:'Новый проект',palette:palette(),chrPalette:[0,1,2,3],tiles:[blank(16,16)],sprites:[blank(8,8)],levels:[level('Level 1',16,12)],tracks:[{name:'Sound 1',notes:[{hz:660,ms:90},{hz:880,ms:120}]}],entries:[],labels:{},romName:'',romBase64:null};}
function validate(p){
  check(p&&p.schema==='NES-VGA-Studio'&&p.version===3&&validName(p.name),'Invalid project version or name');
  check(validPixels(p.chrPalette,4,255)&&array(p.palette,256,256)&&p.palette.every(x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)),'Invalid palette');
  for(const k of ['tiles','sprites']){
    check(array(p[k],1,256),'Invalid '+k+' count');
    for(const im of p[k])check(im&&int(im.w,1,64)&&int(im.h,1,64)&&(k!=='tiles'||im.w===16&&im.h===16)&&validPixels(im.p,im.w*im.h,255),'Invalid '+k+' image');
  }
  if(p.spriteClips!==undefined){
    const link=typeof module==='object'&&module.exports?require('../vga-link.js'):globalThis.VGALink;
    check(link&&typeof link.validateSpriteClips==='function','VGA Link animation contract unavailable');
    link.validateSpriteClips(p);
  }
  check(array(p.levels,1,64),'Invalid levels');
  for(const l of p.levels)check(l&&validName(l.name)&&int(l.w,1,128)&&int(l.h,1,128)&&validPixels(l.map,l.w*l.h,p.tiles.length-1)&&validPixels(l.col,l.w*l.h,1),'Invalid level data');
  check(array(p.tracks,1,64),'Invalid tracks');
  for(const t of p.tracks)check(t&&validName(t.name)&&array(t.notes,0,256)&&t.notes.every(n=>n&&int(n.hz,0,12000)&&int(n.ms,10,5000)),'Invalid note data');
  check(array(p.entries,0,256)&&p.entries.every(x=>int(x,0x8000,0xffff)),'Invalid entries');
  check(p.labels&&typeof p.labels==='object'&&!Array.isArray(p.labels)&&Object.keys(p.labels).length<=1024&&Object.entries(p.labels).every(([k,v])=>/^[0-9A-F]{4}$/.test(k)&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(v)),'Invalid labels');
  check(typeof p.romName==='string'&&p.romName.length<=255&&(p.romBase64===null||typeof p.romBase64==='string'&&p.romBase64.length<=Math.ceil(MAX_ROM/3)*4),'Invalid ROM metadata');
  if(p.analysis!==undefined){
    const a=p.analysis;
    check(a&&int(a.mapper,0,4095)&&a.active&&typeof a.active==='object'&&a.contexts&&typeof a.contexts==='object'&&!Array.isArray(a.contexts)&&Object.keys(a.contexts).length<=64,'Invalid mapper contexts');
    const cfg=c=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length<=3&&Object.entries(c).every(([k,v])=>['mode','bank','r6','r7'].includes(k)&&int(v,0,255));
    check(cfg(a.active),'Invalid snapshot config');
    for(const [k,c] of Object.entries(a.contexts)){let parsed;try{parsed=JSON.parse(k);}catch(e){throw Error("Invalid snapshot key");}check(cfg(parsed)&&c&&array(c.entries,0,256)&&c.entries.every(x=>int(x,0x8000,0xffff))&&c.labels&&typeof c.labels==='object'&&!Array.isArray(c.labels)&&Object.keys(c.labels).length<=1024&&Object.entries(c.labels).every(([k,v])=>/^[0-9A-F]{4}$/.test(k)&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(v)),'Invalid stored snapshot');}
  }

  if(p.platformer!==undefined){
    const c=p.platformer,track=v=>int(v,-1,p.tracks.length-1),frames=(v,n)=>int(v,0,p.sprites.length-1)&&int(n,1,8)&&v+n<=p.sprites.length;
    check(c&&c.version===1&&frames(c.sprite,c.frames)&&int(c.animTicks,1,60)&&int(c.speed,1,6)&&int(c.jump,4,16)&&int(c.gravity,1,3)&&int(c.maxFall,3,16)&&int(c.lives,1,9)&&['jumpSound','hurtSound','goalSound'].every(k=>track(c[k]))&&typeof c.code==='string'&&c.code.length<=65536&&c.levels&&typeof c.levels==='object'&&!Array.isArray(c.levels)&&Object.keys(c.levels).length<=64,'Invalid platformer config');
    if(c.playerAnimation!==undefined){
      const a=c.playerAnimation;
      check(a&&int(a.hurtTicks,1,60)&&['idle','walk','jump','fall','hurt'].every(k=>a[k]&&frames(a[k].sprite,a[k].frames)),'Invalid player animation');
      for(const key of ['idle','walk','jump','fall','hurt']){
        if(a[key].clip!==undefined)check(typeof a[key].clip==='string'&&p.spriteClips?.some(clip=>clip.name===a[key].clip&&clip.mode==='loop'),'Invalid player clip reference');
      }
    }
    for(const [k,q] of Object.entries(c.levels)){
      check(/^(0|[1-9][0-9]?)$/.test(k)&&int(Number(k),0,p.levels.length-1)&&q&&['sx','sy','gx','gy'].every(v=>int(q[v],0,127))&&array(q.objects,0,64),'Invalid platformer level');
      if(q.platforms!==undefined){
        const l=p.levels[Number(k)];
        check(array(q.platforms,0,8),'Moving platforms: max 8 per level');
        for(const a of q.platforms){
          check(a&&int(a.width,16,64)&&a.width%16===0&&
            [a.x,a.toX].every(v=>int(v,0,l.w*16-a.width))&&
            [a.y,a.toY].every(v=>int(v,0,l.h*16-16))&&
            (a.x===a.toX||a.y===a.toY)&&int(a.speed,1,3)&&
            int(a.tile,0,p.tiles.length-1)&&int(a.triggerVar,-1,7)&&
            int(a.onTicks,1,600)&&int(a.offTicks,0,600),'Invalid moving platform');
        }
      }
      if(q.musicTrack!==undefined)check(track(q.musicTrack),'Invalid level music track');
      for(const o of q.objects){check(o&&['coin','enemy','hazard','trigger'].includes(o.type)&&int(o.x,0,127)&&int(o.y,0,127)&&frames(o.sprite,o.frames)&&typeof o.required==='boolean'&&int(o.range,0,8)&&int(o.speed,1,3)&&track(o.sound),'Invalid platformer object');if(o.behavior!==undefined)O.validate(o.behavior,o,p);}
    }
  }
  if(p.platformer?.rules!==undefined)V.validate(p);
  if(p.porting!==undefined)P.validate(p.porting);
  if(p.behaviorCompare!==undefined)Q.validate(p.behaviorCompare);
  if(p.stateMachine!==undefined)F.validate(p.stateMachine);
  if(p.entitySystem!==undefined)G.validate(p,p.entitySystem);
  if(p.actionEngine!==undefined||p.entitySystem!==undefined)J.validate(p,p.actionEngine);
  if(p.eventSystem!==undefined)U.validate(p);
  if(p.inventory!==undefined)I.validate(p);
  if(p.worldGraph!==undefined)W.validate(p);
  if(p.npcSystem!==undefined)N.validate(p);
  if(p.cutscenes!==undefined)Cut.validate(p);
  if(p.gui!==undefined&&Gui)Gui.validate(p);
  if(p.nativeKernels!==undefined)K.validateLibrary(p.nativeKernels);
  if(p.runtimeLoader!==undefined)R.validateSettings(p.runtimeLoader,p.levels.length);
  if(p.native!==undefined){
    const n=p.native;
    check(n&&n.version===1&&int(n.sprite,0,p.sprites.length-1)&&int(n.sound,-1,p.tracks.length-1)&&typeof n.code==='string'&&n.code.length<=65536&&n.points&&typeof n.points==='object'&&!Array.isArray(n.points)&&Object.keys(n.points).length<=64,'Invalid native game configuration');
    for(const [k,q] of Object.entries(n.points))check(/^(0|[1-9][0-9]?)$/.test(k)&&int(Number(k),0,p.levels.length-1)&&q&&['sx','sy','gx','gy'].every(key=>int(q[key],0,127)),'Invalid native level points');
  }
  if(p.logic!==undefined){
    const l=p.logic;
    check(l&&typeof l==='object'&&!Array.isArray(l)&&Object.keys(l).length<=8,'Invalid logic contexts');
    const symbols=(m,pattern,max,limit)=>m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).length<=limit&&Object.entries(m).every(([k,v])=>pattern.test(k)&&parseInt(k,16)<=max&&typeof v==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(v));
    for(const [hash,c] of Object.entries(l))check(/^[a-f0-9]{64}$/.test(hash)&&c&&symbols(c.ram,/^[0-9A-F]{4}$/,2047,2048)&&symbols(c.functions,/^[0-9A-F]{8}$/,MAX_ROM-1,1024),'Invalid logic symbols');
  }
  return p;
}
function migrate(p){
  if(p?.schema==='NES-VGA-Lab'&&p.version===1){const q=project();for(const k of ['palette','tiles','sprites','levels'])q[k]=p[k];q.name='Импорт VGA Lab';return validate(q);}
  return validate(p);
}
function nativeProject(p){const q={...p,romBase64:null,romName:'',entries:[],labels:{}};delete q.analysis;delete q.logic;return q;}
function serialize(p){return JSON.stringify(validate(nativeProject(p)));}
function load(text){check(typeof text==='string'&&text.length<=MAX_PROJECT,'Project too large');return {p:validate(nativeProject(migrate(JSON.parse(text)))),bytes:null};}
function addImage(p,kind,img){check(['sprites','tiles'].includes(kind)&&p[kind].length<256&&int(img.w,1,64)&&int(img.h,1,64)&&(kind!=='tiles'||img.w===16&&img.h===16)&&validPixels(img.p,img.w*img.h,255),'Invalid image or 256-image limit');p[kind].push(img);return p[kind].length-1;}
function pack(images){
  check(array(images,1,256)&&images.every(i=>i&&int(i.w,1,64)&&int(i.h,1,64)&&validPixels(i.p,i.w*i.h,255)),'Invalid image collection');
  let base=2+images.length*4,offset=0,b=new Uint8Array(base+images.reduce((n,i)=>n+4+i.p.length,0)),d=new DataView(b.buffer);
  b[0]=8;b[1]=images.length-1;images.forEach((i,n)=>{d.setUint32(2+n*4,offset,true);d.setUint16(base+offset,i.w,true);d.setUint16(base+offset+2,i.h,true);b.set(i.p,base+offset+4);offset+=i.p.length+4;});return b;
}
function rgb565(s){const n=parseInt(s.slice(1),16);return ((n>>19)&31)<<11|((n>>10)&63)<<5|((n>>3)&31);}
function rows(values,w=2){return Array.from({length:Math.ceil(values.length/16)},(_,i)=>'    '+Array.from(values.slice(i*16,i*16+16),v=>C(v,w)).join(', ')+',').join('\n');}
function decl(name,values,word=false){return 'static const '+(word?'uint16_t':'uint8_t')+' '+name+'[] PROGMEM = {\n'+rows(values,word?4:2)+'\n};\n';}
function header(p,which){
  validate(p);const start='#pragma once\n#include <Arduino.h>\n// Indexed8 / VGA_esp32s3 — original or authorized project data.\n';
  const assets={tiles:()=>decl('game_tiles',pack(p.tiles)),sprites:()=>decl('game_sprites',pack(p.sprites)),palette:()=>decl('game_palette',p.palette.map(rgb565),true),
    levels:()=> 'struct LevelData { const uint8_t* map; const uint8_t* collision; uint16_t w, h; };\n'+p.levels.map((l,i)=>decl('level_'+i+'_map',l.map)+decl('level_'+i+'_collision',l.col)).join('\n')+'static const LevelData levels[] = {\n'+p.levels.map((l,i)=>'    {level_'+i+'_map, level_'+i+'_collision, '+l.w+', '+l.h+'},').join('\n')+'\n};\nstatic constexpr unsigned LEVEL_COUNT = '+p.levels.length+';\n',
    audio:()=> 'struct VGASoundNote { uint16_t hz, ms; };\nstruct VGASoundTrack { const VGASoundNote* notes; uint16_t count; };\n'+p.tracks.map((t,i)=>'static const VGASoundNote sound_'+i+'[] PROGMEM = {\n'+(t.notes.length?t.notes.map(n=>'    {'+n.hz+', '+n.ms+'},').join('\n'):'    {0, 0},')+'\n};\n').join('')+'static const VGASoundTrack game_sounds[] = {\n'+p.tracks.map((t,i)=>'    {sound_'+i+', '+t.notes.length+'},').join('\n')+'\n};\nstatic constexpr unsigned SOUND_COUNT = '+p.tracks.length+';\n'};
  check(which==='all'||Object.hasOwn(assets,which),'Unknown header');return start+(which==='all'?Object.values(assets).map(f=>f()).join('\n'):assets[which]());
}
return {MAX_PROJECT,project,validate,migrate,serialize,load,addImage,blank,level,pack,rgb565,header};
});
