"""Build the static design thumbnails shown in the Android «التصميم» tab.

Why: 8 live A4 sheets in iframes froze weak GPUs (Android "isn't responding" on TV boxes / old phones,
QA round 4). Template galleries (Canva, Google Docs) show still images; the live sheet stays only in «الورقة».

Run from the repo root after changing a theme:  python tools/make_theme_thumbs.py
Needs: Python Playwright (e.g. the qa-inspector venv) and ffmpeg on PATH. Writes android-app/www/img/themes/<key>.webp (300×424).
"""
import http.server, json, os, re, shutil, subprocess, sys, tempfile, threading, functools
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WWW = ROOT / 'android-app' / 'www'
OUT = WWW / 'img' / 'themes'


def theme_keys():
    src = (WWW / 'engine' / 'shared.js').read_text(encoding='utf-8')
    m = re.search(r'"themeOrder"\s*:\s*(\[[^\]]*\])', src)
    if not m: raise SystemExit('themeOrder not found in engine/shared.js')
    return json.loads(m.group(1))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    handler = functools.partial(Quiet, directory=str(WWW))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    tmp = Path(tempfile.mkdtemp())
    from playwright.sync_api import sync_playwright
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(args=['--mute-audio'])
            pg = br.new_page(viewport={'width': 794, 'height': 1123})
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            for k in theme_keys():
                png = tmp / f'{k}.png'
                pg.goto(f'http://127.0.0.1:{port}/tools-thumb.html?k={k}')
                pg.wait_for_function('window.READY === true', timeout=30000)
                pg.wait_for_timeout(400)
                pg.screenshot(path=str(png))
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(png), '-vf', 'scale=300:-2:flags=lanczos',
                                '-quality', '82', str(OUT / f'{k}.webp')], check=True)
                print(k, (OUT / f'{k}.webp').stat().st_size)
            br.close()
            if errs: raise SystemExit('page errors: ' + '; '.join(errs))
    finally:
        srv.shutdown(); shutil.rmtree(tmp, ignore_errors=True)

if __name__ == '__main__':
    sys.exit(main())
