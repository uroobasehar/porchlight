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


def fill_below(label, value):
    """Fills in a box that may be further down the page."""
    for _ in range(6):
        if any(label in l for l, _x, _y in nodes(fields=True)):
            return fill(label, value)
        scroll()
    fill(label, value)


def look(theme, mode):
    """Changes the theme, then shows it on the map."""
    tap('Circle', exact=True), tap_below('Look', exact=True), wait('Same as phone'), tap(mode, exact=True), tap(theme, exact=True)
    picture(f'look-{theme.lower().replace(" ", "-")}'), back()
    tap('Map', exact=True), time.sleep(6), picture(f'map-{theme.lower().replace(" ", "-")}-{mode.lower().split()[0]}')


def demo():
    # The label appears only once the JavaScript has loaded and drawn.
    wait('Stay close', 120), time.sleep(4), picture('welcome')
    tap_below('Look around with a demo family')
    wait('live now'), wait('Nadia'), time.sleep(9), picture('map')
    tap('Sana, In Istanbul'), wait('WhatsApp'), time.sleep(6), picture('someone-abroad'), back()
    tap('Show the whole list'), picture('list'), tap('On the way to Home'), wait('Directions'), time.sleep(4), picture('member'), back()
    tap('Show more of the map')
    tap('Trips', exact=True), wait('Plan a trip'), picture('trips'), tap('Istanbul, In 3 days'), wait('Add to the plan'), time.sleep(3), picture('plan'), back()
    tap('Buzz', exact=True), wait('Buzz Family'), tap('Hey!'), wait('buzzed Family'), picture('buzz'), tap('Dismiss')
    tap('Map', exact=True), tap('Set off'), wait('Where are you off to?'), picture('set-off')
    tap('Add a checkpoint'), wait('Drop a point'), time.sleep(4), picture('checkpoint'), back(), back()
    tap('Meet up'), wait('Pick a spot'), time.sleep(4), picture('meet'), back()
    tap('SOS. Opens'), wait('Press and hold'), picture('sos'), back()
    tap('Activity'), wait('Today'), tap('Drives', exact=True), wait('This week'), picture('drives'), back()
    tap('Circle', exact=True), wait('This circle'), picture('circle')
    tap('Places', exact=True), tap('Add a place'), wait('Use where I am now'), time.sleep(4), picture('place'), back(), back()
    tap_below('Safety', exact=True), wait('Daily check-in'), picture('safety'), back()
    look('Cedar', 'Light'), look('Night train', 'Dark'), look('Saffron', 'Light'), look('Rosewater', 'Dark'), look('Ink', 'Dark')
    tap('Switch or add a circle'), wait('Your circles'), picture('circles'), tap('Travel crew'), wait('Coffee by the pitch'), time.sleep(4), picture('crew')
    tap('Coffee by the pitch'), wait('There since'), time.sleep(3), picture('meeting-point'), back()
    look('Harbour', 'Same as phone')
    tap('Circle', exact=True), tap_below('Close the demo')
    wait('Stay close')


