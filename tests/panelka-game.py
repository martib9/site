"""Browser checks for the public Panelka builder. See docs/panelka-game.md."""

import json
import math
import os
import shutil
import sys
import traceback
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright


URL = sys.argv[1]
OUT = Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
CASES = {
    'desktop': (1440, 900),
    'iphone13': (390, 844),
    'se': (320, 568),
    'max': (430, 932),
    'laptop': (1024, 650),
}


def check(page, name, width, height):
    mobile = name not in ('desktop', 'laptop')
    page.set_default_timeout(15000)
    errors, warnings = [], []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error'
            else warnings.append(m.text) if m.type == 'warning' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    page.on('requestfailed', lambda r: errors.append((r.url, r.failure)))
    city = page.locator('#city')

    def click(selector):
        item = page.locator(selector)
        item.tap() if mobile else item.click()

    def tab(key):
        click(f'[data-tab="{key}"]')

    def step(key):
        page.wait_for_selector(f'body[data-step="{key}"]', state='attached')

    def shot(label):
        page.wait_for_timeout(450)
        page.screenshot(path=OUT / f'{name}-{label}.png', scale='css')

    def layout():
        result = page.evaluate("""() => {
          const controls = [...document.querySelectorAll('button,input,select,[role=button]')]
            .filter(e=>e.getClientRects().length && getComputedStyle(e).visibility==='visible');
          const label = e=>e.id||e.getAttribute('aria-label')||e.innerText;
          const clipped = controls.filter(e=>{
            if (e.closest('#miniatures') && e.getAttribute('aria-pressed') !== 'true') return false;
            const b=e.getBoundingClientRect();
            return b.x < -1 || b.y < -1 || b.right > innerWidth+1 || b.bottom > innerHeight+1;
          }).map(label);
          const small = controls.filter(e=>{
            const b=e.getBoundingClientRect();
            return b.height < 24 || b.width < 24;
          }).map(label);
          const unnamed = controls.filter(e=>!(e.labels?.length || e.getAttribute('aria-label')
            || e.getAttribute('aria-labelledby') || e.innerText.trim() || e.title)).map(label);
          return {size:[innerWidth,innerHeight], step:document.body.dataset.step,
                  overflow:document.documentElement.scrollWidth-innerWidth, clipped, small, unnamed};
        }""")
        print(result)
        assert result['overflow'] <= 1 and not result['unnamed'], result

    def state():
        return page.locator('input,select').evaluate_all("""els=>Object.fromEntries(
            els.filter(e=>e.id && e.id !== 'previewType')
               .map(e=>[e.id,e.type==='checkbox'?e.checked:e.value]))""")

    def region():
        page.wait_for_timeout(250)
        clip = page.locator('#viewport').bounding_box()
        return Image.open(BytesIO(page.screenshot(clip=clip, scale='css'))).convert('RGB')

    def changed(before):
        delta = sum(ImageStat.Stat(ImageChops.difference(before, region())).mean) / 3
        assert delta > 0.4, delta

    def profile():
        return json.loads(city.get_attribute('data-profile'))

    def wait_profile(key, value):
        page.wait_for_function("""([key,value])=>{
            const data = document.querySelector('#city').dataset.profile;
            return data && JSON.parse(data)[key] === value;
        }""", arg=[key, value])

    def touch_drag(pinch=False):
        # Playwright WebKit can tap but cannot make native two-finger gestures.
        # Send pointer events through the same handlers as a touch drag and pinch.
        city.evaluate("""(canvas,pinch)=>{
          function point(type,id,x) {
            canvas.dispatchEvent(new PointerEvent('pointer'+type,{
              pointerType:'touch',pointerId:id,clientX:x,clientY:180,bubbles:true
            }));
          }
          point('down',1,90);point('move',1,170);point('cancel',1,170);
          if(pinch) {
            point('down',2,100);point('down',3,200);point('move',3,260);
            point('up',2,100);point('up',3,260);
          }
        }""", pinch)

    def start(kind='0', capture=False, flat=False):
        step('intro')
        click('#start')
        step('types')
        total = 3 if flat else 14
        assert page.locator('#previewType option').count() == total
        assert page.locator('#miniatures button').count() == total
        if capture:
            layout()
            assert page.locator('#miniatures button').first.bounding_box()['height'] >= 24
            shot('miniature')
            click('#nextType')
            assert page.input_value('#previewType') == '1'
            click('#prevType')
            assert page.input_value('#previewType') == '0'
        page.select_option('#previewType', kind)
        if capture:
            shot('before-rotation')
            assert page.locator(f'[data-model="{kind}"]').get_attribute('aria-pressed') == 'true'
            if mobile:
                touch_drag()
            else:
                preview = page.locator('#viewport').bounding_box()
                x = preview['x'] + preview['width']*.45
                y = preview['y'] + preview['height']*.5
                page.mouse.move(x, y)
                page.mouse.down()
                page.mouse.move(x + 150, y - 25, steps=8)
                page.mouse.up()
            shot('selected')
        click('#chooseType')
        step('districts')
        assert page.locator('[data-district]').count() == 4
        for index, district in enumerate(['СПАЛЬНИК', 'ЦАО', 'МАЖОР', 'заМКАДышь']):
            assert district.casefold() in page.inner_text(f'[data-district="{index}"]').casefold()
        assert page.locator('[data-district]:enabled').count() == (1 if flat else 4)
        if capture:
            layout()
            page.wait_for_function("""()=>[...document.querySelectorAll('[data-district] img')]
                                      .every(img=>img.complete && img.naturalWidth>0)""")
            shot('districts')
        click('[data-district="0"]')
        step('builder')
        page.wait_for_selector('#floors')
        assert page.input_value('#type') == kind
        assert page.locator('#type option').count() == total

    def metadata():
        assert page.title().strip()
        assert page.locator('meta[name=description]').get_attribute('content').strip()
        icon = page.locator('link[rel~=icon]').first.evaluate('el=>el.href')
        assert icon and not icon.startswith('data:,')
        assert page.request.get(icon).ok

    def enter():
        response = page.goto(URL, wait_until='load', timeout=60000)
        print(name, page.url, page.title(), response.status)
        assert response.status == 200 and '/panelka-game' in page.url
        metadata()
        step('intro')
        layout()
        shot('entry')
        assert not page.locator('nextjs-portal [data-nextjs-dialog-overlay],vite-error-overlay').count()
        assert page.locator('body').inner_text().strip()
        assert not page.locator('html.flat,#mission,#challenge,#check').count()
        start('12', capture=True)
        layout()
        shot('builder')
        assert state()['height'] == '350' and state()['floors'] == '5'
        click('#catalog')
        step('types')
        click('#nextType')
        click('#back')
        step('builder')
        assert state()['type'] == '12'
        click('#location')
        step('districts')
        click('[data-district="0"]')
        step('builder')
        assert page.input_value('#type') == '12'
        click('#catalog')
        step('types')
        page.select_option('#previewType', '13')
        click('#chooseType')
        step('districts')
        click('[data-district="0"]')
        step('builder')
        assert page.input_value('#type') == '13'
        assert state()['height'] == '350' and state()['floors'] == '8'
        click('#reset')
        assert state()['type'] == '0'

    def controls():
        initial = state()
        assert initial['floors'] == '7' and initial['entrances'] == '3'
        before = region()
        floors = page.locator('#floors')
        box = floors.bounding_box()
        x, y = box['x'] + box['width'] * .85, box['y'] + box['height'] / 2
        if mobile:
            page.touchscreen.tap(x, y)
        else:
            page.mouse.click(x, y)
        assert floors.input_value() != initial['floors']
        changed(before)
        if mobile:
            val = floors.input_value()
            page.set_viewport_size(dict(width=height, height=width))
            shot('landscape')
            layout()
            assert floors.input_value() == val
            tab('facade')
            layout()
            page.set_viewport_size(dict(width=width, height=height))
        else:
            floors.press('Home')
            assert floors.input_value() == '2'
            floors.press('End')
            assert floors.input_value() == '25'
            floors.press('ArrowLeft')
            assert floors.input_value() == '24'
        tab('facade')
        layout()
        click('[data-finish]:last-child')
        click('#shop')
        click('#worn')
        page.fill('#open', '3')
        tab('house')
        page.fill('#entrances', '1')
        assert state()['open'] == '1'
        page.fill('#entrances', '4')
        assert state()['open'] == '1'
        page.fill('#height', '400')
        tab('yard')
        layout()
        click('#night')
        click('#rain')
        page.fill('#lights', '65')
        shot('night')
        click('#save')
        saved = state()
        click('#random')
        new = state()
        assert new != saved
        click('#compare')
        assert state() == saved and floors.is_disabled()
        click('#compare')
        assert state() == new and floors.is_enabled()
        click('#reset')
        click('#reset')
        assert state() == initial and page.locator('#compare').is_disabled()
        before = region()
        click('#plus')
        changed(before)
        click('#home')
        print('Builder controls, comparison and reset passed')

    def camera():
        first = profile()
        if mobile:
            touch_drag(pinch=True)
            page.wait_for_timeout(350)
            assert profile()['distance'] < first['distance']
        else:
            b = page.locator('#viewport').bounding_box()
            x, y = b['x'] + b['width']/2, b['y'] + b['height']/2
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x-100, y+30, steps=6)
            page.mouse.up()
            page.wait_for_timeout(250)
        assert profile()['yaw'] != first['yaw']
        shot('orbit')
        click('#home')
        wait_profile('distance', first['distance'])
        for _ in range(8):
            city.press('-')
        shot('limit')
        limit = profile()['distance']
        click('#minus')
        page.wait_for_timeout(200)
        assert first['distance'] < limit == profile()['distance'], (first, limit)
        assert math.isclose(limit, profile()['zoomOutLimit'])
        click('#home')
        wait_profile('distance', first['distance'])

    def orbit(label, zoom_key='-'):
        # Exercise the actual canvas handlers. Wait for a rendered pose after
        # each rotation, including on economy mode's slower animation loop.
        samples = city.evaluate("""async (canvas, zoomKey)=>{
          const read = ()=>JSON.parse(canvas.dataset.profile);
          const input = key=>canvas.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
          const step = ()=>new Promise(resolve=>requestAnimationFrame(resolve));
          const poses = [];
          for (let i=0;i<20;i++) input(zoomKey);
          input('ArrowUp');
          const start = performance.now();
          let travel=0;
          while(travel < Math.PI*2){
            const last=read().yaw;
            input('ArrowRight');
            while(read().yaw===last){
              if(performance.now()-start>20000) throw Error('Orbit stopped before 360 degrees');
              await step();
            }
            const {yaw,clearance,cameraDistance,neighbours}=read();
            travel += Math.abs(Math.atan2(Math.sin(yaw-last),Math.cos(yaw-last)));
            poses.push({yaw,clearance,cameraDistance,neighbours});
          }
          input('Home');
          return poses;
        }""", zoom_key)
        gaps = [p['clearance'] for p in samples]
        distances = [p['cameraDistance'] for p in samples]
        print('orbit', label, len(samples), 'poses, minimum clearance', min(gaps),
              'camera distance', min(distances), max(distances))
        assert all(math.isfinite(n) and n >= 1 for n in gaps + distances), samples
        assert max(distances) - min(distances) > 1, samples
        assert len({p['neighbours'] for p in samples}) == 1, samples
        page.wait_for_timeout(200)

    def districts():
        # Visit all four scenes at a fixed camera and house configuration.
        before = region()
        click('#save')
        expected = [{'ambulance'}, {'police', 'delivery'}, {'response'}, {'bus', 'plough'}]
        maps = set()
        for index in (1, 2, 3, 0):
            click('#location')
            step('districts')
            click(f'[data-district="{index}"]')
            step('builder')
            wait_profile('district', index)
            wait_profile('season', [0, 1, 0, 2][index])
            sample = profile()
            assert sample['detailed'] >= 8
            assert sample['streets'] > 0 and sample['footprints'] > 0
            maps.add((sample['streets'], sample['footprints']))
            vehicles = sample['traffic']
            assert {item['kind'] for item in vehicles} == expected[index], vehicles
            for item in vehicles:
                assert all(math.isfinite(item[k]) for k in ('x', 'z', 'speed')), item
                assert abs(item['x']) <= 270 and item['speed'] >= -1e-6, item
            print('district', index, sample['streets'], 'streets', sample['footprints'],
                  'footprints', sorted(expected[index]))
            if index == 2:
                assert state()['night']
                assert not mobile or not profile()['reflection']
            if index == 3:
                assert state()['rain']
            assert state()['type'] == '0' and state()['floors'] == '7'
            shot(f'district-{index}')
            changed(before)
            orbit(f'district-{index}')
            if index == 1:
                click('#compare')
                wait_profile('district', 0)
                click('#compare')
                wait_profile('district', 1)
            before = region()
        assert len(maps) == 4, maps
        click('#reset')
        wait_profile('season', 1)

    def seasons():
        tab('yard')
        click('#save')
        initial = state()['season']
        page.select_option('#season', '0')
        wait_profile('season', 0)
        assert page.inner_text('#weatherLabel') == 'Дождь'
        shot('summer')
        summer = region()
        assert profile()['wind'] and not profile()['snow']
        page.select_option('#season', '2')
        wait_profile('season', 2)
        assert state()['rain']
        assert page.inner_text('#weatherLabel') == 'Снег'
        shot('snow')
        changed(summer)
        print('winter', profile())
        assert profile()['snow']
        click('#compare')
        assert page.locator('#season').is_disabled() and state()['season'] == initial
        click('#compare')
        assert state()['season'] == '2' and state()['rain']
        click('#reset')
        wait_profile('season', int(initial))

    def time_and_effects():
        # Under reduced-motion emulation, flashing must start reduced on
        # both browser engines. Sound only starts after a trusted gesture.
        tab('effects')
        layout()
        assert not state()['sirens'] and state()['reducedFlash']
        assert not profile()['sirens'] and profile()['reducedFlash']
        click('#save')
        click('#reducedFlash')
        wait_profile('reducedFlash', False)
        click('#sirens')
        wait_profile('sirens', True)
        click('#compare')
        assert state()['sirens'] and not state()['reducedFlash']
        assert page.locator('#sirens').is_enabled()
        click('#sirens')
        wait_profile('sirens', False)
        click('#reducedFlash')
        wait_profile('reducedFlash', True)
        click('#compare')
        assert not state()['sirens'] and state()['reducedFlash']
        shot('effects')
        tab('yard')
        assert page.locator('#season option').count() == 4
        page.select_option('#season', '3')
        wait_profile('season', 3)
        assert page.inner_text('#weatherLabel') == 'Дождь'
        assert not profile()['snow']
        page.fill('#minutes', '720')
        wait_profile('minutes', 720)
        assert not state()['night'] and profile()['nightFactor'] < .05
        assert page.inner_text('output[for=minutes]') == '12:00'
        shot('spring')
        daytime = region()
        page.fill('#minutes', '1437')
        wait_profile('minutes', 1437)
        assert state()['night'] and profile()['nightFactor'] > .95
        assert page.inner_text('output[for=minutes]') == '23:57'
        changed(daytime)
        # Start shortly before midnight to exercise both the calendar and
        # the automatic rain event without waiting for a full virtual day.
        click('#autoWeather')
        wait_profile('running', True)
        assert page.get_attribute('#autoWeather', 'aria-pressed') == 'true'
        wait_profile('season', 0)
        assert profile()['minutes'] < 120 and state()['rain']
        click('#running')
        wait_profile('running', False)
        paused = profile()['minutes']
        page.wait_for_timeout(480)
        assert profile()['minutes'] == paused
        page.wait_for_function("""()=>JSON.parse(document.querySelector('#city').dataset.profile).wetness>.1""")
        shot('auto-rain')
        click('#running')
        wait_profile('running', True)
        page.fill('#minutes', '900')
        wait_profile('running', False)
        wait_profile('minutes', 900)
        assert page.get_attribute('#autoWeather', 'aria-pressed') == 'false'
        assert not state()['night']
        print('Spring, midnight rollover, auto rain, play/pause and viewer preferences passed')
        click('#reset')
        wait_profile('season', 1)

    def dimensions():
        crops = []
        click('#minus')
        page.wait_for_timeout(300)
        distance = profile()['distance']
        for cm in [250, 400]:
            page.fill('#height', str(cm))
            wait_profile('height', 7 * cm / 100)
            shot(str(cm))
            crops.append(region())
            assert profile()['distance'] == distance
        both = Image.new('RGB', (2 * crops[0].width, crops[0].height))
        for i, im in enumerate(crops):
            both.paste(im, (i * im.width, 0))
        both.save(OUT / f'{name}-height.png')
        for i in range(14):
            page.select_option('#type', str(i))
            shot(f'series-{i}')
            assert state()['type'] == str(i)
        page.fill('#floors', '25')
        page.fill('#entrances', '10')
        click('#home')
        shot('max')
        assert profile()['height'] == 100
        orbit('large')
        click('#reset')

    def highway():
        samples=page.evaluate("""async()=>{
          const T=await import(new URL('three.js',document.baseURI)),{ringTraffic}=await import(new URL('vehicles.js',document.baseURI))
          const result=[]
          for(const eco of [true,false]){
            const group=new T.Group(), tick=ringTraffic(group,true,eco)
            const lamps=group.getObjectByName('ringLamps'), wheels=group.getObjectByName('ringTyres');
            function read(mesh,i){
              const m=new T.Matrix4();mesh.getMatrixAt(i,m)
              const [x,y,z]=m.elements.slice(12)
              return {x,y,z,theta:Math.atan2(m.elements[1],m.elements[0])}
            }
            const frame=t=>{
              tick(t)
              return Array.from({length:lamps.count},(_,i)=>({
                lamp:read(lamps,i),hub:read(wheels,i*4)}))
            }
            const first=frame(3.125),second=frame(3.15)
            let min=999,drift=0,err=0
            for(let i=0;i<first.length;i++){
              const {lamp,hub}=first[i]
              const dx=second[i].lamp.x-lamp.x
              const dtheta=second[i].hub.theta-hub.theta
              err=Math.max(err,Math.abs(Math.atan2(Math.sin(dtheta+dx/.32),Math.cos(dtheta+dx/.32))))
              drift=Math.max(drift,Math.abs(hub.y-.32-6.74))
              for(let j=0;j<i;j++){
                const earlier=first[j].lamp
                if(earlier.z===lamp.z)min=Math.min(min,Math.abs(earlier.x-lamp.x))
              }
            }
            result.push({cars:first.length,wheels:wheels.count,drift,err,min})
          }
          return result
        }""")
        print('highway',samples)
        for check in samples:
            assert check['wheels']==check['cars']*4 and check['drift']<1e-4 and check['err']<1e-4 and check['min']>5

    def diagnostics():
        page.goto(URL + '?profile', timeout=60000)
        step('intro')
        click('#start')
        wait_profile('preview', True)
        before = profile()['yaw']
        city.press('ArrowRight')
        page.wait_for_function('angle=>JSON.parse(document.querySelector("#city").dataset.profile).yaw!==angle', arg=before)
        click('#chooseType')
        step('districts')
        click('[data-district="0"]')
        step('builder')
        wait_profile('preview', False)
        page.wait_for_timeout(2250)
        first = profile()
        page.wait_for_timeout(160)
        second = profile()
        print('day', first)
        assert first['neighbours'] > 70 and not first['preview']
        assert first['detailed'] >= 8 and first['probe'] == (first['quality'] > 1)
        assert first['walkers'] > 0 and first['children'] > 0 and first['parked'] > 0
        dx = second['x'] - first['x']
        assert dx and abs(math.remainder(second['angle'] - first['angle'] + dx/.32, math.tau)) < 1e-4
        highway()
        shot('day')
        camera()
        orbit('close', '+')
        districts()
        seasons()
        time_and_effects()
        if not mobile:
            dimensions()
        tab('yard')
        click('#night')
        click('#rain')
        page.wait_for_timeout(2400)
        print('wet', profile())
        shot('wet')
        page.select_option('#quality', '2')
        wait_profile('quality', 2)
        click('#reset')
        assert state()['quality'] == '2'

    def fallback():
        page.add_init_script("""const original=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(name,...args){
              return name==='webgl2'?null:original.call(this,name,...args)
            }""")
        page.goto(URL, timeout=60000)
        page.wait_for_selector('html.flat', state='attached')
        start('1', flat=True)
        click('#plus')
        shot('fallback')
        tab('yard')
        for selector in ('#quality', '#season', '#minutes', '#running', '#autoWeather', '[data-tab=effects]'):
            assert not page.locator(selector).is_visible(), selector
        before = region()
        click('#night')
        click('#rain')
        changed(before)
        assert state()['night'] and state()['rain']

    try:
        enter()
        if 'inspect' not in sys.argv:
            controls()
            page.reload()
            step('intro')
            diagnostics()
            fallback()
        assert not errors, errors
    finally:
        print('errors', errors, 'warnings', warnings[:4])
        page.screenshot(path=OUT / f'{name}-last.png', scale='css', timeout=15000)


with sync_playwright() as pw:
    failures = []
    profiles = [arg for arg in sys.argv[3:] if arg != 'inspect'] or list(CASES)
    for name in profiles:
        w, h = CASES[name]
        mobile = name not in ('desktop', 'laptop')
        if mobile:
            browser = pw.webkit.launch()
        elif os.getenv('PANELKA_BROWSER'):
            browser = pw.chromium.launch(channel=os.getenv('PANELKA_BROWSER'))
        else:
            browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        opts = dict(pw.devices['iPhone 13']) if mobile else {}
        opts.update(viewport=dict(width=w, height=h), screen=dict(width=w, height=h),
                    reduced_motion='reduce')
        page = browser.new_page(**opts)
        try:
            print('browser', browser.version)
            check(page, name, w, h)
            print('PASS', name)
        except Exception:
            failures.append(name)
            traceback.print_exc()
        finally:
            browser.close()
    print('failed:', failures)
    sys.exit(bool(failures))
