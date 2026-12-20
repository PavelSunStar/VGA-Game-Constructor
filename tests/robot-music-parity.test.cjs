'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const M=require('../src/music-core.js');
const X=require('../src/platformer-export.js');
const p=require('../examples/robot-explorer-music.nesvga.json');
const L=require('../../VGA-NES-Studio/src/robot-audio-lab.js');
const bundle=require('../../VGA-Paint-Stidio/examples/robot-explorer-music.vgalink.json');
assert.deepEqual(bundle.documents.game,p);
assert.deepEqual(L.tracks,p.tracks);
const f=X.files(p),dir=path.resolve(__dirname,'../../VGA-NES-Studio/examples/robot_audio');
for(const name of ['audio.h','audio_scheduler.h'])assert.equal(f['PlatformGame/'+name],fs.readFileSync(path.join(dir,name),'utf8'));
let count=0;
for(const music of [-1,4,5])for(const effect of [-1,0,1,2,3]){
    for(let ms=0;ms<6500;ms+=17){
        assert.deepEqual(M.selectTone(p.tracks,music,ms,effect,ms%251),L.selectTone(L.tracks,music,ms,effect,ms%251));
        count++;
    }
}
console.log('PASS '+count+' actual game / book audio choices; identical C++ headers and Paint game document');
