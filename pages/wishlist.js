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
        <meta name="theme-color" content="#fcfbf8" />
      </Head>
      <main className="wish minimalist-wishlist" lang="ru">
        <header className="mast">
          <h1>Вишлист</h1>
          <div className="bar">
            <div className="view" role="group" aria-label="Какие подарки показать">
              <button type="button" aria-pressed={!onlyFree} onClick={() => setOnlyFree(false)}>Все</button>
              <button type="button" aria-pressed={onlyFree} disabled={!booked} onClick={() => setOnlyFree(true)}>Свободные</button>
            </div>
            {booked && <span className="count">{free} из {wishes.length} свободно</span>}
          </div>
        </header>
        <div className="status" role="status" aria-live="polite">
          {offline ? (
            <><span>Статус брони сейчас недоступен.</span>{' '}
            <button type="button" className="retry" onClick={refresh}>Проверить ещё раз</button></>
          ) : !booked ? 'Загружаю статус брони…' : message}
        </div>
        {shown.length === 0 && <p className="empty">Свободных позиций пока нет.</p>}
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
                    <li key={wish.id} className="item" data-state={state || 'free'}>
                      <div className="copy">
                        <h3><a href={wish.url} target="_blank" rel="noopener noreferrer">{wish.title}</a></h3>
                        <p>{wish.detail}</p>
                      </div>
                      <div className="meta">
                        <div className="cost">
                          {wish.price ? (
                            <a className="price" href={wish.priceHref || wish.url} target="_blank" rel="noopener noreferrer"
                              aria-label={wish.price + (wish.priceNote ? ', ' + wish.priceNote : '')}
                              title={wish.priceNote || (wish.shop + ' · цена на 3 декабря')}>{wish.price}</a>
                          ) : <a className="price unknown" href={wish.url} target="_blank" rel="noopener noreferrer">Цена на {wish.shop}</a>}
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
      </main>
      <style jsx global>{`
        body:has(.minimalist-wishlist){margin:0;background:#fcfbf8;color-scheme:light}
      `}</style>
      <style jsx>{`
        .wish{box-sizing:border-box;min-height:100vh;width:100%;max-width:680px;margin:0 auto;padding:max(27px,env(safe-area-inset-top)) max(18px,env(safe-area-inset-right)) max(30px,env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left));background:#fcfbf8;color:#232220;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;text-align:left;}
        .wish *{box-sizing:border-box}
        .mast{margin:0 0 22px;padding:0;border-bottom:1px solid #dedbd4}
        h1{font-size:clamp(25px,7vw,34px);line-height:1.04;font-weight:690;letter-spacing:-.037em;margin:0 0 12px;color:#232220}
        .bar{display:flex;align-items:center;justify-content:space-between;gap:7px;min-height:44px}
        .view{display:flex;align-items:center;gap:14px}
        button{font:inherit;color:inherit;cursor:pointer}
        a:focus-visible,button:focus-visible{outline:2px solid #272522;outline-offset:3px}
        button:disabled{opacity:.55;cursor:default}
        .view button{position:relative;min-height:44px;padding:0 2px;border:0;background:none;color:#655f57;font-size:12px}
        .view button[aria-pressed=true]{color:#232220;font-weight:680}
        .view button[aria-pressed=true]:after{content:"";position:absolute;bottom:-1px;left:2px;right:2px;height:2px;background:#232220}
        .count,.status{font-size:11px;color:#645e55}
        .status:not(:empty){margin:-9px 0 12px}
        .retry{background:none;border:0;text-decoration:underline;padding:4px}
        .empty{color:#645e55;margin:5px 0 20px}
        section{margin:0 0 20px}
        h2{color:#605b53;font-size:11px;font-weight:570;letter-spacing:.025em;line-height:1.3;margin:0 0 3px}
        ul{list-style:none;padding:0;margin:0}
        .item{display:flex;flex-direction:column;justify-content:space-between;gap:4px;border-bottom:1px solid #e8e5de;padding:11px 0 8px;min-width:0}
        .copy{min-width:0}
        h3{margin:0;color:#232220;font-size:15px;line-height:1.26;font-weight:680;letter-spacing:-.01em;overflow-wrap:anywhere}
        h3 a,.price{color:inherit;text-decoration:underline;text-decoration-color:#b9b2a7;text-underline-offset:3px}
        h3 a:hover,.price:hover{text-decoration-color:currentColor}
        .copy p{margin:4px 0 0;color:#5e5950;font-size:12px;line-height:1.35;overflow-wrap:anywhere}
        .meta{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px}
        .cost{display:flex;flex-direction:column;min-width:0;gap:1px}
        .price{white-space:nowrap;font-size:13px;font-weight:680;font-variant-numeric:tabular-nums}
        .price.unknown{font-weight:550;font-size:12px;white-space:normal}
        .priceNote{font-size:10px;color:#645e55}
        .reserve,.release,.taken{display:inline-flex;align-items:center;justify-content:center;min-height:44px;border:1px solid #ccc6bc;background:transparent;color:#232220;padding:4px 10px;border-radius:4px;font-size:11px;font-weight:620;line-height:1.2;white-space:nowrap}
        .reserve:not(:disabled):hover,.release:not(:disabled):hover{background:#eeebe4;border-color:#aaa398}
        .taken{color:#645e55;border-color:transparent;padding-inline:0;text-align:right}
        @media(min-width:540px){.wish{padding-top:43px}.item{display:grid;grid-template-columns:minmax(0,1fr) 230px;align-items:center;gap:17px;padding:10px 0}.meta{justify-content:space-between}.reserve,.release,.taken{min-width:111px}}
      `}</style>
    </>
  );
}
