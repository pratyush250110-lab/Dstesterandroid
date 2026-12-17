(() => {
'use strict';
const $ = s => document.querySelector(s);
const DB = 'dstester-library';
const STORE = 'games';
let games = [], currentFile = null, currentName = '', currentId = '', romUrl = null;
let fast = false, sideBySide = false;
const DEFAULT_PREFS = {joystickStyle:'glass',joystickSize:100,joystickRingOpacity:65,joystickKnobOpacity:100,joystickRingColor:'#8bdcff',joystickKnobColor:'#f3f7ff',joystickBorder:3,joystickDeadzone:22,joystickMode:'fixed',vibration:true,vibrationStrength:55,performance:true,theme:'classic',controlType:'dpad',uiTheme:'dark',accentColor:'#d80b24',buttonColor:'#e7e8ed',consoleColor:'#d80b24',libraryBackground:'',lowUiMode:false,prismUi:false,core:'desmume2015',internalResolution:'512x384',textureScaling:'2',controls:{}};
let prefs = (() => { try { return {...DEFAULT_PREFS,...JSON.parse(localStorage.getItem('dstester-ui-prefs') || '{}')}; } catch(e) { return {...DEFAULT_PREFS}; } })();
if(!prefs.controls || typeof prefs.controls!=='object') prefs.controls={};
function savePrefs(){ try { localStorage.setItem('dstester-ui-prefs',JSON.stringify(prefs)); } catch(e){ toast('Could not save settings. Device storage may be full.'); } }
function applyUiPrefs(){
  const root=document.documentElement;
  document.body.dataset.uiTheme=prefs.uiTheme||'dark';
  document.body.classList.toggle('low-ui-effects',!!prefs.lowUiMode);
  document.body.classList.toggle('prism-ui',!!prefs.prismUi);
  updatePrismDockVisibility();
  root.style.setProperty('--accent',/^#[0-9a-f]{6}$/i.test(prefs.accentColor||'')?prefs.accentColor:'#d80b24');
  root.style.setProperty('--custom-button',/^#[0-9a-f]{6}$/i.test(prefs.buttonColor||'')?prefs.buttonColor:'#e7e8ed');
  root.style.setProperty('--console-bg',/^#[0-9a-f]{6}$/i.test(prefs.consoleColor||'')?prefs.consoleColor:'#d80b24');
  const bg=prefs.libraryBackground||'';
  root.style.setProperty('--library-bg-image',bg.startsWith('data:image/')?'url("'+bg+'")':'none');
}
function updatePrismDockVisibility(){
  const dock=document.getElementById('prismDock');
  if(dock) dock.hidden=!(prefs.prismUi && !document.getElementById('boot')?.hidden && document.getElementById('menu')?.hidden && document.getElementById('settings')?.hidden);
}
let settingsReturnToBoot=false;
function openPrismSettings(){
  settingsReturnToBoot=true;
  $('#menu').hidden=true;
  $('#settings').hidden=false;
  updatePrismDockVisibility();
  syncSettingsUI();
}
function activatePrismDock(action){
  if(action==='library'){
    $('#libraryList').scrollIntoView({behavior:prefs.lowUiMode?'auto':'smooth',block:'start'});
  }else if(action==='import'){
    $('#romPicker').click();
  }else if(action==='settings'){
    openPrismSettings();
  }else if(action==='effects'){
    prefs.lowUiMode=!prefs.lowUiMode;savePrefs();applyUiPrefs();
    toast(prefs.lowUiMode?'Low UI effects enabled':'Full UI effects enabled');
  }else if(action==='more'){
    if(ready()) showMenu(true); else toast('Launch a game to open player options');
  }
}
function initPrismDock(){
  const nav=$('#prismDock'),lens=$('#prismLens');
  if(!nav||!lens)return;
  const buttons=[...nav.querySelectorAll('button[data-dock]')];
  let selected=0,dragging=false;
  const clampIndex=n=>Math.max(0,Math.min(buttons.length-1,n));
  function render(){
    const width=nav.clientWidth-12;
    lens.style.width=(width/buttons.length)+'px';
    lens.style.transform='translateX('+(selected*100)+'%)';
    nav.style.setProperty('--dock-x',selected/(buttons.length-1));
    buttons.forEach((b,i)=>{const icon=b.firstElementChild;if(icon)icon.style.transform='scale('+(1+.24*Math.max(0,1-Math.abs(i-selected)))+')';});
  }
  function indexAt(e){
    const r=nav.getBoundingClientRect();
    return clampIndex(Math.floor((e.clientX-r.left-6)/(r.width-12)*buttons.length));
  }
  function choose(i,run){
    selected=clampIndex(i);render();
    if(run)activatePrismDock(buttons[selected].dataset.dock);
  }
  nav.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    dragging=true;nav.setPointerCapture(e.pointerId);choose(indexAt(e),false);
    lens.classList.add('moving');e.preventDefault();
  });
  nav.addEventListener('pointermove',e=>{if(dragging)choose(indexAt(e),false)});
  const release=()=>{if(!dragging)return;dragging=false;lens.classList.remove('moving');activatePrismDock(buttons[selected].dataset.dock)};
  nav.addEventListener('pointerup',release);nav.addEventListener('pointercancel',release);
  nav.addEventListener('click',e=>{
    const b=e.target.closest('button[data-dock]');
    if(b&&e.detail===0)choose(buttons.indexOf(b),true);
  });
  window.addEventListener('resize',render);
  render();
}
function applyControlPrefs(){
  const root=document.documentElement;
  document.body.dataset.controllerTheme=prefs.theme||'classic';
  applyUiPrefs();
  const useJoystick=prefs.controlType==='joystick';
  const dpadElement=document.querySelector('.dpad');
  const joystickElement=document.getElementById('virtualJoystick');
  if(dpadElement)dpadElement.hidden=useJoystick;
  if(joystickElement)joystickElement.hidden=!useJoystick;
  root.style.setProperty('--joystick-size',(Math.max(70,Math.min(140,Number(prefs.joystickSize)||100))/100).toString());
  root.style.setProperty('--joystick-ring-opacity',Math.max(10,Math.min(100,Number(prefs.joystickRingOpacity)||65))+'%');
  root.style.setProperty('--joystick-knob-opacity',Math.max(10,Math.min(100,Number(prefs.joystickKnobOpacity)||100))+'%');
  root.style.setProperty('--joystick-ring-color',/^#[0-9a-f]{6}$/i.test(prefs.joystickRingColor||'')?prefs.joystickRingColor:'#8bdcff');
  root.style.setProperty('--joystick-knob-color',/^#[0-9a-f]{6}$/i.test(prefs.joystickKnobColor||'')?prefs.joystickKnobColor:'#f3f7ff');
  root.style.setProperty('--joystick-border',(Math.max(1,Math.min(8,Number(prefs.joystickBorder)||3)))+'px');
  document.body.dataset.joystickStyle=prefs.joystickStyle||'glass';
  const preview=document.getElementById('joystickPreview');
  if(preview)preview.dataset.look=prefs.joystickStyle||'glass';
  document.querySelectorAll('[data-control-edit]').forEach(el=>{
    const id=el.dataset.controlEdit, item=prefs.controls?.[id]||{};
    el.style.setProperty('--edit-x',(Number(item.x)||0)+'px');
    el.style.setProperty('--edit-y',(Number(item.y)||0)+'px');
    el.style.setProperty('--edit-scale',String(Math.max(.65,Math.min(1.5,(Number(item.size)||100)/100))));
  });
  // Reapply the emulator's canvas and touch mapping after a saved screen-size
  // change, including settings restored from localStorage.
  scheduleEmulatorResize();
}
function syncSettingsUI(){
  $('#vibration').checked=!!prefs.vibration;
  $('#performance').checked=!!prefs.performance;
  $('#emulatorCore').value=prefs.core||'desmume2015';
  $('#internalResolution').value=['256x192','512x384','768x576','1024x768'].includes(prefs.internalResolution)?prefs.internalResolution:'512x384';
  $('#textureScaling').value=['1','2','4'].includes(String(prefs.textureScaling))?String(prefs.textureScaling):'2';
  $('#controllerTheme').value=prefs.theme||'classic';
  $('#movementControl').value=prefs.controlType||'dpad';
  $('#joystickStyle').value=prefs.joystickStyle||'glass';
  $('#joystickSize').value=String(Math.max(70,Math.min(140,Number(prefs.joystickSize)||100)));
  $('#joystickRingOpacity').value=String(Math.max(10,Math.min(100,Number(prefs.joystickRingOpacity)||65)));
  $('#joystickKnobOpacity').value=String(Math.max(10,Math.min(100,Number(prefs.joystickKnobOpacity)||100)));
  $('#joystickRingColor').value=prefs.joystickRingColor||'#8bdcff';
  $('#joystickKnobColor').value=prefs.joystickKnobColor||'#f3f7ff';
  $('#joystickBorder').value=String(Math.max(1,Math.min(8,Number(prefs.joystickBorder)||3)));
  $('#joystickDeadzone').value=String(Math.max(5,Math.min(40,Number(prefs.joystickDeadzone)||22)));
  $('#joystickMode').value=prefs.joystickMode||'fixed';
  $('#joystickSizeValue').textContent=$('#joystickSize').value+'%';
  $('#joystickRingOpacityValue').textContent=$('#joystickRingOpacity').value+'%';
  $('#joystickKnobOpacityValue').textContent=$('#joystickKnobOpacity').value+'%';
  $('#joystickBorderValue').textContent=$('#joystickBorder').value+'px';
  $('#joystickDeadzoneValue').textContent=$('#joystickDeadzone').value+'%';
  $('#uiTheme').value=prefs.uiTheme||'dark';
  $('#accentColor').value=prefs.accentColor||'#d80b24';
  $('#buttonColor').value=prefs.buttonColor||'#e7e8ed';
  $('#consoleColor').value=prefs.consoleColor||'#d80b24';
  $('#vibrationStrength').value=String(Math.max(1,Math.min(100,Number(prefs.vibrationStrength)||55)));
  $('#vibrationStrengthValue').textContent=$('#vibrationStrength').value+'%';
  $('#lowUiMode').checked=!!prefs.lowUiMode;
  $('#prismUi').checked=!!prefs.prismUi;
  applyControlPrefs();
}
let arranging=false;
const editGestures=new WeakMap();
function controlEditData(el){return prefs.controls[el.dataset.controlEdit]||(prefs.controls[el.dataset.controlEdit]={x:0,y:0,size:100});}
function setArrangeMode(enabled){
  arranging=enabled;
  document.body.classList.toggle('arranging-controls',enabled);
  $('#arrangeBar').hidden=!enabled;
  if(enabled){$('#settings').hidden=true;toast('Tap and drag ANY button · pinch to resize');}
  else {savePrefs();applyControlPrefs();}
}
function distanceBetween(a,b){const dx=a.x-b.x,dy=a.y-b.y;return Math.hypot(dx,dy);}
function attachDirectControlEditing(){
  document.querySelectorAll('[data-control-edit]').forEach(el=>{
    const state={points:new Map(),start:null,pinchDistance:0,pinchSize:100};
    editGestures.set(el,state);
    el.addEventListener('pointerdown',event=>{
      if(!arranging)return;
      event.preventDefault();event.stopImmediatePropagation();
      try{el.setPointerCapture(event.pointerId);}catch(e){}
      state.points.set(event.pointerId,{x:event.clientX,y:event.clientY});
      const item=controlEditData(el);
      if(state.points.size===1)state.start={x:event.clientX,y:event.clientY,baseX:item.x,baseY:item.y};
      else if(state.points.size===2){
        const pts=[...state.points.values()];
        state.pinchDistance=Math.max(1,distanceBetween(pts[0],pts[1]));
        state.pinchSize=item.size;
      }
      el.classList.add('being-arranged');
    },true);
    el.addEventListener('pointermove',event=>{
      if(!arranging||!state.points.has(event.pointerId))return;
      event.preventDefault();event.stopImmediatePropagation();
      state.points.set(event.pointerId,{x:event.clientX,y:event.clientY});
      const pts=[...state.points.values()],item=controlEditData(el);
      const previousSize=item.size;
      if(pts.length>=2&&state.pinchDistance){
        item.size=Math.max(65,Math.min(150,Math.round(state.pinchSize*distanceBetween(pts[0],pts[1])/state.pinchDistance)));
      }else if(state.start&&pts.length===1){
        item.x=Math.round(state.start.baseX+pts[0].x-state.start.x);
        item.y=Math.round(state.start.baseY+pts[0].y-state.start.y);
      }
      // Update only the edited element. Re-applying every control on each
      // pointer frame can reset layout during Android WebView touch/capture.
      el.style.setProperty('--edit-x',item.x+'px');
      el.style.setProperty('--edit-y',item.y+'px');
      el.style.setProperty('--edit-scale',String(Math.max(.65,Math.min(1.5,item.size/100))));
      // CSS transforms do not trigger ResizeObserver. Explicitly refresh
      // EmulatorJS while the DS display is pinched so its touch-coordinate
      // mapping follows the visible screen size.
      if(el.dataset.controlEdit==='ds-screen'&&item.size!==previousSize) scheduleEmulatorResize();
      savePrefs();
    },true);
    const finish=event=>{
      if(!state.points.has(event.pointerId))return;
      state.points.delete(event.pointerId);
      if(state.points.size===1){
        const [id,p]=[...state.points.entries()][0];
        const item=controlEditData(el);
        state.start={x:p.x,y:p.y,baseX:item.x,baseY:item.y};state.pinchDistance=0;
      }else if(state.points.size===0){state.start=null;state.pinchDistance=0;el.classList.remove('being-arranged');savePrefs();}
      if(el.dataset.controlEdit==='ds-screen') scheduleEmulatorResize();
      if(arranging){event.preventDefault();event.stopImmediatePropagation();}
    };
    ['pointerup','pointercancel','lostpointercapture'].forEach(type=>el.addEventListener(type,finish,true));
  });
}
function vibrate(){
  if(!prefs.vibration)return;
  const strength=Math.max(1,Math.min(100,Number(prefs.vibrationStrength)||55));
  try{
    if(window.DSHaptics&&typeof window.DSHaptics.vibrate==='function')window.DSHaptics.vibrate(strength,18);
    else if(navigator.vibrate)navigator.vibrate(Math.round(5+strength*.22));
  }catch(e){}
}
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
    if(arranging)return;
    event.preventDefault();
    if (el.setPointerCapture) el.setPointerCapture(event.pointerId);
    el.classList.add('down');
    vibrate();
    input(n, true);
  };
  const off = () => { el.classList.remove('down'); if(!arranging)input(n, false); };
  el.addEventListener('pointerdown', on);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => el.addEventListener(type, off));
});
const dirs = { up: 4, down: 5, left: 6, right: 7 };
const dpad = document.querySelector('.dpad');
if (dpad) {
  // Track the pointer independently of its current direction. The empty centre
  // of the cross must not cancel a finger that is sliding between arrow buttons.
  const activePointers = new Map(); // pointerId -> direction name | null
  const heldCounts = new Map();
  dpad.style.touchAction = 'none';

  const directionAt = (x, y) => {
    const target = document.elementFromPoint(x, y);
    const arrow = target?.closest?.('[data-dir]');
    return arrow && dpad.contains(arrow) ? arrow.dataset.dir : null;
  };
  const arrowFor = direction => dpad.querySelector('[data-dir="' + direction + '"]');
  const changeDirection = (pointerId, next) => {
    const previous = activePointers.get(pointerId);
    if (previous === next) return;

    if (previous) {
      const remaining = (heldCounts.get(previous) || 1) - 1;
      if (remaining <= 0) {
        heldCounts.delete(previous);
        input(dirs[previous], false);
        arrowFor(previous)?.classList.remove('down');
      } else {
        heldCounts.set(previous, remaining);
      }
    }

    // Keep the pointer in the map even when it is temporarily between arrows.
    activePointers.set(pointerId, next || null);
    if (next) {
      const count = heldCounts.get(next) || 0;
      if (count === 0) input(dirs[next], true);
      heldCounts.set(next, count + 1);
      arrowFor(next)?.classList.add('down');
    }
  };
  dpad.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const direction = directionAt(event.clientX, event.clientY);
    if (!direction) return;
    event.preventDefault();
    activePointers.set(event.pointerId, null);
    try { dpad.setPointerCapture(event.pointerId); } catch (e) {}
    changeDirection(event.pointerId, direction);
    vibrate();
  });
  dpad.addEventListener('pointermove', event => {
    if (!activePointers.has(event.pointerId)) return;
    event.preventDefault();
    const rect = dpad.getBoundingClientRect();
    const inside = event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top && event.clientY <= rect.bottom;
    const direction = directionAt(event.clientX, event.clientY);
    if (direction) {
      changeDirection(event.pointerId, direction);
    } else if (!inside) {
      // Release outside the D-pad, but keep tracking so re-entry works.
      changeDirection(event.pointerId, null);
    }
    // Inside the empty centre: retain the last direction until another arrow
    // is reached. This is what makes a continuous UP -> DOWN slide possible.
  });
  const endDirection = event => {
    if (!activePointers.has(event.pointerId)) return;
    changeDirection(event.pointerId, null);
    activePointers.delete(event.pointerId);
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type =>
    dpad.addEventListener(type, endDirection)
  );
  const releaseAllDirections = () => {
    for (const pointerId of activePointers.keys()) {
      changeDirection(pointerId, null);
    }
    activePointers.clear();
  };
  window.addEventListener('blur', releaseAllDirections);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAllDirections();
  });
}

