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
  assert.deepEqual(errors,[]);await context.close();console.log('PASS: all six studio-to-studio directions, IndexedDB, file transfer, exact pixel/maps, original preservation and logic-safe update');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
