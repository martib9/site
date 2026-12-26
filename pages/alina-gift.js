import Head from 'next/head';
import { useEffect, useRef, useState } from 'react';

const cities = ['PARIS', 'ROME', 'VIENNA', 'ATHENS', 'LONDON', 'NAPLES', 'BUDAPEST', 'ANYWHERE'];

export default function AlinaGift() {
 const [stage,setStage]=useState('ready');
 const [city,setCity]=useState('--------');
 const timer=useRef(null);
 const reveal=useRef(null);
 useEffect(()=>()=>{clearTimeout(timer.current)},[]);
 useEffect(()=>{if(stage==='gift') reveal.current?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'});},[stage]);
 function start(){
  if(stage!=='ready') return;
  setStage('boarding');
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){setCity('ANYWHERE');setStage('gift');return;}
  let i=0;
  function flip(){
   setCity(cities[i++]);
   if(i<cities.length) timer.current=setTimeout(flip,205+i*23);
   else timer.current=setTimeout(()=>setStage('gift'),680);
  }
  flip();
 }
 function reset(){clearTimeout(timer.current);setCity('--------');setStage('ready');}
 return <>
 <Head><title>Alina · Departures 2027</title><meta name="robots" content="noindex,nofollow,noarchive"/><meta name="theme-color" content="#111522"/><meta name="description" content="A little surprise for the new year."/><link key="site-favicon" rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23111522'/%3E%3Cpath d='M9 35L55 16 41 52 27 38Z' fill='%23f8bd59'/%3E%3C/svg%3E"/></Head>
 <main className="gift-page">
  <div className="shell">
    <header className="top"><div className="airport"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M22 2 9.5 14.5M22 2l-7 20-5.5-7.5L2 9l20-7Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"/></svg> DEPARTURES</div><span className="year">WINTER · 2026/27</span></header>
    <div className="heading"><span className="sub">A NEW YEAR'S DEPARTURE</span><h1>Alina,<br/>ready for takeoff?</h1></div>
    <section className="board" aria-label="Gift departure board">
     <div className="row"><span>PASSENGER</span><span className="flight">L × D 2027</span></div>
     <div className="flaps" aria-label="ALINA">{'ALINA   '.split('').map((char,i)=><span className="tile" key={i}><span key={char} className="letter" style={{animationDelay:i*12+'ms'}}>{char===' '?'\u00a0':char}</span></span>)}</div>
     <div className="row destination-label"><span>DESTINATION</span><span>GATE 27</span></div>
     <div className="flaps" aria-label={city}>{city.padEnd(8,' ').slice(0,8).split('').map((char,i)=><span className="tile" key={i}><span key={char} className="letter" style={{animationDelay:i*12+'ms'}}>{char===' '?'\u00a0':char}</span></span>)}</div>
     <div className="status"><span>STATUS</span><strong aria-live="polite"><i/> {stage==='ready'?'AWAITING CHECK IN':stage==='boarding'?'CHECKING IN…':'CLEARED FOR TAKEOFF'}</strong></div>
    </section>
    {stage!=='gift'&&<div className="action"><button className="check-in" disabled={stage==='boarding'} onClick={start}>{stage==='ready'?'CHECK IN':'PREPARING YOUR DEPARTURE…'} <span aria-hidden="true">✈</span></button><p>Тебя ждёт небольшой сюрприз.</p></div>}
    {stage==='gift'&&<section className="ticket" ref={reveal} aria-live="polite">
      <div className="ticket-header"><span>ONE MORE ADVENTURE</span><span>2027</span></div>
      <div className="ticket-main"><div><p>WIZZ AIR · GIFT VOUCHER</p><div className="amount">€50</div><p>VALID UNTIL 21 DEC 2027</p></div><div className="stamp" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" stroke="currentColor" fill="none" strokeWidth="1.2" strokeDasharray="2 3"/><circle cx="50" cy="50" r="37" stroke="currentColor" fill="none"/><path d="M76 25 41 60M76 25 55 76 41 60 25 45Z" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/></svg></div></div>
      <div className="perforation"/>
      <div className="message"><h2>Счастливого путешествия<br/>в Новый год!</h2><p>С любовью,<br/><strong>Лера и Даня / L × D</strong></p><span className="fine">Подарочный сертификат передаётся отдельно.</span></div>
    </section>}
    <footer><span>EST. 2026  /  L × D</span>{stage==='gift'&&<button className="reset" onClick={reset}>REPLAY</button>}</footer>
  </div>
 </main>
 <style jsx>{`
 .gift-page{position:relative;min-height:100vh;min-height:100dvh;background:radial-gradient(ellipse at 48% -15%,#35435c 0%,#171d2d 40%,#111522 78%);color:#f3eee1;font-family:Arial,Helvetica,sans-serif;overflow:hidden;padding:38px 20px max(24px,env(safe-area-inset-bottom));display:flex;justify-content:center;align-items:center;text-align:left;box-sizing:border-box}
 .shell{width:100%;max-width:640px;position:relative}
 .top{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid #ffffff24;padding-bottom:16px;letter-spacing:1.9px;font-size:12px;font-weight:700}
 .airport{display:flex;align-items:center;gap:8px;color:#ffd583}
 .airport svg{width:22px;height:22px}
 .year{color:#b4bac8;font-size:11px;letter-spacing:1.25px}
 .heading{margin:38px 0 22px}
 .sub{font-size:11px;font-weight:700;color:#e3b764;letter-spacing:2.1px}
 h1{font-family:Georgia,'Times New Roman',serif;color:#f8f3e7;font-size:clamp(38px,7vw,61px);letter-spacing:-.055em;font-weight:400;line-height:.98;margin:14px 0 0}
 .board{background:#0d1018;border:1px solid #464a54;border-radius:12px;padding:20px;box-shadow:0 12px 35px #0005,inset 0 1px 0 #ffffff17}
 .row{display:flex;align-items:center;justify-content:space-between;gap:12px;font:700 11px/1.3 monospace;letter-spacing:1.7px;color:#aab1bf;margin-bottom:9px}
 .flight{color:#e4bb74}
 .destination-label{margin-top:20px}
 .flaps{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px}
 .tile{position:relative;display:grid;place-items:center;aspect-ratio:.86;background:linear-gradient(to bottom,#272d3b 0%,#202633 49%,#10141e 50%,#2b3240 51%,#242a37 100%);border-radius:4px;box-shadow:0 2px 3px #0008,inset 0 0 0 1px #ffffff12;overflow:hidden}
 .tile:after{content:'';position:absolute;left:0;right:0;top:50%;height:1px;background:#0b0e15;box-shadow:0 1px 0 #ffffff18;pointer-events:none}
 .letter{font-family:'Courier New',monospace;font-size:clamp(19px,6.1vw,51px);font-weight:700;color:#f8d68e;letter-spacing:-.1em;margin-right:.1em;animation:flip .21s both;line-height:1;text-shadow:0 2px 3px #0008}
 @keyframes flip{0%{transform:rotateX(-80deg);opacity:.2}100%{transform:rotateX(0);opacity:1}}
 .status{margin-top:22px;display:flex;align-items:center;justify-content:space-between;gap:8px;font:700 10px/1.3 monospace;letter-spacing:1.4px;color:#aab1bf}
 .status strong{color:#e3b764;text-align:right;font-size:11px;letter-spacing:.7px}
 .status i{width:7px;height:7px;border-radius:50%;display:inline-block;background:currentColor;margin-right:4px;box-shadow:0 0 8px currentColor;vertical-align:1px}
 .action{margin:20px 0 0}
 .check-in{background:#f9cf81;color:#171b28;border:0;border-radius:6px;min-height:58px;width:100%;display:flex;align-items:center;justify-content:space-between;padding:0 22px;font:800 14px/1.2 Arial,sans-serif;letter-spacing:1.7px;cursor:pointer;box-shadow:0 5px 22px #efb65720}
 .check-in:active{transform:scale(.99)}.check-in:disabled{opacity:.55;cursor:wait}.check-in:focus-visible,.reset:focus-visible{outline:2px solid #fff;outline-offset:4px}.check-in span{font-size:23px}
 .action p{font-size:13px;color:#b4bac8;text-align:center;margin:15px 0}
 .ticket{margin-top:24px;background:#f8f1df;color:#1b2233;border-radius:9px;overflow:hidden;animation:arrive .65s ease both;box-shadow:0 20px 40px #0004}
 @keyframes arrive{from{transform:translateY(12px);opacity:0}to{transform:translateY(0);opacity:1}}
 .ticket-header{background:#c21676;color:white;padding:13px 20px;display:flex;justify-content:space-between;font-size:11px;font-weight:800;letter-spacing:1.3px}
 .ticket-main{display:flex;align-items:center;justify-content:space-between;padding:24px 23px 20px}
 .ticket-main p{margin:0;color:#6b5264;font-size:11px;letter-spacing:1.3px;font-weight:800}
 .amount{font-family:Georgia,serif;font-size:74px;color:#c21676;line-height:1.12;letter-spacing:-.07em}
 .stamp{color:#c21676;opacity:.7;width:91px;transform:rotate(-13deg);flex:none}
 .perforation{margin:0 16px;border-top:2px dashed #cbbfae}
 .message{padding:24px 23px 26px}.message h2{color:#202638;font-family:Georgia,serif;font-size:clamp(23px,5vw,36px);line-height:1.15;letter-spacing:-.03em;font-weight:400;margin:0 0 16px}.message p{font-size:14px;line-height:1.5;color:#6b5264;margin:0 0 15px}.fine{font-size:11px;color:#766a66}
 footer{display:flex;justify-content:space-between;align-items:center;color:#8e95a3;font-size:10px;font-weight:700;letter-spacing:1.4px;margin-top:27px}
 .reset{border:0;background:transparent;color:#f9cf81;font:700 11px/1 Arial,sans-serif;cursor:pointer;padding:9px;letter-spacing:1.3px}
 @media(max-width:480px){.gift-page{padding:23px 15px max(20px,env(safe-area-inset-bottom));align-items:flex-start}.heading{margin:30px 0 20px}.board{padding:14px}.flaps{gap:3px}.tile{border-radius:3px}.destination-label{margin-top:16px}.status{margin-top:17px}.year{font-size:10px}.ticket-main{padding:20px}.stamp{width:77px}.message{padding:20px}}
 @media(prefers-reduced-motion:reduce){.letter,.ticket{animation:none}.check-in:active{transform:none}}
 `}</style>
 </>;
}
