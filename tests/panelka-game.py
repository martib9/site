from pathlib import Path
from playwright.sync_api import sync_playwright
import sys, traceback, shutil
from PIL import Image, ImageChops, ImageStat
from io import BytesIO
url=sys.argv[1]
folder=Path(sys.argv[2])
folder.mkdir(exist_ok=True)
cases={'desktop':(1440,900),'iphone13':(390,844),'se':(320,568),'max':(430,932),'laptop':(1024,650)}
def check(p,name,w,h):
 mobile=name not in ('desktop','laptop')
 p.set_default_timeout(4500)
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
  shot('mission')
  click('#check')
  assert not p.locator('#challenge').is_visible() and 'три' in p.locator('#status').inner_text()
  print('missions OK')
  tab('house')
  setrange('#entrances',1)
  assert state()['open']=='1'
  setrange('#gap',200)
  shot('gap')
  click('#reset')
  assert state()==initial
  p.reload()
  p.wait_for_timeout(450)
  assert p.locator('#floors').is_visible()
  assert not errors,errors
 finally:
  print('errors',errors,'warnings',warnings[:4])
  p.screenshot(path=folder/f'{name}-last.png',scale='css',timeout=15000)
with sync_playwright() as pw:
 failures=[]
 for name,(w,h) in cases.items():
  if len(sys.argv)>3 and name not in sys.argv[3:]: continue
  mobile=name not in ('desktop','laptop')
  b=pw.webkit.launch() if mobile else pw.chromium.launch(executable_path=shutil.which("chromium"))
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
