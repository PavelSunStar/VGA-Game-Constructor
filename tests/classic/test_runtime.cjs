const fs=require('fs'),vm=require('vm'),assert=require('assert'),{createCanvas,Image,ImageData}=require('@napi-rs/canvas'),JSZip=require('jszip');
const html=fs.readFileSync(require('path').join(__dirname,'..','..','legacy','workbench.html'),'utf8'),code=html.split('<script>')[1].split('</script>')[0];
class ClassList{constructor(){this.s=new Set()}toggle(k,f){let a=f??!this.s.has(k);if(a)this.s.add(k);else this.s.delete(k);return a}add(k){this.s.add(k)}remove(k){this.s.delete(k)}contains(k){return this.s.has(k)}}
function basic(tag='div'){
 return {tag,style:{setProperty(k,v){this[k]=v}},classList:new ClassList(),children:[],set innerHTML(v){this._innerHTML=v;this.children=[]},get innerHTML(){return this._innerHTML},value:'',checked:false,disabled:false,clientWidth:550,clientHeight:415,scrollLeft:0,textContent:'',dataset:{},append(...c){this.children.push(...c)},setAttribute(){},getBoundingClientRect(){return {left:0,top:0,width:547,height:487}},setPointerCapture(id){this.capture=id},hasPointerCapture(id){return this.capture===id},releasePointerCapture(){this.capture=null},closest(){return null},remove(){},click(){if(this.onclick)this.onclick()},showModal(){this.open=true},close(){this.open=false}};
}
function canvas(){let c=createCanvas(320,240);c.style={setProperty(k,v){this[k]=v}};c.classList=new ClassList();c.toBlob=cb=>cb(new Blob([c.toBuffer('image/png')],{type:'image/png'}));return c}
const els={};for(const m of html.matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"[^>]*>/g)){const tag=m[1],id=m[2];els[id]=tag==='canvas'?canvas():basic(tag);const v=m[0].match(/\bvalue="([^"]*)"/);if(v)els[id].value=v[1];if(/\bchecked\b/.test(m[0]))els[id].checked=true}
for(const id of ['menuFileList','menuViewList','menuImageList'])els[id].hidden=true;els.dither.value='none';els.exportFormat.value='header';els.zoomValue.textContent='100%';
const fmtBtns=[332,565,256].map(v=>Object.assign(basic('button'),{dataset:{format:String(v)}})),modeBtns=['single','sheet','map'].map(v=>Object.assign(basic('button'),{dataset:{mode:v}})),statusDot=basic(),downloads=[],blobs=new Map();let next=0;
const document={
 getElementById:id=>{if(!els[id])throw Error('Unknown id '+id);return els[id]},
 querySelectorAll:s=>s==='[data-format]'?fmtBtns:s==='[data-mode]'?modeBtns:s==='.preview-stage'?[els.stageA,els.stageB]:s.startsWith('.sidebar')?Object.values(els).filter(x=>['input','select','button'].includes(x.tag)):[],
 querySelector:()=>statusDot,addEventListener(){},body:basic(),createElement:t=>{if(t==='canvas')return canvas();const e=basic(t);if(t==='a')e.click=()=>downloads.push({name:e.download,data:blobs.get(e.href)});return e}
};
const url={createObjectURL(o){if(o.mockBuffer)return'data:'+o.type+';base64,'+o.mockBuffer.toString('base64');const key='blob:test'+(++next);blobs.set(key,o);return key},revokeObjectURL(){}};
const rafs=new Map();let rafID=0;
class FakeAudioContext {
 constructor(){this.state='running';this.currentTime=0;this.destination={};this.started=[];this.stopped=0;}
 resume(){this.state='running';return Promise.resolve();}
 createBuffer(ch,n,rate){const pcm=new Float32Array(n);return {rate,length:n,getChannelData:()=>pcm,pcm};}
 createBufferSource(){const ctx=this;return {connect(){},disconnect(){},start(){ctx.started.push(this);},stop(){ctx.stopped++;this.onended?.();}};}
 createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
}
let savedRecord=null,openedDemo=null,failWrite=false;
const indexedDB={open(){const req={};setTimeout(()=>{req.result={objectStoreNames:{contains:()=>true},transaction(store,mode){let value,aborted=false;const tx={objectStore(){return {get(){const get={};setTimeout(()=>{get.result=savedRecord;get.onsuccess?.();if(!aborted&&mode==='readwrite')setTimeout(()=>{if(aborted)return;if(failWrite){tx.error=Error('Quota');tx.onabort?.();return;}savedRecord=value;tx.oncomplete?.();},0);},0);return get;},put(x){value=x;}};},abort(){aborted=true;setTimeout(()=>tx.onabort?.(),0);}};return tx;}};req.onsuccess?.();},0);return req;}};
const sandbox={btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary'),document,window:{indexedDB,confirm:()=>true,open:(url)=>{openedDemo=url},AudioContext:FakeAudioContext,addEventListener(){},requestAnimationFrame(fn){const id=++rafID;rafs.set(id,fn);return id;},cancelAnimationFrame(id){rafs.delete(id);}},Image,ImageData,console,Blob,URLSearchParams,location:{search:"",href:"https://example.test/VGA_Studio.html"},setInterval:()=>0,TextEncoder,Uint8Array,Uint8ClampedArray,Uint32Array,Float32Array,DataView,Intl,URL:Object.assign(URL,url),setTimeout,clearTimeout};
vm.createContext(sandbox);vm.runInContext(code,sandbox);
const run=(s)=>vm.runInContext(s,sandbox);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
function text(id){return els[id].innerHTML??els[id].textContent;}

function frameAt(t){const callbacks=[...rafs.entries()];rafs.clear();for(const [id,fn] of callbacks)fn(t);}


function mockFile(name,type,buffer){return {name,type,mockBuffer:buffer,size:buffer.length,arrayBuffer:async()=>buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength)};}


(async()=>{
 for(let i=0;i<100&&!run('recoveryReady');i++)await pause(20);
 run('setFormat(565)');els.transparent.checked=true;await run('sceneOpen()');await run('logicDemo()');
 assert.equal(run('tileMaps.length'),2);run('sceneClose()');
 // Add one ordinary sprite animation with event duration and mirror, as well as a named RGB565 LUT, to the real demo.
 run('var demoFrames=projectPlan(items,format).frames;animationGroups.push({id:++groupSerial,name:"DEMO_TILE_LOOP",fps:10,mode:"pingpong",refs:[{...frameRefs([1],demoFrames)[0],durationMs:90,event:"step"},{...frameRefs([2],demoFrames)[0],flipX:true}]});paletteBanks.push({id:++psSerial,name:"DEMO_RGB565",words:Array.from({length:256},(_,i)=>i*257)});');

 await run('buildOpen()');console.log('build',els.buildStatus.textContent,run('buildResult?.issues'));
 assert(run('!!buildResult?.bytes'));assert(run('buildResult.stats.maps===2&&buildResult.stats.sounds>0&&buildResult.stats.rigs>0&&buildResult.stats.rules===11'));
 const result=run('buildResult'),m=result.manifest,bytes=Buffer.from(result.bytes);assert.equal(bytes.toString('ascii',0,4),'VGAP');assert.equal(bytes.readUInt32LE(8),bytes.length);
 assert.equal(m.stats.total,m.stats.graphicsPacked+m.stats.mapPacked+m.stats.pcm+m.stats.palettes*512+m.stats.metadata);
 assert.equal(m.memory.ram,m.memory.lines.filter(x=>x.pool==='RAM').reduce((a,x)=>a+x.bytes,0));assert.equal(m.memory.psram,0);assert(m.memory.ram<245760);
 const catalog=run('assetCatalog({items,plan:projectPlan(items,format),groups:animationGroups,maps:tileMaps,palettes:paletteBanks,rigs:rigModels,fx:fxModels,sounds:sfxSounds,format,audioBits:16})');
 for(const kind of ['image','sprite','animation','map','palette','rig','fx','sfx'])assert(catalog.some(r=>r.type===kind),kind);
 assert.equal(catalog.filter(r=>r.type==='sprite').reduce((n,r)=>n+r.bytes,0),m.stats.graphicsRaw);
 assert.equal(catalog.filter(r=>r.type==='sfx').reduce((n,r)=>n+r.bytes,0),m.stats.pcm);
 assert.equal(new Set(catalog.map(r=>r.key)).size,catalog.length);
 console.log('PASS catalog covers all eight resource types and matches raw pixel/PCM totals');
 const source=await run('optCollect()');const sections=Object.fromEntries(m.sections.map(s=>[s.tag,{...s,b:bytes.subarray(s.offset,s.offset+s.size)}]));for(const s of m.sections){sandbox.chunk=Uint8Array.from(bytes.subarray(s.offset,s.offset+s.size));assert.equal(run('crc32(chunk)'),s.crc);}
 for(let i=0;i<source.frames.length;i++){const r=sections.FRAM.b.subarray(i*32,i*32+32),block=r.readUInt16LE(0),b=sections.SBLK.b.subarray(block*24,block*24+24);sandbox.chunk=Uint8Array.from(sections.SDAT.b.subarray(b.readUInt32LE(0),b.readUInt32LE(0)+b.readUInt32LE(4)));assert.deepEqual(Buffer.from(run('optDecode(chunk,'+b[21]+','+b.readUInt32LE(8)+','+b[20]+')')),Buffer.from(source.frames[i].raw));}
 for(let i=0;i<m.maps.length;i++){const map=run('optMap(tileMaps['+i+'],projectPlan(items,format).frames,true)');for(let j=0;j<map.blocks.length;j++){let b=sections.MBLK.b.subarray((m.maps[i].first+j)*24,(m.maps[i].first+j+1)*24);sandbox.chunk=Uint8Array.from(sections.MDAT.b.subarray(b.readUInt32LE(0),b.readUInt32LE(0)+b.readUInt32LE(4)));assert.deepEqual(Buffer.from(run('optDecode(chunk,'+b[21]+','+b.readUInt32LE(8)+','+b[20]+')')),Buffer.from(map.blocks[j].raw));}}
 for(let i=0;i<m.sounds.length;i++){let b=m.sounds[i];assert.deepEqual(sections.ADAT.b.subarray(b.offset,b.offset+b.bytes),Buffer.from(run('sfxPCM16(sfxGetPCM(sfxSounds['+i+']))')));}
 const files=await run('buildFiles(buildResult,buildSettings)');console.log('stats',m.stats,m.memory);
 assert.equal(m.animations.length,1);assert.equal(m.animations[0].steps[0].duration,90);assert.equal(m.animations[0].steps[1].flags,1);assert.equal(sections.PALS.b.readUInt16LE(8+2*100),25700);
 // Small synthetic pack: exact duplicate blocks, signed trim geometry, named and base palette, mixed codecs; all formats.
 assert(run(`(()=>{for(const fmt of [332,565,256]){
 const unit=pixelBytes(fmt),f={w:2,h:2,global:0,refKey:'1/single',studio:{pivot:{x:0,y:0},boxes:[{x:0,y:0,w:1,h:1,kind:'attack'}]},base:{w:4,h:4},trim:{x:1,y:1}},g={...f,global:1,refKey:'2/single'},h={...f,global:2,refKey:'3/single'},a=Uint8Array.from({length:4*unit},()=>9),b=Uint8Array.from({length:4*unit},(_,i)=>i);
 const src={p:{frames:[f,g,h]},frames:[{...f,raw:a},{...g,raw:a.slice()},{...h,raw:b}],fmt,palette:fmt===256?Uint16Array.from({length:256},(_,i)=>i*257):null,mask:fmt===256?5:-1};
 const res={groups:[{id:7,name:'IDLE',fps:12,mode:'loop',refs:[{key:g.refKey,original:2,event:'step',durationMs:123,flipY:true}]}],maps:[],rigs:[],fx:[],sounds:[],soundRules:[],palettes:{banks:[{id:8,name:'Alt',words:Array.from({length:256},(_,i)=>65535-i)}],cycles:[],locks:[],serial:8,activeId:8},names:new Map(),getPCM:()=>[]};
 const r=buildPack(src,res,buildDefaults());if(!r.bytes||r.stats.unique!==2||r.stats.sprites!==3||r.stats.palettes!==(fmt===256?2:1))return false;
 const d=new DataView(r.bytes.buffer),fr=r.sections.find(s=>s.tag==='FRAM'),bx=r.sections.find(s=>s.tag==='HBOX'),st=r.sections.find(s=>s.tag==='STEP'),pa=r.sections.find(s=>s.tag==='PALS');
 if(d.getInt16(fr.offset+6,true)!==-1||d.getInt16(bx.offset,true)!==-1||d.getUint16(st.offset,true)!==1||d.getUint16(st.offset+2,true)!==123||d.getUint8(st.offset+4)!==2)return false;
 if(fmt===256&&(d.getUint32(pa.offset,true)!==0||d.getUint16(pa.offset+8+200,true)!==25700))return false;
 if(buildPack(src,res,{...buildDefaults(),rle:false,dedup:false}).stats.unique!==3)return false;
 }return true;})()`));

 await run('buildExport("arduino")');const zbuf=Buffer.from(await downloads.at(-1).data.arrayBuffer());const z=await JSZip.loadAsync(zbuf);assert(z.file('VGA_Studio_Test/VGA_Studio_Test.ino'));assert(z.file('VGA_Studio_Test/src/vga_rig.cpp'));assert(z.file('VGA_Studio_Test/src/vga_assets.c'));assert(result.manifest.nativeRuntime.rigTriangles>0);assert(result.manifest.nativeRuntime.rigScratch>0);console.log('NEW RIG',result.manifest.nativeRuntime);
 
 // Compile the exact exported C/C++ runtime and compare animated tile RGB565 output with browser-side sampling.
 const animFixture=run(`(()=>{const colors=[0xf800,0x001f,0xffe0],frames=colors.map((_,i)=>({w:1,h:1,global:i,refKey:(i+1)+'/single'}));
 const src={p:{frames},frames:frames.map((f,i)=>({...f,raw:Uint8Array.of(colors[i]&255,colors[i]>>8)})),fmt:565,palette:null,mask:0x07e0};
 const g={id:7,name:'TREE',fps:10,mode:'loop',refs:frameRefs([0,1,2],frames)},m=tileCreateMap(2,'Animated',6,1,1,1);
 const first=tileSlot(m,frames[0].refKey),last=tileSlot(m,frames[1].refKey);m.layers[0].cells.fill(first);m.layers[0].cells[5]=last;
 m.animated=[{key:frames[0].refKey,groupId:g.id,rate:200,phase:1,stagger:true},{key:frames[1].refKey,groupId:g.id}];
 const res={groups:[g],maps:[m],rigs:[],fx:[],sounds:[],soundRules:[],palettes:{banks:[],cycles:[],locks:[],serial:0,activeId:null},names:new Map(),getPCM:()=>[]};
 const pack=buildPack(src,res,buildDefaults()),section=pack.sections.find(s=>s.tag==='TANI'),d=pack.bytes;
 if(d[section.offset+6]!==6||d[section.offset+7]!==129||d[section.offset+18]!==0||d[section.offset+19]!==0)throw Error('Incorrect TANI extension');
 const expected=[];for(const ms of [0,50,100,150,200,1234567890123]){
   const lookup=tileAnimLookup(m,ms,(id,t)=>levelTileSequence(g,[0,1,2],t));for(let x=0;x<6;x++)expected.push(colors[tileAnimAt(lookup,m.refs[m.layers[0].cells[x]-1],x,0).frame].toString(16).padStart(4,'0'));
 }
 return {bytes:d,expected:expected.join(' ')};})()`);
 const path=require('node:path'),cp=require('node:child_process'),dir=fs.mkdtempSync(path.join(__dirname,'.native-tile-'));
 try{
  fs.writeFileSync(path.join(dir,'fixture.bin'),Buffer.from(animFixture.bytes));
  for(const [file,key] of [['vga_pack.h','BUILD_C_HEADER'],['vga_pack.c','BUILD_C_SOURCE'],['vga_runtime.h','RUNTIME_HEADER'],['vga_runtime.cpp','RUNTIME_SOURCE']])fs.writeFileSync(path.join(dir,file),run(key));
  cp.execFileSync('gcc',['-std=c11','-O2','-c','vga_pack.c','-o','vga_pack.o'],{cwd:dir,stdio:'inherit'});
  cp.execFileSync('g++',['-std=c++11','-O2','-I.',path.join(__dirname,'native_animated_tile.cpp'),'vga_runtime.cpp','vga_pack.o','-o','native_tile'],{cwd:dir,stdio:'inherit'});
  const actual=cp.execFileSync(path.join(dir,'native_tile'),[path.join(dir,'fixture.bin')],{encoding:'utf8'}).trim();
  assert.equal(actual,animFixture.expected);console.log('PASS: compiled native animated tile timing matches JavaScript (speed, phase, stagger, legacy)');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}

 // Free scene decorations: layer Z, motion, animation, flip and trimmed origin.
 const decoFixture=run(`(()=>{const colors=[0xf800,0x001f,0xffe0],frames=colors.map((_,i)=>({w:1,h:1,global:i,refKey:(i+1)+'/single'}));
 const src={p:{frames},frames:frames.map((f,i)=>({...f,raw:Uint8Array.of(colors[i]&255,colors[i]>>8)})),fmt:565,palette:null,mask:0x07e0};
 const g={id:7,name:'MOVE',fps:10,mode:'loop',refs:frameRefs([0,1,2],frames)},m=tileCreateMap(3,'Decor',8,1,1,1);
 const add=(a)=>m.decor.push(sceneDecorValidate({id:m.decor.length+1,name:'D'+m.decor.length,key:frames[0].refKey,layer:0,x:0,y:0,w:1,h:1,...a},m));
 add({key:frames[2].refKey,x:1,w:5,z:-3});add({groupId:7,x:1,w:2,z:4,rate:200,phase:1,path:{mode:'pingpong',x:5,y:0,ms:400}});add({x:7,visible:false});
 const res={groups:[g],maps:[m],rigs:[],fx:[],sounds:[],soundRules:[],palettes:{banks:[],cycles:[],locks:[],serial:0,activeId:null},names:new Map(),getPCM:()=>[]};
 const pack=buildPack(src,res,buildDefaults()),section=pack.sections.find(s=>s.tag==='DECO');if(!section||section.count!==3||section.stride!==48)throw Error('DECO table missing');
 const expected=[];for(const ms of [0,100,200,300,400,1234567890123]){
   const pixels=new Uint16Array(8);for(const d of sceneDecorSort(m,0)){if(!d.visible)continue;const pos=sceneDecorPosition(d,ms),frame=d.groupId?levelTileSequence(g,[0,1,2],tileAnimTime(d,ms)).frame:frames.findIndex(f=>f.refKey===d.key);for(let x=pos.x;x<Math.min(8,pos.x+d.w);x++)pixels[x]=colors[frame];}for(const p of pixels)expected.push(p.toString(16).padStart(4,'0'));
 }
 return {bytes:pack.bytes,expected:expected.join(' ')};})()`);
 const ddir=fs.mkdtempSync(path.join(__dirname,'.native-deco-'));
 try{
  fs.writeFileSync(path.join(ddir,'fixture.bin'),Buffer.from(decoFixture.bytes));
  for(const [file,key] of [['vga_pack.h','BUILD_C_HEADER'],['vga_pack.c','BUILD_C_SOURCE'],['vga_runtime.h','RUNTIME_HEADER'],['vga_runtime.cpp','RUNTIME_SOURCE']])fs.writeFileSync(path.join(ddir,file),run(key));
  cp.execFileSync('gcc',['-std=c11','-O2','-c','vga_pack.c','-o','vga_pack.o'],{cwd:ddir,stdio:'inherit'});
  cp.execFileSync('g++',['-std=c++11','-O2','-I.',path.join(__dirname,'native_scene_decor.cpp'),'vga_runtime.cpp','vga_pack.o','-o','native_deco'],{cwd:ddir,stdio:'inherit'});
  assert.equal(cp.execFileSync(path.join(ddir,'native_deco'),[path.join(ddir,'fixture.bin')],{encoding:'utf8'}).trim(),decoFixture.expected);
  console.log('PASS: native scene decorations match JS path, animation timing, visibility and Z ordering');
 }finally{fs.rmSync(ddir,{recursive:true,force:true});}
 // Compile both exported header formats using the exact public event ABI from MIDI_Player 1.4.0.
 sandbox.midiBytes=Array.from(require('./midi_fixture.cjs'));
 const midiSongFixture=run("midiReadSMF(Uint8Array.from(midiBytes),'Fixture',1)");sandbox.midiTest=midiSongFixture;
 const md=run('midiHeader(midiTest,true)'),ma=run('midiHeader(midiTest,false)');
 const mdir=fs.mkdtempSync(path.join(__dirname,'.native-midi-'));
 try{
  fs.writeFileSync(path.join(mdir,'MIDI_Player.h'),'#pragma once\n#include <stdint.h>\n#include <stddef.h>\n#define PROGMEM\nstruct MidiEvent {uint32_t ms; uint8_t len; uint8_t data[3];};\nstruct MidiDeltaEvent {uint32_t waitUs; uint8_t len; uint8_t a,b,c;};\n');
  fs.writeFileSync(path.join(mdir,'Delta.h'),md.source);
  // Separate namespaces prevent the two intentionally identical resource names colliding.
  fs.writeFileSync(path.join(mdir,'Abs.h'),ma.source);
  fs.writeFileSync(path.join(mdir,'check.cpp'),'#include "MIDI_Player.h"\n#include <cassert>\nnamespace delta {\n#include "Delta.h"\n}\nnamespace absolute {\n#include "Abs.h"\n}\nint main(){static_assert(sizeof(MidiDeltaEvent)==8,"ABI");static_assert(sizeof(MidiEvent)==8,"ABI");assert(delta::'+md.sym+'Count==5);assert(absolute::'+ma.sym+'Count==5);uint64_t us=0;for(size_t i=0;i<delta::'+md.sym+'Count;i++){const auto& d=delta::'+md.sym+'[i];const auto& a=absolute::'+ma.sym+'[i];us+=d.waitUs;assert(us/1000==a.ms&&d.len==a.len&&d.a==a.data[0]&&d.b==a.data[1]&&d.c==a.data[2]);}assert(us==750000);}' );
  cp.execFileSync('g++',['-std=c++11','-O2','-I.','check.cpp','-o','check'],{cwd:mdir,stdio:'inherit'});cp.execFileSync(path.join(mdir,'check'));console.log('PASS: MIDI_Player event header ABI, absolute and delta parity');
 }finally{fs.rmSync(mdir,{recursive:true,force:true});}
 console.log('PASS: real world demo, native poses, Arduino export');
})().catch(e=>{console.error(e);process.exitCode=1});
