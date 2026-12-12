// Run against the local Next build using preview fixtures only.
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';

const origin='http://127.0.0.1:3917';
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3917'],{
  stdio:'inherit',env:{...process.env,VERCEL_ENV:'preview'}
});
let browser;
try {
  browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
  const page=await browser.newPage();
  await page.setRequestInterception(true);
  page.on('request',req=>req.url().startsWith(origin+'/') && !req.url().includes('/api/') ? req.continue() : req.abort());
  await page.emulateMediaFeatures([{name:'prefers-color-scheme',value:'dark'},{name:'prefers-reduced-motion',value:'reduce'}]);
  page.setDefaultTimeout(45000);
  const tap=async selector=>{
    await page.$eval(selector,el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    await page.tap(selector);
  };
  const resize=async width=>{
    await page.setViewport({width,height:width===320?568:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
    await page.waitForFunction(w=>document.documentElement.clientWidth===w,{},width);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  };
  const check=async stage=>{
    for(const width of [320,390,430]){
    await resize(width);
    const over=await page.evaluate(()=>[...document.querySelectorAll('.recipes-main,.recipes-header,.rb-planner,.week-actions > .recipes-actions,.recipe-tabs')].filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.scrollWidth,el.clientWidth]));
    if(over.length) console.log('Overflow',await page.evaluate(()=>JSON.stringify([...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+2).slice(0,8).map(e=>[e.tagName,e.className?.toString()?.slice(0,50),e.clientWidth]))));
    assert.deepEqual(over,[],stage+' '+JSON.stringify(over));
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'light');
    console.log('Passed',stage,width);
    }
  };
    await page.setViewport({width:320,height:568,isMobile:true,hasTouch:true,deviceScaleFactor:2});
    await page.goto(origin+'/recipes-preview',{waitUntil:'domcontentloaded'});
    await page.waitForSelector('html[data-recipe-theme="light"] .week-actions button.primary');
    await check('week ');
    await resize(320);
    await tap('.week-actions button.primary');
    await page.waitForSelector('.rb-planner textarea');
    await resize(390);
    await page.type('.rb-planner textarea','eggs');
    await check('inputs ');
    await tap('.rb-planner button.primary');
    await page.waitForSelector('.rb-plan-pick');
    await check('review ');
    assert.equal(await page.$eval('.rb-plan-pick select',el=>el.value),'sample-3');
    await resize(390);
    await tap('.rb-plan-pick button');
    await page.waitForFunction(()=>document.querySelectorAll('.rb-plan-pick').length===2);
    await resize(320);
    await tap('.rb-planner button.primary');
    await page.waitForFunction(()=>document.querySelectorAll('.recipe-row').length===5);
    await check('saved ');
    console.log('Recipe Box phone flow passed');
} finally {
  if(browser) await browser.close();
  server.kill();
}
