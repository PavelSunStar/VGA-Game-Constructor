(function(){
'use strict';
const S=window.NESStudio,Music=window.NESMusic,B=window.NESNative,E=window.NESPlatformer,X=window.NESPlatformExport,V=window.NESVisualRules,$=id=>document.getElementById(id),h=(n,w=4)=>Number(n).toString(16).toUpperCase().padStart(w,'0');
let p,bytes,rom,result,bank=0,chr=0,chrInk=1,kind='sprites',asset=0,ink=1,lev=0,track=0,hexPage=0,hexAt=0,undo=[],memRegion=8,active='engine',audioNodes=[],audioContext=null;
let originalBytes=null,preview=null,previewLoading=null,dynamic=null,dynamicLoading=null,logic=null,logicLoading=null,porting=null,portingLoading=null,recovery=null,recoveryLoading=null,levelrec=null,levelrecLoading=null,structure=null,structureLoading=null,flow=null,flowLoading=null,control=null,controlLoading=null,translator=null,translatorLoading=null,pipeline=null,pipelineLoading=null,pipelineSelected=null,runtimeLoader=null,runtimeLoading=null,objectEngine=null,objectLoading=null,behavior=null,behaviorLoading=null,fsm=null,fsmLoading=null,actions=null,actionsLoading=null,entities=null,entitiesLoading=null,eventsUI=null,eventsLoading=null,inventoryUI=null,inventoryLoading=null,worldUI=null,worldLoading=null,npcUI=null,npcLoading=null,cutsceneUI=null,cutsceneLoading=null;
let romIntent="analyze",romTicket=0,studioVisible=true;
let engineGUI=null,guiUI=null,guiLoading=null;
let engineLevel=0,engineObject=0,engineState=null,engineTiles=[],engineSprites=[],engineRunning=false,engineRAF=0,engineLast=0,engineAcc=0,engineKeys=new Set(),engineJumpQueued=false,engineFireQueued=false,engineLog=[];
let nativeLevel=0,nativeState=null,nativeTiles=null,nativePlayer=null;
let apuReport=null,apuPage=0,audioEpoch=0;
let graphicsSnapshot=null,defaultRecord=null,defaultBusy=false;
let pro=null,cfg=null,deepPage=0,selectedPC=null,output='log',journal=[];
const txt=(id,s)=>{$(id).textContent=s;};
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,fn,cls){const b=el('button',text,cls);b.onclick=guard(fn);return b;}
function guard(fn){return (...a)=>{try{let x=fn(...a);if(x&&typeof x.catch==='function')return x.catch(e=>status(e.message,true));return x;}catch(e){status(e.message,true);}};}
function click(id,fn){$(id).onclick=guard(fn);}
function change(id,fn){$(id).onchange=guard(fn);}
function status(message,bad=false){txt('status',message);$('status').className='bottom-status'+(bad?' error':'');journal.push({message,bad});if(journal.length>200)journal.shift();if(output==='log')renderOutput();}
function number(id,min,max){const s=$(id).value.trim(),n=Number(s);if(!s||!Number.isInteger(n)||n<min||n>max)throw Error('Введите целое число '+min+'–'+max);return n;}
function hexnum(s,max=0xffffffff){s=s.trim().replace(/^\$|^0x/i,'');if(!/^[0-9a-f]{1,8}$/i.test(s)||parseInt(s,16)>max)throw Error('Некорректное hex-число');return parseInt(s,16);}
function options(id,list,selected){const e=$(id);e.replaceChildren(...list.map(([v,name])=>{const o=el('option',name);o.value=String(v);return o;}));if(list.length)e.value=String(selected??list[0][0]);}
function download(name,data,type='text/plain'){const blob=new Blob(Array.isArray(data)?data:[data],{type}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function show(tab){if(tab!=='cutscenes')cutsceneUI?.hide();if(tab!=='engine')engineStop(true);if(tab!=='native')nativeState=null;if(tab!=='audio')stopAudio();if(tab!=='preview')preview?.hide();if(tab!=='fsm')fsm?.hide();if(tab!=='behavior')behavior?.hide();if(tab!=='porting')porting?.hide();if(tab!=='recovery')recovery?.hide();if(tab!=='levelrec')levelrec?.hide();if(tab!=='structure')structure?.hide();if(tab!=='flow')flow?.hide();if(tab!=='control')control?.hide();if(tab!=='translator')translator?.hide();if(tab!=='pipeline')pipeline?.hide();active=tab;document.querySelectorAll('[data-tab]').forEach(e=>e.classList.toggle('active',e.dataset.tab===tab));document.querySelectorAll('.section').forEach(e=>e.hidden=e.id!==tab);renderActive();renderShell();}
document.querySelectorAll('[data-tab]').forEach(e=>e.onclick=guard(()=>show(e.dataset.tab)));

function counts(){const list=[['Проект',p.name],['Уровни',p.levels.length],['Спрайты',p.sprites.length],['Тайлы',p.tiles.length],['Звуки',p.tracks.length]];$('metrics').replaceChildren(...list.map(([k,v])=>{const d=el('div',undefined,'metric');d.append(el('small',k),el('strong',v));return d;}));}
function reset(data){engineStop(true);engineLevel=engineObject=visualIndex=0;nativeLevel=0;nativeState=null;nativeTiles=nativePlayer=null;stopAudio();p=data.p;clipIndex=0;asset=lev=track=0;kind='sprites';$('assetKind').value=kind;$('projectName').value=p.name;counts();status('Проект: '+p.name);renderActive();renderShell();}
click('demo',()=>{if(confirm('Открыть оригинальное демо? Несохранённые изменения будут потеряны.'))reset(E.demo());});click('newProject',()=>{if(confirm('Создать новый проект? Несохранённые изменения будут потеряны.'))reset({p:S.project(),bytes:null});});
click('openProject',()=>$('projectFile').click());change('projectFile',async()=>{const f=$('projectFile').files[0];if(!f)return;try{if(f.size>S.MAX_PROJECT)throw Error('Проект слишком большой');reset(S.load(await f.text()));}finally{$('projectFile').value='';}});
function paint(canvas,im,pal,grid=true){const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,sx=w/im.w,sy=h/im.h;ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,w,h);for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){ctx.fillStyle=pal[im.p[y*im.w+x]]||'#000000';ctx.fillRect(Math.floor(x*sx),Math.floor(y*sy),Math.ceil(sx),Math.ceil(sy));}
 if(grid&&sx>=6&&sy>=6){ctx.strokeStyle='#ffffff22';ctx.lineWidth=1;ctx.beginPath();for(let x=1;x<im.w;x++){ctx.moveTo(x*sx,0);ctx.lineTo(x*sx,h);}for(let y=1;y<im.h;y++){ctx.moveTo(0,y*sy);ctx.lineTo(w,y*sy);}ctx.stroke();}}
function xy(canvas,e,w,h){const r=canvas.getBoundingClientRect();return [Math.floor((e.clientX-r.left)*w/r.width),Math.floor((e.clientY-r.top)*h/r.height)];}
function drag(id,fn){const c=$(id);let down=false,last='';const go=guard(e=>{const rect=c.getBoundingClientRect(),key=Math.floor(e.clientX-rect.left)+','+Math.floor(e.clientY-rect.top);if(key!==last){last=key;fn(e);}});c.onpointerdown=e=>{down=true;last='';c.setPointerCapture(e.pointerId);go(e);};c.onpointermove=e=>{if(down)go(e);};c.onpointerup=c.onpointercancel=()=>down=false;c.onlostpointercapture=()=>down=false;}
function swatch(container,i,idx,color,selected,fn){const b=button(String(i),fn,selected?'active':'');b.style.background=color;b.title='Индекс '+idx+' · '+color;container.append(b);}
function assetRender(full=true){
 const group=p[kind],im=group[asset]||group[0];asset=group.indexOf(im);txt('assetTitle',(kind==='tiles'?'Тайл ':'Спрайт ')+asset+' · '+im.w+'×'+im.h);
 $('assetW').disabled=$('assetH').disabled=kind==='tiles';if(kind==='tiles'){$('assetW').value=$('assetH').value=16;}
 const c=$('assetEdit');c.width=im.w* Math.max(1,Math.floor(384/Math.max(im.w,im.h)));c.height=im.h*Math.max(1,Math.floor(384/Math.max(im.w,im.h)));paint(c,im,p.palette);
 $('ink').value=ink;$('colorEdit').value=p.palette[ink];
 if(full){$('assetGrid').replaceChildren(...group.map((im,i)=>{const b=button('',()=>{asset=i;assetRender();},i===asset?'active':''),can=el('canvas');can.width=im.w;can.height=im.h;paint(can,im,p.palette,false);b.append(can,el('span','#'+i));return b;}));$('paletteGrid').replaceChildren();p.palette.forEach((color,i)=>swatch($('paletteGrid'),i,i,color,i===ink,()=>{ink=i;assetRender();}));}renderInspector();
}
change('assetKind',()=>{kind=$('assetKind').value;asset=0;assetRender();});click('assetNew',()=>{const w=kind==='tiles'?16:number('assetW',1,64),hh=kind==='tiles'?16:number('assetH',1,64);asset=S.addImage(p,kind,S.blank(w,hh));counts();assetRender();renderShell();});click('assetCopy',()=>{const im=p[kind][asset];asset=S.addImage(p,kind,{...im,p:im.p.slice()});counts();assetRender();renderShell();});
drag('assetEdit',e=>{const im=p[kind][asset],[x,y]=xy($('assetEdit'),e,im.w,im.h);if(x<0||x>=im.w||y<0||y>=im.h||im.p[y*im.w+x]===ink)return;im.p[y*im.w+x]=ink;paint($('assetEdit'),im,p.palette);const thumb=$('assetGrid').children[asset]?.querySelector('canvas');if(thumb)paint(thumb,im,p.palette,false);});
change('ink',()=>{ink=number('ink',0,255);assetRender();});$('colorEdit').oninput=guard(()=>{p.palette[ink]=$('colorEdit').value;assetRender();});
function mapRender(){
 const l=p.levels[lev];options('levelSelect',p.levels.map((l,i)=>[i,l.name]),lev);$('levelName').value=l.name;
 const prev=Number($('mapTile').value)||0;options('mapTile',p.tiles.map((_,i)=>[i,'#'+i]),Math.min(prev,p.tiles.length-1));txt('levelInfo',l.w+' × '+l.h+' клеток');drawMap();renderInspector();
}
function drawMap(){
 const l=p.levels[lev],c=$('mapEdit'),cell=Math.max(1,Math.floor(1024/Math.max(l.w,l.h)));c.width=l.w*cell;c.height=l.h*cell;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
 const tiles=p.tiles.map(im=>{const a=el('canvas');a.width=a.height=16;paint(a,im,p.palette,false);return a;});
 for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++){const i=y*l.w+x;ctx.drawImage(tiles[l.map[i]],x*cell,y*cell,cell,cell);if($('mapMode').value!=='tile'&&l.col[i]){ctx.fillStyle='#ff444488';ctx.fillRect(x*cell,y*cell,cell,cell);}}
 if(cell>=8){ctx.strokeStyle='#ffffff22';ctx.beginPath();for(let x=1;x<l.w;x++){ctx.moveTo(x*cell,0);ctx.lineTo(x*cell,c.height);}for(let y=1;y<l.h;y++){ctx.moveTo(0,y*cell);ctx.lineTo(c.width,y*cell);}ctx.stroke();}
}
change('levelSelect',()=>{lev=Number($('levelSelect').value);mapRender();});change('mapMode',drawMap);click('levelAdd',()=>{if(p.levels.length>=64)throw Error('Лимит 64 уровня');p.levels.push(S.level($('levelName').value||'Level '+(p.levels.length+1),number('levelW',1,128),number('levelH',1,128)));lev=p.levels.length-1;mapRender();renderShell();});click('levelRename',()=>{p.levels[lev].name=$('levelName').value;mapRender();renderShell();});
drag('mapEdit',e=>{const l=p.levels[lev],[x,y]=xy($('mapEdit'),e,l.w,l.h);if(x<0||x>=l.w||y<0||y>=l.h)return;const i=y*l.w+x,mode=$('mapMode').value,k=mode==='tile'?'map':'col',v=mode==='tile'?Number($('mapTile').value):mode==='solid'?1:0;if(l[k][i]===v)return;l[k][i]=v;drawMap();});
change('notePitch',()=>{$('noteHz').value=String($('notePitch').value==='rest'?0:Music.noteHz(Number($('notePitch').value)));});
click('trackMIDI',()=>download('track_'+track+'.mid',Music.midi(p.tracks[track]),'audio/midi'));
function audioRender(){const t=p.tracks[track];txt('trackInfo',t.notes.length+' нот/пауз · '+t.notes.reduce((a,n)=>a+n.ms,0)+' мс');options('trackSelect',p.tracks.map((x,i)=>[i,x.name]),track);$('trackName').value=t.name;$('notes').replaceChildren(...t.notes.map((n,i)=>{const row=el('div',undefined,'note'),hz=el('input'),ms=el('input');hz.type=ms.type='number';hz.min='0';hz.max='12000';ms.min='10';ms.max='5000';hz.value=n.hz;ms.value=n.ms;hz.setAttribute('aria-label','Частота ноты '+i);ms.setAttribute('aria-label','Длительность ноты '+i);const commit=guard(()=>{let a=Number(hz.value),b=Number(ms.value);if(!Number.isInteger(a)||a<0||a>12000||!Number.isInteger(b)||b<10||b>5000){hz.value=n.hz;ms.value=n.ms;throw Error('Частота 0–12000; длительность 10–5000 мс');}n.hz=a;n.ms=b;audioRender();});hz.onchange=ms.onchange=commit;row.append(el('span',n.hz?Music.noteName(Music.midiNote(n.hz)):'Rest'),hz,ms,button('↑',()=>{if(i>0){[t.notes[i-1],t.notes[i]]=[t.notes[i],t.notes[i-1]];audioRender();}}),button('↓',()=>{if(i+1<t.notes.length){[t.notes[i+1],t.notes[i]]=[t.notes[i],t.notes[i+1]];audioRender();}}),button('Удалить',()=>{t.notes.splice(i,1);audioRender();}));return row;}));renderInspector();}
change('trackSelect',()=>{track=Number($('trackSelect').value);audioRender();});click('trackAdd',()=>{if(p.tracks.length>=64)throw Error('Лимит 64 звука');p.tracks.push({name:$('trackName').value||'Sound '+(p.tracks.length+1),notes:[]});track=p.tracks.length-1;audioRender();renderShell();});click('trackRename',()=>{p.tracks[track].name=$('trackName').value;audioRender();renderShell();});click('noteAdd',()=>{const t=p.tracks[track];if(t.notes.length>=256)throw Error('Лимит 256 нот');t.notes.push({hz:number('noteHz',0,12000),ms:number('noteMs',10,5000)});audioRender();});
function stopAudio(){musicVoice=null;musicLevel=-1;musicEffect=-1;audioEpoch++;audioNodes.forEach(n=>{try{n.stop();}catch(e){}});audioNodes=[];}
click('trackStop',stopAudio);click('trackPlay',async()=>{stopAudio();const epoch=audioEpoch,notes=p.tracks[track].notes.map(n=>({...n}));const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('Web Audio недоступен');if(!audioContext)audioContext=new C();await audioContext.resume();if(epoch!==audioEpoch||active!=='audio')return;let at=audioContext.currentTime+.02;for(const n of notes){const len=n.ms/1000;if(n.hz){const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='square';o.frequency.value=n.hz;g.gain.value=.045;o.connect(g);g.connect(audioContext.destination);o.start(at);o.stop(at+len);audioNodes.push(o);}at+=len;}});
function exportH(k){download(k==='all'?'vga_assets.h':k+'.h',S.header(p,k));}
click('assetExport',()=>exportH(kind));click('levelExport',()=>exportH('levels'));click('audioExport',()=>exportH('audio'));document.querySelectorAll('[data-header]').forEach(e=>e.onclick=guard(()=>exportH(e.dataset.header)));

