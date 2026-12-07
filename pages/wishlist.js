import Head from 'next/head';
import { useEffect, useRef, useState } from 'react';
import { wishlists } from '../data/wishlist';

const endpoint = '/api/wishlist/reservations';
const owners = [['danya', 'Даня'], ['lera', 'Лера']];

async function statusRequest(action, id) {
  const response = await fetch(endpoint, action ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, id }),
    cache: 'no-store',
  } : { cache: 'no-store' });
  if (!response.ok && response.status !== 409) throw new Error('Reservations unavailable');
  const body = await response.json();
  if (!body.reservations) throw new Error('Invalid reservations');
  return body;
}

const leopard = `<svg xmlns="http://www.w3.org/2000/svg" width="95" height="105" viewBox="0 0 95 105">
  <rect width="95" height="105" fill="#ff68b3"/>
  <defs><g id="a"><path fill="#f40082" d="M2 5Q6 1 11 4Q17 5 17 10Q18 14 12 16Q6 17 3 12Z"/><path fill="none" stroke="#351027" stroke-width="3.7" stroke-linecap="round" d="M3 11Q-1 6 4 3Q7 1 10 3M14 4Q20 9 15 14L11 16"/></g></defs>
  <use href="#a" x="6" y="1"/><use href="#a" transform="translate(39 10) rotate(24) scale(.8)"/>
  <use href="#a" transform="translate(70 0) rotate(38) scale(.95)"/>
  <use href="#a" transform="translate(9 29) rotate(28) scale(.8)"/>
  <use href="#a" transform="translate(37 34) rotate(-23) scale(.96)"/>
  <use href="#a" transform="translate(67 29) rotate(12)"/>
  <use href="#a" transform="translate(3 54) rotate(-20)"/>
  <use href="#a" transform="translate(25 66) rotate(30) scale(.95)"/>
  <use href="#a" transform="translate(50 56) rotate(21) scale(.85)"/>
  <use href="#a" transform="translate(80 56) rotate(77) scale(.92)"/>
  <use href="#a" transform="translate(10 86) rotate(-14) scale(.79)"/>
  <use href="#a" transform="translate(49 82) rotate(26)"/>
  <use href="#a" transform="translate(74 89) rotate(-26) scale(.86)"/>
  <path fill="#59143f" d="M29 5l3 2-1 4-4-1zm26 12 4 1 1 4-5 1zm26 4 5 1 1 5-6 1zM24 24l5 2-3 5-4-3zm29 16 6-1 2 4-6 2zM3 74l4-1 2 5-5 1zm40 1 5-3 3 4-5 4zm29 4 4-3 3 4-3 3zM31 94l4-2 2 4-6 3zM89 46l4 2-1 5-4-1z"/>
</svg>`;
const wallpaper = 'url("data:image/svg+xml,' + encodeURIComponent(leopard) + '")';
const clamp = (value, limit) => Math.min(limit, Math.max(-limit, value));

const quips = [
  'Похоже, ты выбираешь подарок. Я уже открыла 12 вкладок и ни одной не закрою.',
  'У меня 64 МБ памяти, но твой бюджет я не запоминаю.',
  'Я спросила у Winamp. Он советует винил.',
  'Зарезервируй подарок, пока его не забрал кто-то с более быстрым модемом.',
  'Скрепка под прикрытием. Пароль от ICQ не спрашивать.',
  'Похоже, ты прокручиваешь страницу. Да, я всё ещё здесь.',
];

function useRainbowTrail(canvasRef, enabled) {
  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const fine = window.matchMedia('(any-pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const colors = ['#ff2666','#ff9031','#fff326','#87ff1d','#24dcff','#b44bff'];
    const lifetime = 440;
    const points = [];
    let frame = 0;
    let width, height;

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      clear();
    }
    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      points.length = 0;
      ctx.clearRect(0, 0, width, height);
    }
    function paint(now) {
      frame = 0;
      ctx.clearRect(0, 0, width, height);
      while (points.length && now - points[0].at > lifetime) points.shift();
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        if (b.at - a.at > 80 || Math.hypot(a.x - b.x, a.y - b.y) > 160) continue;
        ctx.globalAlpha = Math.max(0, 1 - (now - a.at) / lifetime) * .85;
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        for (let j = 0; j < colors.length; j++) {
          ctx.strokeStyle = colors[j];
          ctx.beginPath();
          ctx.moveTo(a.x, a.y + j * 2.5);
          ctx.lineTo(b.x, b.y + j * 2.5);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      if (points.length) frame = requestAnimationFrame(paint);
    }
    function move(event) {
      if (event.pointerType !== 'mouse' || !fine.matches || reduced.matches) return;
      points.push({x:event.clientX - 31,y:event.clientY + 1,at:performance.now()});
      if (points.length > 54) points.shift();
      if (!frame) frame = requestAnimationFrame(paint);
    }
    resize();
    window.addEventListener('pointermove', move, {passive:true});
    window.addEventListener('resize', resize);
    window.addEventListener('blur', clear);
    document.documentElement.addEventListener('pointerleave', clear);
    reduced.addEventListener?.('change', clear);
    return () => {
      clear();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('resize', resize);
      window.removeEventListener('blur', clear);
      document.documentElement.removeEventListener('pointerleave', clear);
      reduced.removeEventListener?.('change', clear);
    };
  }, [canvasRef, enabled]);
}

