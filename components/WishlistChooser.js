import Head from 'next/head';
import WishlistLeraArtwork from './WishlistLeraArtwork';
import s from '../styles/WishlistChooser.module.css';
import leraControls from '../styles/LeraWishlistControls.module.css';

export default function WishlistChooser({ wallpaper }) {
  return (
    <>
      <Head>
        <title>Вишлисты Дани и Леры · Martib</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="theme-color" content="#f5ecdf" />
        <link key="site-favicon" rel="icon" href="/wishlist-favicon.svg" type="image/svg+xml" />
      </Head>
      <main className={s.chooser} lang="ru" aria-labelledby="wishlist-chooser-title">
        <h1 className={s.label} id="wishlist-chooser-title">Чей вишлист открыть?</h1>
        <a className={s.danya} href="/wishlist?for=danya" aria-label="Открыть вишлист Дани" style={{ '--leopard': wallpaper }}>
          <div className={s.window}>
            <div className={s.titlebar} aria-hidden="true"><span>♥ MARTIB.APP</span><span className={s.winButtons}><i>_</i><i>□</i><i>×</i></span></div>
            <div className={s.screen}>
              <span className={s.sparkLeft} aria-hidden="true">✦</span>
              <span className={s.sparkRight} aria-hidden="true">✧</span>
              <span className={s.micro} aria-hidden="true">ЛИЧНАЯ ПОДБОРКА · 01</span>
              <h2>Даня</h2>
              <span className={s.y2kButton}>Открыть вишлист <span aria-hidden="true">→</span></span>
            </div>
            <div className={s.windowFoot} aria-hidden="true"><span>✦</span><span>♥</span><span>★</span></div>
          </div>
        </a>
        <a className={[s.lera, leraControls.chooserPointer].filter(Boolean).join(' ')} href="/wishlist?for=lera" aria-label="Открыть вишлист Леры">
          <div className={s.paper}>
            <span className={s.edition} aria-hidden="true"><span>ЛИЧНАЯ ПОДБОРКА</span><span>02</span></span>
            <div className={s.art}><WishlistLeraArtwork /></div>
            <h2>Лера</h2>
            <span className={s.editorialButton}>Открыть вишлист <span aria-hidden="true">↗</span></span>
          </div>
        </a>
      </main>
    </>
  );
}