change('projectName',()=>{p.name=$('projectName').value;counts();});click('projectSave',()=>{p.name=$('projectName').value;download('project.nesvga.json',S.serialize(p),'application/json');status('Проект сохранён локально');});
function renderGUI(){if(guiUI){guiUI.show();return;}if(!guiLoading)guiLoading=import('./gui-ui.mjs?v=0.33.0').then(m=>{guiUI=m.mountGUI({S,E,X,Demo:window.NESGUIDemo,getProject:()=>p,loadDemo:reset,download,onChange:renderShell,openGame:()=>show('engine')});if(active==='gui')guiUI.show();}).catch(e=>{guiLoading=null;status(e.message,true);});}
function renderCutscenes(){if(cutsceneUI){cutsceneUI.show();return;}if(!cutsceneLoading)cutsceneLoading=import('./cutscene-ui.mjs?v=0.33.0').then(m=>{cutsceneUI=m.mountCutscenes({S,E,X,Demo:window.NESCutsceneDemo,getProject:()=>p,loadDemo:reset,download,onChange:renderShell,openGame:l=>{engineLevel=l;engineObject=0;show("engine");engineState=E.start(p,l);engineDraw();}});if(active==='cutscenes'&&studioVisible)cutsceneUI.show();}).catch(e=>{cutsceneLoading=null;status(e.message,true);});}
function renderNPC(){if(npcUI){npcUI.show();return;}if(!npcLoading)npcLoading=import("./npc-ui.mjs?v=0.33.0").then(m=>{npcUI=m.mountNPC({S,E,X,Demo:window.NESNPCDemo,getProject:()=>p,loadDemo:reset,download,onChange:renderShell,openGame:l=>{engineLevel=l;engineObject=0;show("engine");}});if(active==="npc")npcUI.show();}).catch(e=>{npcLoading=null;txt("nqStatus",e.message);});}
function renderWorld(){if(worldUI){worldUI.show();return;}if(!worldLoading)worldLoading=import("./world-ui.mjs?v=0.33.0").then(m=>{worldUI=m.mountWorld({S,E,X,Demo:window.NESWorldDemo,getProject:()=>p,loadDemo:reset,download,onChange:renderShell,openGame:l=>{engineLevel=l;engineObject=0;show("engine");},openInventory:()=>show("inventory")});if(active==="world")worldUI.show();}).catch(e=>{worldLoading=null;txt("wgStatus",e.message);});}
function renderInventory(){if(inventoryUI){inventoryUI.show();return;}if(!inventoryLoading)inventoryLoading=import("./inventory-ui.mjs?v=0.34.0").then(m=>{inventoryUI=m.mountInventory({S,E,X,Demo:window.NESInventoryDemo,getProject:()=>p,loadDemo:reset,download,onChange:renderShell,openGame:l=>{engineLevel=l;engineObject=0;show("engine");},openEvents:()=>show("events")});if(active==="inventory")inventoryUI.show();}).catch(e=>{inventoryLoading=null;txt("ivStatus",e.message);});}
function renderEvents(){if(eventsUI){eventsUI.show();return;}if(!eventsLoading)eventsLoading=import("./event-ui.mjs?v=0.33.0").then(m=>{eventsUI=m.mountEvents({S,E,X,Demo:window.NESEventDemo,getProject:()=>p,loadDemo:reset,download,onChange:renderShell,openGame:(l,i)=>{engineLevel=l;engineObject=i;show("engine");}});if(active==="events")eventsUI.show();}).catch(e=>{eventsLoading=null;txt("evStatus",e.message);});}
function renderEntities(){if(entities){entities.show();return;}if(!entitiesLoading)entitiesLoading=import('./entity-ui.mjs?v=0.33.0').then(m=>{entities=m.mountEntities({S,E,X,Demo:window.NESEntityDemo,getProject:()=>p,loadDemo:reset,download,onChange:renderShell,openGame:(l,i)=>{engineLevel=l;engineObject=i;show('engine');}});if(active==='entities')entities.show();}).catch(e=>{entitiesLoading=null;txt('entStatus',e.message);});}
function renderActions(){if(actions){actions.show();return;}if(!actionsLoading)actionsLoading=import('./action-ui.mjs?v=0.33.0').then(m=>{actions=m.mountActions({S,E,J:E.actionEngine,X,Demo:window.NESActionDemo,getProject:()=>p,loadDemo:reset,download,onChange:renderShell,openGame:(l,i)=>{engineLevel=l;engineObject=i;show('engine');},openFSM:()=>show('fsm')});if(active==='actions')actions.show();}).catch(e=>{actionsLoading=null;txt('actStatus',e.message);});}
function renderObjects(){if(objectEngine){objectEngine.show();return;}if(!objectLoading)objectLoading=import('./object-engine-ui.mjs?v=0.33.0').then(m=>{objectEngine=m.mountObjectEngine({S,E,X,R:window.NESRuntimeLoader,getProject:()=>p,loadDemo:d=>{reset(d);show('objects');},openEngine:(l,i)=>{engineLevel=l;engineObject=i;show('engine');},download,status,onChange:renderShell});if(active==='objects')objectEngine.show();}).catch(e=>{objectLoading=null;txt('oeStatus',e.message);});}
function renderRuntime(){if(runtimeLoader){runtimeLoader.show();return;}if(!runtimeLoading)runtimeLoading=import('./runtime-loader-ui.mjs?v=0.23.0').then(m=>{runtimeLoader=m.mountRuntimeLoader({S,E,X,getProject:()=>p,loadDemo:d=>{reset(d);show('runtime');},download,status,onChange:renderShell});if(active==='runtime')runtimeLoader.show();}).catch(e=>{runtimeLoading=null;txt('rlStatus',e.message);});}
function nativeConfig(){return p.native||(p.native=B.config(p));}
function nativeTileCanvas(im,mask=false){
 const c=el('canvas');c.width=im.w;c.height=im.h;const ctx=c.getContext('2d');ctx.clearRect(0,0,im.w,im.h);
 for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){const v=im.p[y*im.w+x];if(mask&&!v)continue;ctx.fillStyle=p.palette[v];ctx.fillRect(x,y,1,1);}return c;
}
function nativeMapDraw(){
 const l=p.levels[nativeLevel],q=B.point(p,nativeLevel),c=$('nativeMap'),cell=Math.max(1,Math.min(16,Math.floor(960/Math.max(l.w,l.h))));c.width=l.w*cell;c.height=l.h*cell;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
 for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++){const i=y*l.w+x;ctx.drawImage(nativeTiles[l.map[i]],x*cell,y*cell,cell,cell);if(l.col[i]){ctx.fillStyle='#ff444466';ctx.fillRect(x*cell,y*cell,cell,cell);}}
 for(const [x,y,color] of [[q.sx,q.sy,'#7fe5c2'],[q.gx,q.gy,'#ffcd72']]){ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(x*cell+1,y*cell+1,Math.max(1,cell-2),Math.max(1,cell-2));}
}
function nativeDraw(){
 const c=$('nativeScreen'),ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle=p.palette[0];ctx.fillRect(0,0,B.W,B.H);
 const playing=!!nativeState;for(const id of ['nativeUp','nativeDown','nativeLeft','nativeRight','nativeStop'])$(id).disabled=!playing;
 if(!playing){txt('nativePlayStatus','Нажмите «Начать»; стрелки / WASD или кнопки.');return;}
 const s=nativeState,l=p.levels[s.level],q=B.point(p,s.level),cam=B.camera(p,s);
 for(let y=Math.floor(cam.y/16);y<Math.min(l.h,Math.ceil((cam.y+B.H)/16));y++)for(let x=Math.floor(cam.x/16);x<Math.min(l.w,Math.ceil((cam.x+B.W)/16));x++)ctx.drawImage(nativeTiles[l.map[y*l.w+x]],x*16-cam.x,y*16-cam.y);
 ctx.strokeStyle=p.palette[2];ctx.lineWidth=1;ctx.strokeRect(q.gx*16-cam.x+1,q.gy*16-cam.y+1,13,13);
 const im=p.sprites[B.config(p).sprite];ctx.drawImage(nativePlayer,s.x*16-cam.x+Math.floor((16-im.w)/2),s.y*16-cam.y+Math.floor((16-im.h)/2));
 txt('nativePlayStatus',(s.won?'Все уровни пройдены! · ':'')+l.name+' · X '+s.x+' Y '+s.y+' · шагов '+s.steps+' · пройдено '+s.cleared+'/'+p.levels.length);
}
function nativeRender(){
 const cfg=B.config(p),d=B.diagnose(p);nativeLevel=Math.min(nativeLevel,p.levels.length-1);
 options('nativeLevel',p.levels.map((l,i)=>[i,l.name]),nativeLevel);options('nativeSprite',p.sprites.map((im,i)=>[i,'#'+i+' · '+im.w+'×'+im.h]),cfg.sprite);options('nativeSound',[[-1,'Без звука'],...p.tracks.map((t,i)=>[i,t.name])],cfg.sound);
 const q=B.point(p,nativeLevel);for(const [id,k] of [['nativeSX','sx'],['nativeSY','sy'],['nativeGX','gx'],['nativeGY','gy']])$(id).value=String(q[k]);
 txt('nativeStatus',d.ok?'Маршруты проверены · '+p.levels.length+' уровней · 320×240 Indexed8':d.issues.join(' · '));$('nativeExport').disabled=$('nativeStart').disabled=!d.ok;
 $('nativeChecks').replaceChildren(...d.levels.map(q=>row([p.levels[q.i].name,q.sx+', '+q.sy,q.gx+', '+q.gy,q.msg||q.dist+' шагов минимум'])));
 txt('nativeMemory','Известные буферы: '+d.knownBufferBytes.toLocaleString('ru-RU')+' B · 2 framebuffer: '+d.framebufferBytes+' B · спрайты/тайлы: '+(d.spriteBytes+d.tileBytes)+' B · карта: '+d.mapBytes+' B. Без DMA, драйвера и прочих накладных расходов.');
 $('nativeCode').value=cfg.code||B.DEFAULT_LOGIC;
 nativeTiles=p.tiles.map(im=>nativeTileCanvas(im));nativePlayer=nativeTileCanvas(p.sprites[cfg.sprite],true);
 nativeMapDraw();nativeDraw();renderInspector();
}
function changeNative(){nativeState=null;stopAudio();nativeRender();}
change('nativeLevel',()=>{nativeLevel=Number($('nativeLevel').value);changeNative();});
change('nativeSprite',()=>{nativeConfig().sprite=Number($('nativeSprite').value);changeNative();});
change('nativeSound',()=>{nativeConfig().sound=Number($('nativeSound').value);changeNative();});
click('nativeApply',()=>{nativeConfig().points[nativeLevel]={sx:number('nativeSX',0,127),sy:number('nativeSY',0,127),gx:number('nativeGX',0,127),gy:number('nativeGY',0,127)};changeNative();});
click('nativeAuto',()=>{delete nativeConfig().points[nativeLevel];changeNative();});
$('nativeMap').onclick=guard(e=>{const l=p.levels[nativeLevel],[x,y]=xy($('nativeMap'),e,l.w,l.h);if(x<0||y<0||x>=l.w||y>=l.h)return;const q={...B.point(p,nativeLevel)};if($('nativePlace').value==='goal'){q.gx=x;q.gy=y;}else{q.sx=x;q.sy=y;}nativeConfig().points[nativeLevel]=q;changeNative();});
click('nativeDemo',()=>{if(confirm('Открыть оригинальную нативную игру без ROM? Несохранённые изменения будут потеряны.')){reset(B.demo());show('native');}});
click('nativeEditLevel',()=>{lev=nativeLevel;show('levels');});
function saveNativeCode(){const code=$('nativeCode').value;if(code.length>65536)throw Error('Лимит C++: 65536 символов');nativeConfig().code=code===B.DEFAULT_LOGIC?'':code;}
$('nativeCode').oninput=guard(saveNativeCode);
click('nativeCodeSave',()=>{saveNativeCode();status('C++ сохранён в проекте · предпросмотр работает на стандартных правилах');});
click('nativeCodeReset',()=>{if(confirm('Вернуть стандартные правила C++?')){nativeConfig().code='';nativeRender();}});
click('nativeSaveProject',()=>{saveNativeCode();download('native-project.nesvga.json',S.serialize(p),'application/json');status('Проект сохранён без ROM');});
click('nativeExport',()=>{saveNativeCode();download('NativeGame.zip',B.zip(B.files(p)),'application/zip');status('NativeGame.zip · C++ / VGA ресурсы / карта / звук · без ROM');});
click('nativeStart',()=>{const d=B.diagnose(p);if(!d.ok)throw Error(d.issues.join('; '));nativeState=B.start(p);nativeDraw();$('nativeScreen').focus?.();});
click('nativeStop',()=>{nativeState=null;stopAudio();nativeDraw();});
async function nativeChime(){
 const t=p.tracks[B.config(p).sound],C=window.AudioContext||window.webkitAudioContext;if(!t||!C)return;stopAudio();const epoch=audioEpoch;
 if(!audioContext)audioContext=new C();await audioContext.resume();if(epoch!==audioEpoch||active!=='native'||!nativeState)return;
 let at=audioContext.currentTime+.02;for(const n of t.notes){const len=n.ms/1000;if(n.hz){const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='square';o.frequency.value=n.hz;g.gain.value=.045;o.connect(g);g.connect(audioContext.destination);o.start(at);o.stop(at+len);audioNodes.push(o);}at+=len;}
}
function nativeMove(i){if(!nativeState)return;const e=B.step(p,nativeState,i);nativeDraw();if(e==='level'||e==='win')nativeChime().catch(()=>{});}
for(const [id,i] of [['nativeUp',1],['nativeDown',2],['nativeLeft',3],['nativeRight',4]])click(id,()=>nativeMove(i));
$('nativeScreen').onkeydown=guard(e=>{const i={ArrowUp:1,ArrowDown:2,ArrowLeft:3,ArrowRight:4,w:1,s:2,a:3,d:4}[e.key];if(i){e.preventDefault();nativeMove(i);}else if(e.key==='r'&&B.diagnose(p).ok){nativeState=B.start(p);nativeDraw();}});
const typeNames={coin:'Жетон',enemy:'Патруль',hazard:'Опасность',trigger:'Триггер'};
function engineCfg(){return p.platformer||(p.platformer=E.config(p));}
function engineScene(){const c=engineCfg();return c.levels[engineLevel]||(c.levels[engineLevel]=E.level(p,engineLevel));}
function engineStop(clear=false){if(clear)engineGUI=null;engineRunning=false;if(engineRAF&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(engineRAF);engineRAF=0;engineKeys.clear();engineJumpQueued=engineFireQueued=false;engineLast=engineAcc=0;if(clear){engineState=null;engineLog=[];}if(active==='engine')stopAudio();}
let enginePlatform=0;
function engineDrawMap(){
 const l=p.levels[engineLevel],q=E.level(p,engineLevel),c=$('engineMap'),cell=Math.max(1,Math.min(16,Math.floor(960/Math.max(l.w,l.h))));c.width=l.w*cell;c.height=l.h*cell;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
 for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++){const k=y*l.w+x;ctx.drawImage(engineTiles[l.map[k]],x*cell,y*cell,cell,cell);if(l.col[k]){ctx.fillStyle='#fb6b6b55';ctx.fillRect(x*cell,y*cell,cell,cell);}}
 for(const [x,y,color] of [[q.sx,q.sy,'#7fe5c2'],[q.gx,q.gy,'#ffcd72']]){ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(x*cell+1,y*cell+1,Math.max(1,cell-2),Math.max(1,cell-2));}
 for(const [i,d] of (q.platforms||[]).entries()){
  const scale=cell/16;
  ctx.strokeStyle=i===enginePlatform?'#fff':'#78e6ff';
  ctx.strokeRect(Math.min(d.x,d.toX)*scale,Math.min(d.y,d.toY)*scale,(Math.abs(d.x-d.toX)+d.width)*scale,(Math.abs(d.y-d.toY)+16)*scale);
  for(let offset=0;offset<d.width;offset+=16)ctx.drawImage(engineTiles[d.tile],(d.x+offset)*scale,d.y*scale,cell,cell);
 }
 q.objects.forEach((o,i)=>{const a=engineSprites[o.sprite];ctx.drawImage(a,o.x*cell+1,o.y*cell+1,Math.max(1,cell-2),Math.max(1,cell-2));ctx.strokeStyle=i===engineObject?'#fff':o.type==='enemy'||o.type==='hazard'?'#ff8e76':'#a4d4ff';ctx.lineWidth=1;ctx.strokeRect(o.x*cell+1,o.y*cell+1,Math.max(1,cell-2),Math.max(1,cell-2));});
}
// Один браузерный квадратный голос; выбор частоты совпадает с C++.
let musicVoice=null,musicLevel=-1,musicEffect=-1,musicAt=0,effectAt=0;
function engineAudioWake(){
    if(!Music.hasMusic(p)||$('engineMute').checked)return;
    const C=window.AudioContext||window.webkitAudioContext;
    if(!C)return;
    try{
        if(!audioContext)audioContext=new C();
        audioContext.resume().catch(()=>{});
    }catch(error){ /* Browser may block audio until a user gesture. */ }
}
function engineMusicTick(now){
    if(!Music.hasMusic(p)||!engineState||$('engineMute').checked||!audioContext||audioContext.state!=='running')return;
    if(musicLevel!==engineState.level){
        musicLevel=engineState.level;
        musicAt=now;
    }
    const id=E.level(p,musicLevel).musicTrack??-1;
    const next=Music.selectTone(p.tracks,id,Math.max(0,now-musicAt),musicEffect,Math.max(0,now-effectAt));
    if(next.source!=='effect')musicEffect=-1;
    if(!musicVoice){
        const oscillator=audioContext.createOscillator(),gain=audioContext.createGain();
        oscillator.type='square';
        gain.gain.value=0;
        oscillator.connect(gain);gain.connect(audioContext.destination);
        oscillator.start();audioNodes.push(oscillator);
        musicVoice={oscillator,gain};
    }
    if(next.hz)musicVoice.oscillator.frequency.value=next.hz;
    musicVoice.gain.gain.value=next.hz ? 0.035 : 0;
}
function engineSound(id,forceLegacy=false){
 if(!forceLegacy&&Music.hasMusic(p)&&engineRunning&&!$('engineMute').checked){
    musicEffect=id;effectAt=performance.now();return;
 }
 const t=p.tracks[id],C=window.AudioContext||window.webkitAudioContext;if(!t||!C||$('engineMute').checked)return;
 stopAudio();const epoch=audioEpoch;(async()=>{if(!audioContext)audioContext=new C();await audioContext.resume();if(epoch!==audioEpoch||active!=='engine'||!engineState)return;
 let at=audioContext.currentTime+.015;for(const n of t.notes){const len=n.ms/1000;if(n.hz){const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='square';o.frequency.value=n.hz;g.gain.value=.04;o.connect(g);g.connect(audioContext.destination);o.start(at);o.stop(at+len);audioNodes.push(o);}at+=len;}})().catch(()=>{});
}
function engineQuestDraw(s){
 const N=E.npc,enabled=N.used(p);$('engineNPCBar').hidden=!enabled;if(!enabled||!s){$('engineDialogue').hidden=true;return;}const d=N.node(p,s.talkNode),n=N.nearest(p,s),dlg=!!d;$('engineDialogue').hidden=!dlg;
 $('engineTalk').disabled=!dlg&&(!n||s.won||s.over);txt('engineTalk',dlg?'T · Закрыть':n?'T · '+n.name:'T · Подойдите к NPC');
 txt('engineQuestJournal',N.config(p).quests.map(q=>q.title+': '+N.states[s.progress.quests[q.id]]).join(' · '));if(!d)return;
 txt('engineSpeaker',N.npc(p,s.talkNPC).name);txt('engineDialogueText',d.text);for(let i=0;i<4;i++){const o=d.choices[i],b=$('engineAnswer'+i);b.hidden=!o;b.disabled=!o||!N.available(p,s,o);b.textContent=o?(i+1)+'. '+o.label:'';}
}
function engineDraw(){
 const cv=$('engineScreen'),ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle=p.palette[0];ctx.fillRect(0,0,E.W,E.H);
 $('enginePause').disabled=!engineRunning;$('enginePlay').disabled=engineRunning||$('engineRestart').disabled;
 const s=engineState;const G=E.gui;
 if($('engineGuiBar'))$('engineGuiBar').hidden=!G?.used(p);
 if(G?.used(p)){if(!engineGUI)engineGUI=G.start(p);G.sync(engineGUI,s);txt('engineGuiStatus',engineGUI.screen.toUpperCase());if(engineGUI.screen!=='game'){$('engineNPCBar').hidden=true;$('engineDialogue').hidden=true;$('engineInventoryBar').hidden=true;$('engineCutscene').hidden=true;G.drawMenu(ctx,p,engineGUI,s);txt('engineHud',engineGUI.screen+' · W/S · Enter · P');return;} $('engineInventoryBar').hidden=!E.inventory.used(p);}
 const cine=s?E.cutscenes.frame(p,s):null;$('engineCutscene').hidden=!cine;txt('engineCutscene',cine?'CUTSCENE · '+cine.time+' ticks · '+cine.caption:'');engineQuestDraw(s);txt('engineInventoryHud',s?.progress?p.inventory.items.filter(t=>s.progress.qty[t.id]).map(t=>t.name+' ×'+s.progress.qty[t.id]+(t.id===s.progress.equipped?' [E]':'')).join(' · ')+' | HP '+s.hp+'/'+E.inventory.maxHealth(p,s)+' | DMG '+E.inventory.damage(p,s)+' | CP '+(s.saved.level+1)+':'+s.saved.x+','+s.saved.y:'');if(!s){txt('engineHud','Начните игру или выполните один тик.');txt('engineEvents','');txt('engineRuleState','');return;}
 const l=p.levels[s.level],q=E.level(p,s.level),c=E.config(p),cam=cine?.camera||E.camera(p,s);
 for(let y=Math.floor(cam.y/16);y<Math.min(l.h,Math.ceil((cam.y+E.H)/16));y++)for(let x=Math.floor(cam.x/16);x<Math.min(l.w,Math.ceil((cam.x+E.W)/16));x++)ctx.drawImage(engineTiles[E.tileAt(p,s,x,y)],x*16-cam.x,y*16-cam.y);
 for(const [i,d] of (q.platforms||[]).entries()){
  const a=s.platforms[i];
  if(a.active)for(let offset=0;offset<d.width;offset+=16)ctx.drawImage(engineTiles[d.tile],a.x+offset-cam.x,a.y-cam.y);
 }
 ctx.lineWidth=2;if(E.world.used(p)){for(const r of E.world.config(p).portals)if(r.from===s.level){ctx.strokeStyle=p.palette[E.world.allowed(s,r)?2:8];ctx.strokeRect(r.x*16-cam.x+1,r.y*16-cam.y+1,13,13);}}else{ctx.strokeStyle=p.palette[(s.remaining||!s.gate)?8:2];ctx.strokeRect(q.gx*16-cam.x+1,q.gy*16-cam.y+1,13,13);}
 const draw=(x,y,id)=>{const im=p.sprites[id],a=engineSprites[id];ctx.drawImage(a,x-cam.x+Math.trunc((12-im.w)/2),y-cam.y+Math.trunc((14-im.h)/2));};
 q.objects.forEach((o,i)=>{
  const a=s.objects[i];
  if(!E.objectEngine.active(a))return;
  draw(a.x,a.y,E.objectEngine.frame(o,a,s,c.animTicks));
  const maximum=E.entitySystem.at(p,s.level,i)?.health||0;
  if(o.type==='enemy'&&maximum>1){
   const x=a.x-cam.x,y=a.y-cam.y-5;
   ctx.fillStyle=p.palette[8];ctx.fillRect(x,y,12,3);
   ctx.fillStyle=p.palette[2];ctx.fillRect(x,y,Math.floor(12*a.hp/maximum),3);
  }
 });
 ctx.fillStyle=p.palette[2];for(const b of s.pulses)if(b.ttl)ctx.fillRect(b.x-cam.x,b.y-cam.y,4,4);
 ctx.fillStyle=p.palette[8];for(const b of s.hostileShots||[])if(b.ttl)ctx.fillRect(b.x-cam.x,b.y-cam.y,4,4);
 if(E.npc.used(p))for(const n of E.npc.config(p).npcs)if(n.level===s.level)draw(n.x*16+2,n.y*16+2,n.sprite);
 draw(s.x,s.y,E.playerFrame(p,s));
 if(cine?.actor)draw(cine.actor.x,cine.actor.y,cine.actor.sprite);
 if(E.gui?.used(p))E.gui.drawHUD(ctx,p,s);
 if(cine?.caption){ctx.fillStyle='#101923';ctx.fillRect(0,184,320,56);ctx.fillStyle='#e7ecff';ctx.font='8px monospace';for(let i=0;i<cine.caption.length;i+=36)ctx.fillText(cine.caption.slice(i,i+36),4,198+i/36*12);}
 txt('engineHud',(s.won?'Игра пройдена! · ':s.over?'Игра окончена · ':'')+l.name+' · '+(s.level+1)+'/'+p.levels.length+' · Очки '+s.score+' · Жизни '+s.lives+(s.hp!==undefined?' · HP '+s.hp+' / '+E.entitySystem.config(p).player.health+' · Защита '+s.invulnerability:'')+' · Ключи '+s.remaining+' · Тик '+s.tick+' · X '+s.x+' Y '+s.y+' vy '+s.vy);
 txt('engineEvents',engineLog.slice(-6).join(' · '));
 txt('engineRuleState',(V.rules(p).length||E.eventSystem.used(p))?'Замок: '+(s.gate?'открыт':'закрыт')+' · '+s.vars.map((v,i)=>'V'+i+'='+v).join(' · ')+' · Импульсы '+s.pulses.filter(b=>b.ttl).length:'');
}
function engineAdvance(input){if(E.gui?.used(p)&&engineGUI?.screen!=='game')return;
 if(!engineState){if(!E.diagnose(p).ok)throw Error('Исправьте ошибки сцены');engineState=E.start(p);}
 const e=E.step(p,engineState,input);if(e.flags){const names={jump:'прыжок',coin:'жетон',trigger:'триггер',hurt:'урон',next:'новый уровень',win:'победа',over:'конец игры'};for(const [k,v] of Object.entries(E.EVENTS))if(e.flags&v)engineLog.push(engineState.tick+': '+names[k]);}if(e.ruleCount)engineLog.push(engineState.tick+': правил '+e.ruleCount+' · #'+(e.lastRule+1));if(e.shots||e.hits)engineLog.push(engineState.tick+': импульсы '+e.shots+' / попадания '+e.hits);if(e.actionCount||e.enemyHits)engineLog.push(engineState.tick+': FSM '+e.stateChanges+' · действий '+e.actionCount+' · вражеских выстрелов '+e.enemyShots+' · попаданий '+e.enemyHits+' · spawn '+e.spawns);if(e.enemyDamage||e.damageTaken||e.entityDeaths)engineLog.push(engineState.tick+': урон игроку '+e.damageTaken+' · врагам '+e.enemyDamage+' · побеждено '+e.entityDeaths);if(e.eventCount)engineLog.push(engineState.tick+': события '+e.eventCount+' · двери Δ '+e.doorsChanged+' · занято '+e.doorBlocked);if(e.itemsGranted||e.itemsSpent||e.unlocks||e.checkpointObject>=0)engineLog.push(engineState.tick+': инвентарь +'+e.itemsGranted+' / -'+e.itemsSpent+' · замки '+e.unlocks+(e.checkpointObject>=0?' · CHECKPOINT':''));if(e.portal!==undefined)engineLog.push(engineState.tick+': портал P'+e.portal+(e.portalBlocked?' BLOCKED':' → '+p.levels[engineState.level].name));if(engineLog.length>64)engineLog.splice(0,engineLog.length-64);if(e.sound>=0)engineSound(e.sound);
 if(engineState.won||engineState.over){if(Music.hasMusic(p)){stopAudio();if(e.sound>=0)engineSound(e.sound,true);}if(engineGUI)E.gui.sync(engineGUI,engineState);engineRunning=false;engineKeys.clear();}
}
function engineLoop(now){
 if(!engineRunning||active!=='engine'||!studioVisible){engineStop();return;}
 if(!engineLast)engineLast=now;engineAcc+=Math.min(66.668,now-engineLast);engineLast=now;
 for(let n=0;engineAcc>=16.667&&n<4&&engineRunning;n++){engineAdvance({left:engineKeys.has('left'),right:engineKeys.has('right'),jump:engineJumpQueued,fire:engineFireQueued});engineJumpQueued=engineFireQueued=false;engineAcc-=16.667;}
 if(engineRunning)engineMusicTick(now);
 engineDraw();if(engineRunning)engineRAF=requestAnimationFrame(engineLoop);else engineRAF=0;
}
function engineRender(){
 $('engineInventoryBar').hidden=!E.inventory.used(p);
 const c=E.config(p),d=E.diagnose(p);engineLevel=Math.min(engineLevel,p.levels.length-1);const q=E.level(p,engineLevel),l=p.levels[engineLevel];
 const sprites=p.sprites.map((a,i)=>[i,'#'+i+' · '+a.w+'×'+a.h]),sounds=[[-1,'Без звука'],...p.tracks.map((a,i)=>[i,a.name])];
 options('engineLevel',p.levels.map((a,i)=>[i,a.name]),engineLevel);if($('engineLevelMusic'))options('engineLevelMusic',sounds,q.musicTrack??-1);options('engineHero',sprites,c.sprite);
 if($('enginePoseEnable')){
  $('enginePoseEnable').checked=!!c.playerAnimation;
  for(const key of ['idle','walk','jump','fall','hurt']){
   const a=c.playerAnimation?.[key]||{sprite:c.sprite,frames:key==='walk'?c.frames:1};
   options('enginePose_'+key,sprites,a.sprite);$('enginePoseCount_'+key).value=String(a.frames);
   options('enginePoseClip_'+key,[['','Обычные кадры'],...(p.spriteClips||[]).filter(clip=>clip.mode==='loop').map(clip=>[clip.name,clip.name])],a.clip||'');
  }
  $('enginePoseHurtTicks').value=String(c.playerAnimation?.hurtTicks||12);
 }
 for(const [id,k] of [['engineFrames','frames'],['engineAnimTicks','animTicks'],['engineLives','lives'],['engineSpeed','speed'],['engineJumpSpeed','jump'],['engineGravity','gravity'],['engineFall','maxFall']])$(id).value=String(c[k]);
 for(const [id,k] of [['engineJumpSound','jumpSound'],['engineHurtSound','hurtSound'],['engineGoalSound','goalSound']])options(id,sounds,c[k]);
 for(const [id,k] of [['engineSX','sx'],['engineSY','sy'],['engineGX','gx'],['engineGY','gy']])$(id).value=String(q[k]);
 if($('enginePlatformSelect')){
  const list=q.platforms||[];
  enginePlatform=Math.max(0,Math.min(enginePlatform,list.length-1));
  options('enginePlatformSelect',list.length?list.map((d,i)=>[i,'#'+(i+1)+' · '+d.x+','+d.y+' → '+d.toX+','+d.toY]):[[-1,'Нет платформ']],list.length?enginePlatform:-1);
  const a=list[enginePlatform]||{x:0,y:0,toX:0,toY:0,width:16,speed:1,tile:0,triggerVar:-1,onTicks:120,offTicks:0};
  options('enginePlatformTile',p.tiles.map((_,i)=>[i,'#'+i]),a.tile);
  for(const [id,key] of platformFields)$('enginePlatform'+id).value=String(a[key]);
  $('enginePlatformAdd').disabled=list.length>=8;
  $('enginePlatformApply').disabled=$('enginePlatformDelete').disabled=!list.length;
 }
 if($('engineBossPanel')){
  const boss=expeditionBoss(p);
  $('engineBossPanel').hidden=!boss;
  if(boss){
   $('engineBossHP').value=boss.type.health;
   $('engineBossCharge').value=boss.charge.minAge;
   $('engineBossRage').value=boss.low[0].value;
   $('engineBossShot').value=boss.shot.b;
   $('engineBossRageShot').value=boss.rageShot.b;
  }
 }
 const valid=q.objects.length>0;engineObject=Math.max(0,Math.min(engineObject,q.objects.length-1));
 options('engineObject',valid?q.objects.map((o,i)=>[i,(i+1)+' · '+typeNames[o.type]+' ('+o.x+', '+o.y+')']):[[-1,'Нет объектов']],valid?engineObject:-1);
 const o=q.objects[engineObject]||{type:'coin',x:q.sx,y:q.sy,sprite:0,frames:1,required:false,range:0,speed:1,sound:-1};
 $('engineType').value=o.type;$('engineRequired').checked=o.required;options('engineOSprite',sprites,o.sprite);options('engineOSound',sounds,o.sound);
 for(const [id,k] of [['engineOX','x'],['engineOY','y'],['engineOFrames','frames'],['engineRange','range'],['engineOSpeed','speed']])$(id).value=String(o[k]);
 for(const id of ['engineObject','engineDelete','engineApplyObject','engineType','engineRequired','engineOSprite','engineOSound','engineOX','engineOY','engineOFrames','engineRange','engineOSpeed'])$(id).disabled=!valid;
 $('engineAdd').disabled=q.objects.length>=E.MAX_OBJECTS;
 $('engineObjectRows').replaceChildren(...q.objects.map((o,i)=>{const r=row([i+1,typeNames[o.type],o.x+', '+o.y,'#'+o.sprite+' × '+o.frames,o.required?'Да':'—']);r.onclick=guard(()=>{engineObject=i;engineChange();});return r;}));
 txt('engineStatus',d.ok?'Геометрия проверена · '+p.levels.length+' уровней · '+d.objects+' объектов · 60 тиков/с'+(d.warnings.length?' · Внимание: '+d.warnings.join('; '):''):d.issues.join(' · '));
 $('engineRestart').disabled=$('engineStep').disabled=!d.ok;$('engineExport').disabled=!d.ok||!!((V.rules(p).length||E.objectEngine.used(p))&&c.code);for(const id of ['engineLeft','engineRight','engineJump','engineFire'])$(id).disabled=!d.ok;
 txt('engineMemory','Известные буферы: '+(E.W*E.H*2+d.pixelBytes+d.mapBytes).toLocaleString('ru-RU')+' B (кадры, пиксели, карта; без драйвера, DMA, метаданных и состояния).');
 $('engineCode').value=c.code||X.CPP;engineTiles=p.tiles.map(im=>nativeTileCanvas(im));engineSprites=p.sprites.map(im=>nativeTileCanvas(im,true));engineDrawMap();engineDraw();renderInspector();
}
function engineChange(){engineStop(true);engineRender();}
if($('robotAnimDemo'))click('robotAnimDemo',async()=>{
 if(!confirm('Открыть анимированного Робота-исследователя? Несохранённые изменения будут потеряны.'))return;
 const button=$('robotAnimDemo');button.disabled=true;
 try{const response=await fetch('examples/robot-explorer-animation.nesvga.json');if(!response.ok)throw Error('Не удалось открыть демо: '+response.status);const data=S.load(await response.text());if(!E.diagnose(data.p).ok)throw Error('Демо не прошло диагностику');reset(data);show('engine');}finally{button.disabled=false;}
});
if($('robotGuardDemo'))click('robotGuardDemo',async()=>{
 if(!confirm('Открыть учебную комнату охранника? Несохранённые изменения будут потеряны.'))return;
 const button=$('robotGuardDemo');button.disabled=true;
 try{const response=await fetch('examples/robot-guard-room.nesvga.json');if(!response.ok)throw Error('Не удалось открыть демо: '+response.status);const data=S.load(await response.text());if(!E.diagnose(data.p).ok)throw Error('Демо не прошло диагностику');reset(data);show('engine');}finally{button.disabled=false;}
});
if($('robotMusicDemo'))click('robotMusicDemo',async()=>{
 if(!confirm('Открыть музыкальную версию Робота-исследователя? Несохранённые изменения будут потеряны.'))return;
 const button=$('robotMusicDemo');button.disabled=true;
 try{const response=await fetch('examples/robot-explorer-music.nesvga.json');if(!response.ok)throw Error('Не удалось открыть демо: '+response.status);const data=S.load(await response.text());if(!E.diagnose(data.p).ok)throw Error('Демо не прошло диагностику');reset(data);show('engine');}finally{button.disabled=false;}
});
const platformFields=[['X','x'],['Y','y'],['ToX','toX'],['ToY','toY'],['Width','width'],['Speed','speed'],['Tile','tile'],['Trigger','triggerVar'],['On','onTicks'],['Off','offTicks']];
function expeditionBoss(project){
 const type=project.entitySystem?.types.find(t=>t.name==='Relay_Sentinel'&&t.machine);
 if(!type)return null;
 const sensors=project.eventSystem?.sensors.filter(r=>r.type===type.id)||[];
 const charge=sensors.find(r=>r.from===1&&r.to===2&&r.condition==='elapsed');
 const low=sensors.filter(r=>r.to===3&&r.condition==='lowHp');
 const shot=type.actions.find(r=>r.state===2&&r.phase==='enter'&&r.kind==='shot');
 const rageShot=type.actions.find(r=>r.state===3&&r.phase==='enter'&&r.kind==='shot');
 return charge&&low.length&&shot&&rageShot?{type,charge,low,shot,rageShot}:null;
}
if($('robotExpeditionDemo'))click('robotExpeditionDemo',async()=>{
 if(!confirm('Открыть экспедицию Робота-исследователя? Несохранённые изменения будут потеряны.'))return;
 const button=$('robotExpeditionDemo');button.disabled=true;
 try{
  const response=await fetch('examples/robot-expedition.nesvga.json');
  if(!response.ok)throw Error('Не удалось открыть демо: '+response.status);
  const data=S.load(await response.text());
  if(!E.diagnose(data.p).ok)throw Error('Демо не прошло диагностику');
  reset(data);show('engine');
 }finally{button.disabled=false;}
});
if($('robotCampaignDemo'))click('robotCampaignDemo',async()=>{
 if(!confirm('Открыть кампанию из четырёх миров Робота-исследователя? Несохранённые изменения будут потеряны.'))return;
 const button=$('robotCampaignDemo');button.disabled=true;
 try{
  const response=await fetch('examples/robot-campaign.nesvga.json');
  if(!response.ok)throw Error('Не удалось открыть демо: '+response.status);
  const data=S.load(await response.text());
  if(!E.diagnose(data.p).ok)throw Error('Демо не прошло диагностику');
  reset(data);show('engine');
 }finally{button.disabled=false;}
});
if($('engineBossApply')){
 click('engineBossEntities',()=>show('entities'));
 click('engineBossEvents',()=>show('events'));
 click('engineBossApply',()=>{
  const next=structuredClone(p),boss=expeditionBoss(next);
  if(!boss)return;
  boss.type.health=number('engineBossHP',2,255);
  boss.charge.minAge=number('engineBossCharge',1,600);
  const threshold=number('engineBossRage',1,boss.type.health-1);
  for(const sensor of boss.low)sensor.value=threshold;
  boss.shot.b=number('engineBossShot',1,6);
  boss.rageShot.b=number('engineBossRageShot',1,6);
  S.validate(next);p=next;engineChange();
 });
}
if($('robotPlatformsDemo'))click('robotPlatformsDemo',async()=>{
 if(!confirm('Открыть испытательную станцию платформ? Несохранённые изменения будут потеряны.'))return;
 const button=$('robotPlatformsDemo');button.disabled=true;
 try{
  const response=await fetch('examples/robot-platform-room.nesvga.json');
  if(!response.ok)throw Error('Не удалось открыть демо: '+response.status);
  const data=S.load(await response.text());
  if(!E.diagnose(data.p).ok)throw Error('Демо не прошло диагностику');
  reset(data);show('engine');
 }finally{button.disabled=false;}
});
function updatePlatforms(list){
 const q=engineScene(),old=q.platforms;
 q.platforms=list;
 try{
  const d=E.diagnose(p);
  if(!d.ok)throw Error(d.issues.join('; '));
 }catch(e){if(old===undefined)delete q.platforms;else q.platforms=old;throw e;}
 engineChange();
}
if($('enginePlatformSelect')){
 change('enginePlatformSelect',()=>{enginePlatform=Number($('enginePlatformSelect').value);engineChange();});
 click('enginePlatformAdd',()=>{
  const q=engineScene(),l=p.levels[engineLevel],list=q.platforms||[];
  if(list.length>=8)throw Error('Лимит 8 платформ');
  for(let y=16;y<l.h*16-16;y+=16)for(let x=0;x<l.w*16-16;x+=16){
   const a={x,y,toX:x+16,toY:y,width:16,speed:1,tile:0,triggerVar:-1,onTicks:120,offTicks:0};
   if(E.solid(l,x,y,32,16)||list.some(b=>x<Math.max(b.x,b.toX)+b.width&&x+32>Math.min(b.x,b.toX)&&y<Math.max(b.y,b.toY)+16&&y+16>Math.min(b.y,b.toY)))continue;
   enginePlatform=list.length;updatePlatforms([...list,a]);return;
  }
  throw Error('Нет свободного места для маршрута');
 });
 click('enginePlatformDelete',()=>updatePlatforms((engineScene().platforms||[]).filter((_,i)=>i!==enginePlatform)));
 click('enginePlatformApply',()=>{
  const list=[...(engineScene().platforms||[])];
  if(!list[enginePlatform])return;
  list[enginePlatform]=Object.fromEntries(platformFields.map(([id,key])=>[key,Number($('enginePlatform'+id).value)]));
  updatePlatforms(list);
 });
}
if($('robotEventsDemo'))click('robotEventsDemo',async()=>{
 if(!confirm('Открыть релейную станцию Робота-исследователя? Несохранённые изменения будут потеряны.'))return;
 const button=$('robotEventsDemo');button.disabled=true;
 try{const response=await fetch('examples/robot-event-room.nesvga.json');if(!response.ok)throw Error('Не удалось открыть демо: '+response.status);const data=S.load(await response.text());if(!E.diagnose(data.p).ok)throw Error('Демо не прошло диагностику');reset(data);show('engine');}finally{button.disabled=false;}
});
if($('engineMusicApply'))click('engineMusicApply',()=>{
    const scene=engineScene(),id=Number($('engineLevelMusic').value);
    if(id<0)delete scene.musicTrack;else scene.musicTrack=id;
    S.validate(p);engineChange();
});
if($('engineMusicEdit'))click('engineMusicEdit',()=>{
    const id=Number($('engineLevelMusic').value);
    if(id>=0)track=id;
    show('audio');
});
if($('enginePoseApply'))click('enginePoseApply',()=>{
 const c=engineCfg(),old=c.playerAnimation;
 if(!$('enginePoseEnable').checked){delete c.playerAnimation;engineChange();return;}
 const a={hurtTicks:number('enginePoseHurtTicks',1,60)};
 for(const key of ['idle','walk','jump','fall','hurt']){
  const sprite=Number($('enginePose_'+key).value);
  a[key]={sprite,frames:engineFrameRange('enginePoseCount_'+key,sprite)};
  const clip=$('enginePoseClip_'+key).value;if(clip)a[key].clip=clip;
 }
 c.playerAnimation=a;
 try{const d=E.diagnose(p);if(!d.ok)throw Error(d.issues.join('; '));}catch(e){if(old)c.playerAnimation=old;else delete c.playerAnimation;throw e;}
 engineChange();
});
click('robotDemo',async()=>{if(!confirm('Открыть учебную игру Робот-исследователь? Несохранённые изменения будут потеряны.'))return;const button=$('robotDemo');button.disabled=true;try{const response=await fetch('examples/robot-explorer.nesvga.json');if(!response.ok)throw Error('Не удалось открыть демо: '+response.status);const data=S.load(await response.text());if(!E.diagnose(data.p).ok)throw Error('Демо не прошло диагностику');reset(data);show('engine');}finally{button.disabled=false;}});
click('engineDemo',()=>{if(confirm('Открыть оригинальную платформенную игру? Несохранённые изменения будут потеряны.')){reset(E.demo());show('engine');}});
click('engineBehaviors',()=>show('objects'));
click('engineEditMap',()=>{lev=engineLevel;show('levels');});
change('engineLevel',()=>{engineLevel=Number($('engineLevel').value);engineObject=0;engineChange();});
change('engineObject',()=>{engineObject=Number($('engineObject').value);engineChange();});
click('engineApplyPoints',()=>{const q=engineScene(),v={sx:number('engineSX',0,127),sy:number('engineSY',0,127),gx:number('engineGX',0,127),gy:number('engineGY',0,127)};Object.assign(q,v);engineChange();});
click('engineAutoPoints',()=>{const c=engineCfg(),old=E.level(p,engineLevel);delete c.levels[engineLevel];const q=E.level(p,engineLevel);c.levels[engineLevel]={...old,sx:q.sx,sy:q.sy,gx:q.gx,gy:q.gy};engineChange();});
$('engineMap').onclick=guard(e=>{const l=p.levels[engineLevel],[x,y]=xy($('engineMap'),e,l.w,l.h);if(x<0||x>=l.w||y<0||y>=l.h)return;const q=engineScene(),before=structuredClone(q),mode=$('enginePlace').value;if(mode==='goal'){q.gx=x;q.gy=y;}else if(mode==='object'){const o=q.objects[engineObject];if(!o)throw Error('Сначала добавьте объект');o.x=x;o.y=y;}else{q.sx=x;q.sy=y;}try{S.validate(p);}catch(e){engineCfg().levels[engineLevel]=before;throw e;}engineChange();});
click('engineAdd',()=>{const q=engineScene();if(q.objects.length>=E.MAX_OBJECTS)throw Error('Лимит 64 объекта');q.objects.push({type:'coin',x:q.sx,y:q.sy,sprite:0,frames:1,required:false,range:1,speed:1,sound:-1});engineObject=q.objects.length-1;engineChange();});
click('engineDelete',()=>{const rs=V.rules(p),next=V.deleteObject(rs,engineLevel,engineObject);const bc=p.behaviorCompare,bn=bc?window.NESBehaviorSchema.deleteObject(bc,engineLevel,engineObject):null;const ac=p.actionEngine,an=ac?E.actionEngine.deleteObject(ac,engineLevel,engineObject):null;const ec=p.entitySystem,en=ec?E.entitySystem.deleteObject(ec,engineLevel,engineObject):null;const uc=p.eventSystem,un=uc?E.eventSystem.deleteObject(uc,engineLevel,engineObject):null;const ic=p.inventory,inext=ic?E.inventory.deleteObject(ic,engineLevel,engineObject):null;if((next.length<rs.length||(bc&&bn.mappings.length<bc.mappings.length)||(ac&&(an.bindings.length<ac.bindings.length||an.dormant.length<ac.dormant.length||an.actions.length<ac.actions.length))||(ec&&en.bindings.length<ec.bindings.length)||(uc&&un.rules.length<uc.rules.length)||(ic&&(inext.pickups.length<ic.pickups.length||inext.checkpoints.length<ic.checkpoints.length)))&&!confirm('Удалить объект и связанные правила / RAM-сопоставления / FSM-действия / тип / предмет / checkpoint?'))return;engineScene().objects.splice(engineObject,1);if(ac)p.actionEngine=an;if(ec)p.entitySystem=en;if(uc)p.eventSystem=un;if(ic)p.inventory=inext;if(bc)p.behaviorCompare=bn;if(rs.length)engineCfg().rules=next;engineChange();});
function engineFrameRange(id,base){const n=number(id,1,8);if(base+n>p.sprites.length)throw Error('Последовательность кадров выходит за коллекцию спрайтов');return n;}
click('engineApplyObject',()=>{const q=engineScene(),sprite=Number($('engineOSprite').value),type=$('engineType').value,o={type,x:number('engineOX',0,127),y:number('engineOY',0,127),sprite,frames:engineFrameRange('engineOFrames',sprite),required:(type==='coin'||type==='trigger')&&$('engineRequired').checked,range:number('engineRange',0,8),speed:number('engineOSpeed',1,3),sound:Number($('engineOSound').value)};if(!q.objects[engineObject])throw Error('Нет объекта');const old=q.objects[engineObject];if(old.behavior){if(o.type!=='enemy'&&old.behavior.ai!=='idle')throw Error('Сначала удалите несовместимый AI профиль в Native Object Engine');o.behavior=old.behavior;}q.objects[engineObject]=o;try{S.validate(p);V.validate(p);}catch(e){q.objects[engineObject]=old;throw e;}engineChange();});
click('engineApplyPhysics',()=>{const sprite=Number($('engineHero').value),v={sprite,frames:engineFrameRange('engineFrames',sprite),animTicks:number('engineAnimTicks',1,60),lives:number('engineLives',1,9),speed:number('engineSpeed',1,6),jump:number('engineJumpSpeed',4,16),gravity:number('engineGravity',1,3),maxFall:number('engineFall',3,16),jumpSound:Number($('engineJumpSound').value),hurtSound:Number($('engineHurtSound').value),goalSound:Number($('engineGoalSound').value)};Object.assign(engineCfg(),v);engineChange();});
function engineSaveCode(){const s=$('engineCode').value;if(s.length>65536)throw Error('Лимит C++: 65536 символов');engineCfg().code=s===X.CPP?'':s;$('engineExport').disabled=$('engineRestart').disabled||!!((V.rules(p).length||E.objectEngine.used(p)||E.actionEngine.used(p)||E.entitySystem.used(p)||E.eventSystem.used(p))&&engineCfg().code);}
$('engineCode').oninput=guard(engineSaveCode);click('engineCodeSave',()=>{engineSaveCode();status('Нативный C++ сохранён в проекте');});click('engineCodeReset',()=>{if(confirm('Вернуть стандартную логику платформера?')){engineCfg().code='';engineChange();}});
click('engineSave',()=>{engineSaveCode();download('platform-project.nesvga.json',S.serialize(p),'application/json');status('Сохранён проект платформера без ROM');});
click('engineExport',()=>{engineSaveCode();download('PlatformGame.zip',X.zip(p),'application/zip');status('PlatformGame.zip · '+(p.runtimeLoader?.enabled?'Runtime Loader · ':'')+'нативный ESP32-S3 C++ · без ROM');});
function engineGuiCommand(cmd){const G=E.gui;if(!G?.used(p))return;if(!engineGUI)engineGUI=G.start(p);if(!E.diagnose(p).ok)throw Error('Исправьте ошибки сцены');const before=engineGUI.screen,result=G.command(p,engineGUI,cmd,engineState);if(engineGUI.screen!==before||result.start!==undefined){engineStop();if(result.start!==undefined){engineState=E.start(p,result.start);engineLog=[];}if(engineGUI.screen==='game'){engineAudioWake();engineRunning=true;engineRAF=requestAnimationFrame(engineLoop);}}engineDraw();$('engineScreen').focus?.();}
for(const [id,cmd] of [['engineGuiUp','up'],['engineGuiDown','down'],['engineGuiOK','ok'],['engineGuiBack','back'],['engineGuiInventory','inventory']])if($(id))click(id,()=>engineGuiCommand(cmd));
click('enginePlay',()=>{if(E.gui?.used(p)&&engineGUI?.screen!=='game'){engineGuiCommand('ok');return;}if(!E.diagnose(p).ok)throw Error('Исправьте ошибки сцены');if(!engineState||engineState.won||engineState.over){engineState=E.start(p);engineLog=[];}engineAudioWake();engineRunning=true;engineLast=engineAcc=0;engineDraw();$('engineScreen').focus?.();engineRAF=requestAnimationFrame(engineLoop);});
click('enginePause',()=>{if(E.gui?.used(p)){engineGuiCommand('back');return;}engineStop();engineDraw();});click('engineRestart',()=>{if(!E.diagnose(p).ok)throw Error('Исправьте ошибки сцены');engineStop(true);if(!E.gui?.used(p))engineState=E.start(p);engineDraw();});click('engineStep',()=>{engineStop();engineAdvance({});engineDraw();});
function engineCommand(name){if(E.gui?.used(p)&&engineGUI?.screen!=='game')return;if(engineRunning){if(name==='jump')engineJumpQueued=true;else if(name==='fire')engineFireQueued=true;}else{engineAdvance({[name]:true});engineDraw();}}
for(const [id,name] of [['engineLeft','left'],['engineRight','right'],['engineJump','jump'],['engineFire','fire']]){
 const el=$(id);click(id,()=>engineCommand(name));el.onpointerdown=e=>{if(!engineRunning)return;if(name==='left'||name==='right'){engineKeys.add(name);el.setPointerCapture?.(e.pointerId);}};el.onpointerup=el.onpointercancel=()=>engineKeys.delete(name);
}
function engineInventoryCommand(k){if(E.gui?.used(p)&&engineGUI?.screen!=='game')return;const I=E.inventory;if(!I.used(p))return;if(!engineState){if(!E.diagnose(p).ok)throw Error('Исправьте ошибки сцены');engineState=E.start(p);}
 if(k==='equip')status(I.cycleWeapon(p,engineState)?'Экипировка изменена':'Нет оружия');else if(k==='heal')status(I.useHeal(p,engineState)?'Предмет лечения использован':'Нет лечения или HP уже полное');else if(k==='save'){I.saveLocal(p,engineState,localStorage);status('Checkpoint сохранён в браузере');}else{engineStop();E.loadProgress(p,engineState,I.loadLocal(p,localStorage));status('Checkpoint восстановлен');}engineDraw();}
