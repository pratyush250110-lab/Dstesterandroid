(() => {
'use strict';
const $ = s => document.querySelector(s);
const DB = 'dstester-library';
const STORE = 'games';
let games = [], currentFile = null, currentName = '', currentId = '', romUrl = null;
let fast = false, sideBySide = false;
const DEFAULT_PREFS = {dpadSize:100,dpadX:50,dpadY:50,faceSize:100,faceX:50,faceY:50,vibration:true,performance:true};
let prefs = (() => { try { return {...DEFAULT_PREFS,...JSON.parse(localStorage.getItem('dstester-ui-prefs') || '{}')}; } catch(e) { return {...DEFAULT_PREFS}; } })();
function savePrefs(){ try { localStorage.setItem('dstester-ui-prefs',JSON.stringify(prefs)); } catch(e){} }
function applyControlPrefs(){
  const root=document.documentElement;
  root.style.setProperty('--dpad-size',String(prefs.dpadSize/100));
  root.style.setProperty('--dpad-x',((prefs.dpadX-50)*0.4)+'vw');
  root.style.setProperty('--dpad-y',((prefs.dpadY-50)*0.4)+'vh');
  root.style.setProperty('--face-size',String(prefs.faceSize/100));
  root.style.setProperty('--face-x',((prefs.faceX-50)*0.4)+'vw');
  root.style.setProperty('--face-y',((prefs.faceY-50)*0.4)+'vh');
}
function syncSettingsUI(){
  ['dpadSize','dpadX','dpadY','faceSize','faceX','faceY'].forEach(id=>{
    const el=$('#'+id); if(el) el.value=prefs[id];
    const out=$('#'+id+'Value');
    if(out) out.textContent=id.toLowerCase().includes('size')?prefs[id]+'%':String(Math.round((prefs[id]-50)*0.4));
  });
  $('#vibration').checked=!!prefs.vibration;
  $('#performance').checked=!!prefs.performance;
  applyControlPrefs();
}
function vibrate(){ if(prefs.vibration && navigator.vibrate){ try{navigator.vibrate(12);}catch(e){} } }
const emulator = () => window.EJS_emulator;
const ready = () => !!(emulator() && emulator().started && emulator().gameManager);

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 1900);
}
function dbOpen() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function allGames() {
  const db = await dbOpen();
  const rows = await new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return rows;
}
async function refreshLibrary() {
  const list = $('#libraryList');
  try { games = await allGames(); }
  catch (error) { games = []; toast('Could not read game library'); }
  list.replaceChildren();
  if (!games.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Your game shelf is empty. Import an .nds game to get started.';
    list.append(empty);
    return;
  }
  games.sort((a, b) => a.name.localeCompare(b.name));
  games.forEach(game => {
    const card = document.createElement('div');
    card.className = 'game-card';
    const info = document.createElement('div');
    info.className = 'game-info';
    const title = document.createElement('strong');
    title.textContent = game.name;
    const meta = document.createElement('small');
    meta.textContent = game.blob ? (game.blob.size / 1048576).toFixed(1) + ' MB · Nintendo DS' : 'Nintendo DS game';
    info.append(title, meta);
    const play = document.createElement('button');
    play.className = 'play-game';
    play.textContent = 'PLAY';
    play.onclick = () => launchSavedGame(game.id);
    card.append(info, play);
    list.append(card);
  });
}
async function importFiles(files) {
  if (!files.length) return;
  const db = await dbOpen();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    files.forEach(file => {
      const id = [file.name, file.size, file.lastModified].join('-');
      const name = file.name.replace(/\.(nds|zip|7z)$/i, '');
      // Store the binary as a Blob; it survives app restarts in IndexedDB.
      store.put({ id, name, blob: file.slice(0, file.size, file.type || 'application/octet-stream'), addedAt: Date.now() });
    });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Import cancelled'));
  });
  db.close();
  await refreshLibrary();
  toast(files.length + ' game(s) added to your shelf');
}
function stableNumericId(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) || 1;
}
async function launchSavedGame(id) {
  const game = games.find(item => item.id === id) || (await allGames()).find(item => item.id === id);
  if (!game) { toast('Game not found in library'); return; }
  currentId = game.id;
  currentName = game.name;
  const blob = game.blob || game.file;
  if (!blob) { toast('This game entry is damaged. Import it again.'); return; }
  currentFile = blob instanceof Blob ? blob : new Blob([blob]);
  if (window.EJS_emulator) {
    try { sessionStorage.setItem('dstester-next-game', currentId); } catch (e) {}
    location.reload();
    return;
  }
  startGame();
}
function input(index, down) {
  if (ready()) emulator().gameManager.simulateInput(0, index, down ? 1 : 0);
}
document.querySelectorAll('[data-btn]').forEach(el => {
  const n = Number(el.dataset.btn);
  const on = event => {
    event.preventDefault();
    if (el.setPointerCapture) el.setPointerCapture(event.pointerId);
    el.classList.add('down');
    vibrate();
    input(n, true);
  };
  const off = () => { el.classList.remove('down'); input(n, false); };
  el.addEventListener('pointerdown', on);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => el.addEventListener(type, off));
});
const dirs = { up: 4, down: 5, left: 6, right: 7 };
document.querySelectorAll('[data-dir]').forEach(el => {
  const n = dirs[el.dataset.dir];
  el.addEventListener('pointerdown', event => {
    event.preventDefault();
    if (el.setPointerCapture) el.setPointerCapture(event.pointerId);
    input(n, true);
    vibrate();
    el.classList.add('down');
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => el.addEventListener(type, () => {
    input(n, false);
    el.classList.remove('down');
  }));
});
function applyScreenOrientation() {
  const portrait = window.matchMedia('(orientation: portrait)').matches;
  sideBySide = !portrait;
  try {
    if (ready()) {
      emulator().changeSettingOption('desmume_screens_layout', portrait ? 'top/bottom' : 'left/right');
      emulator().handleResize();
    }
  } catch (error) { console.warn('Could not update DS screen layout', error); }
}
window.addEventListener('orientationchange', () => setTimeout(applyScreenOrientation, 250));
window.addEventListener('resize', () => setTimeout(applyScreenOrientation, 150));

function flushGameSaves() {
  try {
    if (ready() && typeof emulator().gameManager.saveSaveFiles === 'function') {
      emulator().gameManager.saveSaveFiles();
    }
  } catch (error) { console.warn('Save flush failed', error); }
}
window.DSApp = { flushSaves: flushGameSaves };
function showMenu(open) {
  if (!ready()) return;
  $('#menu').hidden = !open;
  try { open ? emulator().pause(true) : emulator().play(true); } catch (error) {}
  if (open) flushGameSaves();
}
$('#home').onclick = () => showMenu(true);
function closeSettings(){ $('#settings').hidden=true; $('#menu').hidden=false; }
$('#openSettings').onclick=()=>{ $('#menu').hidden=true; $('#settings').hidden=false; syncSettingsUI(); };
$('#settingsClose').onclick=closeSettings;
$('#settingsDone').onclick=closeSettings;
['dpadSize','dpadX','dpadY','faceSize','faceX','faceY'].forEach(id=>{
  $('#'+id).addEventListener('input',event=>{prefs[id]=Number(event.target.value);savePrefs();syncSettingsUI();});
});
$('#vibration').onchange=event=>{prefs.vibration=event.target.checked;savePrefs();if(prefs.vibration)vibrate();};
$('#performance').onchange=event=>{prefs.performance=event.target.checked;savePrefs();toast('Performance setting saved for the next game launch');};
$('#resetSettings').onclick=()=>{prefs={...DEFAULT_PREFS};savePrefs();syncSettingsUI();toast('Controller settings reset');};
$('#closeMenu').onclick = () => showMenu(false);
$('#resume').onclick = () => showMenu(false);
$('#save').onclick = () => {
  try {
    const saved = emulator().gameManager.quickSave(1);
    flushGameSaves();
    toast(saved === false ? 'Save state failed' : 'Save state stored');
  } catch (error) { toast('Could not save state'); }
  showMenu(false);
};
$('#load').onclick = () => {
  try { emulator().gameManager.quickLoad(1); toast('Save state loaded'); }
  catch (error) { toast('No save state found yet'); }
  showMenu(false);
};
$('#fast').onclick = () => {
  fast = !fast;
  try { emulator().changeSettingOption('fastForward', fast ? 'enabled' : 'disabled'); } catch (error) {}
  $('#fast').classList.toggle('selected', fast);
  toast(fast ? 'Fast forward on' : 'Fast forward off');
};
$('#layout').onclick = () => {
  sideBySide = !sideBySide;
  try {
    emulator().changeSettingOption('desmume_screens_layout', sideBySide ? 'left/right' : 'top/bottom');
    emulator().handleResize();
  } catch (error) {}
  toast(sideBySide ? 'Side-by-side screens' : 'Stacked DS screens');
};
$('#restart').onclick = () => {
  flushGameSaves();
  try { emulator().gameManager.restart(); } catch (error) {}
  showMenu(false);
};
$('#change').onclick = () => {
  flushGameSaves();
  showMenu(false);
  $('#boot').hidden = false;
  try { emulator().pause(true); } catch (error) {}
};
$('#libraryBtn').onclick = () => {
  showMenu(false);
  $('#boot').hidden = false;
};
$('#volume').oninput = event => {
  try { emulator().setVolume(Number(event.target.value) / 100); } catch (error) {}
};
$('#romPicker').onchange = event => {
  importFiles([...event.target.files]).catch(error => {
    console.error(error);
    toast('Import failed. Check available storage.');
  });
  event.target.value = '';
};
async function startGame() {
  if (!currentFile) return;
  $('#boot').hidden = true;
  $('#loading').hidden = false;
  $('#console').classList.add('on');
  if (romUrl) URL.revokeObjectURL(romUrl);
  romUrl = URL.createObjectURL(currentFile);
  window.EJS_player = '#game';
  window.EJS_core = 'desmume';
  window.EJS_pathtodata = 'https://cdn.emulatorjs.org/stable/data/';
  window.EJS_gameUrl = romUrl;
  window.EJS_gameName = currentName;
  window.EJS_gameID = stableNumericId(currentId);
  window.EJS_startOnLoaded = true;
  window.EJS_threads = false;
  window.EJS_volume = Number($('#volume').value) / 100;
  window.EJS_color = '#e60012';
  window.EJS_noAutoFocus = true;
  window.EJS_fixedSaveInterval = 8000;
  window.EJS_disableLocalStorage = false;
  window.EJS_defaultControls = {
    0: {0:{value:'z',value2:'BUTTON_2'},1:{value:'a',value2:'BUTTON_4'},2:{value:'shift',value2:'SELECT'},3:{value:'enter',value2:'START'},4:{value:'up arrow',value2:'DPAD_UP'},5:{value:'down arrow',value2:'DPAD_DOWN'},6:{value:'left arrow',value2:'DPAD_LEFT'},7:{value:'right arrow',value2:'DPAD_RIGHT'},8:{value:'x',value2:'BUTTON_1'},9:{value:'s',value2:'BUTTON_3'},10:{value:'q',value2:'LEFT_TOP_SHOULDER'},11:{value:'w',value2:'RIGHT_TOP_SHOULDER'}},
    1:{},2:{},3:{}
  };
  window.EJS_defaultOptions = {
    'virtual-gamepad': 'disabled',
    'menu-bar-button': 'hidden',
    'desmume_screens_layout': window.matchMedia('(orientation: portrait)').matches ? 'top/bottom' : 'left/right',
    'desmume_pointer_type': 'touch',
    'desmume_frameskip': prefs.performance ? '1' : '0',
    'desmume_advanced_timing': 'disabled',
    'desmume_internal_resolution': '256x192'
  };
  window.EJS_Buttons = {
    playPause:false,restart:false,mute:false,settings:false,fullscreen:false,
    saveState:false,loadState:false,screenRecord:false,gamepad:false,cheat:false,
    volume:false,saveSavFiles:false,loadSavFiles:false,quickSave:false,quickLoad:false,
    screenshot:false,cacheManager:false,exitEmulation:false,netplay:false,diskButton:false,contextMenu:false
  };
  window.EJS_onGameStart = () => {
    $('#loading').hidden = true;
    $('#nowPlaying').textContent = currentName;
    setTimeout(() => { applyScreenOrientation(); try { emulator().handleResize(); } catch (error) {} }, 250);
  };
  window.EJS_onSaveUpdate = () => {
    const status = $('#saveStatus');
    if (status) status.textContent = 'SAVE SYNCED';
  };
  const script = document.createElement('script');
  script.src = 'https://cdn.emulatorjs.org/stable/data/loader.js';
  script.onerror = () => {
    $('#loadingText').textContent = 'Could not load EmulatorJS. Check your internet connection.';
  };
  document.body.append(script);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushGameSaves();
  if (!ready()) return;
  try { document.hidden ? emulator().pause(true) : emulator().play(true); } catch (error) {}
});
window.addEventListener('pagehide', flushGameSaves);
window.addEventListener('beforeunload', flushGameSaves);
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && ready()) {
    event.preventDefault();
    showMenu($('#menu').hidden);
  }
});
syncSettingsUI();
refreshLibrary().then(async () => {
  let pending = null;
  try { pending = sessionStorage.getItem('dstester-next-game'); sessionStorage.removeItem('dstester-next-game'); } catch (error) {}
  if (pending) await launchSavedGame(pending);
});
})();