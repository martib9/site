"""Run with the same Python Playwright environment as panelka-game.py.

PANELKA_BROWSER=chrome python tests/panelka-walk.py URL OUTPUT [desktop iphone13 touch]
URL is the full public or local /panelka-game route. Defaults to all three cases.
WebKit uses native taps and pointer drags. Chromium also tests simultaneous touch
contacts via the browser's input protocol, which Playwright WebKit does not expose.
"""

import argparse
import math
import os
import shutil
import traceback
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def exercise(page, name, url, output):
    phone = name != 'desktop'
    errors = []
    page.set_default_timeout(30000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda r: errors.append((r.status, r.url))
            if r.status >= 400 and '/panelka-game' in r.url else None)

    def visit():
        parts = urlsplit(url)
        query = parts.query + '&profile' if parts.query else 'profile'
        response = page.goto(parts._replace(query=query).geturl(), timeout=90000)
        assert response.ok, response.status

    def press(selector):
        item = page.locator(selector)
        item.tap() if phone else item.click()

    def shot(label):
        page.screenshot(path=output / f'{name}-walk-{label}.png', scale='css')

    def wait(condition, **expected):
        # Read actual renderer output. Never advance the clock or mutate game state.
        handle = page.wait_for_function("""expected => {
          const p = JSON.parse(document.querySelector('#city')?.dataset.profile || 'null');
          return p && (""" + condition + """) && p;
        }""", arg=expected, timeout=60000)
        try:
            return handle.json_value()
        finally:
            handle.dispose()

    def layout(*selectors):
        for selector in selectors:
            item = page.locator(selector)
            item.wait_for(state='visible')
            assert item.evaluate("""el => {
              const b=el.getBoundingClientRect();
              return b.x>=-1 && b.y>=-1 && b.right<=innerWidth+1 && b.bottom<=innerHeight+1
                && el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
            }"""), f'{selector} clipped or covered'

    def camera_and_motion(start):
        if phone:
            layout('#walkStick')
            press('#walkRun')
            box = page.locator('#walkStick').bounding_box()
            x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
            if name == 'touch':
                session = page.context.new_cdp_session(page)

                def touch(kind, *points):
                    session.send('Input.dispatchTouchEvent', {
                        'type': kind, 'touchPoints': [
                            dict(x=a, y=b, id=i+1) for i, (a, b) in enumerate(points)
                        ]})

                try:
                    touch('touchStart', (x, y))
                    touch('touchMove', (x, y-44))
                    touch('touchStart', (x, y-44), (205, 430))
                    touch('touchMove', (x, y-44), (260, 390))
                    wait('p.walkRunning && p.walkDistance>.1 && Math.abs(p.walkHeading-expected.h)>.1',
                         h=start['walkHeading'])
                    touch('touchCancel')
                    wait('p.walkSpeed<.05')
                    touch('touchStart', (110, 340), (210, 340))
                    touch('touchMove', (65, 340), (255, 340))
                    touch('touchEnd')
                    wait('p.walkArm<expected.arm*.86', arm=start['walkArm'])
                finally:
                    session.detach()
            else:
                page.mouse.move(x, y)
                page.mouse.down()
                try:
                    page.mouse.move(x, y-44, steps=4)
                    wait('p.walkRunning && p.walkDistance>.1')
                finally:
                    page.mouse.up()
        else:
            page.keyboard.down('Shift')
            page.keyboard.down('w')
            try:
                wait('p.walkRunning && p.walkSpeed>2 && p.walkDistance>.1')
            finally:
                page.keyboard.up('w')
                page.keyboard.up('Shift')
        wait('p.walkSpeed<.05')
        if name != 'touch':
            view = page.viewport_size
            x, y = view['width']/2, view['height']/2
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x+85, y-40, steps=4)
            page.mouse.up()
            wait('Math.abs(p.walkHeading-expected.h)>.1 && Math.abs(p.walkPitch-expected.pitch)>.05',
                 h=start['walkHeading'], pitch=start['walkPitch'])
            if not phone:
                page.mouse.wheel(0, -180)
                wait('p.walkArm<expected.arm*.95', arm=start['walkArm'])
        press('#walkHome')
        home = wait('p.walkDistance===0 && p.walkSpeed===0')
        for field in ('walkX', 'walkZ', 'walkHeading', 'walkPitch', 'walkArm'):
            assert math.isclose(home[field], start[field], abs_tol=.03), field
        assert page.get_attribute('#walkRun', 'aria-pressed') == 'false'

    def start_builder():
        press('#start')
        press('#chooseType')
        press('[data-district="0"]')
        page.wait_for_selector('body[data-step="builder"]', state='attached')

    visit()
    wait('!p.walking')
    for district, (season, minutes) in enumerate([(0, 1150), (1, 900), (0, 1320), (2, 900)]):
        press('#walkIntro')
        layout('#walkDistrict', '#beginWalk', '[data-resident="0"]', '[data-resident="1"]')
        page.select_option('#walkDistrict', str(district))
        press(f'[data-resident="{district%2}"]')
        press('#beginWalk')
        start = wait('p.walking && p.district===expected.d && p.riggedPlayer && p.walkArm>0', d=district)
        assert start['walkCharacter'] == district % 2
        assert start['season'] == season and start['minutes'] == minutes
        assert start['entry']['open'] and start['entry']['shop']
        assert 'началу' in page.get_attribute('#walkHome', 'aria-label')
        layout('#leaveWalk', '#walkWeatherButton', '#walkHome', '#walkRun')
        shot(f'district-{district}')
        if district == 0:
            camera_and_motion(start)
        press('#leaveWalk')
        wait('!p.walking')
        page.wait_for_selector('#walkIntro')
        print(name, 'district', district, 'passed', flush=True)

    start_builder()
    page.fill('#floors', '9')
    press('#save')
    page.fill('#floors', '11')
    press('#compare')
    assert page.input_value('#floors') == '9'
    editor = wait('!p.walking && p.district===0')
    press('#walk')
    assert page.is_disabled('#walkDistrict') and page.input_value('#walkDistrict') == '0'
    press('[data-resident="0"]')
    press('#beginWalk')
    before = wait('p.walking && p.district===0 && p.riggedPlayer')
    assert 'дому' in page.get_attribute('#walkHome', 'aria-label')
    press('#walkWeatherButton')
    page.select_option('#walkSeason', '2')
    page.fill('#walkMinutes', '640')
    after = wait('p.season===2 && p.minutes===640')
    assert page.is_checked('#walkRain')
    for field in ('walkX', 'walkZ'):
        assert math.isclose(before[field], after[field], abs_tol=.02), field
    press('#walkPlay')
    wait('p.minutes>640')
    press('#walkPlay')
    press('#walkRain')
    assert not page.is_checked('#walkRain')
    if phone:
        for w, h in ((568, 320), (320, 568)):
            page.set_viewport_size(dict(width=w, height=h))
            layout('#closeWalkWeather', '#walkMinutes', '#walkSeason', '#walkRain')
            shot(f'weather-{w}')
        page.set_viewport_size(dict(width=390, height=844))
    page.keyboard.press('Escape')
    assert page.is_visible('#walkHud') and not page.is_visible('#walkWeather')
    page.keyboard.press('Escape')
    wait('!p.walking && p.minutes===expected.m && p.season===expected.s',
         m=editor['minutes'], s=editor['season'])
    assert page.input_value('#floors') == '9'
    press('#compare')
    assert page.input_value('#floors') == '11'
    shot('editor')

    page.add_init_script("""const context=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(name,...args) {
        return name==='webgl2' ? null : context.call(this,name,...args);
      };""")
    visit()
    page.wait_for_selector('html.flat', state='attached')
    assert not page.is_visible('#walkIntro')
    start_builder()
    assert not page.is_visible('#walk')
    assert page.locator('#type option').count() == 3
    page.fill('#height', '360')
    assert page.input_value('#height') == '360'
    shot('fallback')
    assert not errors, errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    parser.add_argument('profiles', nargs='*', default=['desktop', 'iphone13', 'touch'])
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    failed = []
    with sync_playwright() as pw:
        for name in args.profiles:
            if name not in ('desktop', 'iphone13', 'touch'):
                parser.error(f'unknown profile {name}')
            if name == 'iphone13':
                browser = pw.webkit.launch()
                opts = dict(pw.devices['iPhone 13'])
            else:
                channel = os.environ.get('PANELKA_BROWSER')
                browser = pw.chromium.launch(channel=channel) if channel else pw.chromium.launch(
                    executable_path=shutil.which('chromium'))
                opts = (dict(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
                        if name == 'touch' else dict(viewport=dict(width=1440, height=900)))
            page = browser.new_page(reduced_motion='reduce', **opts)
            try:
                exercise(page, name, args.url, args.output)
                print('PASS', name, browser.version, flush=True)
            except Exception:
                failed.append(name)
                traceback.print_exc()
                if not page.is_closed():
                    page.screenshot(path=args.output / f'{name}-walk-failure.png', scale='css')
            finally:
                browser.close()
    if failed:
        raise SystemExit(f'Failed: {failed}')


if __name__ == '__main__':
    main()
