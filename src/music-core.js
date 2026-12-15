/* NES Music & Sound Studio: read-only APU logging, coarse pitch estimates, MIDI. MIT. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESMusic=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
function assert(ok,message){if(!ok)throw Error(message);}
function midiNote(hz){return Math.max(0,Math.min(127,Math.round(69+12*Math.log2(hz/440))));}
const noteHz=n=>Math.round(440*2**((n-69)/12));
const noteName=n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12]+(Math.floor(n/12)-1);
function vlq(n){assert(int(n,0,0x0fffffff),'Недопустимая MIDI delta');const a=[n&127];while(n>>=7)a.unshift((n&127)|128);return a;}
function midi(track){
 assert(track&&Array.isArray(track.notes)&&track.notes.length<=256,'Некорректная дорожка');
 const events=[0,0xff,0x51,3,0x0f,0x42,0x40,0,0xc0,80]; // tempo 60 BPM; 1000 ticks/quarter => 1 ms/tick, GM square lead.
 let delay=0;
 for(const {hz,ms} of track.notes){
  assert(int(hz,0,12000)&&int(ms,10,5000),'Недопустимая нота');
  if(!hz){delay+=ms;continue;}
  const n=midiNote(hz);events.push(...vlq(delay),0x90,n,80,...vlq(ms),0x80,n,0);delay=0;
 }
 events.push(...vlq(delay),0xff,0x2f,0);
 const len=events.length;
 return Uint8Array.from([77,84,104,100,0,0,0,6,0,0,0,1,3,232,77,84,114,107,(len>>>24)&255,(len>>>16)&255,(len>>>8)&255,len&255,...events]);
}
return {midiNote,noteHz,noteName,vlq,midi};
});
