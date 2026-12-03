import Head from 'next/head';

const wishes = [
  [
    "Sony DualSense Edge",
    "Midnight Black · PS5",
    "Игры",
    "Public",
    "https://www.public.cy/product/gaming/gaming-controllers/gamepads/sony-ps5-dualsense-edge-wireless-controller--midnight-black/1994735"
  ],
  [
    "Slate Milanese Loop",
    "42 мм · Slate",
    "Apple Watch",
    "iStorm",
    "https://istorm.com.cy/en/products/2025-apple-watch-milanese-loop-mgj14zm-a"
  ],
  [
    "Light Blue Alpine Loop",
    "49 мм · Large · Black Titanium Finish",
    "Apple Watch",
    "iStorm",
    "https://istorm.com.cy/en/products/2025-apple-watch-alpine-loop-mg9m4zm-a"
  ],
  [
    "Blackberry Magnetic Link",
    "46 мм · S/M",
    "Apple Watch",
    "iStorm",
    "https://istorm.com.cy/en/products/46mm-blackberry-magnetic-link-s-m-mxwt3zm-a"
  ],
  [
    "Promises",
    "Floating Points, Pharoah Sanders & The London Symphony Orchestra",
    "Музыка",
    "Bandcamp",
    "https://floatingpoints.bandcamp.com/album/promises"
  ],
  [
    "EooCoo Case для MacBook Pro",
    "14″ · M5 Pro/Max (2026) · Crystal Black",
    "Техника",
    "Amazon",
    "https://a.co/d/0h9W10SH"
  ],
  [
    "The Popinjay Cavalier",
    "Спектакль Квентина Тарантино · Лондон",
    "Впечатления",
    "Сайт спектакля",
    "https://popinjayplay.com/"
  ],
  [
    "SIRĀT",
    "Kangding Ray · Original Motion Picture Soundtrack",
    "Музыка",
    "Bandcamp",
    "https://kangdingray.bandcamp.com/album/sir-t-original-motion-picture-soundtrack"
  ],
  [
    "Моментальная фотоплёнка Polaroid",
    "107 × 88 мм · 8 кадров",
    "Фото",
    "Public",
    "https://www.public.cy/product/perifereiaka/analosima/inkjet-paper/polaroid-fotografiko-xarti-instant-107x88-105-grm-8-fulla/1536272"
  ],
  [
    "UGREEN Nexode Power Bank",
    "200 Вт",
    "Техника",
    "Amazon",
    "https://a.co/d/0eExXwfG"
  ]
];

export default function Wishlist() {
  const count = String(wishes.length).padStart(2, '0');
  return (
    <>
      <Head>
        <title>Вишлист · Martib</title>
        <meta name="description" content="Вещи, музыка и билеты из вишлиста Martib." />
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <main className="wish" lang="ru">
        <div className="shell">
          <header className="hero">
            <div className="mast"><span>MARTIB / WISHLIST</span><span>{count} ПОЗИЦИЙ</span></div>
            <div className="headline">
              <h1>Вишлист<span>.</span></h1>
              <svg width="84" height="84" viewBox="0 0 84 84" fill="none" aria-hidden="true">
                <path d="M42 3v78M3 42h78M14 14l56 56m0-56L14 70" stroke="currentColor" strokeWidth="2" />
                <circle cx="42" cy="42" r="13" fill="currentColor"/>
              </svg>
            </div>
            <p>Вещи, музыка и билеты, которым я буду рад.</p>
          </header>
          <ol className="wishes" aria-label="Список желаний">
            {wishes.map(([title, detail, category, store, href], i) => (
              <li key={href}>
                <a className="card" href={href} target="_blank" rel="noopener noreferrer" aria-label={title + ', ' + detail + ' (' + store + ', новая вкладка)'}>
                  <span className="cardTop"><span>{String(i + 1).padStart(2, '0')}</span><span>{category}</span></span>
                  <span className="cardName">{title}</span>
                  <span className="detail">{detail}</span>
                  <span className="shop">{store}<span aria-hidden="true">↗</span></span>
                </a>
              </li>
            ))}
          </ol>
          <footer className="end"><span>MARTIB</span><span>КОНЕЦ СПИСКА / {count}</span></footer>
        </div>
      </main>
      <style jsx>{`
        .wish{box-sizing:border-box;min-height:100vh;width:100%;margin:0;padding:clamp(20px,5vw,70px) clamp(14px,4vw,36px);background:#f3efe6;color:#242920;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:16px;line-height:1.45;text-align:left}
        .wish *{box-sizing:border-box}
        .shell{max-width:980px;margin:0 auto}
        .hero{margin:0 0 24px;padding:clamp(22px,6vw,60px);border:1px solid #252c20;border-radius:26px;background:#232c22;color:#f7f2e7}
        .mast,.end,.cardTop{display:flex;justify-content:space-between;align-items:center;gap:12px;font:700 11px/1.35 ui-monospace,Menlo,monospace;letter-spacing:.11em}
        .mast{padding-bottom:18px;border-bottom:1px solid #697363;color:#e2ead7}
        .headline{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:24px}
        .headline h1{margin:0;padding:0;color:inherit;font-family:Georgia,serif;font-size:clamp(39px,10vw,112px);font-weight:400;line-height:1;letter-spacing:-.07em}
        .headline h1 span,.headline svg{color:#d8ec9e}
        .headline svg{width:clamp(28px,9vw,84px);height:auto;flex:none;margin-inline-end:4px}
        .hero p{margin:16px 0 0;color:#e2ead7;font-size:clamp(14px,2.4vw,19px)}
        .wishes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;list-style:none;padding:0;margin:0}
        .wishes li{margin:0;padding:0;min-width:0}
        .card{min-height:174px;height:100%;padding:20px;display:flex;flex-direction:column;border:1px solid #d5d9c9;border-radius:17px;background:#fbf9f2;color:#253020;text-decoration:none;transition:background .16s,border-color .16s}
        .card:hover,.card:focus-visible{background:#e8efd9;border-color:#536942;color:#253020;text-decoration:none}
        .card:focus-visible{outline:2px solid #314737;outline-offset:3px}
        .cardTop{margin-bottom:13px;color:#465942}
        .cardTop span:last-child{text-transform:uppercase;text-align:right}
        .cardName{overflow-wrap:anywhere;font-family:Georgia,serif;font-size:clamp(23px,3vw,32px);line-height:1.12;letter-spacing:-.025em}
        .detail{display:block;color:#4f594b;font-size:14px;margin:6px 0 15px}
        .shop{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:auto;padding-top:9px;border-top:1px solid #d5d9c9;color:#344a34;font-size:13px;font-weight:650}
        .shop span{font-size:19px;line-height:1}
        .end{margin:24px 0 0;padding:16px 2px 0;border-top:1px solid #c7cebd;color:#4f594b;background:transparent;text-align:left}
        @media(max-width:600px){.hero{border-radius:20px;margin-bottom:16px}.wishes{grid-template-columns:1fr;gap:9px}.card{padding:16px;min-height:144px}.mast,.end,.cardTop{letter-spacing:.08em;font-size:10px}}
        @media(prefers-reduced-motion:reduce){.card{transition:none}}
      `}</style>
    </>
  );
}
