import Head from 'next/head';
import { useEffect, useRef, useState } from 'react';
import { wishes } from '../data/wishlist';

const endpoint = '/api/wishlist/reservations';
const sections = Array.from(new Set(wishes.map(({ category }) => category)));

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

const symbols = {
  'Игры': 'M8 8h8c3 0 5 2 6 6l.6 2.4c.5 2-1.6 3.5-3 2.2L16 15H8l-3.6 3.6c-1.4 1.3-3.5-.2-3-2.2L2 14c1-4 3-6 6-6Zm-.5 2.5v4m-2-2h4m6.5 0h.01m3-2h.01',
  'Apple Watch': 'M8 5l1-3h6l1 3M8 19l1 3h6l1-3M8 5h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm4 4v3l2 1m4-3h1',
  'Музыка': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm.01 3h.01M7 9a5.8 5.8 0 0 1 2-2m6 10a5.8 5.8 0 0 0 2-2',
  'Техника': 'M4 5h16a1 1 0 0 1 1 1v10H3V6a1 1 0 0 1 1-1ZM3 16l-2 3h22l-2-3m-11 0h4',
  'Впечатления': 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7Zm9 1.5v2m0 3v2',
  'Фото': 'M3 7h4l2-3h6l2 3h4v13H3V7Zm9 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5-1h1',
};
const tints = ['violet','steel','ocean','plum','rose','indigo','amber','coral','mint','ocean','violet'];

function TileIcon({ category }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={symbols[category]} /></svg>;
}