for(const [id,k] of [['engineEquipButton','equip'],['engineHealButton','heal'],['engineSaveProgress','save'],['engineLoadProgress','load']])click(id,()=>engineInventoryCommand(k));
function engineNPCCommand(input){if(E.gui?.used(p)&&engineGUI?.screen!=='game')return;if(E.npc.used(p)){engineKeys.clear();engineJumpQueued=engineFireQueued=false;engineAdvance(input);engineDraw();$('engineScreen').focus?.();}}
click('engineTalk',()=>engineNPCCommand({talk:true}));for(let i=0;i<4;i++)click('engineAnswer'+i,()=>engineNPCCommand({choice:i}));
const engineKey=e=>({ArrowLeft:'left',a:'left',A:'left',ArrowRight:'right',d:'right',D:'right',ArrowUp:'jump',w:'jump',W:'jump',' ':'jump',f:'fire',F:'fire'}[e.key]);
$('engineScreen').onkeydown=guard(e=>{if(E.gui?.used(p)){const menu=engineGUI?.screen!=='game',cmd=({Escape:'back',p:'back',P:'back',i:'inventory',I:'inventory',...(menu?{ArrowUp:'up',ArrowDown:'down',w:'up',W:'up',s:'down',S:'down',Enter:'ok',' ':'ok'}:{})})[e.key];if(cmd||menu){e.preventDefault();if(cmd&&!e.repeat)engineGuiCommand(cmd);return;}}if(E.npc.used(p)&&(/^[1-4]$/.test(e.key)||e.key==='t'||e.key==='T')){e.preventDefault();if(!e.repeat)engineNPCCommand(/^[1-4]$/.test(e.key)?{choice:Number(e.key)-1}:{talk:true});return;}const ik=({e:'equip',E:'equip',h:'heal',H:'heal',s:'save',S:'save',l:'load',L:'load'})[e.key];if(ik&&E.inventory.used(p)){e.preventDefault();if(!e.repeat)engineInventoryCommand(ik);return;}const k=engineKey(e);if(!k)return;e.preventDefault();if(engineRunning){if(k==='jump'){if(!e.repeat)engineJumpQueued=true;}else if(k==='fire'){if(!e.repeat)engineFireQueued=true;}else engineKeys.add(k);}else engineCommand(k);});
$('engineScreen').onkeyup=e=>{const k=engineKey(e);if(k){e.preventDefault();engineKeys.delete(k);}};
$('engineScreen').onblur=()=>{engineKeys.clear();engineJumpQueued=engineFireQueued=false;};
$('engineMute').onchange=()=>{if($('engineMute').checked)stopAudio();else engineAudioWake();};
const visualEventNames={enter:'Вход в сцену',tick:'Каждый тик',jump:'Прыжок',collect:'Жетон собран',trigger:'Триггер',near:'Игрок рядом',fire:'Клавиша F',hit:'Импульс попал'};
const visualCondNames={always:'Всегда',varEq:'Переменная =',varGe:'Переменная ≥',varLt:'Переменная <',scoreGe:'Очки ≥',livesLe:'Жизни ≤',modeEq:'Состояние цели ='};
const visualActionNames={setVar:'Записать переменную',addVar:'Изменить переменную',score:'Изменить очки',life:'Добавить жизни',mode:'Состояние противника',enable:'Активировать объект',disable:'Отключить объект',gate:'Замок выхода',pulse:'Создать импульс',sound:'Воспроизвести звук'};
const visualHints={setVar:'Число записывается в V0–V7.',addVar:'Прибавить или вычесть число из V0–V7.',score:'Добавить / вычесть очки, диапазон 0…999999.',life:'Значение 0…9, максимум 9 жизней.',mode:'0 — патруль, 1 — стоп, 2 — преследование; с профилем AI: 3 — охрана, 4 — прыжки.',enable:'Вернуть объект (активация по камере сохраняется).',disable:'Скрыть и отключить указанный объект.',gate:'0 — закрыть, 1 — открыть дополнительный замок выхода.',pulse:'Только событие F. До 8 импульсов, по 4 px/тик.',sound:'ID звуковой дорожки: '};
let visualIndex=0;
function visualSelected(){return V.rules(p)[visualIndex];}
function visualRefs(level){
 const objects=E.level(p,level).objects||[],list=objects.map((o,i)=>[i,'#'+(i+1)+' '+typeNames[o.type]+' · '+o.x+','+o.y]);
 return [[-1,'Любой / нет'],...list];
}
function visualConditionText(r){if(r.condition.startsWith('var'))return 'V'+r.slot+' '+({varEq:'=',varGe:'≥',varLt:'<'}[r.condition])+' '+r.test;return visualCondNames[r.condition]+(r.condition==='always'?'':(r.condition==='modeEq'?' #'+(r.target+1):'')+' '+r.test);}
function visualActionText(r){return visualActionNames[r.action]+(r.action==='mode'||r.action==='enable'||r.action==='disable'?' #'+(r.target+1):'')+(r.action==='setVar'||r.action==='addVar'?' V'+r.slot:'')+(['enable','disable','pulse'].includes(r.action)?'':' · '+r.value);}
function visualFormOptions(level,subject=-1,target=-1){
 const refs=visualRefs(level);options('visualSubject',refs,refs.some(x=>x[0]===subject)?subject:-1);options('visualTarget',refs,refs.some(x=>x[0]===target)?target:-1);
}
function visualFields(){
 const event=$('visualEvent').value,cond=$('visualCondition').value,action=$('visualAction').value,selected=!!visualSelected();
 $('visualSubject').disabled=!selected||!V.SUBJECT_EVENTS.includes(event);
 $('visualTarget').disabled=!selected||!(V.OBJECT_ACTIONS.includes(action)||cond==='modeEq');
 $('visualSlot').disabled=!selected||!(cond.startsWith('var')||action==='setVar'||action==='addVar');
 $('visualTest').disabled=!selected||cond==='always';
 $('visualValue').disabled=!selected||['enable','disable','pulse'].includes(action);
 txt('visualHint',visualHints[action]+(action==='sound'?p.tracks.map((t,i)=>i+' = '+t.name).join('; '):''));
}
function visualRender(){
 const rs=V.rules(p);visualIndex=Math.max(0,Math.min(visualIndex,rs.length-1));
 const r=visualSelected()||V.defaults(Math.min(engineLevel,p.levels.length-1));
 options('visualRule',rs.length?rs.map((r,i)=>[i,'#'+(i+1)+' · '+visualEventNames[r.event]]):[[-1,'Нет правил']],rs.length?visualIndex:-1);
 options('visualLevel',p.levels.map((l,i)=>[i,l.name]),r.level);options('visualEvent',V.EVENTS.map(v=>[v,visualEventNames[v]]),r.event);
 options('visualCondition',V.CONDITIONS.map(v=>[v,visualCondNames[v]]),r.condition);options('visualAction',V.ACTIONS.map(v=>[v,visualActionNames[v]]),r.action);
 options('visualSlot',Array.from({length:V.VAR_COUNT},(_,i)=>[i,'V'+i]),r.slot);visualFormOptions(r.level,r.subject,r.target);
 $('visualOnce').checked=r.once;$('visualTest').value=String(r.test);$('visualValue').value=String(r.value);
 for(const id of ['visualRule','visualEvent','visualCondition','visualAction','visualOnce','visualApply','visualDelete'])$(id).disabled=!rs.length;
 $('visualAdd').disabled=rs.length>=V.MAX_RULES;$('visualUp').disabled=!rs.length||visualIndex===0;$('visualDown').disabled=!rs.length||visualIndex===rs.length-1;
 $('visualRows').replaceChildren(...rs.map((r,i)=>{const tr=row([i+1,p.levels[r.level].name,visualEventNames[r.event]+(r.subject>=0?' #'+(r.subject+1):''),visualConditionText(r),visualActionText(r),r.once?'Один раз':'Повтор'],i===visualIndex?'selected':'');tr.onclick=guard(()=>{visualIndex=i;visualRender();});return tr;}));
 txt('visualSentence',rs.length?'Когда '+visualEventNames[r.event]+', если '+visualConditionText(r)+', выполнить: '+visualActionText(r):'Добавьте первое правило или откройте демо.');
 let d=E.diagnose(p),custom=!!E.config(p).code&&rs.length>0;
 txt('visualStatus',rs.length+' / '+V.MAX_RULES+' правил · '+(d.ok?'Геометрия проверена':d.issues.join(' · '))+(custom?' · Верните стандартный C++ в Game Engine Pro для экспорта правил':''));
 $('visualExport').disabled=!d.ok||custom;$('visualPlay').disabled=!d.ok;
 txt('visualCpp',V.cpp(p));visualFields();renderInspector();
}
function visualChange(rs){S.validate({...p,platformer:{...E.config(p),rules:rs}});engineCfg().rules=rs;engineStop(true);visualRender();}
click('visualDemo',()=>{if(confirm('Открыть оригинальное демо визуальных правил? Несохранённые изменения будут потеряны.')){reset(E.visualDemo());visualIndex=0;show('visual');}});
click('visualAdd',()=>{const r=V.defaults(Number($('visualLevel').value));const rs=[...V.rules(p),r];visualIndex=rs.length-1;visualChange(rs);});
click('visualDelete',()=>{visualChange(V.rules(p).filter((_,i)=>i!==visualIndex));});
function visualMove(dir){const rs=V.rules(p).slice(),next=visualIndex+dir;if(next<0||next>=rs.length)return;[rs[next],rs[visualIndex]]=[rs[visualIndex],rs[next]];visualIndex=next;visualChange(rs);}
click('visualUp',()=>visualMove(-1));click('visualDown',()=>visualMove(1));
change('visualRule',()=>{visualIndex=Number($('visualRule').value);visualRender();});
change('visualLevel',()=>{visualFormOptions(Number($('visualLevel').value));visualFields();});
for(const id of ['visualEvent','visualCondition','visualAction'])change(id,visualFields);
click('visualApply',()=>{const event=$('visualEvent').value,condition=$('visualCondition').value,action=$('visualAction').value;
 const r={level:Number($('visualLevel').value),event,subject:V.SUBJECT_EVENTS.includes(event)?Number($('visualSubject').value):-1,condition,slot:Number($('visualSlot').value),test:condition==='always'?0:number('visualTest',-32767,32767),action,target:V.OBJECT_ACTIONS.includes(action)||condition==='modeEq'?Number($('visualTarget').value):-1,value:['enable','disable','pulse'].includes(action)?0:number('visualValue',-32767,32767),once:$('visualOnce').checked};
 const rs=V.rules(p).slice();rs[visualIndex]=r;visualChange(rs);
});
click('visualPlay',()=>{show('engine');$('engineRestart').click();});click('visualObjects',()=>{engineLevel=Number($('visualLevel').value);show('engine');});
click('visualSave',()=>{download('visual-project.nesvga.json',S.serialize(p),'application/json');status('Сохранены визуальные правила и ресурсы без ROM');});
click('visualExport',()=>{download('PlatformGame.zip',X.zip(p),'application/zip');status('PlatformGame.zip · визуальные правила в game_config.h');});
click('engineVisual',()=>show('visual'));


