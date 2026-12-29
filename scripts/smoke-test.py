"""Installs the APK on a running emulator and uses it like a person would: first the demo, then a
real account on the real server, with friend.mjs playing a second person. Fails if the app crashes
or something doesn't happen. Saves pictures and the phone's log in smoke-test/."""
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

APK = sys.argv[1]
OUT = Path('smoke-test')
OUT.mkdir(exist_ok=True)
step = 0


def adb(*args, check=True, binary=False):
    p = subprocess.run(['adb', *args], capture_output=True, timeout=180)
    if check and p.returncode:
        raise RuntimeError(f"adb {' '.join(args)}: {p.stderr.decode()[-400:]}")
    return p.stdout if binary else p.stdout.decode(errors='replace')


def nodes(fields=False):
    """What's on screen, as (label, x, y). Empty while the screen is moving.
    With `fields`, only the boxes you can type in."""
    if 'dumped to' not in adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml', check=False):
        return []
    try:
        tree = ET.fromstring(adb('shell', 'cat', '/sdcard/ui.xml'))
    except ET.ParseError:
        return []
    found = []
    for n in tree.iter('node'):
        if fields and 'EditText' not in n.get('class', ''):
            continue
        labels = [n.get('content-desc')] if fields else [n.get('text'), n.get('content-desc')]
        x1, y1, x2, y2 = map(int, re.findall(r'-?\d+', n.get('bounds', '[0,0][0,0]')))
        if y2 - y1 < 8 or x2 - x1 < 8:
            continue
        found += [(label, (x1 + x2) // 2, (y1 + y2) // 2) for label in labels if label]
    return found


def wait(text, seconds=40, exact=False, fields=False):
    end = time.time() + seconds
    seen = []
    while time.time() < end:
        seen = nodes(fields) or seen
        # A slow emulator freezes its own home screen. Our app is judged by the log instead.
        stuck = [l for l, _x, _y in nodes()] if fields else [s[0] for s in seen]
        if any("isn't responding" in l and 'Porchlight' not in l for l in stuck):
            spot = next(((x, y) for l, x, y in nodes() if l == 'Wait'), None)
            if spot:
                adb('shell', 'input', 'tap', str(spot[0]), str(spot[1]))
                time.sleep(3)
                continue
        for label, x, y in seen:
            if label == text or (not exact and text in label):
                return x, y
        time.sleep(1)
    picture('failed')
    raise AssertionError(f'"{text}" never appeared. On screen: {[s[0] for s in seen][:25]}')


def tap(text, exact=False, seconds=40):
    x, y = wait(text, seconds, exact)
    adb('shell', 'input', 'tap', str(x), str(y))
    time.sleep(1.5)


def picture(name):
    global step
    step += 1
    (OUT / f'{step:02d}-{name}.png').write_bytes(adb('exec-out', 'screencap', '-p', binary=True))


def back():
    adb('shell', 'input', 'keyevent', 'BACK')
    time.sleep(1.5)


def scroll():
    adb('shell', 'input', 'swipe', '540', '1700', '540', '900', '300')
    time.sleep(1)


def tap_below(text, exact=False):
    """Taps something that may be further down the page."""
    for _ in range(5):
        if any(l == text or (not exact and text in l) for l, _x, _y in nodes()):
            return tap(text, exact)
        scroll()
    tap(text, exact, seconds=5)


def hide_keyboard():
    if 'mInputShown=true' in adb('shell', 'dumpsys', 'input_method'):
        back()


def fill(label, value):
    x, y = wait(label, fields=True)
    adb('shell', 'input', 'tap', str(x), str(y))
    time.sleep(1)
    adb('shell', 'input', 'text', value)
    time.sleep(0.5)
    hide_keyboard()


def friend(*args):
    p = subprocess.run(['node', 'scripts/friend.mjs', *args], capture_output=True, timeout=90)
    if p.returncode:
        raise RuntimeError(f"friend {args[0]}: {p.stderr.decode()[-400:]}")
    return p.stdout.decode().strip()


def move(lat, lng):
    adb('emu', 'geo', 'fix', f'{lng:.6f}', f'{lat:.6f}')


def until(what, attempt, seconds, at=None):
    """Keeps moving the phone a little, and trying, until `attempt` works."""
    end, last, n = time.time() + seconds, '', 0
    while time.time() < end:
        n += 1
        lat, lng = at or (51.4531, -0.1489)
        move(lat, lng + n * 0.0001)
        try:
            result = attempt()
            if result:
                return result
        except RuntimeError as e:
            last = str(e)
        time.sleep(4)
    picture('failed')
    raise AssertionError(f'{what} did not happen in {seconds}s. {last}')


def demo():
    # The label appears only once the JavaScript has loaded and drawn.
    wait('See who', 120), time.sleep(3), picture('welcome')
    tap_below('Look around with a demo family')
    wait('Nadia'), wait('Walking'), time.sleep(8), picture('map')
    tap('Hey!'), wait('buzzed Family'), picture('buzz-arrives'), tap('Dismiss')
    tap('Buzz', exact=True), wait('Buzz Family'), picture('buzz')
    tap('Map', exact=True), tap('Set off'), wait('Where are you off to?'), picture('trip')
    tap('Add a checkpoint'), wait('Drop a point'), time.sleep(4), picture('checkpoint'), back(), back()
    tap('Invite', exact=True), wait('Send invite'), picture('invite'), back()
    tap('Show the whole list'), picture('list'), tap('On the way to Home'), wait('Directions'), time.sleep(4), picture('member'), back()
    tap('Show more of the map')
    tap('Places', exact=True), tap('Add a place'), wait('Use where I am now'), time.sleep(4), picture('place'), back()
    tap('Activity', exact=True), wait('Today'), tap('Drives', exact=True), wait('This week'), picture('drives')
    tap('Circle', exact=True), wait('Invite someone'), picture('circle')
    tap('Map', exact=True), tap('Add a circle'), wait('Your circles'), picture('circles'), back()
    tap('SOS'), wait('Press and hold'), picture('sos'), back()
    tap('Circle', exact=True), tap_below('Close the demo')
    wait('See who')


def live(package):
    """Two real accounts on the real server: this app, and friend.mjs."""
    code = friend('setup')
    email, password = friend('credentials').split()
    for p in ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'ACCESS_BACKGROUND_LOCATION', 'POST_NOTIFICATIONS']:
        adb('shell', 'pm', 'grant', package, f'android.permission.{p}')
    adb('emu', 'geo', 'fix', '-0.1489', '51.4531')

    tap_below('Continue with Google'), wait('switched on yet'), picture('google-off')
    time.sleep(5)
    # The button has to stay reachable while the keyboard is open.
    x, y = wait('Password', fields=True)
    adb('shell', 'input', 'tap', str(x), str(y)), time.sleep(2), picture('keyboard'), hide_keyboard()
    fill('Email', email), fill('Password', password), picture('sign-up')
    tap_below('Create my account')
    wait('Which door is yours?', 60), fill('Name', 'Sam'), picture('door')
    tap_below('Continue', exact=True)
    wait('Start with a circle', 60), picture('no-circle')

    adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', f'porchlight://join/{code}', package)
    wait('Join Test street', 60), picture('join')
    tap('Join Test street'), wait('Robin', 60)
    print('ok  signed up and joined a real circle by invite link')

    tap('Call me')
    print('ok  ', until('The friend getting the position and buzz', lambda: friend('check', 'Call me'), 90))
    time.sleep(6), picture('real-circle')
    tap('Buzz', exact=True)
    x, y = wait('Your own message', fields=True)
    adb('shell', 'input', 'tap', str(x), str(y)), time.sleep(2), adb('shell', 'input', 'text', 'Typed'), time.sleep(1), picture('typing')
    hide_keyboard(), tap('Map', exact=True)

    # A checkpoint, set in the app. The phone then jumps from one side of it to the other, as if on a fast road.
    tap('Add a checkpoint'), wait('Drop a point'), fill('Name', 'Bridge'), time.sleep(2), picture('real-checkpoint')
    tap_below('Add checkpoint', exact=True), wait('Checkpoints on', 30), picture('checkpoint-on')
    lat, lng, _name = until('The checkpoint reaching the server', lambda: friend('point'), 60).split(' ')
    lat, lng = float(lat), float(lng)
    for _ in range(4):
        move(lat, lng - 0.008), time.sleep(6)
    until('The friend hearing about the checkpoint', lambda: friend('passed', 'Bridge'), 90, at=(lat, lng + 0.008))
    print('ok  driving past a checkpoint tells the other person')
    friend('drive', 'Toll-plaza')
    wait('Robin passed Toll-plaza', 25), picture('friend-passed')
    print('ok  and the app shows it when the other person passes theirs')
    tap('Dismiss')

    friend('buzz', 'Hello-from-Robin')
    wait('Hello-from-Robin', 25), picture('real-buzz')
    print('ok  a buzz shows up while the app is open')

    adb('shell', 'input', 'keyevent', 'HOME')
    time.sleep(3)
    notified = lambda text: lambda: text in adb('shell', 'dumpsys', 'notification', '--noredact')
    friend('buzz', 'Second-buzz')
    until('A notification just after leaving the app', notified('Second-buzz'), 150)
    print('ok  a buzz becomes a notification when the app is in the background')
    friend('late')
    until('The late alert', notified('reached the end of their trip'), 240)
    print('ok  a trip that runs late raises the alarm by itself')
    time.sleep(60)
    friend('buzz', 'Third-buzz')
    start = time.time()
    until('A notification after two minutes in the background', notified('Third-buzz'), 240)
    print(f'ok  and still does two minutes later (took {time.time() - start:.0f}s)')
    adb('shell', 'cmd', 'statusbar', 'expand-notifications'), time.sleep(2), picture('notification')
    adb('shell', 'cmd', 'statusbar', 'collapse')


def main():
    adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1')
    time.sleep(20)  # lets the emulator finish starting its own apps
    adb('install', '-r', APK)
    package = next(p for p in re.findall(r'package:(\S+)', adb('shell', 'pm', 'list', 'packages', '-3')) if 'porchlight' in p)
    adb('logcat', '-c')
    adb('shell', 'monkey', '-p', package, '-c', 'android.intent.category.LAUNCHER', '1')
    time.sleep(8)
    pid = adb('shell', 'pidof', package, check=False).strip()
    problem = None
    try:
        demo()
        live(package)
        if adb('shell', 'pidof', package, check=False).strip() != pid:
            problem = 'the app restarted during the test'
    except Exception as e:  # noqa: BLE001 - reported below with the log
        problem = str(e)
    log = adb('logcat', '-d')
    (OUT / 'log.txt').write_text(log)
    crash = re.findall(r'.*(?:FATAL EXCEPTION|AndroidRuntime: (?:java|com|Caused)|ReactNativeJS.*Error|Fatal signal).*', log)
    if problem or crash:
        for i in [m.start() for m in re.finditer('FATAL EXCEPTION|ReactNativeJS', log)][:4]:
            print(log[i:i + 2500], '\n-----')
        details = ' | '.join(c[33:260] for c in crash[:6])
        print(f'::error title=Smoke test::{problem or "crashed"} {details}')
        sys.exit(1)
    print(f'Everything worked. {step} pictures saved.')


main()