export default function Wishlist() {
  const [owner, setOwner] = useState('danya');
  const [onlyFree, setOnlyFree] = useState(false);
  const [booked, setBooked] = useState(null);
  const [pending, setPending] = useState(null);
  const [message, setMessage] = useState('');
  const [offline, setOffline] = useState(false);
  const working = useRef(false);
  const sequence = useRef(0);


  const [effects, setEffects] = useState(true);
  const [tilt, setTilt] = useState(false);
  const [tiltStatus, setTiltStatus] = useState('');
  const [help, setHelp] = useState(false);
  const [quip, setQuip] = useState(0);
  const [manualHelp, setManualHelp] = useState(false);
  const permissionAsked = useRef(false);
  const permissionPending = useRef(false);
  const trail = useRef(null);
  const backdrop = useRef(null);
  const clipButton = useRef(null);

  const lera = owner === 'lera';
  const y2kEffects = effects && !lera;
  useRainbowTrail(trail, y2kEffects);

  useEffect(() => {
    const syncOwner = () => setOwner(new URLSearchParams(window.location.search).get('for') === 'lera' ? 'lera' : 'danya');
    syncOwner();
    window.addEventListener('popstate', syncOwner);
    return () => window.removeEventListener('popstate', syncOwner);
  }, []);

  function switchOwner(id) {
    setOwner(id);
    setMessage('');
    const url = new URL(window.location.href);
    if (id === 'lera') url.searchParams.set('for', 'lera');
    else url.searchParams.delete('for');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }

  useEffect(() => {
    if (!y2kEffects || manualHelp || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let hide = 0;
    function speak() {
      if (document.hidden || document.activeElement?.closest('.clip-dock')) return;
      setHelp(true);
      hide = window.setTimeout(() => {
        if (!document.activeElement?.closest('.clip-dock')) setHelp(false);
      }, 5200);
    }
    const first = window.setTimeout(speak, 3100);
    const cycle = window.setInterval(() => {
      if (document.hidden || document.activeElement?.closest('.clip-dock')) return;
      setQuip((q) => (q + 1) % quips.length);
      speak();
    }, 21500);
    return () => {
      clearTimeout(first);
      clearTimeout(hide);
      clearInterval(cycle);
    };
  }, [y2kEffects, manualHelp]);

  useEffect(() => {
    const O = window.DeviceOrientationEvent;
    if (!y2kEffects || !O || !window.isSecureContext || !window.matchMedia('(any-pointer: coarse)').matches ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches || permissionAsked.current) return;
    if (typeof O.requestPermission !== 'function') {
      permissionAsked.current = true;
      setTilt(true);
      return;
    }
    setTiltStatus('Нажми на страницу, чтобы разрешить наклон фона.');
    function firstTap(event) {
      if (permissionAsked.current || !event.isTrusted || event.target.closest?.('[data-motion-button],a,.reserve,.release,.owners')) return;
      document.removeEventListener('click', firstTap, true);
      enableTilt();
    }
    document.addEventListener('click', firstTap, true);
    return () => document.removeEventListener('click', firstTap, true);
  }, [y2kEffects, tilt]);

  useEffect(() => {
    if (lera) return;
    const layer = backdrop.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    let frame = 0;
    let timeout = 0;
    let origin;
    const move = (x, y) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        layer.style.setProperty('--shift-x', x + 'px');
        layer.style.setProperty('--shift-y', y + 'px');
      });
    };
    const reset = () => { origin = undefined; move(0, 0); };
    const mouse = (event) => {
      if (effects && !tilt && !reduced.matches && pointer.matches) {
        move((event.clientX / window.innerWidth - .5) * 28, (event.clientY / window.innerHeight - .5) * 28);
      }
    };
    const orientation = ({ beta, gamma }) => {
      if (!effects || !tilt || reduced.matches || !Number.isFinite(beta) || !Number.isFinite(gamma)) return;
      if (!origin) {
        origin = { beta, gamma };
        clearTimeout(timeout);
        setTiltStatus('Фон реагирует на наклон.');
      }
      const pitch = ((beta - origin.beta + 540) % 360) - 180;
      const roll = gamma - origin.gamma;
      const angle = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180;
      move(clamp((roll * Math.cos(angle) - pitch * Math.sin(angle)) * 1.65, 36),
        clamp((roll * Math.sin(angle) + pitch * Math.cos(angle)) * 1.65, 36));
    };
    reset();
    window.addEventListener('pointermove', mouse, { passive: true });
    document.documentElement.addEventListener('pointerleave', reset);
    reduced.addEventListener?.('change', reset);
    if (effects && tilt) {
      window.addEventListener('deviceorientation', orientation);
      screen.orientation?.addEventListener?.('change', reset);
      timeout = window.setTimeout(() => {
        if (!origin && !reduced.matches) {
          setTilt(false);
          setTiltStatus('Не получаю данные о наклоне. Если ты в приложении, открой страницу в Safari.');
        }
      }, 4500);
    }
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      window.removeEventListener('pointermove', mouse);
      document.documentElement.removeEventListener('pointerleave', reset);
      reduced.removeEventListener?.('change', reset);
      window.removeEventListener('deviceorientation', orientation);
      screen.orientation?.removeEventListener?.('change', reset);
    };
  }, [effects, tilt, lera]);

  function toggleTilt() {
    if (tilt) {
      setTilt(false);
      setTiltStatus('Наклон выключен.');
      return;
    }
    enableTilt();
  }

  async function enableTilt() {
    if (permissionPending.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTiltStatus('Движение отключено в настройках устройства.');
      return;
    }
    const Orientation = window.DeviceOrientationEvent;
    if (!Orientation) {
      setTiltStatus('Здесь датчик наклона недоступен. На компьютере фон реагирует на курсор.');
      return;
    }
    permissionPending.current = true;
    permissionAsked.current = true;
    try {
      if (typeof Orientation.requestPermission === 'function' && await Orientation.requestPermission() !== 'granted') {
        setTiltStatus('Нет разрешения на доступ к наклону.');
        return;
      }
      setEffects(true);
      setTiltStatus('Слегка наклони телефон…');
      setTilt(true);
    } catch {
      setTiltStatus('Браузер заблокировал датчик. Попробуй открыть страницу в Safari.');
    } finally {
      permissionPending.current = false;
    }
  }

  function toggleEffects() {
    if (effects) {
      setTilt(false);
      setTiltStatus('');
      if (!manualHelp) setHelp(false);
    }
    setEffects(!effects);
  }
  function toggleHelp() {
    setManualHelp(true);
    if (!help) setQuip((q) => (q + 1) % quips.length);
    setHelp(!help);
  }

  function closeHelp() {
    setManualHelp(true);
    setHelp(false);
    clipButton.current?.focus();
  }

  async function refresh() {
    if (working.current) return;
    const seq = ++sequence.current;
    try {
      const result = await statusRequest();
      if (seq !== sequence.current) return;
      setBooked(result.reservations);
      setOffline(false);
    } catch {
      if (seq === sequence.current) setOffline(true);
    }
  }

  useEffect(() => {
    refresh();
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(() => { if (!document.hidden) refresh(); }, 60000);
    return () => {
      ++sequence.current;
      window.removeEventListener('focus', refresh);
      window.clearInterval(timer);
    };
  }, []);

  async function change(wish, mine) {
    if (working.current || offline || !booked) return;
    working.current = true;
    ++sequence.current;
    setPending(wish.id);
    setMessage('');
    try {
      const result = await statusRequest(mine ? 'release' : 'reserve', wish.id);
      setBooked(result.reservations);
      setOffline(false);
      setMessage(result.conflict ? 'Эта позиция уже занята.' :
        wish.title + (mine ? ': бронь снята.' : ': бронь сохранена.'));
    } catch {
      setMessage('Не удалось подтвердить изменение. Статус обновится при повторной проверке.');
      setOffline(true);
    } finally {
      working.current = false;
      setPending(null);
    }
  }

  const wishes = wishlists[owner];
  const sections = Array.from(new Set(wishes.map(({ category }) => category)));
  const free = booked && wishes.filter(({id}) => !booked[id]).length;
  const shown = onlyFree && booked ? wishes.filter(({id}) => !booked[id]) : wishes;
  return (
    <>
      <Head>
        <title>{lera ? 'Вишлист Леры · Martib' : 'Вишлист · Martib'}</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="theme-color" content={lera ? "#f5f0e5" : "#ff68b3"} />
        <link key="site-favicon" rel="icon" href="/wishlist-favicon.svg" type="image/svg+xml" />
      </Head>
      <div className="backdrop" ref={backdrop} hidden={lera} aria-hidden="true" style={{ backgroundImage: wallpaper }} />
      <canvas className="rainbow-trail" ref={trail} hidden={lera} aria-hidden="true" />
      <main className={lera ? "wish lera-wishlist" : "wish y2k-wishlist"} data-effects={effects ? 'on' : 'off'} lang="ru">
        <header className="mast">
          {lera ? <div className="lera-cover">
            <div className="lera-intro">
              <p className="lera-kicker">ЛИЧНАЯ ПОДБОРКА <span>02</span></p>
              <h1>Вишлист<br /><em>Леры</em></h1>
              <p className="lera-deck">Идеи для подарков · {wishes.length}</p>
            </div>
            <svg className="lera-plate" viewBox="0 0 360 294" aria-hidden="true" focusable="false">
              <defs>
                <pattern id="lera-print" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#222330" opacity=".23" /></pattern>
                <pattern id="lera-tiles" width="17" height="17" patternUnits="userSpaceOnUse"><path d="M.6.6h15.8v15.8H.6z" fill="#435e76" stroke="#a36554" strokeWidth="1.2"/><path d="M2 3h12M3 4v9" fill="none" stroke="#c6d6d3" opacity=".27" strokeWidth=".8"/></pattern>
                <pattern id="lera-denim" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M-1 4L4-1M2 5l3-3" stroke="#e1dfd7" strokeWidth=".55" opacity=".54"/></pattern>
              </defs>
              <path d="M249 34h94v111h-94z" fill="url(#lera-tiles)" transform="rotate(6 295 88)" opacity=".93"/>
              <path d="M17 183h102v76H17z" fill="#43554a" transform="rotate(-8 70 217)"/>
              <path d="M19 219h97m-94 24h94m-84-50v26m9-24v24m12-21v21m14-25v25m8 0 7-25m13 25v-24m8 2v22m-76 6v18m13-19v19m11-18 7 18m10-20v20m15-19v19m9 0 7-19" fill="none" stroke="#e1cf9e" strokeWidth="1.7" opacity=".72" transform="rotate(-8 70 217)"/>
              <path d="M33 95h273M33 136h273M33 177h273M33 218h273" stroke="#695a50" opacity=".17" strokeDasharray="1 5" />
              <g transform="translate(178 18) rotate(10 65 93)">
                <path d="M3 5h128v174H3z" fill="#302b28" opacity=".12" />
                <path d="M0 0h128v174H0z" fill="#552923"/>
                <path d="M8 9h112v145H8z" fill="#ad5143" />
                <path d="M8 9h112v145H8z" fill="url(#lera-print)" />
                <path d="M99 23C108 49 90 72 62 70 84 61 85 43 79 29c7-5 14-7 20-6Z" fill="#f3deb3" />
                <path d="M88 74l4 4 5-2-2 5 4 4-6-1-2 5-2-5-6-1 5-3zM28 34l2 5 5 1-4 3v5l-3-3-4 3 1-5-4-3 5-1z" fill="#f4d0a6"/>
                <path d="M15 156q48-39 99-22" stroke="#f6ddb3" strokeWidth="1.5" fill="none" />
              </g>
              <g transform="translate(35 18) rotate(-13 89 109)">
                <path d="M4 5h165v213H4z" fill="#392f26" opacity=".16" />
                <path d="M0 0h165v213H0z" fill="#f9f0da" stroke="#9c8c76" />
                <path d="M10 10h145v170H10z" fill="#d9cbbb" />
                <path d="M10 10h145v170H10z" fill="url(#lera-print)" />
                <path d="M57 47l-21 7-14 92 20 4 11-56-2 68 64 1-4-69 12 56 19-4-15-92-22-7-10-10H67z" fill="#37546f" stroke="#29384d" strokeWidth="2.2" strokeLinejoin="round" />
                <path d="M57 47l-21 7-14 92 20 4 11-56-2 68 64 1-4-69 12 56 19-4-15-92-22-7-10-10H67z" fill="url(#lera-denim)" />
                <path d="M65 40l15 23-10 15-13-31zm33 0L83 63l12 15 13-29z" fill="#7793a9" stroke="#d4c6a9" strokeWidth="1.3" strokeLinejoin="round" />
                <path d="M82 64v96M82 74l-7 68m-22-27 21 3m16 0 22-4M52 157h63M26 137l18 3m76 0 20-4M58 90l15 1-1 15-14-1zm33 1 15-2 2 15-14 2z" stroke="#cfb997" strokeWidth="1.15" fill="none" />
                <path d="M15 196h59m6 0h23m5 0h11m6 0h23" stroke="#6b5b51" opacity=".6" strokeWidth="1.3" />
                <path d="M52 1l61 4-2 13-62-4z" fill="#e9b880" opacity=".64" />
              </g>
              <g transform="translate(149 164) rotate(7 84 55)">
                <path d="M3 4h174v96H3z" fill="#443830" opacity=".14" />
                <path d="M0 0h174v94H0z" fill="#fae8c9" stroke="#a78b72" />
                <path d="M9 10h156v73H9z" fill="none" stroke="#9e5347" strokeDasharray="2 3" opacity=".7"/>
                <path d="M23 77q4-6 8 0 4-6 8 0 4-6 8 0m76 0q4-6 8 0 4-6 8 0 4-6 8 0" fill="none" stroke="#647883" strokeWidth="1.1" opacity=".8"/>
                <path d="M157 1h16v13l-8-4-8 4z" fill="#b9c15f"/>
                <path d="M41 63c5-13 9-24 23-26l9-15 7 11 14-1 10-10 4 19c12 6 14 24 2 31-13 8-54 9-63-1m60 3c15 7 28-2 27-9-1-6-14-6-16 0M73 52l5-1m15-1 5 1m-13 6 4 2-1 4m-1 1-5 1m5-1 5 1M63 63l-11-3m12 7-13 1m52-5 13-4m-12 8 12 1" stroke="#67392f" strokeWidth="2.25" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M131 22v23m-11-12 23 0m-19-7 15 15m-15 0 15-15" stroke="#a24e3e" strokeWidth="1.15" strokeLinecap="round" />
              </g>
              <path d="M309 68l5 8 11 1-7 7 2 10-10-5-9 5 2-10-8-7 11-2zm-6 169-2 14-14 4 14 3 3 14 4-14 14-4-14-3z" fill="#a24d3d"/>
            </svg>
          </div> : <>
          <div className="window-title" aria-hidden="true">
            <span>♥ MARTIB.APP</span><span className="window-controls"><i>_</i><i>□</i><i>×</i></span>
          </div>
          <div className="hero">
            <span className="spark left" aria-hidden="true">✦</span>
            <h1>Wishlist</h1>
            <span className="spark right" aria-hidden="true">✧</span>
            <div className="fly" aria-hidden="true"><span>♥</span><span>✦</span><span>★</span><span>◆</span></div>
          </div>
          <div className="toybar">
            <button type="button" className="toys" data-motion-button aria-pressed={tilt} onClick={toggleTilt}><span aria-hidden="true">↯</span> Наклон</button>
            <button type="button" className="toys" data-motion-button aria-pressed={effects} onClick={toggleEffects}><span aria-hidden="true">✦</span> Эффекты</button>
          </div>
          {tiltStatus && <p className="tiltStatus" role="status">{tiltStatus}</p>}
          </>}
          <div className="view owners" role="group" aria-label="Чей вишлист">
            {owners.map(([id, name]) => (
              <button key={id} type="button" aria-pressed={owner === id} aria-controls="wish-list"
                onClick={() => switchOwner(id)}>{name}</button>
            ))}
          </div>
          <div className="bar">
            <div className="view" role="group" aria-label="Какие подарки показать">
              <button type="button" aria-pressed={!onlyFree} onClick={() => setOnlyFree(false)}>Все</button>
              <button type="button" aria-pressed={onlyFree} disabled={!booked} onClick={() => setOnlyFree(true)}>Свободные</button>
            </div>
            {booked && <span className="count">{free} из {wishes.length} свободно</span>}
          </div>
        </header>
        {lera && <nav className="lera-jumps" aria-label="Категории вишлиста">
          {sections.map((category, index) => shown.some((wish) => wish.category === category) && (
            <a key={category} href={'#wish-category-' + index}>{category}</a>
          ))}
        </nav>}
        <div className="status" role="status" aria-live="polite">
          {offline ? (
            <><span>Статус брони сейчас недоступен.</span>{' '}
            <button type="button" className="retry" onClick={refresh}>Проверить ещё раз</button></>
          ) : !booked ? 'Загружаю статус брони…' : message}
        </div>
        <div id="wish-list" role="region" aria-label={'Вишлист: ' + owners.find(([id]) => id === owner)[1]}>
        {shown.length === 0 && <p className="empty">Свободных позиций пока нет.</p>}
        {sections.map((category, index) => {
          const group = shown.filter((wish) => wish.category === category);
          if (!group.length) return null;
          return (
            <section key={category} aria-labelledby={'wish-category-' + index}>
              <h2 id={'wish-category-' + index}>{lera && <span className="lera-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>}{category}</h2>
              <ul>
                {group.map((wish) => {
                  const state = booked?.[wish.id];
                  const mine = state === 'mine';
                  const taken = state === 'taken';
                  return (
                    <li key={wish.id} className="item" data-state={state || 'free'}>
                      <div className="copy">
                        <h3>{wish.url ? <a href={wish.url} target="_blank" rel="noopener noreferrer">{wish.title}</a> : wish.title}</h3>
                        {wish.detail && (lera ? (
                          <p className="lera-comment"><span>Комментарий Леры</span>{wish.detail}</p>
                        ) : <p>{wish.detail}</p>)}
                      </div>
                      <div className="meta">
                        <div className="cost">
                          {wish.variants ? (
                            <div className="wish-variants">
                              {wish.variants.map((variant) => (
                                <a key={variant.url} href={variant.url} target="_blank" rel="noopener noreferrer"
                                  aria-label={variant.title + ', ' + variant.price}>{variant.label} · {variant.price}</a>
                              ))}
                            </div>
                          ) : wish.price ? (
                            <a className="price" href={wish.priceHref || wish.url} target="_blank" rel="noopener noreferrer"
                              aria-label={wish.price + (wish.priceNote ? ', ' + wish.priceNote : '')}
                              title={wish.priceNote || (wish.shop + ' · цена на 3 декабря')}>{wish.price}</a>
                          ) : wish.url && <a className="price unknown" href={wish.url} target="_blank" rel="noopener noreferrer">Цена на {wish.shop}</a>}
                          {wish.priceNote && <span className="priceNote">{wish.priceNote}</span>}
                        </div>
                        {taken ? <span className="taken">Занято</span> : (
                          <button type="button" className={mine ? 'release' : 'reserve'}
                            disabled={!booked || offline || Boolean(pending)}
                            aria-label={(mine ? 'Снять бронь: ' : 'Зарезервировать: ') + wish.title}
                            onClick={() => change(wish, mine)}>
                            {pending === wish.id ? 'Подожди…' : mine ? 'Снять бронь' : 'Зарезервировать'}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        </div>
        {!lera && <div className="clip-dock" onKeyDown={(event) => { if (help && event.key === 'Escape') closeHelp(); }}>
            <button type="button" className="clip" ref={clipButton} aria-expanded={help} aria-controls="wish-help" onClick={toggleHelp}>
              <svg width="42" height="45" viewBox="0 0 52 62" fill="none" aria-hidden="true">
                <path d="M19 54v-35a10 10 0 0 1 20 0v29a14 14 0 0 1-28 0V15a7 7 0 0 1 14 0v26" stroke="#210c46" strokeWidth="8" strokeLinecap="round"/>
                <path d="M19 54v-35a10 10 0 0 1 20 0v29a14 14 0 0 1-28 0V15a7 7 0 0 1 14 0v26" stroke="#bca9df" strokeWidth="4.3" strokeLinecap="round"/>
                <ellipse cx="20" cy="21" rx="8" ry="9" fill="#fff" stroke="#231333" strokeWidth="1.5"/>
                <ellipse cx="34" cy="21" rx="8" ry="9" fill="#fff" stroke="#231333" strokeWidth="1.5"/>
                <circle cx="23" cy="22" r="3" fill="#20112d"/><circle cx="37" cy="22" r="3" fill="#20112d"/>
                <path d="M12 9q6-6 13-1m4 0q7-5 13 3m-19 25q4 5 9-1" stroke="#26103f" strokeWidth="2.5" strokeLinecap="round"/>
              </svg>
              <span>Скрепка</span>
            </button>
          <aside id="wish-help" className="help" hidden={!help} aria-label="Реплика Скрепки">
            <p>{quips[quip]}</p>
            <button type="button" aria-label="Закрыть подсказку" onClick={closeHelp}>×</button>
          </aside>
        </div>}
      </main>
      <style jsx global>{`
        body:has(.y2k-wishlist){margin:0;background:#ff68b3;color-scheme:light}
        html:has(.y2k-wishlist){color-scheme:light}
        html:has(.lera-wishlist){color-scheme:light;scrollbar-color:#68705a #efeadf}
        body:has(.lera-wishlist){margin:0;background:#f5f0e5;background-image:repeating-linear-gradient(110deg,transparent 0 5px,rgba(54,48,36,.025) 6px,transparent 7px)}
        @supports not selector(::-webkit-scrollbar) {
          html:has(.y2k-wishlist){scrollbar-color:#b44bf2 #ffbce8;scrollbar-width:auto}
        }
        html:has(.y2k-wishlist)::-webkit-scrollbar{width:17px}
        html:has(.y2k-wishlist)::-webkit-scrollbar-track{background:repeating-linear-gradient(45deg,#ff9bd0 0 3px,#ffe1f6 3px 6px);border:2px inset #e87cc4}
        html:has(.y2k-wishlist)::-webkit-scrollbar-thumb{background:linear-gradient(90deg,#ffdcfa 0%,#dc5cde 42%,#901db8 48%,#c258e1 82%,#e0a0ff 100%);border:3px outset #f7a7f2}
        html:has(.y2k-wishlist)::-webkit-scrollbar-thumb:hover{background:linear-gradient(90deg,#eeff9c,#9bd725,#dcff72)}
        @media(any-hover:hover) and (any-pointer:fine) and (prefers-reduced-motion:no-preference){

          /* Eliot, Normal Select.ani (public domain): https://www.rw-designer.com/cursor-detail/186591
             Original 32px frames, 31×4 hotspot, and 10/60-second frame cadence. */
          html:has(.y2k-wishlist[data-effects=on]){animation:wishlist-nyan-frames 666.667ms steps(1,end) infinite}
          html:has(.y2k-wishlist[data-effects=on]),html:has(.y2k-wishlist[data-effects=on]) body *{cursor:var(--nyan-frame) 31 4,auto}
          html:has(.y2k-wishlist[data-effects=on]) :is(a,button){cursor:var(--nyan-frame) 31 4,pointer}
          @keyframes wishlist-nyan-frames{
            0%{--nyan-frame:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABvUlEQVR42u2VsU7jQBRFzwvp9xOWSPAJu0jbRTSUdPxDmpAirlymGgqg4Tso00TpkBAVNUihp+IDdu8WtmPPZCYJshCNr2TJM77je+fNe2+gw/dAnQnPhBhKDFXP+uOvFLdtQsayjYDtEDePpBkiHxaD2RLLy/mn288r/xrvY6IgaBZPBssD8Yfz2r6EJA4mAwD+Xq9gsoLH5zXn4GTSNKCUoR4AF+VT4SJgNcQZrwqByQDnHM65wsj1wOc1wl3xYpnftxwjB72gDeFQHOB2APL/szaREN+Gvl6QHZ1igF4X2HGCOV4V4gnsEkoasKPT8nQWWONHWZZthP0r0McWtjNUW3beFj3e/QPNsszffWzR5aEX8ul0Gl0TzscSsaiCkWrhd8FInwq/mV9dlWg4v71bjYLUvrO6D1SVUCaijX+uIzBd/gDgavgRFQi/l+asjsBImiPN7+pFzXcA/tx7ufDv5m0j5M1x9Z7gWDQC86C4z8pPsVasktr7fRmvmkh5xsQBbI50RnFYlYlqvO+dvasHpMT3ujKdc3LOKTJWcLslnwg/qIL2sGqHjb5vbTokkd2lxm35HTp06PC9+A+vKNmEYscirQAAAABJRU5ErkJggg==")}
            25%{--nyan-frame:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABkElEQVR42u1WrW7DMBi8m8L3CFXBHqFkLBopHNs7lAQlqLDIQyZ5h7HBkKlspGhPUBUX7Qm+gdlu4p+0WVtt0nJSpHz2Z9/5/NkJMOJ3IH9PhCAXQS6p+FoiaMlivcT6nMl5ggOkI18ZsmXeIZeNHs48K46JENvnEmTV3RMuPfL3x5ComHyP1Tug2AKbD18Evf0OBGWO+Mm0vET0tsmLLaCnYDGBUsoJEb0D3qfA/WuwWptXVZX4IjJHbGHjZWLlehroU0o5N1LkKWS8C2yKw6w8hWNESQGQBwHfggmqquqSXwnZSVk9Kz8X7LseZaOT1d92rCxLkAxcjLUbZx3vDfYi2ItgIcBCgL15BthPMrp9fnvcgYXEi6/m4R6wLkSOYLm+BQA855/Rafz+0IGaRE02NdDUCZn2bJtaEL3rFqlXtPY9kdOxhQ3iDsxNXt9VzFmB1iXTezxj5K6hgcgcbL9DKZWcdOgdkCLv/Vi0lNOLY+Nk4InDoQYueJyVUtYNP/7xH4v0xJcaM2LEiBH/HF9CkruUO5LR9gAAAABJRU5ErkJggg==")}
            50%{--nyan-frame:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABtUlEQVR42u1VsW7CMBB9F7GzlLkglU8oQ7eoHWDr1n9gSZZkisTCdBMsSPxFRxaUrQtTZwa68w9chzgmceymtFFbqXmSJfty9nt3OZ+BFr8D+ZsiBL4I/J9UJ/QRISH9zuH0iQwQyRyCxM9Mc0WY+JpcdsvLmW+DOhGSf9MOMi//E0oM8pfH8gmSuXthHwBwQgosBsDdc2YfhaYAsYnyZA/R5E9qmCiSB4fz5rAPZgYzw4NvFZqT535m8XVyYhoCSADZKxGJPXIsB9acMrPOhhm1IraiQzf3AG21Ew1ju2dwcJIXRVwKD7Ql85DKQYW0N40OjiK4ekBMsTuKmsibuatHVda9s0l2S1dRgYLrktgoikBElQBs9jiONbeHqYgmnwGYCnCUi9NPVL7yiqRir9bAigg9IswK1uJ891orJkq7kMm6FGU+Z2bIZI0o7doFbCCCaZaBzSobFajmUqyF0+JNR2lGXZw7fHRaaAOxvgVj5eNqxboTjkIdrUlmZsMk14tcxBhkrj9dzXU9wEZe+1QyszCzWNbieGCcw7XPa/hKk9HM6Ksd0ozKtW56X4sWLVr8Q7wDqJ/Qgzv0+8EAAAAASUVORK5CYII=")}
            75%,100%{--nyan-frame:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABpUlEQVR42u1VsW7CMBB9F7IzdW+kfkORutEusHXrP3RKhjBFYmG6BSYk/qIjC2XrwNa5Ax/AN8B1sBNsYxMotF3ypJPs0znv3fl8ARr8D6QRYYkQdGXv6Yq5/21yOkZGWF5CQDXkZAVVQkaKlArl360mZzNH9+kpIlSAjPzNQIVD/vFspyDqWCtLAABbvAPjBHh4U/5O5goQn6iIChAVhvNFmwmTPF1Xy1aWgJnBzGjh0Su0JC/j3O6P5avmObgfnCTeMGauquFmrYm9iOnuSRdmcfyy0nWQ3BRxLmLQgsoSmRgMBt6yXxvxSVE1mV/2Vje6nW8OX8xuNQk1FaL01ip5nucgooNr8Pl1dQkAIgwBDAFsRNmrtjPLT0TeK3T9B4lUq1KIi9VnrZh82Yb0Z1aW5ZqZIf0Z8mU7IGBKhOle5nyqzIIeLmYvbMdru1Gdxi3XgZiKj+YQ7xzo6ZjQKK4mYSersnXJ3Gq45NamFNKDqsYcIr36UX7yDPCR1/4umVmYWTx7CfzhghY6F131SesMjblPP52Qblah/bXPNWjQoMHf4xtY9r49Wk7WqQAAAABJRU5ErkJggg==")}
          }
        }
      `}</style>
      <style jsx>{`
        .backdrop{position:fixed;inset:-48px;pointer-events:none;transform:translate3d(var(--shift-x,0),var(--shift-y,0),0);transition:transform 150ms ease-out;background-color:#ff68b3;background-size:95px 105px}
        .wish{--ink:#22132e;--chrome:linear-gradient(#fff 0%,#e0e0e6 44%,#9695a5 50%,#dedce5 100%);box-sizing:border-box;position:relative;width:calc(100% - 24px);max-width:760px;margin:12px auto 28px;background:#f5eaff;color:var(--ink);border:4px ridge #fff0fb;outline:2px solid #351027;box-shadow:6px 6px 0 #430c45;font:13px/1.45 Verdana,Geneva,sans-serif}
        .wish *{box-sizing:border-box}
        .mast{background:#ffcfef;border-bottom:3px dotted #351027}
        .window-title{display:flex;justify-content:space-between;align-items:center;min-height:33px;padding:3px 6px 3px 10px;background:linear-gradient(#ff46cd,#e10085 47%,#a90062);color:#fff;font:bold 13px/1 Verdana,sans-serif;letter-spacing:.07em;text-shadow:1px 1px #770347;border-bottom:3px ridge #ffd2fc}
        .window-controls{display:flex;gap:4px}
        .window-controls i{display:grid;place-items:center;width:22px;height:20px;background:var(--chrome);border:3px outset #dddbe2;color:#1b1029;text-shadow:none;font:bold 13px/1 Arial,sans-serif}
        .hero{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;justify-content:center;min-height:110px;padding:20px 2px;background:linear-gradient(112deg,#ff9afa,#ffd5fb 50%,#f985f2);border-bottom:2px groove #ffe6ff}
        h1{z-index:1;margin:0;text-transform:uppercase;white-space:nowrap;font:italic 1000 clamp(35px,13.2vw,87px)/1 Arial,Helvetica,sans-serif;letter-spacing:-.085em;padding:4px 11px 8px 4px;color:#500c99;text-shadow:2px 3px #f4c2fb;transform:skewX(-7deg)}
        @supports ((-webkit-background-clip:text) or (background-clip:text)){
          h1{background:linear-gradient(#fdedff 9%,#fff 16%,#c05bfc 28%,#4b0097 47%,#2c025a 49%,#fff 52%,#e192fd 63%,#5f009f 76%,#2d005f 92%);background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;-webkit-text-stroke:.9px #41116a;text-shadow:none;filter:drop-shadow(2px 3px #a336bf)}
        }
        .spark{z-index:1;flex:none;color:#fff;text-shadow:1px 2px #550891,0 0 9px #6300eb;font:normal clamp(17px,5.5vw,39px)/1 Georgia,serif}
        .spark.left{margin-right:1px}.spark.right{margin-left:2px}
        .fly{position:absolute;inset:0;pointer-events:none}
        .fly span{position:absolute;top:48%;left:0;color:#ff0d88;text-shadow:1px 1px #fff,2px 2px #5a0779;font:900 20px/1 Arial,sans-serif;animation:orbit 8s linear infinite}
        .fly span:nth-child(2){color:#0099bb;animation-delay:-2.7s}
        .fly span:nth-child(3){color:#c3fb11;text-shadow:1px 1px #30152c;animation-delay:-5s}
        .fly span:nth-child(4){color:#ffe35b;text-shadow:1px 1px #9a0766;animation-delay:-7s}
        @keyframes orbit{0%{left:-8%;transform:translateY(9px) rotate(0)}30%{transform:translateY(-46px) rotate(110deg)}74%{transform:translateY(29px) rotate(260deg)}100%{left:103%;transform:translateY(-29px) rotate(360deg)}}
        button{font:inherit;color:inherit;cursor:pointer}
        a:focus-visible,button:focus-visible{outline:2px dashed #51009e;outline-offset:2px}
        button:disabled{opacity:.55;cursor:default}
        .toybar{display:flex;align-items:center;justify-content:flex-start;gap:6px;padding:3px 8px;background:linear-gradient(90deg,#78fbef,#c7ff70 52%,#81eefe);border-bottom:2px groove #fefbff;min-height:56px}
        .toys,.view button,.reserve,.release,.help button{background:var(--chrome);border:3px outset #d9d4e4;font-weight:700}
        .toys{min-height:44px;padding:0 6px;white-space:nowrap;font-size:10px}
        .toys[aria-pressed=true],.view button[aria-pressed=true]{border-style:inset;background:#e9cafb;color:#440960}

        .rainbow-trail{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90}
        .wish{margin-bottom:112px}
        .clip-dock{position:fixed;z-index:80;left:max(10px,env(safe-area-inset-left));bottom:max(10px,env(safe-area-inset-bottom))}
        .clip{display:inline-flex;align-items:center;gap:3px;min-height:48px;padding:0 7px 0 2px;background:linear-gradient(#fff6fd,#d6b5ff 50%,#b5ecff);border:3px outset #ffc7f4;color:#390762;font-size:10px;font-weight:bold;box-shadow:3px 3px #502273}
        .clip svg{animation:clip-flight 3.2s ease-in-out infinite;transform-origin:50% 70%;filter:drop-shadow(2px 2px #90b4d2)}
        .clip:hover svg,.clip:focus-visible svg{animation-play-state:paused}
        @keyframes clip-flight{0%,43%,70%,100%{transform:translateY(0) rotate(-8deg) scale(1)}53%{transform:translateY(2px) rotate(-8deg) scale(1.05,.91)}60%{transform:translateY(-13px) rotate(13deg) scale(.96,1.08)}64%{transform:translateY(-5px) rotate(6deg) scale(1)}}
        .help{position:absolute;bottom:calc(100% + 13px);left:0;width:min(229px,calc(100vw - 33px));padding:10px 24px 9px 11px;background:#fff2a1;border:3px solid #38134f;border-radius:20px 17px 19px 8px;box-shadow:4px 4px #e445a5;color:#321632;font:800 12px/1.35 "Comic Sans MS","Trebuchet MS",Verdana,sans-serif}
        .help::before,.help::after{content:"";position:absolute;left:20px;top:100%;width:0;height:0;border-style:solid;border-color:transparent;border-width:13px 15px 0 0;border-top-color:#38134f}
        .help::after{left:23px;margin-top:-3px;border-width:9px 10px 0 0;border-top-color:#fff2a1}
        .help p{margin:0}
        .help button{position:absolute;top:-7px;right:-7px;min-width:28px;min-height:28px;border-radius:50%;font-size:14px;line-height:1;background:linear-gradient(#ffebfa,#ff86cd);border:2px solid #38134f}
        @media(min-width:540px){.clip-dock{left:17px;bottom:17px}}
        .tiltStatus{margin:4px 8px 0;font-size:11px;color:#401447}
        .bar{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 8px}
        .view{display:flex;gap:4px}
        .view button{min-height:44px;padding:2px 7px;font-size:11px}
        .owners{padding:8px 8px 0;gap:7px}
        .owners button{flex:1;min-width:0;font-size:15px;letter-spacing:.03em}
        .owners button[aria-pressed=true]{background:linear-gradient(180deg,#fbd7ff,#eaa5fa);color:#4b0962}
        .owners button:focus-visible{outline:2px solid #5b1590;outline-offset:2px}
        .count{font-size:10px;font-weight:bold;text-align:right}
        .status:not(:empty),.empty{margin:7px 9px;color:#702751;font-size:11px}
        .retry{background:none;border:0;text-decoration:underline;padding:4px}
        section{margin:0}
        h2{color:#243300;background:linear-gradient(90deg,#a4ff06,#d7ff70);border-block:1px solid #85b626;font-size:11px;font-weight:800;letter-spacing:.065em;line-height:1.35;text-transform:uppercase;margin:0;padding:5px 8px}
        h2:before{content:"★";margin-right:5px}
        ul{list-style:none;padding:0;margin:0}
        .item{display:flex;flex-direction:column;gap:6px;min-width:0;padding:9px 8px 8px;border-bottom:2px dotted #795884;background:linear-gradient(105deg,#fffaff,#f1e2fb)}
        .item:nth-child(even){background:linear-gradient(105deg,#fdf5ff,#f8e6ff)}
        .item:last-child{border-bottom:0}
        .copy,.cost{min-width:0}
        h3{margin:0;color:#4e0796;font-size:14px;line-height:1.32;font-weight:800;overflow-wrap:anywhere}
        h3 a,.price{color:inherit;text-decoration:underline;text-underline-offset:2px}
        h3 a:hover,.price:hover{color:#9e004f}
        .copy p{margin:3px 0 0;color:#44334e;font-size:11px;line-height:1.35;overflow-wrap:anywhere}
        .meta{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:44px}
        .cost{display:flex;flex-direction:column;align-items:flex-start;gap:1px}
        .price{background:#e2c2ff;padding:1px 5px;color:#2d103e;white-space:nowrap;font-size:12px;font-weight:800;font-variant-numeric:tabular-nums}
        .price.unknown{font-size:11px;white-space:normal}
        .priceNote{font-size:9px;color:#543361}
        .reserve,.release,.taken{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:3px 6px;font-size:10px;line-height:1.2;white-space:nowrap}
        .reserve:not(:disabled):hover,.release:not(:disabled):hover{background:linear-gradient(#fff,#e7b5ff,#eacefc)}
        .release{background:linear-gradient(#fff8ab,#ffcddd)}
        .taken{color:#792459;font-weight:bold}
        .wish[data-effects=off] .fly,.wish[data-effects=off] .clip svg{animation:none}
        .wish[data-effects=off] .fly{display:none}
        @media(min-width:540px){.wish{width:calc(100% - 72px);margin:26px auto 104px}.hero{min-height:155px}.toybar,.bar,h2,.item{padding-inline:13px}.item{display:grid;grid-template-columns:minmax(0,1fr) 225px;align-items:center;gap:12px}.reserve,.release,.taken{min-width:120px}.count,.view button,.toys,.clip{font-size:12px}.item h3{font-size:15px}.copy p{font-size:12px}}
        .lera-wishlist{--ink:#252c23;--paper:#fbf8ee;--forest:#28392e;--line:#cfc5b2;--rust:#8b4234;--chrome:none;width:min(calc(100% - 24px),920px);margin:16px auto 44px;background:var(--paper);border:1px solid var(--line);outline:none;box-shadow:0 12px 32px #40392812;font:14px/1.5 system-ui,sans-serif}
        .lera-wishlist .mast{background:transparent;border-bottom:1px solid var(--line);padding:0 12px}
        .lera-cover{position:relative;display:grid;grid-template-columns:1.15fr .85fr;align-items:center;gap:6px;min-height:180px;margin:12px 0 0;padding:16px 12px;background:#28392e;color:#f8ecd1;overflow:hidden}
        .lera-intro{min-width:0;position:relative;z-index:1}
        .lera-kicker{display:flex;align-items:center;gap:5px;margin:0 0 12px;color:#eddec0;letter-spacing:.08em;font:600 clamp(8px,2.4vw,11px)/1.3 system-ui,sans-serif}
        .lera-kicker span{padding-left:6px;border-left:1px solid #d5bd85;white-space:nowrap}
        .lera-wishlist h1{white-space:normal;margin:0;padding:0;transform:none;text-transform:none;color:#f8ecd1;font:400 clamp(29px,8.5vw,68px)/.93 Georgia,serif;letter-spacing:-.05em;background:none;-webkit-text-fill-color:currentColor;-webkit-text-stroke:0;text-shadow:none;filter:none}
        .lera-wishlist h1 em{color:#e9b08d;font-weight:400}
        .lera-deck{margin:11px 0 0;color:#f6e8ca;font-size:clamp(10px,2.65vw,14px)}
        .lera-plate{width:100%;height:auto;max-height:215px;justify-self:end}
        .lera-wishlist .owners{padding:9px 0 0;gap:6px}
        .lera-wishlist .owners button,.lera-wishlist .bar .view button{border:1px solid var(--line);border-radius:0;background:#f8f3e7;color:var(--ink);box-shadow:none}
        .lera-wishlist .owners button{font:600 16px/1.2 Georgia,serif}
        .lera-wishlist .owners button[aria-pressed=true]{color:#fff8e8;background:var(--forest);border-color:var(--forest)}
        .lera-wishlist .bar{padding:7px 0;gap:8px}
        .lera-wishlist .bar .view button{padding:3px 8px;font-size:12px}
        .lera-wishlist .bar .view button[aria-pressed=true]{background:#e8e7d8;border-color:#a1a48f}
        .lera-wishlist .count{font-size:11px;color:#4d5545}
        .lera-wishlist :is(button,a):focus-visible{outline:2px solid var(--rust);outline-offset:3px}
        .lera-wishlist .status:not(:empty),.lera-wishlist .empty{color:var(--rust);margin:10px 12px;font-size:12px}
        .lera-wishlist #wish-list{padding:0 12px 16px}
        .lera-wishlist section{margin-top:19px}
        .lera-wishlist h2{display:flex;align-items:center;gap:9px;margin:0 0 7px;padding:0 0 6px;border:0;border-bottom:1px solid var(--line);background:none;color:var(--forest);text-transform:none;letter-spacing:-.02em;font:400 23px/1.15 Georgia,serif}
        .lera-wishlist h2::before{content:none}
        .lera-index{color:var(--rust);font:600 10px/1 system-ui,sans-serif;letter-spacing:.05em}
        .lera-wishlist ul{display:grid;gap:7px}
        .lera-wishlist .item,.lera-wishlist .item:nth-child(even){display:flex;flex-direction:column;justify-content:space-between;align-items:stretch;gap:8px;padding:10px 10px 7px;border:1px solid var(--line);background:#fffaf0;min-width:0}
        .lera-wishlist .item[data-state=taken]{background:#eeebe0}
        .lera-wishlist .item h3{color:var(--ink);font:600 16px/1.24 Georgia,serif}
        .lera-wishlist h3 a{text-decoration:none}
        .lera-wishlist h3 a:hover,.lera-wishlist .price:hover{color:var(--rust);text-decoration:underline}
        .lera-wishlist .copy p,.lera-wishlist .priceNote{font-size:11px;color:#555748;line-height:1.42;overflow-wrap:anywhere}
        .lera-wishlist .price{background:none;color:var(--forest);font-size:14px;padding:0;text-decoration-color:#9e9c87;text-underline-offset:3px}
        .lera-wishlist .cost{gap:2px}
        .lera-wishlist .reserve,.lera-wishlist .release,.lera-wishlist .taken{flex:none;min-width:0;max-width:100%;min-height:44px;padding:4px 8px;font-size:11px;border:1px solid #aeb19b;background:#ecebdd;color:#28392e}
        .lera-wishlist .taken{border:0;background:none;color:#775043}
        .lera-wishlist .release{background:#f1ddce;border-color:#c49c86}
        .lera-wishlist :is(.reserve,.release):not(:disabled):hover{background:var(--forest);color:#fff8e8}
        @media(max-width:360px){.lera-cover{padding:12px 8px}.lera-wishlist .priceNote{font-size:10px}.lera-wishlist .reserve,.lera-wishlist .release{padding-inline:6px}}
        @media(min-width:650px){.lera-wishlist{margin:30px auto 64px}.lera-wishlist .mast{padding-inline:22px}.lera-cover{margin-top:22px;padding:25px 28px}.lera-wishlist #wish-list{padding:0 22px 24px}.lera-wishlist ul{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.lera-wishlist .item,.lera-wishlist .item:nth-child(even){padding:12px}.lera-wishlist .priceNote,.lera-wishlist .copy p{font-size:12px}}
        html:has(.lera-wishlist){scrollbar-color:#746555 #f2eade}
        body:has(.lera-wishlist){background-color:#f0e9de;background-image:repeating-linear-gradient(90deg,transparent 0 6px,rgba(58,46,36,.024) 7px,transparent 8px)}
        .lera-wishlist{--ink:#302925;--paper:#fbf6ed;--forest:#263a51;--line:#d6c7b5;--rust:#8a3d32;border-radius:4px;box-shadow:0 12px 37px #40392812}
        .lera-wishlist .mast{padding-inline:clamp(10px,2.4vw,25px)}
        .lera-cover{grid-template-columns:1fr .95fr;gap:4px;min-height:180px;padding:12px clamp(9px,3vw,34px);background:#eee3d2;color:var(--ink);border:1px solid #d6c7b5}
        .lera-cover::before{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(112deg,transparent 0 5px,#58483912 6px,transparent 7px);opacity:.28}
        .lera-kicker{color:#64483e;letter-spacing:.11em}
        .lera-kicker span{border-color:#9c7467}
        .lera-wishlist h1{color:#272925;font-size:clamp(30px,8.35vw,76px);letter-spacing:-.075em}
        .lera-wishlist h1 em{color:var(--rust)}
        .lera-deck{color:#5e4d44}
        .lera-wishlist .lera-cover{border-color:#bc9f86;box-shadow:inset 0 0 0 4px #f4e8d7}
        .lera-wishlist .lera-cover::after{content:"";position:absolute;inset:auto 0 0;height:4px;background:repeating-linear-gradient(90deg,#2c493e 0 14px,#789083 15px 16px,#874b3d 16px 17px);opacity:.88}
        .lera-plate{position:relative;max-height:254px}
        .lera-wishlist .owners button,.lera-wishlist .bar .view button{border-radius:3px;background:#fcf7ed}
        .lera-wishlist .owners button[aria-pressed=true]{background:#2c493e;border-color:#2c493e}
        .lera-wishlist .bar .view button[aria-pressed=true]{background:#e8eaf0;border-color:#aaaab1}
        .lera-jumps{display:flex;flex-wrap:wrap;gap:5px 13px;padding:6px 12px 0}
        .lera-jumps a{display:inline-flex;align-items:center;min-height:36px;color:#664b41;font-size:12px;text-underline-offset:3px;text-decoration-color:#c09f8c}
        .lera-wishlist section{scroll-margin:10px}
        .lera-wishlist .item,.lera-wishlist .item:nth-child(even){border:1px solid #e4d8c8;border-radius:4px;background:#fffbf2}
        .lera-wishlist .item:nth-child(even){background:#f9f3e8}
        .lera-wishlist .item[data-state=taken]{background:#eee9e2}
        .lera-wishlist h2{color:#40322d}
        .lera-wishlist .copy p,.lera-wishlist .priceNote{color:#5f534a}
        .lera-wishlist .reserve,.lera-wishlist .release{background:#e8ebee;color:#293d55;border:1px solid #aeb8c3;border-radius:3px}
        .lera-wishlist .release{background:#f3e1d7;color:#743e31;border-color:#c29e8f}
        @media(min-width:650px){.lera-cover{min-height:267px}.lera-jumps{padding-inline:25px}.lera-wishlist .item,.lera-wishlist .item:nth-child(even){padding:14px}.lera-wishlist section{margin-top:22px}}
        .lera-wishlist h1{font:650 clamp(27px,6.6vw,56px)/1.01 system-ui,sans-serif;letter-spacing:-.055em}
        .lera-wishlist h1 em{font-style:normal;font-weight:650}
        .lera-wishlist .owners button{font:600 14px/1.2 system-ui,sans-serif}
        .lera-wishlist h2{font:650 17px/1.25 system-ui,sans-serif;letter-spacing:0}
        .lera-wishlist .item h3{font:600 14px/1.36 system-ui,sans-serif}
        .lera-wishlist ul{display:block}
        .lera-wishlist .item,.lera-wishlist .item:nth-child(even){
          padding:9px 0;gap:6px;border:0;border-bottom:1px solid #ded5c9;border-radius:0;background:transparent
        }
        .lera-wishlist .item[data-state=taken]{background:transparent}
        .lera-wishlist .item[data-state=taken] h3{text-decoration:line-through;text-decoration-color:#c2b9ad}
        .lera-wishlist .copy .lera-comment{display:block;margin:7px 0 0;padding:7px 10px 8px;
          border-left:3px solid #965746;background:#f2e7db;color:#382925;font-size:13px;line-height:1.45;white-space:pre-wrap
        }
        .lera-comment span{display:block;margin-bottom:3px;font-size:11px;font-weight:750;color:#763a2d}
        .wish-variants{display:flex;flex-wrap:wrap;gap:5px 12px}
        .wish-variants a{color:var(--forest);font-size:13px;font-weight:650;text-underline-offset:3px;white-space:nowrap;line-height:1.65}
        .lera-wishlist .price{font-size:13px}
        @media(min-width:650px){
          .lera-wishlist .item,.lera-wishlist .item:nth-child(even){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,252px);align-items:start;gap:14px;padding:10px 2px}
          .lera-wishlist .copy .lera-comment{max-width:62ch}
        }
        @media(prefers-reduced-motion:reduce){.backdrop{transform:none;transition:none}.fly{display:none}.clip svg{animation:none}}
      `}</style>
    </>
  );
}
