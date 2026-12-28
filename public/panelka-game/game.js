import { createScene } from './scene.js';
import { unlockSirens } from './street.js';

const defaults = {
  district: 0, floors: 7, entrances: 3, height: 300, finish: 0, lights: 55,
  minutes: 900, running: false, autoWeather: false, season: 1, night: false, rain: false, shop: false, worn: true, open: 0, type: 0
};

const byId = id => document.getElementById(id);
const scene = createScene(byId('city'));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
byId('reducedFlash').checked = reduced.matches;
byId('sirens').checked = false;
if (document.documentElement.classList.contains('flat')) {
  byId('spinHint').textContent = 'Режим 2D · Перетаскивайте вид';
  byId('intro').querySelector('p').textContent = 'Режим 2D. Выберите дом и настройте фасад, двор и погоду.';
  for (const area of document.querySelectorAll('[data-district]:not([data-district="0"])')) {
    area.disabled = true;
    area.querySelector('small').textContent = 'Доступно в 3D';
  }
  byId('season').closest('label').hidden = true;
  byId('type').options.length = 3;
  byId('quality').closest('label').hidden = true;
  byId('cameraHints').textContent = 'Режим 2D. Перетащите двор, чтобы сдвинуть вид. Измените масштаб двумя пальцами или колёсиком мыши.';
}
const fields = Object.keys(defaults).filter(key => !['finish','district','running','autoWeather'].includes(key));
const finishes = [...document.querySelectorAll('[data-finish]')];
const outputs = [...document.querySelectorAll('output[for]')];

let draft = { ...defaults };
let snapshot = null;
let comparing = false;
let walkOverride = null;
const districts = [
  { title: 'Спальник', season: 0, night: false, rain: false },
  { title: 'ЦАО', season: 1, night: false, rain: false },
  { title: 'Мажор', season: 0, night: true, rain: false },
  { title: 'заМКАДышь', season: 2, night: false, rain: true }
];
let messageTimer;

function notify(message) {
  clearTimeout(messageTimer);
  byId('status').textContent = message;
  messageTimer = setTimeout(() => { byId('status').textContent = ''; }, 3000);
}

function display(key, value) {
  if (key === 'minutes') return [Math.floor(value / 60), value % 60].map(n => String(n).padStart(2,'0')).join(':');
  if (key === 'height') return value + ' см';
  if (key === 'lights') return value + '%';
  if (key === 'open' && !value) return 'Закрыты';
  return String(value);
}

// These preferences belong to the viewer and stay independent of A/B.
function send(state) {
  const view = walkOverride || state;
  if (walkOverride) showWalkClock(view);
  scene.update({ directWalk:false, ...view, quality: Number(byId('quality').value),
    sirens: byId('sirens').checked, reducedFlash: byId('reducedFlash').checked });
}