let nativeFSMState=null;
function renderNativeFSM(){const m=p.stateMachine?.machine;$('fsmNativeJSON').value=m?JSON.stringify(m,null,2):'';nativeFSMState=m?window.NESFSM.start(m):null;txt('fsmNativeStatus',m?'Автомат проекта':'Нажмите «Новый автомат»');txt('fsmNativePreview','');}
click('fsmNativeCreate',()=>{$('fsmNativeJSON').value=JSON.stringify({initial:0,states:[{value:0,name:'Idle'},{value:1,name:'Move'}],rules:[{from:0,to:1,inputMask:2,inputValue:2,minAge:0,maxAge:65535},{from:1,to:0,inputMask:2,inputValue:0,minAge:0,maxAge:65535}]},null,2);});
click('fsmNativeApply',()=>{const F=window.NESFSM,m=JSON.parse($('fsmNativeJSON').value);F.validateMachine(m);const next={...(p.stateMachine||F.fresh('0'.repeat(64))),machine:m};S.validate({...p,stateMachine:next});p.stateMachine=next;renderNativeFSM();renderShell();txt('fsmNativeStatus','Автомат сохранён · конфликтов: '+F.conflicts(m).length);});
click('fsmNativeHeader',()=>{if(!p.stateMachine?.machine)throw Error('Сначала примените автомат');download('state_machine.h',window.NESFSM.header(p.stateMachine.machine));});
click('fsmNativeReset',()=>{if(p.stateMachine?.machine)nativeFSMState=window.NESFSM.start(p.stateMachine.machine);txt('fsmNativePreview',nativeFSMState?JSON.stringify(nativeFSMState):'');});
click('fsmNativeStep',()=>{if(!nativeFSMState)throw Error('Сначала создайте автомат');window.NESFSM.step(p.stateMachine.machine,nativeFSMState,number('fsmNativeInput',0,15));txt('fsmNativePreview',JSON.stringify(nativeFSMState));});
// Portable animation editor: the project remains the source of truth.
let clipIndex=0;
function clipRender(){
 const clips=p.spriteClips||[];
 clipIndex=Math.max(0,Math.min(clipIndex,clips.length-1));
 options('clipSelect',clips.length?clips.map((c,i)=>[i,c.name]):[[-1,'Нет клипов']],clips.length?clipIndex:-1);
 const clip=clips[clipIndex];
 $('clipName').value=clip?.name||'Animation';
 $('clipMode').value=clip?.mode||'loop';
 $('clipFrames').value=clip?clip.frames.map(f=>f.sprite+': '+f.durationMs).join('\n'):'0: 100';
 $('clipTime').value='0';
 $('clipHeader').disabled=!clips.length;
 clipPreview();
}
function clipPreview(){
 const clip=p.spriteClips?.[clipIndex],canvas=$('clipPreview');
 if(!clip){canvas.width=canvas.height=8;return;}
 const time=Number($('clipTime').value),id=window.VGALink.clipFrameAt(clip,time);
 const image=p.sprites[id];canvas.width=image.w;canvas.height=image.h;
 paint(canvas,image,p.palette);
 txt('clipInfo','Время '+time+' мс · спрайт #'+id);
}
function clipSave(create=false){
 const name=$('clipName').value.trim(),mode=$('clipMode').value;
 const lines=$('clipFrames').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const frames=lines.map(line=>{
  const match=/^(\d+)\s*:\s*(\d+)$/.exec(line);
  if(!match)throw Error('Строка клипа: ID спрайта : миллисекунды');
  return {sprite:Number(match[1]),durationMs:Number(match[2])};
 });
 const old=p.spriteClips||[],clips=old.slice(),prior=clips[clipIndex];
 const clip={name,mode,frames};
 if(create||!prior){clips.push(clip);clipIndex=clips.length-1;}else clips[clipIndex]=clip;
 const q={...p,spriteClips:clips};
 if(!create&&prior&&p.platformer?.playerAnimation){
  const playerAnimation={...p.platformer.playerAnimation};
  for(const key of ['idle','walk','jump','fall','hurt']){
   if(playerAnimation[key].clip===prior.name)playerAnimation[key]={...playerAnimation[key],clip:name};
  }
  q.platformer={...p.platformer,playerAnimation};
 }
 S.validate(q);
 if(q.platformer?.playerAnimation){
  for(const pose of ['idle','walk','jump','fall','hurt']){
   const ref=q.platformer.playerAnimation[pose].clip;
   if(ref&&q.spriteClips.find(c=>c.name===ref).frames.some(f=>q.sprites[f.sprite].w>16||q.sprites[f.sprite].h>16))
    throw Error('Клип игрока не может содержать кадры больше 16×16');
  }
 }
 p.spriteClips=q.spriteClips;if(q.platformer)p.platformer=q.platformer;
 clipRender();status('Клип сохранён: '+name);
}
change('clipSelect',()=>{clipIndex=Number($('clipSelect').value);clipRender();});
$('clipTime').oninput=clipPreview;
click('clipSave',()=>clipSave());
click('clipNew',()=>clipSave(true));
click('clipHeader',()=>download('animation_clips.h',window.VGALink.clipHeader(p),'text/plain'));

