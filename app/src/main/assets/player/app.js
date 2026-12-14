(() => {
'use strict';
const $ = s => document.querySelector(s);
const DB = 'dstester-library';
let games = [], currentFile = null, currentName = '', fast = false, sideBySide = false;
const emulator = () => window.EJS_emulator;
const ready = () => !!(emulator() && emulator().started && emulator().gameManager);
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),1500)}
function dbOpen(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('games',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function refreshLibrary(){try{const db=await dbOpen();games=await new Promise((resolve,reject)=>{const r=db.transaction('games').objectStore('games').getAll();r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>reject(r.error)});db.close()}catch(e){games=[]}const list=$('#libraryList');list.replaceChildren();if(!games.length){const p=document.createElement('p');p.className='empty';p.textContent='No games added yet. Import your .nds files.';list.append(p);return}games.forEach(g=>{const b=document.createElement('button');b.textContent='🎮  '+g.name;b.onclick=()=>{currentFile=g.file;currentName=g.name;startGame()};list.append(b)})}
async function importFiles(files){if(!files.length)return;const db=await dbOpen();await new Promise((resolve,reject)=>{const tx=db.transaction('games','readwrite');files.forEach(f=>{const name=f.name.replace(/\.(nds|zip|7z)$/i,'');tx.objectStore('games').put({id:name+'-'+f.size+'-'+f.lastModified,name,file:f})});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close();await refreshLibrary();toast(files.length+' game(s) added')}
function input(index,down){if(ready())emulator().gameManager.simulateInput(0,index,down?1:0)}
document.querySelectorAll('[data-btn]').forEach(el=>{const n=Number(el.dataset.btn);const on=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);el.classList.add('down');input(n,true)};const off=e=>{el.classList.remove('down');input(n,false)};el.addEventListener('pointerdown',on);['pointerup','pointercancel','lostpointercapture'].forEach(t=>el.addEventListener(t,off))});
const dirs={up:4,down:5,left:6,right:7};document.querySelectorAll('[data-dir]').forEach(el=>{const n=dirs[el.dataset.dir];el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);input(n,true);el.classList.add('down')});['pointerup','pointercancel','lostpointercapture'].forEach(t=>el.addEventListener(t,()=>{input(n,false);el.classList.remove('down')}))});
function showMenu(open){if(!ready())return;$('#menu').hidden=!open;try{open?emulator().pause(true):emulator().play(true)}catch(e){}}
$('#home').onclick=()=>showMenu(true);$('#closeMenu').onclick=()=>showMenu(false);$('#resume').onclick=()=>showMenu(false);
$('#save').onclick=()=>{try{toast(emulator().gameManager.quickSave(1)?'State saved':'Save failed')}catch(e){toast('Save failed')}showMenu(false)};
$('#load').onclick=()=>{try{emulator().gameManager.quickLoad(1);toast('State loaded')}catch(e){toast('No save found')}showMenu(false)};
$('#fast').onclick=()=>{fast=!fast;try{emulator().changeSettingOption('fastForward',fast?'enabled':'disabled')}catch(e){}toast(fast?'Fast forward on':'Fast forward off')};
$('#layout').onclick=()=>{sideBySide=!sideBySide;try{emulator().changeSettingOption('desmume_screens_layout',sideBySide?'left/right':'top/bottom');emulator().handleResize()}catch(e){}toast(sideBySide?'Side-by-side screens':'Stacked screens')};
$('#restart').onclick=()=>{try{emulator().gameManager.restart()}catch(e){}showMenu(false)};
$('#change').onclick=()=>{showMenu(false);$('#boot').hidden=false;try{emulator().pause(true)}catch(e){}};
$('#libraryBtn').onclick=()=>{showMenu(false);$('#boot').hidden=false};
$('#volume').oninput=e=>{try{emulator().setVolume(Number(e.target.value)/100)}catch(x){}};
$('#romPicker').onchange=e=>{importFiles([...e.target.files]).catch(()=>toast('Import failed'));e.target.value=''};
async function startGame(){if(!currentFile)return;$('#boot').hidden=true;$('#loading').hidden=false;$('#console').classList.add('on');if(window.EJS_emulator){location.reload();return}
window.EJS_player='#game';window.EJS_core='desmume';window.EJS_pathtodata='https://cdn.emulatorjs.org/stable/data/';window.EJS_gameUrl=currentFile;window.EJS_gameName=currentName;window.EJS_gameID='ds-'+currentName.toLowerCase().replace(/[^a-z0-9]+/g,'-');window.EJS_startOnLoaded=true;window.EJS_threads=false;window.EJS_volume=.65;window.EJS_color='#e60012';window.EJS_noAutoFocus=true;
const kb=(value,value2)=>({value,value2});window.EJS_defaultControls={0:{0:kb('z','BUTTON_2'),1:kb('a','BUTTON_4'),2:kb('shift','SELECT'),3:kb('enter','START'),4:kb('up arrow','DPAD_UP'),5:kb('down arrow','DPAD_DOWN'),6:kb('left arrow','DPAD_LEFT'),7:kb('right arrow','DPAD_RIGHT'),8:kb('x','BUTTON_1'),9:kb('s','BUTTON_3'),10:kb('q','LEFT_TOP_SHOULDER'),11:kb('w','RIGHT_TOP_SHOULDER')},1:{},2:{},3:{}};
window.EJS_defaultOptions={'virtual-gamepad':'disabled','menu-bar-button':'hidden','desmume_screens_layout':'top/bottom','desmume_pointer_type':'touch','save-save-interval':'30'};
window.EJS_Buttons={playPause:false,restart:false,mute:false,settings:false,fullscreen:false,saveState:false,loadState:false,screenRecord:false,gamepad:false,cheat:false,volume:false,saveSavFiles:false,loadSavFiles:false,quickSave:false,quickLoad:false,screenshot:false,cacheManager:false,exitEmulation:false,netplay:false,diskButton:false,contextMenu:false};
window.EJS_onGameStart=()=>{$('#loading').hidden=true;setTimeout(()=>{try{emulator().handleResize()}catch(e){}},100)};
const script=document.createElement('script');script.src='https://cdn.emulatorjs.org/stable/data/loader.js';script.onerror=()=>{$('#loadingText').textContent='Could not load EmulatorJS. Check your internet connection.'};document.body.append(script)
}
document.addEventListener('visibilitychange',()=>{if(!ready())return;try{document.hidden?emulator().pause(true):emulator().play(true)}catch(e){}});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&ready()){e.preventDefault();showMenu($('#menu').hidden)}});
refreshLibrary();
})();