let clockTimer;
function isNight(minutes) {
  return minutes < 360 || minutes >= 1200;
}
function clockTick() {
  const current = walkOverride || draft;
  if (document.hidden || walkSetup.open || !current.running) return;
  if (!walkOverride && (comparing || body.dataset.step !== 'builder')) return;
  current.minutes = (current.minutes + 1) % 1440;
  current.night = isNight(current.minutes);
  // One four-minute day spans a year. Rain or snow gives way to dry air
  // two hours into each season. Manual weather edits stop this cycle.
  if (current.autoWeather && current.minutes % 360 === 0) {
    current.season = (current.season + 1) % 4;
    current.rain = true;
    render();
    return;
  }
  if (current.autoWeather && current.minutes % 360 === 120) {
    current.rain = false;
    render();
    return;
  }
  if (walkOverride) {
    send(current);
    return;
  }
  const input = byId('minutes');
  input.value = current.minutes;
  input.style.setProperty('--pct', current.minutes / 1439 * 100 + '%');
  input.setAttribute('aria-valuetext', display('minutes',current.minutes));
  document.querySelector('output[for=minutes]').textContent = display('minutes',current.minutes);
  byId('night').checked = current.night;
  send(draft);
}
function render() {
  const state = comparing ? snapshot : draft;
  byId('open').max = state.entrances;
  for (const key of fields) {
    const field = byId(key);
    field.disabled = comparing;
    if (field.type === 'checkbox') {
      field.checked = state[key];
    } else {
      field.value = state[key];
      if (field.type === 'range') {
        const pct = (state[key] - field.min) / (field.max - field.min) * 100;
        field.style.setProperty('--pct', pct + '%');
        field.setAttribute('aria-valuetext', display(key, state[key]));
      }
    }
  }
  for (const output of outputs) {
    const key = output.getAttribute('for');
    const text = display(key, state[key]);
    if (key in state && output.textContent !== text) output.textContent = text;
  }
  for (const swatch of finishes) {
    swatch.disabled = comparing;
    swatch.setAttribute('aria-pressed', Number(swatch.dataset.finish) === state.finish);
  }
  byId('random').disabled = comparing;
  byId('save').disabled = comparing;
  byId('catalog').disabled = comparing;
  byId('location').disabled = comparing;
  byId('weatherLabel').textContent = state.season === 2 ? 'Снег' : 'Дождь';
  byId('compare').disabled = !snapshot;
  byId('compare').setAttribute('aria-pressed', comparing);
  byId('location').querySelector('span').textContent = districts[state.district].title;
  const playing = walkOverride ? walkOverride.running : !comparing && state.running && body.dataset.step === 'builder';
  byId('autoWeather').disabled = comparing;
  byId('autoWeather').setAttribute('aria-pressed',state.autoWeather);
  const clock = byId('running');
  clock.disabled = comparing;
  clock.setAttribute('aria-pressed', playing);
  clock.title = playing ? 'Остановить часы' : 'Запустить часы';
  clock.setAttribute('aria-label', clock.title);
  if (playing && !clockTimer) clockTimer = setInterval(clockTick, 1000 / 6);
  if (!playing) { clearInterval(clockTimer); clockTimer = null; }
  send(state);
}

byId('running').addEventListener('click', () => {
  draft.running = !draft.running;
  render();
});
byId('autoWeather').addEventListener('click', () => {
  draft.autoWeather = !draft.autoWeather;
  if (draft.autoWeather) {
    draft.running = true;
    draft.rain = draft.minutes % 360 < 120;
    notify('Год за 4 минуты. Пауза остановит часы и смену сезонов.');
  } else {
    notify('Сезон и погода зафиксированы. Часы можно остановить отдельно.');
  }
  render();
});
byId('sirens').addEventListener('change', event => {
  unlockSirens(event.target.checked);
  render();
});
byId('reducedFlash').addEventListener('change', render);
reduced.addEventListener('change', () => {
  byId('reducedFlash').checked = reduced.matches;
  render();
});
byId('quality').addEventListener('change', render);
for (const key of fields) {
  const field = byId(key);
  field.addEventListener(field.type === 'range' ? 'input' : 'change', () => {
    draft[key] = field.type === 'checkbox' ? field.checked : Number(field.value);
    if (['season','rain','minutes','night'].includes(key)) draft.autoWeather = false;
    if (key === 'minutes') {
      draft.running = false;
      draft.night = isNight(draft.minutes);
    }
    if (key === 'night') {
      draft.running = false;
      draft.minutes = draft.night ? 1320 : 900;
    }
    if (key === 'season' && draft.season === 2) draft.rain = true;
    draft.open = Math.min(draft.open, draft.entrances);
    render();
  });
}
for (const swatch of finishes) {
  swatch.addEventListener('click', () => {
    draft.finish = Number(swatch.dataset.finish);
    render();
  });
}

byId('save').addEventListener('click', () => {
  snapshot = { ...draft, running: false, autoWeather: false };
  notify('Вариант A сохранён. Теперь меняйте B.');
  render();
});

byId('compare').addEventListener('click', () => {
  comparing = !comparing;
  notify(comparing ? 'Вариант A · Нажмите ещё раз для B' : 'Вариант B · Можно редактировать');
  render();
});

byId('reset').addEventListener('click', () => {
  draft = { ...defaults };
  snapshot = null;
  comparing = false;
  document.querySelector('[data-tab=house]').click();
  render();
  scene.resetCamera();
  notify('Исходные настройки восстановлены.');
});

