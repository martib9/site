import { createScene } from './scene.js';

const defaults = {
  floors: 7, entrances: 3, height: 300, finish: 0, lights: 55,
  season: 1, night: false, rain: false, shop: false, worn: true, open: 0, type: 0
};

const missions = [
  {
    brief: '5 этажей, 3 подъезда и магазин.',
    goals: [
      [s => s.floors === 5, 'Установите 5 этажей.'],
      [s => s.entrances === 3, 'Нужны 3 подъезда.'],
      [s => s.shop, 'Добавьте магазин на фасад.']
    ]
  },
  {
    brief: '9 этажей, ночь после дождя, свет минимум в 65% окон.',
    goals: [
      [s => s.floors === 9, 'Установите 9 этажей.'],
      [s => s.night, 'Включите ночь.'],
      [s => s.rain, 'Покажите двор после дождя.'],
      [s => s.lights >= 65, 'Осветите хотя бы 65% окон.']
    ]
  },
  {
    brief: '12 этажей по 300 см, без износа. Из 4 подъездов откройте четвёртый.',
    goals: [
      [s => s.floors === 12, 'Установите 12 этажей.'],
      [s => s.height === 300, 'Установите высоту этажа 300 см.'],
      [s => !s.worn, 'Отключите износ фасада.'],
      [s => s.entrances === 4, 'Нужны 4 подъезда.'],
      [s => s.open === 4, 'Откройте четвёртый подъезд.']
    ]
  }
];

const byId = id => document.getElementById(id);
const scene = createScene(byId('city'));
if (document.documentElement.classList.contains('flat')) {
  byId('season').closest('label').hidden = true;
  byId('type').options.length = 3;
  byId('quality').closest('label').hidden = true;
  byId('cameraHints').textContent = 'Режим 2D. Перетащите двор, чтобы сдвинуть вид. Измените масштаб двумя пальцами или колёсиком мыши.';
}
const fields = Object.keys(defaults).filter(key => key !== 'finish');
const finishes = [...document.querySelectorAll('[data-finish]')];
const outputs = [...document.querySelectorAll('output[for]')];

let draft = { ...defaults };
let snapshot = null;
let comparing = false;
let missionActive = false;
let stage = 0;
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
  byId('check').disabled = comparing;
  byId('compare').disabled = !snapshot;
  byId('compare').setAttribute('aria-pressed', comparing);
  byId('mission').setAttribute('aria-pressed', missionActive);
  byId('challenge').hidden = !missionActive;
  const brief = (stage + 1) + '/' + missions.length + ' · ' + missions[stage].brief;
  if (byId('brief').textContent !== brief) byId('brief').textContent = brief;
  scene.update({ ...state, quality: Number(byId('quality').value) });
}

byId('quality').addEventListener('change', render);
for (const key of fields) {
  const field = byId(key);
  field.addEventListener(field.type === 'range' ? 'input' : 'change', () => {
    draft[key] = field.type === 'checkbox' ? field.checked : Number(field.value);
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

byId('mission').addEventListener('click', () => {
  clearTimeout(messageTimer);
  byId('status').textContent = '';
  missionActive = !missionActive;
  comparing = false;
  render();
});

byId('check').addEventListener('click', () => {
  const failed = missions[stage].goals.find(([test]) => !test(draft));
  if (failed) {
    notify(failed[1]);
    return;
  }
  stage++;
  if (stage === missions.length) {
    stage = 0;
    missionActive = false;
    byId('mission').focus();
    notify('Все три задания выполнены!');
  } else {
    notify('Задание выполнено!');
  }
  render();
});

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
  comparing = missionActive = false;
  stage = 0;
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
    season: pick(2), lights: 5 * pick(21), night: !!pick(2), rain: !!pick(2), shop: !!pick(2),
    worn: !!pick(2), open: pick(entrances + 1), type: pick(byId('type').options.length)
  };
  render();
});

byId('plus').addEventListener('click', () => scene.zoom(1));
byId('minus').addEventListener('click', () => scene.zoom(-1));
byId('home').addEventListener('click', () => scene.resetCamera());
render();
