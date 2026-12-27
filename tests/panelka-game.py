from pathlib import Path
from playwright.sync_api import sync_playwright
import sys, traceback, shutil, math, json, os
from PIL import Image, ImageChops, ImageStat
from io import BytesIO
url=sys.argv[1]
folder=Path(sys.argv[2])
folder.mkdir(exist_ok=True)
cases={'desktop':(1440,900),'iphone13':(390,844),'se':(320,568),'max':(430,932),'laptop':(1024,650)}
def check(p,name,w,h):
 mobile=name not in ('desktop','laptop')
 p.set_default_timeout(15000)
 errors=[]; warnings=[]
 p.on('console',lambda msg: (errors.append(msg.text) if msg.type=='error' else warnings.append(msg.text) if msg.type=='warning' else None))
 p.on('pageerror',lambda err:errors.append(str(err)))
 p.on('response',lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
 p.on('requestfailed',lambda r:errors.append((r.url,r.failure)))
 def click(sel):
  l=p.locator(sel)
  if mobile:l.tap()
  else:l.click()
 def shot(state):
  p.evaluate("() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))")
  p.wait_for_timeout(650)
  p.screenshot(path=folder/f'{name}-{state}.png',scale='css',timeout=15000)
 def layout():
  info=p.evaluate("""() => {
   let visible=Array.from(document.querySelectorAll('button,input,select,[role=button]')).filter(e=>e.getClientRects().length);
   let label=e=>e.id||e.getAttribute('aria-label')||e.innerText
   let clipped=visible.filter(e=>{let b=e.getBoundingClientRect();return b.x< -1||b.y< -1||b.right>innerWidth+1||b.bottom>innerHeight+1}).map(label);
   let small=visible.filter(e=>{let b=e.getBoundingClientRect();return b.height<24||b.width<24}).map(label)
   let unnamed=visible.filter(e=>!(e.labels?.length||e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')||e.innerText.trim()||e.title)).map(label)
   return {size:[innerWidth,innerHeight],overflow:document.documentElement.scrollWidth-innerWidth,clipped,small,unnamed}
  }""")
  print(info)
  assert info['overflow']<=1 and not info['unnamed']
 def tab(name):click('[data-tab='+name+']')
 def state():return p.locator('input,select').evaluate_all("els=>Object.fromEntries(els.map(e=>[e.id,e.type==='checkbox'?e.checked:e.value]))")
 def region():
  p.wait_for_timeout(400)
  b=p.locator('#viewport').bounding_box()
  return Image.open(BytesIO(p.screenshot(clip=b,scale='css'))).convert('RGB')
 def changed(before):
  after=region()
  delta=sum(ImageStat.Stat(ImageChops.difference(before,after)).mean)/3
  print('image diff',delta)
  assert delta>0.4
 try:
  r=p.goto(url,wait_until='load',timeout=60000)
  print(name,p.url,p.title(),r.status)
  assert r.status==200 and p.title() and '/panelka-game' in p.url
  p.wait_for_timeout(800)
  shot('entry')
  print(p.locator('body').inner_text()[:500])
  assert not p.locator('nextjs-portal [data-nextjs-dialog-overlay],vite-error-overlay').count()
  assert p.locator('body').inner_text().strip()
  initial=state()
  print(initial)
  layout()
  if "inspect" in sys.argv:
   if mobile:
    p.set_viewport_size(dict(width=h,height=w))
    shot("landscape")
   return
  before=region()
  floors=p.locator('#floors')
  box=floors.bounding_box()
  x,y=box['x']+box['width']*.85,box['y']+box['height']/2
  if mobile:p.touchscreen.tap(x,y)
  else:p.mouse.click(x,y)
  assert floors.input_value()!=initial['floors']
  changed(before)
  if mobile:
   val=floors.input_value()
   p.set_viewport_size(dict(width=h,height=w))
   shot('landscape')
   layout()
   assert floors.input_value()==val
   tab('facade');layout()
   p.set_viewport_size(dict(width=w,height=h))
  tab('facade');layout()
  click('[data-finish]:last-child')
  tab('yard');layout()
  click('#night')
  shot('night')
  tab('house')
  if not mobile:
   floors.press('Home');assert floors.input_value()==floors.get_attribute('min')
   floors.press('End');assert floors.input_value()==floors.get_attribute('max')
   floors.press('ArrowLeft');assert floors.input_value()=='24'
  # EXTRA
  click('#save')
  saved=state()
  click('#random')
  new=state()
  assert new!=saved
  click('#compare')
  assert state()==saved and floors.is_disabled()
  click('#compare')
  assert state()==new and floors.is_enabled()
  click('#reset');click('#reset')
  assert state()==initial and p.locator('#compare').is_disabled()
  print('Compare, random, reset OK')
  before=region()
  click('#plus')
  changed(before)
  click('#home')
  if not mobile:
   b=p.locator('#viewport').bounding_box()
   x=b['x']+b['width']/2;y=b['y']+b['height']/2
   p.mouse.move(x,y);p.mouse.down();p.mouse.move(x-100,y+30,steps=6);p.mouse.up()
   changed(before)
   p.locator('#city').press('ArrowRight')
   click('#home')
  def setrange(sel,value):
   f=p.locator(sel)
   if not mobile:f.fill(str(value))
   elif int(f.input_value())!=value:
    bb=f.bounding_box()
    lo=int(f.get_attribute('min'));hi=int(f.get_attribute('max'))
    for i in [12,8,15,0]:
     x=bb['x']+i+(bb['width']-2*i)*(value-lo)/(hi-lo)
     p.touchscreen.tap(x,bb['y']+bb['height']/2)
     if int(f.input_value())==value:break
   assert int(f.input_value())==value,(sel,f.input_value(),value)
  click('#mission')
  click('#check')
  assert '1/3' in p.locator('#brief').inner_text() and p.locator('#status').inner_text()
  setrange('#floors',5)
  tab('facade')
  click('#shop')
  click('#check')
  assert '2/3' in p.locator('#brief').inner_text()
  tab('house')
  setrange('#floors',9)
  tab('yard')
  click('#night')
  click('#rain')
  if not mobile:
   setrange('#lights',64)
   click('#check')
   assert '2/3' in p.locator('#brief').inner_text()
  setrange('#lights',65)
  shot('rain')
  click('#check')
  assert '3/3' in p.locator('#brief').inner_text()
  tab('house')
  setrange('#floors',12)
  setrange('#entrances',4)
  tab('facade')
  click('#worn')
  setrange('#open',4)
  if not mobile:
   tab('house')
   setrange('#height',305)
   click('#check')
   assert '300' in p.locator('#status').inner_text()
   setrange('#height',300)
  shot('mission')
  click('#check')
  assert not p.locator('#challenge').is_visible() and 'три' in p.locator('#status').inner_text()
  print('missions OK')
  tab('house')
  setrange('#entrances',1)
  assert state()['open']=='1'
  setrange('#height',400)
  shot('tall')
  click('#reset')
  assert state()==initial
  p.reload()
  p.wait_for_timeout(450)
  assert p.locator('#floors').is_visible()
  assert not p.locator('html.flat').count()
  p.goto(url+'?profile',timeout=60000)
  p.wait_for_selector('#city[data-profile]')
  def profile():
   return json.loads(p.locator('#city').get_attribute('data-profile'))
  p.wait_for_timeout(2250)
  first=profile()
  p.wait_for_timeout(160)
  second=profile()
  print("day",first)
  assert first['neighbours']>70 and first['season']==1
  tab('yard')
  click('#save')
  p.select_option('#season','0')
  p.wait_for_function("JSON.parse(document.querySelector('#city').dataset.profile).season===0")
  shot('summer')
  click('#compare')
  assert p.locator('#season').is_disabled() and state()['season']=='1'
  click('#compare')
  assert state()['season']=='0'
  click('#reset')
  p.wait_for_function("JSON.parse(document.querySelector('#city').dataset.profile).season===1")
  dx=second['x']-first['x']
  assert dx and abs(math.remainder(second['angle']-first['angle']+dx/.32,math.tau))<1e-4
  if mobile:
   p.evaluate("""() => {
    const city=document.querySelector('#city')
    function point(type,id,x){city.dispatchEvent(new PointerEvent('pointer'+type,{pointerType:'touch',pointerId:id,clientX:x,clientY:180}))}
    point('down',1,90);point('move',1,170);point('cancel',1,170)
    point('down',2,100);point('down',3,200);point('move',3,260)
    point('up',2,100);point('up',3,260)
   }""")
   p.wait_for_timeout(300)
   assert profile()['yaw']!=first['yaw'] and profile()['distance']<first['distance']
   click('#home')
  else:
   crops=[]
   click('#minus')
   p.wait_for_timeout(300)
   first=profile()
   for cm in [250,400]:
    setrange('#height',cm)
    shot(str(cm))
    crops.append(region())
    assert profile()['height']==7*cm/100 and profile()['distance']==first['distance']
   combined=Image.new('RGB',(2*crops[0].width,crops[0].height))
   for i,im in enumerate(crops):combined.paste(im,(i*im.width,0))
   combined.save(folder/'height.png')
   for i in range(10):
    p.select_option('#type',str(i))
    shot('series-'+str(i))
   setrange('#floors',25)
   setrange('#entrances',10)
   click('#home')
   shot('max')
   assert profile()['height']==100
   click('#reset')
  tab('yard')
  click('#night')
  click('#rain')
  p.wait_for_timeout(2700)
  print('wet',profile())
  shot('wet')
  p.select_option('#quality','2')
  p.wait_for_function("JSON.parse(document.querySelector('#city').dataset.profile).quality===2")
  click('#reset')
  assert state()['quality']=='2'
  p.add_init_script("""const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(name,...args){return name==='webgl2'?null:original.call(this,name,...args)}""")
  p.goto(url,timeout=60000)
  p.wait_for_selector('html.flat',state='attached')
  assert p.locator('#type option').count()==3
  click('#plus')
  shot('fallback')
  assert not errors,errors
 finally:
  print('errors',errors,'warnings',warnings[:4])
  p.screenshot(path=folder/f'{name}-last.png',scale='css',timeout=15000)
with sync_playwright() as pw:
 failures=[]
 for name,(w,h) in cases.items():
  if len(sys.argv)>3 and name not in sys.argv[3:]: continue
  mobile=name not in ('desktop','laptop')
  b=pw.webkit.launch() if mobile else pw.chromium.launch(channel=os.getenv("PANELKA_BROWSER"),executable_path=shutil.which("chromium"))
  opts=dict(pw.devices['iPhone 13']) if mobile else {}
  opts.update(viewport=dict(width=w,height=h),screen=dict(width=w,height=h),reduced_motion='reduce')
  p=b.new_page(**opts)
  try:
   check(p,name,w,h)
   print('PASS',name)
  except Exception:
   failures.append(name)
   traceback.print_exc()
  finally:b.close()
 print('failed:',failures)
 sys.exit(bool(failures))