export default function Wishlist() {
  const [onlyFree, setOnlyFree] = useState(false);
  const [booked, setBooked] = useState(null);
  const [pending, setPending] = useState(null);
  const [message, setMessage] = useState('');
  const [offline, setOffline] = useState(false);
  const working = useRef(false);
  const sequence = useRef(0);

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

  const free = booked && wishes.filter(({id}) => !booked[id]).length;
  const shown = onlyFree && booked ? wishes.filter(({id}) => !booked[id]) : wishes;
  return (
    <>
      <Head>
        <title>Вишлист · Martib</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="theme-color" content="#14142c" />
      </Head>
      <main className="wish glass-wishlist" lang="ru">
        <svg className="filters" width="0" height="0" aria-hidden="true" focusable="false">
          <defs>
            <filter id="wish-glass-rim" x="-4%" y="-8%" width="108%" height="116%" colorInterpolationFilters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency=".019 .028" numOctaves="2" seed="7" result="ripple" />
              <feGaussianBlur in="ripple" stdDeviation="1.2" result="rippleSoft" />
              <feDisplacementMap in="SourceGraphic" in2="rippleSoft" scale="10" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
        </svg>
        <div className="shell">
          <header className="mast">
            <div className="identity"><span className="eyebrow">MARTIB</span><h1>Вишлист</h1></div>
            <div className="view glass" role="group" aria-label="Какие подарки показать">
              <button type="button" aria-pressed={!onlyFree} onClick={() => setOnlyFree(false)}>Все</button>
              <button type="button" aria-pressed={onlyFree} disabled={!booked} onClick={() => setOnlyFree(true)}>Свободные</button>
            </div>
          </header>
          <div className="status" role="status" aria-live="polite">
            {offline ? (
              <><span>Статус брони сейчас недоступен.</span>{' '}
              <button type="button" className="retry" onClick={refresh}>Проверить ещё раз</button></>
            ) : !booked ? 'Загружаю статус брони…' : message || `Свободно: ${free} из ${wishes.length}`}
          </div>
          {shown.length === 0 && <p className="empty glass">Свободных позиций пока нет.</p>}
          {sections.map((category, index) => {
            const group = shown.filter((wish) => wish.category === category);
            if (!group.length) return null;
            return (
              <section key={category} aria-labelledby={'wish-category-' + index}>
                <h2 id={'wish-category-' + index}>{category}</h2>
                <ul>
                  {group.map((wish) => {
                    const state = booked?.[wish.id];
                    const mine = state === 'mine';
                    const taken = state === 'taken';
                    return (
                      <li key={wish.id} className="tile glass" data-state={state || 'free'}>
                        <div className="tileTop">
                          <span className={'icon ' + tints[wishes.indexOf(wish) % tints.length]}><TileIcon category={category} /></span>
                          {wish.price ? (
                            <a className="price" href={wish.priceHref || wish.url} target="_blank" rel="noopener noreferrer"
                              aria-label={wish.price + (wish.priceNote ? ', ' + wish.priceNote : '')}
                              title={wish.priceNote || (wish.shop + ' · цена на 3 декабря')} >{wish.price}</a>
                          ) : <a className="price unknown" href={wish.url} target="_blank" rel="noopener noreferrer" title={wish.shop}>Цена на {wish.shop}</a>}
                        </div>
                        <h3><a href={wish.url} target="_blank" rel="noopener noreferrer">{wish.title}<svg className="external" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true"><path d="M3 9 9 3M5 3h4v4" strokeLinecap="round" strokeLinejoin="round" /></svg></a></h3>
                        <p className="detail">{wish.detail}</p>
                        {wish.priceNote && <p className="priceNote">{wish.priceNote}</p>}
                        <div className="action">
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
      </main>
      <style jsx global>{`
        body:has(.glass-wishlist){margin:0;background:#14142c;color-scheme:dark}
      `}</style>
      <style jsx>{`
        .wish{box-sizing:border-box;min-height:100vh;min-height:100svh;width:100%;margin:0;padding:max(15px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(26px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));position:relative;isolation:isolate;color:#f5f6ff;background:#14142c;font:14px/1.35 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",sans-serif;text-align:left;}
        .wish:before{content:"";position:fixed;inset:0;pointer-events:none;z-index:-1;background:radial-gradient(ellipse at 86% 20%,#74469c 0%,transparent 42%),radial-gradient(ellipse at 12% 18%,#33346e 0%,transparent 46%),radial-gradient(ellipse at 76% 75%,#284b85 0%,transparent 55%),radial-gradient(ellipse at 0% 77%,#315f66 0%,transparent 43%),linear-gradient(146deg,#212242 6%,#151632 52%,#222044 100%);}
        .wish *{box-sizing:border-box}
        .filters{position:absolute;pointer-events:none}
        .shell{max-width:760px;margin:0 auto}
        .mast{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;padding:8px 3px 4px;margin:0}
        .identity{min-width:0}
        .eyebrow{display:block;color:#d9d9f2;font-size:9px;font-weight:650;letter-spacing:.15em;margin-bottom:3px}
        h1{font-size:clamp(23px,6.6vw,32px);line-height:1.04;letter-spacing:-.043em;font-weight:720;margin:0;}
        .glass{background:linear-gradient(155deg,rgba(49,51,83,.90),rgba(22,25,53,.90));border:1px solid rgba(241,246,255,.25);box-shadow:inset 0 1px 0 rgba(255,255,255,.21),inset 0 -1px 0 rgba(213,223,255,.1),0 7px 23px rgba(8,10,31,.18);position:relative;isolation:isolate}
        @supports ((-webkit-backdrop-filter:blur(1px)) or (backdrop-filter:blur(1px))) {
          .glass{background:linear-gradient(152deg,rgba(240,242,255,.15),rgba(22,25,57,.29) 60%,rgba(145,162,242,.12));-webkit-backdrop-filter:blur(19px) saturate(155%);backdrop-filter:blur(19px) saturate(155%)}
        }
        .glass:before{content:"";pointer-events:none;position:absolute;inset:0;border-radius:inherit;z-index:-1;background:radial-gradient(ellipse at 9% -14%,rgba(255,255,255,.25),transparent 58%),radial-gradient(ellipse at 100% 110%,rgba(185,205,255,.20),transparent 53%)}
        .view{display:flex;align-items:center;padding:3px;gap:2px;flex-shrink:0;border-radius:99px;overflow:hidden}
        @supports (backdrop-filter:url(#wish-glass-rim)) {
          .view:before{backdrop-filter:blur(9px) url(#wish-glass-rim)}
        }
        button{font:inherit;color:inherit;cursor:pointer}
        button:focus-visible,a:focus-visible{outline:2px solid #fff;outline-offset:3px}
        button:disabled{opacity:.52;cursor:default}
        .view button{border:0;background:transparent;padding:0 10px;min-height:37px;border-radius:99px;font-size:11px;font-weight:650}
        .view button[aria-pressed=true]{background:rgba(255,255,255,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.2)}
        .status{min-height:26px;margin:8px 3px 2px;color:#e0e0f6;font-size:11px}
        .retry{background:none;border:0;text-decoration:underline;padding:2px 6px}
        .empty{border-radius:20px;padding:14px;font-size:13px}
        section{margin:0 0 14px}
        h2{margin:0 0 6px 4px;font-size:10px;font-weight:580;letter-spacing:.025em;line-height:1.4;color:#d5d6ec}
        ul{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
        .tile{min-width:0;padding:9px;border-radius:20px;display:flex;flex-direction:column;align-items:stretch}
        .tileTop{display:flex;align-items:flex-start;justify-content:space-between;gap:4px;margin-bottom:8px}
        .icon{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:9px;color:white;box-shadow:inset 0 1px 1px rgba(255,255,255,.36),inset 0 -1px 0 rgba(0,0,0,.2),0 3px 7px rgba(11,14,39,.33);background:linear-gradient(140deg,var(--light,#8a7aca),var(--deep,#51418e))}
        .icon svg{width:21px;height:21px}
        .steel{--light:#8c99aa;--deep:#455063}.ocean{--light:#569edb;--deep:#2f4d9b}.plum{--light:#b76ca8;--deep:#672968}
        .rose{--light:#f681a4;--deep:#983e7a}.indigo{--light:#7d7eed;--deep:#433987}.amber{--light:#db9b57;--deep:#8a454f}
        .coral{--light:#ff947b;--deep:#a24a65}.mint{--light:#58c9b3;--deep:#2b6979}.violet{--light:#a789f9;--deep:#5e3a9b}
        .price{min-width:0;max-width:74%;padding:4px 6px;border-radius:9px;border:1px solid rgba(237,241,255,.16);background:rgba(9,12,35,.28);font-size:11px;font-weight:720;line-height:1.13;color:#fff;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;text-decoration:none}
        .price.unknown{font-weight:550;font-size:10px;white-space:normal;color:#e7e7fa}
        h3{margin:0;color:#fff;font-size:13px;font-weight:700;line-height:1.23;letter-spacing:-.01em;overflow-wrap:anywhere}
        h3 a{color:inherit;text-decoration:none}
        h3 a .external{display:inline-block;width:10px;height:10px;margin-left:3px;vertical-align:baseline;color:#d9dcfa}
        h3 a:hover,.price:hover{text-decoration:underline}
        .detail,.priceNote{margin:4px 0 0;color:#e1e3f6;font-size:11px;line-height:1.32;overflow-wrap:anywhere}
        .priceNote{color:#d2d5ee;font-size:10px}
        .action{margin-top:auto;padding-top:8px}
        .reserve,.release,.taken{width:100%;display:flex;align-items:center;justify-content:center;min-height:44px;background:rgba(242,245,255,.16);border:1px solid rgba(242,245,255,.32);box-shadow:inset 0 1px 0 rgba(255,255,255,.13);border-radius:13px;padding:3px;color:#fff;font-size:11px;font-weight:680;line-height:1.15;text-align:center}
        .reserve:not(:disabled):hover,.release:not(:disabled):hover{background:rgba(242,245,255,.27)}
        .release{background:rgba(110,226,194,.13);border-color:rgba(149,249,221,.35);color:#e1fff5}
        .taken{color:#d6d7f0;background:rgba(8,10,40,.22);box-shadow:none;border-color:rgba(215,218,248,.18)}
        @media(min-width:620px){.wish{padding-top:27px}.mast{padding-inline:4px}ul{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.tile{padding:12px;border-radius:23px}.icon{width:38px;height:38px;border-radius:11px}}
      `}</style>
    </>
  );
}
