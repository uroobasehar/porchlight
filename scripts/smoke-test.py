"""Installs the APK on a running emulator, taps through the main screens, and fails if the app
crashes or a screen doesn't appear. Saves pictures and the phone's log in smoke-test/."""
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


def nodes():
    """What's on screen, as (label, x, y). Empty while the screen is moving."""
    if 'dumped to' not in adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml', check=False):
        return []
    try:
        tree = ET.fromstring(adb('shell', 'cat', '/sdcard/ui.xml'))
    except ET.ParseError:
        return []
    found = []
    for n in tree.iter('node'):
        label = n.get('text') or n.get('content-desc') or ''
        x1, y1, x2, y2 = map(int, re.findall(r'-?\d+', n.get('bounds', '[0,0][0,0]')))
        if label:
            found.append((label, (x1 + x2) // 2, (y1 + y2) // 2))
    return found


def wait(text, seconds=40, exact=False):
    end = time.time() + seconds
    seen = []
    while time.time() < end:
        seen = nodes() or seen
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


def run(package):
    # uiautomator says "Look around..." only once the JavaScript has loaded and drawn.
    tap('Look around with a demo family', seconds=120)
    wait('Nadia'), wait('Walking'), picture('map')
    tap('Invite', exact=True), wait('Send invite'), picture('invite'), back()
    tap('Omar'), wait('Directions'), picture('member')
    tap('Ask to check in'), back()
    tap('Places'), tap('Add a place'), wait('Use where I am now'), picture('place'), back()
    tap('Activity'), wait('You asked Omar'), picture('activity')
    tap('Circle'), wait('Invite someone'), picture('circle')
    tap('Map'), tap('SOS'), wait('Press and hold'), picture('sos'), back()
    adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', 'porchlight://join/ABCD2345', package)
    wait('Join Cousins'), picture('invite-link')
    tap('Join Cousins'), wait('Maya'), picture('joined')


def main():
    adb('install', '-r', APK)
    package = next(p for p in re.findall(r'package:(\S+)', adb('shell', 'pm', 'list', 'packages', '-3')) if 'porchlight' in p)
    # A slow emulator shows "isn't responding" boxes for its own apps. Ours is judged by the log.
    adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1')
    adb('logcat', '-c')
    adb('shell', 'monkey', '-p', package, '-c', 'android.intent.category.LAUNCHER', '1')
    time.sleep(8)
    pid = adb('shell', 'pidof', package, check=False).strip()
    problem = None
    try:
        run(package)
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
    print(f'All screens opened. {step} pictures saved.')


main()