def live(package):
    """Two real accounts on the real server: this app, and friend.mjs."""
    code = friend('setup')
    email, password = friend('credentials').split()
    for p in ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'ACCESS_BACKGROUND_LOCATION', 'POST_NOTIFICATIONS']:
        adb('shell', 'pm', 'grant', package, f'android.permission.{p}')
    move(51.4531, -0.1489)

    tap_below('Continue with Google'), wait('switched on yet'), picture('google-off')
    time.sleep(5)
    # The button has to stay reachable while the keyboard is open.
    x, y = wait('Password', fields=True)
    adb('shell', 'input', 'tap', str(x), str(y)), time.sleep(2), picture('keyboard'), hide_keyboard()
    fill_below('Email', email), fill_below('Password', password), picture('sign-up')
    tap_below('Create my account')
    wait('Who are you?', 60), fill_below('Name', 'Sam'), picture('profile')
    tap_below('Continue', exact=True)
    wait('Start with a circle', 60), picture('no-circle')

    adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', f'porchlight://join/{code}', package)
    wait('Join Test street', 60), picture('join')
    tap('Join Test street'), wait('Robin', 60)
    print('ok  signed up and joined a real circle by invite link')

    tap('Buzz', exact=True), wait('Buzz Test street'), tap('Call me')
    print('ok  ', until('The friend getting the position and buzz', lambda: friend('check', 'Call me'), 90))
    x, y = wait('Your own message', fields=True)
    adb('shell', 'input', 'tap', str(x), str(y)), time.sleep(2), adb('shell', 'input', 'text', 'Typed'), time.sleep(1), picture('typing')
    hide_keyboard(), tap('Map', exact=True), time.sleep(5), picture('real-circle')

    # A checkpoint, set in the app. The phone then jumps from one side of it to the other, as if on a fast road.
    tap('Add a checkpoint'), wait('Drop a point'), fill_below('Name', 'Bridge'), time.sleep(2), picture('real-checkpoint')
    tap_below('Add checkpoint', exact=True), wait('Checkpoints on', 30), picture('checkpoint-on')
    lat, lng, _name = until('The checkpoint reaching the server', lambda: friend('point'), 60).split(' ')
    lat, lng = float(lat), float(lng)
    for _ in range(4):
        move(lat, lng - 0.008), time.sleep(6)
    until('The friend hearing about the checkpoint', lambda: friend('passed', 'Bridge'), 90, at=(lat, lng + 0.008))
    print('ok  driving past a checkpoint tells the other person')
    friend('drive', 'Toll-plaza')
    wait('Robin passed Toll-plaza', 25), picture('friend-passed'), tap('Dismiss')
    print('ok  and the app shows it when the other person passes theirs')

    friend('meet', 'Clock-tower')
    wait('wants to meet at Clock-tower', 25), picture('meet-asked'), tap('Dismiss')
    tap('Clock-tower'), tap_below('I’m coming'), wait('Coming', exact=True), picture('meet-answered')
    print('ok  ', until('The friend seeing us at the meeting point', lambda: friend('there'), 90), 'at the meeting point, by itself')
    back()

    tap('Trips', exact=True), tap('Plan a trip', exact=True), fill_below('Destination', 'Lisbon'), tap_below('Plan this trip')
    wait('Add to the plan', 40), time.sleep(3), tap('Add to the plan'), wait('Flight number', fields=True)
    fill_below('Flight number', 'TP123'), fill_below('To', 'Lisbon'), fill_below('Leaves at', '1420'), fill_below('Lands at', '1705'), picture('flight')
    tap('Save', exact=True), wait('TP123', 40), time.sleep(2), picture('flight-planned')
    print('ok  a flight planned in the app reaches the friend:', friend('planned', 'TP123'))
    back(), tap('Map', exact=True)

    print('ok   landed:', until('The friend hearing we are in Istanbul', lambda: friend('city', 'Istanbul'), 120, at=(41.0256, 28.9744)))
    wait('Robin, '), time.sleep(8), picture('abroad')

    # Opening the app with no connection, as on a plane.
    adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'enable'), time.sleep(4)
    adb('shell', 'am', 'force-stop', package), open_app(package)
    wait('No connection', 60), wait('Robin'), picture('no-signal')
    adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'disable')
    end = time.time() + 120
    while any('No connection' in l for l, _x, _y in nodes()) and time.time() < end:
        time.sleep(3)
    assert not any('No connection' in l for l, _x, _y in nodes()), 'still offline two minutes after the signal came back'
    print('ok  opens without a signal, and catches up when it returns')
    pid = adb('shell', 'pidof', package, check=False).strip()

    tap('Circle', exact=True), tap_below('Stay live', exact=True), wait('Location, all the time'), picture('stay-live'), back(), tap('Map', exact=True)
    friend('buzz', 'Hello-from-Robin')
    wait('Hello-from-Robin', 40), picture('real-buzz')
    print('ok  a buzz shows up while the app is open')

    adb('shell', 'input', 'keyevent', 'HOME')
    time.sleep(3)
    notified = lambda text: lambda: text in adb('shell', 'dumpsys', 'notification', '--noredact')
    friend('buzz', 'Second-buzz')
    until('A notification just after leaving the app', notified('Second-buzz'), 150)
    print('ok  a buzz becomes a notification when the app is in the background')
    friend('late'), friend('promise')
    until('The late alert', notified('reached the end of their trip'), 240)
    print('ok  a trip that runs late raises the alarm by itself')
    until('The missed check-in', notified('checked in today'), 300)
    print('ok  and so does a missed daily check-in')
    friend('buzz', 'Third-buzz')
    start = time.time()
    until('A notification after minutes in the background', notified('Third-buzz'), 240)
    print(f'ok  notifications still arrive minutes later (took {time.time() - start:.0f}s)')
    adb('shell', 'cmd', 'statusbar', 'expand-notifications'), time.sleep(2), picture('notification')
    adb('shell', 'cmd', 'statusbar', 'collapse')
    alarms = adb('shell', 'dumpsys', 'alarm').count(package)
    print(f'     {alarms} mentions of the app among the phone\'s alarms')
    return pid


def open_app(package):
    adb('shell', 'monkey', '-p', package, '-c', 'android.intent.category.LAUNCHER', '1')
    time.sleep(8)


def main():
    adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1')
    time.sleep(20)  # lets the emulator finish starting its own apps
    adb('install', '-r', APK)
    package = next(p for p in re.findall(r'package:(\S+)', adb('shell', 'pm', 'list', 'packages', '-3')) if 'porchlight' in p)
    adb('logcat', '-c')
    open_app(package)
    pid = adb('shell', 'pidof', package, check=False).strip()
    problem = None
    try:
        demo()
        if adb('shell', 'pidof', package, check=False).strip() != pid:
            raise AssertionError('the app restarted during the demo')
        pid = live(package)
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