function pick(count) {
  return Math.floor(Math.random() * count);
}
byId('random').addEventListener('click', () => {
  const entrances = 1 + pick(10);
  const night = !!pick(2);
  draft = {
    minutes: night ? 1320 : 900, running: false, autoWeather: false,
    floors: 2 + pick(24), entrances, height: 250 + 5 * pick(31), finish: pick(finishes.length),
    district: draft.district, season: pick(4), lights: 5 * pick(21), night, rain: !!pick(2), shop: !!pick(2),
    worn: !!pick(2), open: pick(entrances + 1), type: pick(byId('type').options.length)
  };
  render();
});

byId('plus').addEventListener('click', () => scene.zoom(1));
byId('minus').addEventListener('click', () => scene.zoom(-1));
byId('home').addEventListener('click', () => scene.resetCamera());

// The model browser uses the same scene and WebGL context as the editor.
// Keep changes provisional until the player accepts the district.
const models = [
  [7, 3, 'Панельный дом с открытыми балконами'],
  [9, 3, 'Широкие застеклённые лоджии'],
  [14, 2, 'Выступающие угловые секции'],
  [12, 1, 'Глубокие лоджии по всей ширине фасада'],
  [5, 3, 'Пятиэтажка со скатной крышей'],
  [12, 2, 'Двойные выступы на фасаде'],
  [16, 2, 'Ступенчатый фасад и парные секции'],
  [9, 3, 'Горизонтальные пояса и отдельные балконы'],
  [12, 2, 'Утопленные лестничные пролёты'],
  [14, 2, 'Гранёные эркеры под шатровой крышей'],
  [16, 1, 'Современная высотка с панорамными окнами'],
  [9, 2, 'Современный дом с открытыми террасами'],
  [5, 2, 'Дореволюционный дом с нарядным фасадом'],
  [8, 3, 'Монументальный дом с высокими потолками']
];
const selector = byId('previewType');
const rail = byId('miniatures');
const controls = document.querySelectorAll('header, .camera, main');
const body = document.body;
let selection = 0;
let returnToEditor = false;
let directDistrict = false;
for (const option of byId('type').options) {
  selector.append(option.cloneNode(true));
  const thumb = document.createElement('button');
  thumb.title = option.text;
  thumb.setAttribute('aria-label', option.text);
  thumb.dataset.model = option.value;
  thumb.style.setProperty('--index', option.value);
  thumb.addEventListener('click', () => selectModel(Number(option.value)));
  rail.append(thumb);
}

function selectedModel() {
  if (returnToEditor && selection === draft.type) return draft;
  const [floors, entrances] = models[selection];
  return { ...defaults, type: selection, floors, entrances, worn: selection < 10,
    height: selection === 12 || selection === 13 ? 350 : 300 };
}
function centreThumb() {
  const selected = rail.children[selection];
  rail.scrollLeft = selected.offsetLeft + (selected.offsetWidth - rail.clientWidth) / 2;
}
function selectModel(index) {
  const count = selector.options.length;
  selection = (index + count) % count;
  selector.value = selection;
  byId('typeNotes').textContent = models[selection][2];
  byId('typeCount').textContent = String(selection + 1).padStart(2,'0') + ' / ' + String(count).padStart(2,'0');
  for (const thumb of rail.children) {
    thumb.setAttribute('aria-pressed', Number(thumb.dataset.model) === selection);
  }
  centreThumb();
  const model = directDistrict ? draft : selectedModel();
  send(model);
  scene.resetCamera();
}
function show(step) {
  const preview = step === 'types' || step === 'districts';
  body.dataset.step = step;
  clearTimeout(messageTimer);
  byId('status').textContent = '';
  byId('intro').hidden = step !== 'intro';
  byId('setup').hidden = !preview;
  byId('types').hidden = step !== 'types';
  byId('districts').hidden = step !== 'districts';
  byId('stepCount').textContent = step === 'types' ? '1 / 2' : '2 / 2';
  byId('stepCount').hidden = directDistrict;
  for (const el of controls) el.hidden = step !== 'builder';
  byId('city').setAttribute('aria-describedby', preview ? 'spinHint' : 'cameraHints');
  byId('city').setAttribute('aria-label', preview ? 'Модель дома' : 'Двор с жилым домом');
  scene.setPreview?.(preview);
  if (preview) {
    selectModel(selection);
    byId(step).querySelector('h2').focus({ preventScroll: true });
  } else {
    render();
    scene.resetCamera();
    byId(step === 'builder' ? 'city' : 'start').focus({ preventScroll: true });
  }
}
function begin(fromEditor, districtOnly = false) {
  returnToEditor = fromEditor;
  directDistrict = districtOnly;
  selection = draft.type;
  show(districtOnly ? 'districts' : 'types');
}
function back() {
  if (body.dataset.step === 'districts' && !directDistrict) show('types');
  else if (!byId('setup').hidden) show(returnToEditor ? 'builder' : 'intro');
}

