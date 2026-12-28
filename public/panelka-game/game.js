import { createScene } from './scene.js';

const defaults = {
  district: 0, floors: 7, entrances: 3, height: 300, finish: 0, lights: 55,
  season: 1, night: false, rain: false, shop: false, worn: true, open: 0, type: 0
};

const byId = id => document.getElementById(id);
const scene = createScene(byId('city'));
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
const fields = Object.keys(defaults).filter(key => key !== 'finish' && key !== 'district');
const finishes = [...document.querySelectorAll('[data-finish]')];
const outputs = [...document.querySelectorAll('output[for]')];

let draft = { ...defaults };
let snapshot = null;
let comparing = false;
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
  if (key === 'height') return value + ' см';
  if (key === 'lights') return value + '%';
  if (key === 'open' && !value) return 'Закрыты';
  return String(value);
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
  scene.update({ ...state, quality: Number(byId('quality').value) });
}

byId('quality').addEventListener('change', render);
for (const key of fields) {
  const field = byId(key);
  field.addEventListener(field.type === 'range' ? 'input' : 'change', () => {
    draft[key] = field.type === 'checkbox' ? field.checked : Number(field.value);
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
  snapshot = { ...draft };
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
  draft = {
    floors: 2 + pick(24), entrances, height: 250 + 5 * pick(31), finish: pick(finishes.length),
    district: draft.district, season: pick(3), lights: 5 * pick(21), night: !!pick(2), rain: !!pick(2), shop: !!pick(2),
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
  scene.update({ ...model, quality: Number(byId('quality').value) });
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
      season: draft.season, night: draft.night, rain: draft.rain
    } : { season, night, rain }) };
    show('builder');
  });
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') back();
});
new ResizeObserver(centreThumb).observe(rail);
render();
