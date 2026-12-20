'use strict';
// This integration test uses original demo assets only and an isolated browser context.
// Run with the three repositories checked out next to one another.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const parent=path.resolve(__dirname,'../..');
const repos={game:'VGA-Game-Constructor',paint:'VGA-Paint-Stidio',nes:'VGA-NES-Studio'};
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.nes':'application/octet-stream'};
const server=http.createServer((req,res)=>{
 try{const u=new URL(req.url,'http://localhost'),parts=decodeURIComponent(u.pathname).split('/').filter(Boolean);
  if(!Object.values(repos).includes(parts[0])||parts.some(x=>x==='..'||x.startsWith('.')))throw Error('Not found');
  const root=path.join(parent,parts[0]),file=path.resolve(root,...parts.slice(1));
  if(file!==root&&!file.startsWith(root+path.sep))throw Error('Not found');
  const dest=fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;
  res.writeHead(200,{'Content-Type':(types[path.extname(dest)]||'application/octet-stream')+'; charset=utf-8','Cache-Control':'no-store'});res.end(fs.readFileSync(dest));
 }catch{res.writeHead(404);res.end();}
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1600,height:1000},acceptDownloads:true});const pages={},errors=[];
  for(const [id,repo] of Object.entries(repos)){
    const p=pages[id]=await context.newPage();p.on('pageerror',e=>errors.push(id+': '+e.message));p.on('dialog',d=>d.accept());
    await p.goto('http://127.0.0.1:'+server.address().port+'/'+repo+'/');await p.locator('#vgaLinkOpen').waitFor({state:'visible'});
  }
  await pages.paint.waitForFunction(()=>recoveryReady&&!busy);
  // Same editor implementation in all three projects, and real native controls.
  for(const name of ['code-editor.js','code-editor.css']){
    const shared=fs.readFileSync(path.join(parent,repos.game,name),'utf8');
    for(const repo of [repos.paint,repos.nes])assert.equal(fs.readFileSync(path.join(parent,repo,name),'utf8'),shared);
  }
  const gamePage=pages.game,nesPage=pages.nes,paintPage=pages.paint;
  await gamePage.locator('[data-tab="engine"]').click();
  const code=gamePage.locator('#engineCode');
  await gamePage.waitForFunction(()=>document.querySelector('#engineCode').closest('.vce-editor')?.querySelector('.vce-highlight .vce-keyword'));
  const originalCode=await code.inputValue();
  await code.fill('int main() {\n    return 0;\n}\n');
  await gamePage.waitForFunction(()=>document.querySelector('#engineCode').closest('.vce-editor').querySelector('.vce-numbers').textContent==='1\n2\n3\n4');
  assert.equal(await code.inputValue(),'int main() {\n    return 0;\n}\n');
  await code.evaluate((e,value)=>{e.value=value;},originalCode);
  await gamePage.waitForFunction(text=>document.querySelector('#engineCode').closest('.vce-editor').querySelector('.vce-highlight').textContent.trimEnd()===text.trimEnd(),originalCode);
  await nesPage.waitForFunction(()=>document.querySelector('#npIR').closest('.vce-editor'));
  const old=await nesPage.locator('#npIR').inputValue();
  await nesPage.locator('#npIR').evaluate(e=>{e.value='{"name": true}';});
  await nesPage.waitForFunction(()=>document.querySelector('#npIR').closest('.vce-editor').querySelector('.vce-highlight .vce-key')?.textContent==='"name"');
  await nesPage.locator('#npIR').evaluate((e,v)=>{e.value=v;},old);
  // Paint is a standalone HTML app: actual generated source viewer.
  await paintPage.waitForFunction(()=>document.getElementById('vceBuildPreview'));
  await paintPage.evaluate(()=>document.getElementById('buildDialog').showModal());
  await paintPage.locator('#vceBuildPreview').click();
  await paintPage.locator('#vceBuildFile').selectOption('src/vga_runtime.cpp');
  assert.ok((await paintPage.locator('#vceBuildSource').inputValue()).includes('namespace vga'));
  assert.ok(await paintPage.locator('#vceBuildSource').evaluate(e=>e.readOnly));
  await paintPage.waitForFunction(()=>document.querySelector('#vceBuildSource').closest('.vce-editor').querySelector('.vce-highlight .vce-keyword'));
  await paintPage.locator('#vceBuildDialog').getByRole('button',{name:'Закрыть',exact:true}).click();
  await paintPage.evaluate(()=>document.getElementById('buildDialog').close());
  const book=await context.newPage();book.on('pageerror',e=>errors.push('book: '+e.message));await book.goto('http://127.0.0.1:'+server.address().port+'/'+repos.nes+'/book.html');
  await book.waitForFunction(()=>document.querySelector('pre[data-vga-code]')?.closest('.vce-editor'));
  await book.goto('http://127.0.0.1:'+server.address().port+'/'+repos.nes+'/book.html#robot-jump-lab');
  await book.locator('#robotJumpStep').click();
  assert.match(await book.locator('#robotJumpState').textContent(), /Тик: 1 · y: -11/);
  assert.equal(await book.locator('#robotJumpSprite > div').count(), 1);
  await book.locator('#robotGravity').fill('2');
  assert.match(await book.locator('#robotJumpState').textContent(), /Тик: 0/);
  await book.locator('#robotJumpStep').click();
  assert.match(await book.locator('#robotJumpState').textContent(), /Тик: 1 · y: -10/);
  await book.locator('#robotJumpRun').click();
  await book.locator('#robotJumpPause').click();
  assert.equal(await book.locator('#robotJumpRun').isEnabled(), true);
  await book.locator('#robotJumpReset').click();
  assert.match(await book.locator('#robotJumpState').textContent(), /Тик: 0/);
  await book.locator('#robotGravity').fill('1');
  for(let i=0;i<24;i++) await book.locator('#robotJumpStep').click();
  assert.match(await book.locator('#robotJumpState').textContent(), /Тик: 24 · y: 0.*66 px · на земле/);
  await book.goto('http://127.0.0.1:'+server.address().port+'/'+repos.nes+'/book.html#robot-collision-lab');
  await book.locator('#collisionDirection').selectOption('1');
  for(let i=0;i<22;i++) await book.locator('#collisionStep').click();
  assert.match(await book.locator('#collisionState').textContent(), /x: 68.*стена/);
  await book.locator('#collisionJump').check();
  await book.locator('#collisionStep').click();
  assert.match(await book.locator('#collisionState').textContent(), /vy: -11.*в воздухе/);
  await book.locator('#collisionHitbox').uncheck();
  assert.equal(await book.locator('#collisionRobot').evaluate(e=>e.classList.contains('collision-outline')),false);
  await book.locator('#collisionReset').click();
  assert.match(await book.locator('#collisionState').textContent(), /Тик: 0 · x: 18/);
  await book.goto('http://127.0.0.1:'+server.address().port+'/'+repos.nes+'/book.html#robot-animation-lab');
  await book.locator('#animState').selectOption('walk');
  await book.locator('#animPeriod').fill('1');
  await book.locator('#animStep').click();
  assert.match(await book.locator('#animInfo').textContent(), /кадр: #6/);
  await book.locator('#animState').selectOption('hurt');
  assert.match(await book.locator('#animInfo').textContent(), /кадр: #9.*hurt/);
  await book.goto('http://127.0.0.1:'+server.address().port+'/'+repos.nes+'/book.html#robot-guard-lab');
  await book.locator('#guardTarget').fill('150');
  await book.locator('#guardStep').click();
  assert.match(await book.locator('#guardInfo').textContent(), /Тик: 1 · x: 115 · Преследование/);
  await book.locator('#guardTarget').fill('20');
  await book.locator('#guardStep').click();
  assert.match(await book.locator('#guardInfo').textContent(), /Тик: 2.*Патруль/);
  await book.locator('#guardReset').click();
  assert.match(await book.locator('#guardInfo').textContent(), /Тик: 0 · x: 114/);
  await book.close();
  console.log('PASS three code editors, programmatic updates, real Paint C++ preview and book examples');

  const dialog=p=>p.locator('#vgaLinkDialog');
  const status=p=>dialog(p).getByRole('status');
  const button=(p,name)=>dialog(p).getByRole('button',{name,exact:true});
  const open=async p=>{if(!await dialog(p).isVisible())await p.locator('#vgaLinkOpen').click();};
  const expectText=async(p,re)=>{await status(p).waitFor({state:'visible'});await p.waitForFunction(({pattern,flags})=>new RegExp(pattern,flags).test(document.querySelector('#vgaLinkDialog [role=status]').textContent),{pattern:re.source,flags:re.flags});};
  const mailbox=async(p,to)=>p.evaluate(async to=>JSON.parse(await VGALink.mailbox(to)),to);
  const send=async(from,to)=>{const p=pages[from];await open(p);await button(p,'Подготовить текущий проект').click();await expectText(p,/Пакет текущего проекта подготовлен/);await dialog(p).locator('select').nth(1).selectOption(to);await button(p,'Передать текущий проект').click();await expectText(p,/Пакет передан локально/);const b=await mailbox(p,to);assert.equal(b.source,from);assert.equal(b.native.romBase64,null);await button(p,'Закрыть').click();return b;};
  const receive=async(id,merge=false)=>{const p=pages[id];await open(p);await button(p,'Получить входящий').click();await expectText(p,/Входящий пакет готов/);if(merge)await dialog(p).getByRole('checkbox').check();await button(p,merge?'Обновить ресурсы без логики':'Импортировать совместимую версию').click();await dialog(p).waitFor({state:'hidden'});};
  const compareGraphics=(a,b)=>{for(const k of ['sprites','tiles','levels'])assert.deepEqual(a[k],b[k],k);};
  // Load the actual new original tutorial game and independent graphics package.
  const game=pages.game,paint=pages.paint;
  await game.locator('[data-tab="engine"]').click();await game.locator('#robotDemo').click();
  await game.waitForFunction(()=>document.querySelector('#engineHud').textContent.includes('title'));
  const robot=JSON.parse(fs.readFileSync(path.join(parent,repos.game,'examples/robot-explorer.nesvga.json'),'utf8'));
  const graphicsFile=path.join(parent,repos.paint,'examples/robot-explorer-graphics.vgalink.json');
  await open(paint);await dialog(paint).locator('input[type=file]').setInputFiles(graphicsFile);await button(paint,'Прочитать файл').click();await expectText(paint,/Файл прочитан/);await button(paint,'Импортировать совместимую версию').click();await dialog(paint).waitFor({state:'hidden'});
  const graphics=await send('paint','game');compareGraphics(robot,graphics.native);await receive('game',true);
  const original=await send('game','paint');compareGraphics(robot,original.native);assert.deepEqual(original.native.platformer,robot.platformer);assert.deepEqual(original.native.tracks,robot.tracks);assert.deepEqual(original.native.gui,robot.gui);await receive('paint');
  const fromPaint=await send('paint','game');compareGraphics(original.native,fromPaint.native);assert.deepEqual(fromPaint.documents.game,original.documents.game);assert(fromPaint.documents.paint.sources.length>0);
  await receive('game',true);
  const merged=await send('game','nes');compareGraphics(original.native,merged.native);assert.deepEqual(merged.native.platformer,original.native.platformer);assert.deepEqual(merged.native.tracks,original.native.tracks);assert(merged.documents.paint);
  await receive('nes');const fromNES=await send('nes','game');compareGraphics(merged.native,fromNES.native);assert.deepEqual(fromNES.native.platformer,original.native.platformer);await receive('game');
  const toPaint=await send('nes','paint');await receive('paint');compareGraphics(merged.native,toPaint.native);
  const toNES=await send('paint','nes');await receive('nes',true);compareGraphics(merged.native,toNES.native);
  // File transfer from the real Game UI, followed by import into NES.
  const p=pages.game;await open(p);const [download]=await Promise.all([p.waitForEvent('download'),button(p,'Скачать .vgalink.json').click()]);const file=await download.path();assert(file);const json=JSON.parse(fs.readFileSync(file,'utf8'));assert.equal(json.schema,'VGA-Link');await button(p,'Закрыть').click();
  const n=pages.nes;await open(n);await dialog(n).locator('input[type=file]').setInputFiles(file);await button(n,'Прочитать файл').click();await expectText(n,/Файл прочитан/);await button(n,'Импортировать совместимую версию').click();await dialog(n).waitFor({state:'hidden'});
  // Independent collision room: import from Paint then hand off to Game.
  const room=JSON.parse(fs.readFileSync(path.join(parent,repos.game,'examples/robot-collision-room.nesvga.json'),'utf8'));
  await open(paint);
  await dialog(paint).locator('input[type=file]').setInputFiles(path.join(parent,repos.paint,'examples/robot-collision-room.vgalink.json'));
  await button(paint,'Прочитать файл').click();await expectText(paint,/Файл прочитан/);
  await button(paint,'Импортировать совместимую версию').click();await dialog(paint).waitFor({state:'hidden'});
  const roomBundle=await send('paint','game');compareGraphics(room,roomBundle.native);
  assert.deepEqual(roomBundle.documents.game,room);
  await receive('game');
  const animated=JSON.parse(fs.readFileSync(path.join(parent,repos.game,'examples/robot-explorer-animation.nesvga.json'),'utf8'));
  await game.locator('[data-tab="engine"]').click();await game.locator('#robotAnimDemo').click();
  await game.waitForFunction(()=>document.querySelector('#enginePoseEnable').checked);
  assert.equal(await game.locator('#enginePose_walk').inputValue(),'5');
  await open(paint);
  await dialog(paint).locator('input[type=file]').setInputFiles(path.join(parent,repos.paint,'examples/robot-explorer-animation.vgalink.json'));
  await button(paint,'Прочитать файл').click();await expectText(paint,/Файл прочитан/);
  await button(paint,'Импортировать совместимую версию').click();await dialog(paint).waitFor({state:'hidden'});
  const animBundle=await send('paint','game');compareGraphics(animated,animBundle.native);
  assert.deepEqual(animBundle.documents.game,animated);
  await receive('game',true);
  assert.equal(await game.locator('#enginePoseEnable').isChecked(),true);
  const guardRoom=JSON.parse(fs.readFileSync(path.join(parent,repos.game,'examples/robot-guard-room.nesvga.json'),'utf8'));
  await game.locator('[data-tab="engine"]').click();await game.locator('#robotGuardDemo').click();
  await game.waitForFunction(()=>document.querySelector('#engineStatus').textContent.includes('1 уровней'));
  await open(paint);
  await dialog(paint).locator('input[type=file]').setInputFiles(path.join(parent,repos.paint,'examples/robot-guard-room.vgalink.json'));
  await button(paint,'Прочитать файл').click();await expectText(paint,/Файл прочитан/);
  await button(paint,'Импортировать совместимую версию').click();await dialog(paint).waitFor({state:'hidden'});
  const guardBundle=await send('paint','game');compareGraphics(guardRoom,guardBundle.native);
  assert.deepEqual(guardBundle.documents.game,guardRoom);
  await receive('game',true);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS: all six studio-to-studio directions, IndexedDB, file transfer, exact pixel/maps, original preservation and logic-safe update');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