function renderActive(){if(active==='gui')renderGUI();else if(active==='cutscenes')renderCutscenes();else if(active==='npc')renderNPC();else if(active==='world')renderWorld();else if(active==='inventory')renderInventory();else if(active==='events')renderEvents();else if(active==='entities')renderEntities();else if(active==='actions')renderActions();else if(active==='fsm')renderNativeFSM();else if(active==='objects')renderObjects();else if(active==='runtime')renderRuntime();else if(active==='assets'){assetRender();clipRender();}else if(active==='levels')mapRender();else if(active==='audio')audioRender();else if(active==='native')nativeRender();else if(active==='engine')engineRender();else if(active==='visual')visualRender();else if(active==='project')$('projectName').value=p.name;}
function row(values,cls){const r=el('tr',undefined,cls);for(const v of values)r.append(el('td',String(v??'—')));return r;}
function treeItem(parent,title,fn,sub=false,tab=''){const b=button(title,fn,'tree-item'+(sub?' sub':'')+(tab===active?' active':''));parent.append(b);}
function renderTree(){
 const t=$('projectTree');t.replaceChildren(el('div',p.name,'ide-title'));
 const group=(title)=>t.append(el('div',title,'tree-group'));
 group('VGA Assets');treeItem(t,'Спрайты · '+p.sprites.length,()=>{kind='sprites';asset=0;$('assetKind').value=kind;show('assets');},false,'assets');treeItem(t,'Тайлы · '+p.tiles.length,()=>{kind='tiles';asset=0;$('assetKind').value=kind;show('assets');});group('Levels');
 p.levels.forEach((l,i)=>treeItem(t,l.name+' · '+l.w+'×'+l.h,()=>{lev=i;show('levels');},true,'levels'));
 group('Audio');p.tracks.forEach((s,i)=>treeItem(t,s.name+' · '+s.notes.length,()=>{track=i;show('audio');},true,'audio'));
 group('Build');treeItem(t,'GUI & HUD Designer',()=>show('gui'),false,'gui');treeItem(t,'Cutscene & Animation Studio · '+(p.cutscenes?.clips.length||0),()=>show('cutscenes'),false,'cutscenes');treeItem(t,'NPC & Quest System · '+(p.npcSystem?.npcs.length||0),()=>show('npc'),false,'npc');treeItem(t,'World & Scene Graph · '+(p.worldGraph?.portals.length||0),()=>show('world'),false,'world');treeItem(t,'Game Inventory System · '+(p.inventory?.items.length||0),()=>show('inventory'),false,'inventory');treeItem(t,'Game Event System · '+(p.eventSystem?.rules.length||0),()=>show('events'),false,'events');treeItem(t,'Game Entity System · '+(p.entitySystem?.types.length||0),()=>show('entities'),false,'entities');treeItem(t,'Game Action Engine · '+(p.actionEngine?.actions.length||0),()=>show('actions'),false,'actions');treeItem(t,'State Machine Designer · '+(p.stateMachine?.machine?.states.length||0),()=>show('fsm'),false,'fsm');treeItem(t,'Native Object Engine · '+E.objectEngine.entries(p).length,()=>show('objects'),false,'objects');treeItem(t,'Native Runtime Loader'+(p.runtimeLoader?.enabled?' · ON':''),()=>show('runtime'),false,'runtime');treeItem(t,'Visual Game Logic · '+V.rules(p).length,()=>show('visual'),false,'visual');treeItem(t,'Game Engine Pro',()=>show('engine'),false,'engine');treeItem(t,'Native Game Builder',()=>show('native'),false,'native');treeItem(t,'Project / Export .h',()=>show('project'),false,'project');
}
function renderInspector(){const box=$('inspector');box.replaceChildren();const add=(k,v)=>{const d=el('div',undefined,'inspector-pair');d.append(el('span',k),el('strong',String(v??'—')));box.append(d);};add('Проект',p.name);add('Редактор',active);add('VGA','320×240');add('Спрайты',p.sprites.length);add('Тайлы',p.tiles.length);add('Уровни',p.levels.length);if(active==='assets'){const im=p[kind][asset];add('Размер',im.w+'×'+im.h);add('Цвет',ink);}if(active==='levels'){const l=p.levels[lev];add('Карта',l.w+'×'+l.h);add('Коллизии',l.col.filter(Boolean).length);}}
function renderOutput(){const body=$('bottomBody');body.replaceChildren();for(const l of journal.slice(-100).reverse())body.append(el('div',l.message,l.bad?'error':'muted'));}
function renderShell(){renderTree();renderInspector();renderOutput();}
document.querySelectorAll('[data-output]').forEach(b=>b.onclick=guard(()=>{output=b.dataset.output;renderOutput();}));
click('bottomToggle',()=>{$('bottomPane').classList.toggle('collapsed');});
function grip(id,variable,axis,sign,min,max){
 const g=$(id);let start=0,base=0;
 const set=v=>document.documentElement.style.setProperty(variable,Math.max(min,Math.min(max,v))+'px');
 g.onpointerdown=e=>{start=axis==='x'?e.clientX:e.clientY;base=parseFloat(getComputedStyle(document.documentElement).getPropertyValue(variable));g.setPointerCapture(e.pointerId);g.onpointermove=ev=>set(base+sign*((axis==='x'?ev.clientX:ev.clientY)-start));g.onpointerup=g.onpointercancel=()=>g.onpointermove=null;};
 g.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const delta=['ArrowLeft','ArrowUp'].includes(e.key)?-16:16;set(parseFloat(getComputedStyle(document.documentElement).getPropertyValue(variable))+sign*delta);}};
}
grip('leftGrip','--left','x',1,160,420);grip('rightGrip','--right','x',-1,180,420);grip('bottomGrip','--bottom','y',-1,90,480);
document.addEventListener?.('visibilitychange',()=>{if(document.hidden){cutsceneUI?.hide();engineStop();stopAudio();}else if(active==='cutscenes')cutsceneUI?.show();});
reset(E.demo());

// Shared local exchange with Paint Studio and the other IDE.
window.VGALinkUI?.mount({app:'game',host:document.querySelector('header .row'),
 async exportCurrent(docs){
   const project=JSON.parse(S.serialize(p));return window.VGALink.bundle('game',project,{...docs,game:project},[]);
 },
 async apply(data,original){
  const loaded=S.load(JSON.stringify(data));reset(loaded);show('assets');
 },
 async merge(data,maps){const q=window.VGALink.mergeGraphics(p,data,maps);S.validate(q);reset({p:q,bytes:null});show('assets');}
});
})();
