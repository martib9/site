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

  return (
    <>
      <Head>
        <title>Вишлист · Martib</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <main className="wish martib-wishlist" lang="ru">
        <header className="mast"><h1>Вишлист</h1></header>
        <div className="status" role="status" aria-live="polite">
          {offline ? (
            <><span>Статус брони сейчас недоступен.</span>{' '}
            <button type="button" className="retry" onClick={refresh}>Проверить ещё раз</button></>
          ) : !booked ? 'Загружаю статус брони…' : message}
        </div>
        {sections.map((category, index) => (
          <section key={category} aria-labelledby={'wish-category-' + index}>
            <h2 id={'wish-category-' + index}>{category}</h2>
            <ul>
              {wishes.filter((wish) => wish.category === category).map((wish) => {
                const state = booked?.[wish.id];
                const mine = state === 'mine';
                const taken = state === 'taken';
                return (
                  <li key={wish.id}>
                    <div className="item">
                      <h3><a className="itemLink" href={wish.url} target="_blank" rel="noopener noreferrer">
                        {wish.title}<span aria-hidden="true"> ↗</span>
                      </a></h3>
                      <p className="detail">{wish.detail}</p>
                    </div>
                    <div className="action">
                      {taken ? <span className="taken">Занято</span> : (
                        <>
                          {mine && <span className="mine">Ты забронировал(а)</span>}
                          <button type="button" className={mine ? 'release' : 'reserve'}
                            disabled={!booked || offline || Boolean(pending)}
                            aria-label={(mine ? 'Снять бронь: ' : 'Зарезервировать: ') + wish.title}
                            onClick={() => change(wish, mine)}>
                            {pending === wish.id ? 'Подожди…' : mine ? 'Снять бронь' : 'Зарезервировать'}
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </main>
      <style jsx global>{`
        @font-face {font-family:'Apple Garamond';src:url('/main/fonts/AppleGaramond.ttf') format('truetype');font-display:swap}
        body:has(.martib-wishlist){background:#000}
      `}</style>
      <style jsx>{`
        .wish{box-sizing:border-box;min-height:100vh;max-width:800px;margin:0 auto;padding:2rem;color:#fff;background:#000;font-family:'Apple Garamond',Georgia,serif;text-align:left}
        .wish *{box-sizing:border-box}
        .mast{padding:0 0 .75rem;margin:.5rem 0 0;border-bottom:1px solid gray}
        h1{font-size:clamp(2.5rem,8vw,3rem);line-height:1.04;margin:0;font-weight:700}
        h2{font-size:1.9rem;line-height:1.1;margin:0 0 .25rem;font-weight:700}
        section{margin:0 0 1.65rem}
        ul{list-style:none;padding:0;margin:0}
        li{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:.7rem 0;border-bottom:1px solid #333}
        .item{min-width:0;padding-left:2rem;background:url('/main/images/skull.png') left 3px / 1.25rem 1.25rem no-repeat}
        h3{margin:0;font:inherit}.itemLink{font-size:1.34rem;line-height:1.15;color:white;text-decoration:none;overflow-wrap:anywhere}
        .itemLink:visited{color:#bfbfbf}
        .itemLink:hover{text-decoration:underline}
        .detail{font-size:1.05rem;color:#bfbfbf;line-height:1.25;margin:.22rem 0 0;overflow-wrap:anywhere}
        .action{flex-shrink:0;display:grid;justify-items:end;gap:3px}
        button{font:inherit;font-size:1.04rem;line-height:1.15;border:1px solid #fff;color:#000;background:#fff;border-radius:.5rem;min-height:44px;padding:.5rem .85rem;cursor:pointer}
        button:disabled{opacity:.55;cursor:default}
        button:not(:disabled):hover{background:#ddd}
        button:focus-visible,a:focus-visible{outline:2px solid #fff;outline-offset:3px}
        .release,.retry{background:transparent;color:#fff;border-color:#aaa}
        .release:not(:disabled):hover,.retry:not(:disabled):hover{background:#333}
        .taken,.mine,.status{color:#bfbfbf;font-size:1rem}
        .taken{border:1px solid #777;border-radius:.5rem;padding:.48rem .85rem}
        .status{min-height:1.65rem;margin:.25rem 0 .5rem}
        .retry{margin:.25rem}
        @media(max-width:520px){.wish{padding:1.35rem 1rem}.item{padding-left:1.5rem;background-size:1.05rem}.itemLink{font-size:1.15rem}.detail{font-size:.98rem}li{gap:7px}button,.taken{padding-inline:.5rem;font-size:.95rem}.mine{font-size:.85rem}}
      `}</style>
    </>
  );
}