byId('start').addEventListener('click', () => begin(false));
byId('catalog').addEventListener('click', () => begin(true));
byId('location').addEventListener('click', () => begin(true, true));
byId('back').addEventListener('click', back);
selector.addEventListener('change', () => selectModel(Number(selector.value)));
byId('prevType').addEventListener('click', () => selectModel(selection - 1));
byId('nextType').addEventListener('click', () => selectModel(selection + 1));
byId('chooseType').addEventListener('click', () => show('districts'));
for (const area of document.querySelectorAll('[data-district]')) {
  area.addEventListener('click', () => {
    const district = Number(area.dataset.district);
    const model = directDistrict ? draft : selectedModel();
    const { season, night, rain } = districts[district];
    const keepWeather = returnToEditor && district === draft.district;
    draft = { ...model, district, ...(keepWeather ? {
      season: draft.season, night: draft.night, rain: draft.rain, minutes: draft.minutes, running: draft.running, autoWeather: draft.autoWeather
    } : { season, night, rain, minutes: night ? 1320 : 900, running: false, autoWeather: false }) };
    show('builder');
  });
}
// Walking is a temporary view. Keep the two designs, clock, editor tab
// and builder orbit intact, including when walking around saved variant A.
const walkSetup = byId('walkSetup');
const walkHud = byId('walkHud');
const residents = [...document.querySelectorAll('[data-resident]')];
let resident = 0;
let walkOrigin;
let hintTimer;
function chooseResident(i) {
  resident = i;
  for (const card of residents) card.setAttribute('aria-pressed', Number(card.dataset.resident) === i);
}
function picker(source) {
  walkOrigin = source;
  const fromIntro = source === byId('walkIntro');
  const current = comparing ? snapshot : draft;
  byId('walkDistrict').disabled = !fromIntro;
  if (!fromIntro) byId('walkDistrict').value = current.district;
  walkSetup.showModal();
  updatePortraits();
  residents[resident].focus({preventScroll:true});
}
function updatePortraits() {
  const season = walkOrigin === byId('walkIntro')
    ? districts[Number(byId('walkDistrict').value)].season : (comparing ? snapshot : draft).season;
  walkSetup.dataset.season = season;
}
function hints(visible,temporary=false) {
  clearTimeout(hintTimer);
  byId('walkHints').hidden = !visible;
  byId('walkHints').classList.toggle('quick',temporary);
  byId('walkHelp').setAttribute('aria-expanded',visible);
  if (temporary) hintTimer = setTimeout(()=>hints(false),6500);
}
function beginWalk() {
  const district = Number(byId('walkDistrict').value);
  if (walkOrigin === byId('walkIntro')) {
    const {season,night,rain} = districts[district];
    const minutes = district === 0 ? 1150 : night ? 1320 : 900;
    walkOverride = {...defaults,district,season,night,rain,minutes,directWalk:true,
      type:[0,12,10,7][district],floors:[7,5,16,14][district],entrances:3,shop:true,open:2};
  } else {
    walkOverride = { ...(comparing ? snapshot : draft) };
  }
  walkSetup.close();
  body.dataset.walk = 'true';
  walkHud.hidden = false;
  const destination = walkOverride.directWalk ? 'к началу прогулки' : 'к дому';
  byId('walkHome').title = 'Вернуться ' + destination;
  byId('walkHome').setAttribute('aria-label',byId('walkHome').title);
  byId('walkHintMap').textContent = 'Нажмите на карту, чтобы вернуться ' + destination + '.';
  byId('walkLocation').textContent = districts[district].title;
  byId('city').setAttribute('aria-label','Прогулка по району');
  byId('city').setAttribute('aria-describedby','walkHints');
  render();
  scene.setWalk(true,resident);
  byId('city').focus({preventScroll:true});
  hints(true,true);
}
function leaveWalk() {
  hints(false);
  weatherMenu(false);
  walkHud.hidden = true;
  delete body.dataset.walk;
  scene.setWalk(false);
  walkOverride = null;
  byId('city').setAttribute('aria-label','Двор с жилым домом');
  byId('city').setAttribute('aria-describedby','cameraHints');
  render();
  walkOrigin.focus({preventScroll:true});
}
const walkWeather = byId('walkWeather');
const weatherButton = byId('walkWeatherButton');
for (const option of byId('season').options) byId('walkSeason').append(option.cloneNode(true));
function showWalkClock(view) {
  const text = display('minutes',view.minutes);
  byId('walkTime').textContent = text;
  if (walkWeather.hidden) return;
  byId('walkMinutes').value = view.minutes;
  byId('walkMinutes').style.setProperty('--pct',view.minutes/1439*100+'%');
  byId('walkMinutes').setAttribute('aria-valuetext',text);
  byId('walkSeason').value = view.season;
  byId('walkRain').checked = view.rain;
  byId('walkAuto').checked = view.autoWeather;
  byId('walkWeatherLabel').textContent = view.season===2?'Снег':'Дождь';
  byId('walkPlay').textContent = view.running?'Пауза':'Пуск';
  byId('walkPlay').setAttribute('aria-pressed',view.running);
}
function weatherMenu(open) {
  walkWeather.hidden = !open;
  weatherButton.setAttribute('aria-expanded',open);
  if (open) {
    hints(false);
    showWalkClock(walkOverride);
  }
}
weatherButton.addEventListener('click',()=>weatherMenu(walkWeather.hidden));
byId('closeWalkWeather').addEventListener('click',()=>{
  weatherMenu(false);
  weatherButton.focus({preventScroll:true});
});
byId('walkPlay').addEventListener('click',()=>{
  walkOverride.running = !walkOverride.running;
  render();
});
byId('walkMinutes').addEventListener('input',e=>{
  walkOverride.minutes = Number(e.target.value);
  walkOverride.night = isNight(walkOverride.minutes);
  walkOverride.autoWeather = walkOverride.running = false;
  render();
});
byId('walkSeason').addEventListener('change',e=>{
  walkOverride.season = Number(e.target.value);
  walkOverride.autoWeather = false;
  if (walkOverride.season === 2) walkOverride.rain = true;
  render();
});
byId('walkRain').addEventListener('change',e=>{
  walkOverride.rain = e.target.checked;
  walkOverride.autoWeather = false;
  render();
});
byId('walkAuto').addEventListener('change',e=>{
  walkOverride.autoWeather = e.target.checked;
  if (walkOverride.autoWeather) {
    walkOverride.running = true;
    walkOverride.rain = walkOverride.minutes % 360 < 120;
  }
  render();
});
for(const button of [byId('walk'),byId('walkIntro')]) button.addEventListener('click',()=>picker(button));
for(const card of residents) card.addEventListener('click',()=>chooseResident(Number(card.dataset.resident)));
byId('walkDistrict').addEventListener('change', updatePortraits);
byId('cancelWalk').addEventListener('click',()=>walkSetup.close());
byId('beginWalk').addEventListener('click',beginWalk);
byId('leaveWalk').addEventListener('click',leaveWalk);
byId('walkHome').addEventListener('click',()=>scene.respawn());
byId('walkHelp').addEventListener('click',()=>hints(byId('walkHints').hidden));
document.addEventListener('pointerdown', event => {
  if (walkHud.hidden) return;
  if (!byId('walkHelp').contains(event.target)) hints(false);
  if (!walkWeather.contains(event.target) && !weatherButton.contains(event.target)) weatherMenu(false);
}, true);
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || walkSetup.open) return;
  if (!walkWeather.hidden) {
    weatherMenu(false);
    weatherButton.focus({preventScroll:true});
  } else if (!walkHud.hidden) leaveWalk();
  else back();
});
new ResizeObserver(centreThumb).observe(rail);
render();
