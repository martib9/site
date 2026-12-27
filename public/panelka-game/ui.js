const colors = [
  ['dfd4b8', 'Слоновая кость'], ['b1bdbb', 'Серо-голубой'], ['93ac91', 'Шалфей'],
  ['dfac80', 'Персиковый'], ['c37761', 'Кирпичный'], ['a1afc5', 'Голубой'],
  ['838e99', 'Стальной'], ['b4a1a1', 'Розовый'], ['d9c07e', 'Песочный'],
  ['638b8a', 'Бирюзовый'], ['c7b9a2', 'Бежевый'], ['8d9996', 'Серый'],
  ['ccb2a0', 'Пудровый'], ['867e72', 'Коричневый'], ['e1e3e1', 'Белый'],
]
const swatches = document.querySelector('.swatches')
colors.forEach(([hex, name], i) => {
  const button = document.createElement('button')
  button.title = name
  button.setAttribute('aria-label', name)
  button.setAttribute('aria-pressed', String(i === 0))
  button.dataset.finish = i
  button.style.setProperty('--swatch', '#' + hex)
  swatches.append(button)
})
const tabs = document.querySelectorAll('[data-tab]')
for (const tab of tabs) {
  tab.addEventListener('click', () => {
    for (const other of tabs) {
      other.setAttribute('aria-pressed', String(tab === other))
      document.getElementById(other.dataset.tab).hidden = other !== tab
    }
  })
}

const help = document.getElementById('cameraHelp')
const hints = document.getElementById('cameraHints')
function showHints(visible) {
  hints.hidden = !visible
  help.setAttribute('aria-expanded', String(visible))
}
help.addEventListener('click', () => showHints(hints.hidden))
document.addEventListener('pointerdown', event => {
  if (!hints.hidden && !help.contains(event.target) && !hints.contains(event.target)) showHints(false)
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !hints.hidden) {
    showHints(false)
    help.focus()
  }
})