// Virtual joystick sends the four DS directions, including diagonals.
const joystick=document.getElementById('virtualJoystick');
if(joystick){
  const knob=document.getElementById('joystickKnob');
  let joystickPointer=null, joystickDirections=new Set(), joystickBase=null;
  const updateJoystick=(x,y)=>{
    const rect=joystick.getBoundingClientRect();
    const cx=joystickBase?.x ?? rect.left+rect.width/2, cy=joystickBase?.y ?? rect.top+rect.height/2;
    const radius=Math.max(1,rect.width*.28);
    let dx=(x-cx)/radius, dy=(y-cy)/radius;
    const length=Math.hypot(dx,dy);
    if(length>1){dx/=length;dy/=length;}
    knob.style.left=(50+dx*28)+'%';
    knob.style.top=(50+dy*28)+'%';
    const next=new Set();
    if(Math.hypot(dx,dy)>(Math.max(5,Math.min(40,Number(prefs.joystickDeadzone)||22))/100)){
      if(dx<-.38)next.add('left'); else if(dx>.38)next.add('right');
      if(dy<-.38)next.add('up'); else if(dy>.38)next.add('down');
    }
    joystickDirections.forEach(dir=>{if(!next.has(dir))input(dirs[dir],false);});
    next.forEach(dir=>{if(!joystickDirections.has(dir))input(dirs[dir],true);});
    joystickDirections=next;
  };
  const resetJoystick=()=>{
    joystickPointer=null;joystickBase=null;
    joystickDirections.forEach(dir=>input(dirs[dir],false));
    joystickDirections.clear();
    knob.style.left='50%';knob.style.top='50%';
  };
  joystick.addEventListener('pointerdown',event=>{
    if(joystickPointer!==null || (event.pointerType==='mouse'&&event.button!==0))return;
    event.preventDefault();joystickPointer=event.pointerId;
    const bounds=joystick.getBoundingClientRect();
    joystickBase=prefs.joystickMode==='floating'?{x:event.clientX,y:event.clientY}:{x:bounds.left+bounds.width/2,y:bounds.top+bounds.height/2};
    try{joystick.setPointerCapture(event.pointerId);}catch(e){}
    updateJoystick(event.clientX,event.clientY);vibrate();
  });
  joystick.addEventListener('pointermove',event=>{
    if(event.pointerId!==joystickPointer)return;
    event.preventDefault();updateJoystick(event.clientX,event.clientY);
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>joystick.addEventListener(type,event=>{
    if(event.pointerId===joystickPointer)resetJoystick();
  }));
  window.addEventListener('blur',resetJoystick);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)resetJoystick();});
}
// Keep EmulatorJS's internal input/rendering viewport in sync with the
// CSS-sized DS display. On Android WebView, changing the bezel size can alter
// the canvas box without producing a reliable orientationchange event.
let emulatorResizeFrame = 0;
let emulatorResizeTimer = 0;
function scheduleEmulatorResize() {
  if (!ready()) return;
  cancelAnimationFrame(emulatorResizeFrame);
  clearTimeout(emulatorResizeTimer);
  emulatorResizeFrame = requestAnimationFrame(() => {
    // Wait until the transformed display has settled before updating
    // EmulatorJS; WebView can report stale canvas bounds in the same frame.
    emulatorResizeTimer = setTimeout(() => {
      if (!ready()) return;
      try {
        emulator().handleResize();
        // A second pass catches WebView layouts that finish committing the
        // scaled canvas one frame later. The debounce keeps this inexpensive.
        requestAnimationFrame(() => {
          if (!ready()) return;
          try { emulator().handleResize(); }
          catch (error) { console.warn('Could not finalize DS touch mapping', error); }
        });
      } catch (error) { console.warn('Could not resize DS display', error); }
    }, 100);
  });
}
function applyScreenOrientation() {
  const portrait = window.matchMedia('(orientation: portrait)').matches;
  sideBySide = !portrait;
  try {
    if (ready()) {
      emulator().changeSettingOption('desmume_screens_layout', portrait ? 'top/bottom' : 'left/right');
      scheduleEmulatorResize();
    }
  } catch (error) { console.warn('Could not update DS screen layout', error); }
}
window.addEventListener('orientationchange', () => setTimeout(applyScreenOrientation, 250));
window.addEventListener('resize', () => setTimeout(applyScreenOrientation, 150));
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', scheduleEmulatorResize, {passive:true});
}
// Observe the actual rendered display, including user-controlled size changes.
if (window.ResizeObserver) {
  const displayResizeObserver = new ResizeObserver(() => scheduleEmulatorResize());
  const observeDisplay = () => {
    ['.bezel', '#game', '#game .ejs_canvas_parent', '#game canvas'].forEach(selector => {
      document.querySelectorAll(selector).forEach(element => displayResizeObserver.observe(element));
    });
  };
  observeDisplay();
  const gameRoot = document.getElementById('game');
  if (gameRoot && window.MutationObserver) {
    new MutationObserver(observeDisplay).observe(gameRoot, {childList:true,subtree:true});
  }
}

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
  updatePrismDockVisibility();
  try { open ? emulator().pause(true) : emulator().play(true); } catch (error) {}
  if (open) flushGameSaves();
}
$('#home').onclick = event => { if(arranging){event.preventDefault();event.stopImmediatePropagation();return;} showMenu(true); };
document.addEventListener('click',event=>{if(!arranging)return;const control=event.target.closest?.('[data-control-edit]');if(control){event.preventDefault();event.stopImmediatePropagation();}},true);
function closeSettings(){ $('#settings').hidden=true; $('#menu').hidden=!settingsReturnToBoot; settingsReturnToBoot=false; updatePrismDockVisibility(); }
$('#openSettings').onclick=()=>{settingsReturnToBoot=false;$('#menu').hidden=true;$('#settings').hidden=false;syncSettingsUI();};
$('#settingsClose').onclick=closeSettings;
$('#settingsDone').onclick=closeSettings;
$('#arrangeControls').onclick=()=>setArrangeMode(true);
$('#arrangeDone').onclick=()=>setArrangeMode(false);
$('#vibration').onchange=event=>{prefs.vibration=event.target.checked;savePrefs();if(prefs.vibration)vibrate();};
$('#performance').onchange=event=>{prefs.performance=event.target.checked;savePrefs();toast('Performance preference saved for the next game launch');};
$('#emulatorCore').onchange=event=>{prefs.core=event.target.value;savePrefs();toast('Emulator core saved for the next game launch');};
$('#internalResolution').onchange=event=>{prefs.internalResolution=event.target.value;savePrefs();toast('3D resolution saved. Restart the game to apply it.');};
$('#textureScaling').onchange=event=>{prefs.textureScaling=event.target.value;savePrefs();toast('Texture scaling saved for the next game launch');};
$('#controllerTheme').onchange=event=>{prefs.theme=event.target.value;savePrefs();applyControlPrefs();};
$('#movementControl').onchange=event=>{prefs.controlType=event.target.value;savePrefs();applyControlPrefs();toast(prefs.controlType==='joystick'?'Virtual joystick enabled':'Classic D-pad enabled');};
const joystickSettingIds=['joystickStyle','joystickSize','joystickRingOpacity','joystickKnobOpacity','joystickRingColor','joystickKnobColor','joystickBorder','joystickDeadzone','joystickMode'];
joystickSettingIds.forEach(id=>{
  const el=document.getElementById(id);
  if(!el)return;
  const update=()=>{
    prefs[id]=el.type==='range'?Number(el.value):el.value;
    const labels={joystickSize:'joystickSizeValue',joystickRingOpacity:'joystickRingOpacityValue',joystickKnobOpacity:'joystickKnobOpacityValue',joystickBorder:'joystickBorderValue',joystickDeadzone:'joystickDeadzoneValue'};
    if(labels[id])document.getElementById(labels[id]).textContent=el.value+(id==='joystickBorder'?'px':'%');
    savePrefs();applyControlPrefs();
  };
  el.addEventListener(el.type==='range'||el.type==='color'?'input':'change',update);
});
$('#resetJoystickStyle').onclick=()=>{
  Object.assign(prefs,{joystickStyle:'glass',joystickSize:100,joystickRingOpacity:65,joystickKnobOpacity:100,joystickRingColor:'#8bdcff',joystickKnobColor:'#f3f7ff',joystickBorder:3,joystickDeadzone:22,joystickMode:'fixed'});
  syncSettingsUI();savePrefs();toast('Joystick look reset');
};
$('#uiTheme').onchange=event=>{prefs.uiTheme=event.target.value;savePrefs();applyUiPrefs();};
$('#accentColor').oninput=event=>{prefs.accentColor=event.target.value;savePrefs();applyUiPrefs();};
$('#buttonColor').oninput=event=>{prefs.buttonColor=event.target.value;savePrefs();applyUiPrefs();};
$('#consoleColor').oninput=event=>{prefs.consoleColor=event.target.value;savePrefs();applyUiPrefs();};
$('#vibrationStrength').oninput=event=>{prefs.vibrationStrength=Number(event.target.value);$('#vibrationStrengthValue').textContent=prefs.vibrationStrength+'%';savePrefs();if(prefs.vibration)vibrate();};
$('#lowUiMode').onchange=event=>{prefs.lowUiMode=event.target.checked;savePrefs();applyUiPrefs();toast(prefs.lowUiMode?'Low UI effects enabled':'Full UI effects enabled');};
$('#prismUi').onchange=event=>{prefs.prismUi=event.target.checked;savePrefs();applyUiPrefs();toast(prefs.prismUi?'Prism UI beta enabled':'Prism UI beta disabled');};
$('#libraryBackground').onchange=event=>{
  const file=event.target.files&&event.target.files[0]; if(!file)return;
  if(!file.type.startsWith('image/')){toast('Choose an image file');event.target.value='';return;}
  const reader=new FileReader();
  reader.onload=()=>{
    const image=new Image();
    image.onload=()=>{
      const scale=Math.min(1,1280/Math.max(image.width,image.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
      const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,canvas.width,canvas.height);
      try{prefs.libraryBackground=canvas.toDataURL('image/jpeg',0.68);savePrefs();applyUiPrefs();toast('Game shelf background updated');}
      catch(error){toast('Image is too large to save. Try another image.');}
    };
    image.onerror=()=>toast('Could not read that image');
    image.src=reader.result;
  };
  reader.onerror=()=>toast('Could not read that image');
  reader.readAsDataURL(file);event.target.value='';
};
$('#clearLibraryBackground').onclick=()=>{prefs.libraryBackground='';savePrefs();applyUiPrefs();toast('Game shelf background cleared');};
$('#resetSettings').onclick=()=>{prefs.controls={};prefs.theme='classic';savePrefs();syncSettingsUI();toast('Controller layout reset');};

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
    scheduleEmulatorResize();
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
  $('#boot').hidden = false; updatePrismDockVisibility();
  try { emulator().pause(true); } catch (error) {}
};
$('#libraryBtn').onclick = () => {
  showMenu(false);
  $('#boot').hidden = false; updatePrismDockVisibility();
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
  $('#boot').hidden = true; updatePrismDockVisibility();
  $('#loading').hidden = false;
  $('#console').classList.add('on');
  if (romUrl) URL.revokeObjectURL(romUrl);
  romUrl = URL.createObjectURL(currentFile);
  window.EJS_player = '#game';
  // DeSmuME 2015 is the performance-oriented fallback core; users can
  // switch to the newer DeSmuME core for games with compatibility issues.
  window.EJS_core = prefs.core === 'desmume' ? 'desmume' : 'desmume2015';
  window.EJS_pathtodata = 'https://cdn.emulatorjs.org/stable/data/';
  window.EJS_gameUrl = romUrl;
  window.EJS_gameName = currentName;
  window.EJS_gameID = stableNumericId(currentId);
  window.EJS_startOnLoaded = true;
  // Use parallel WebAssembly emulation only when Android WebView confirms
  // cross-origin isolation; otherwise safely fall back to the single-thread core.
  window.EJS_threads = window.crossOriginIsolated === true &&
    typeof SharedArrayBuffer !== 'undefined';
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
    // A little extra frame skipping trades some smoothness for emulation speed.
    'desmume_frameskip': prefs.performance ? '1' : '0',
    'desmume_advanced_timing': 'disabled',
    'desmume_internal_resolution': ['256x192','512x384','768x576','1024x768'].includes(prefs.internalResolution) ? prefs.internalResolution : '512x384',
    'desmume_gfx_texture_scaling': ['1','2','4'].includes(String(prefs.textureScaling)) ? String(prefs.textureScaling) : '2'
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
    setTimeout(() => { applyScreenOrientation(); scheduleEmulatorResize(); }, 250);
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
window.addEventListener('error',event=>{console.error('DS Tester error',event.error||event.message);try{toast('A screen error occurred. Return to the library and reopen the game.');}catch(e){}});
window.addEventListener('unhandledrejection',event=>{console.error('DS Tester async error',event.reason);try{toast('A task failed safely. Your game library was not changed.');}catch(e){}});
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
initPrismDock();updatePrismDockVisibility();
syncSettingsUI();
attachDirectControlEditing();
refreshLibrary().then(async () => {
  let pending = null;
  try { pending = sessionStorage.getItem('dstester-next-game'); sessionStorage.removeItem('dstester-next-game'); } catch (error) {}
  if (pending) await launchSavedGame(pending);
});
})();