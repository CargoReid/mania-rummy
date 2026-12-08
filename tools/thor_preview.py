"""Builds thor-preview.html: both AYN Thor screens in one page, for testing in a browser.
Run after build.py:  python3 tools/thor_preview.py [top_w top_h bottom_w bottom_h]
The sizes are CSS pixels; the defaults are the Thor's 1920x1080 and 1240x1080 screens at 2.625 device pixels per CSS pixel.
"""
import json, pathlib, sys

root = pathlib.Path(__file__).resolve().parent.parent
game = (root / 'index.html').read_text(encoding='utf-8')
tw, th, bw, bh = (map(int, sys.argv[1:5]) if len(sys.argv) >= 5 else (731, 411, 472, 411))

def page(screen):
    return game.replace('<head>', f'<head><script>window.MR_SCREEN={json.dumps(screen)}</script>', 1)

html = f"""<!DOCTYPE html>
<html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mania Rummy on the AYN Thor (preview)</title>
<style>
html,body{{margin:0;height:100%;background:#1b1b1b;overflow:hidden}}
#thor{{position:absolute;left:50%;top:0;transform-origin:top center;display:flex;flex-direction:column;align-items:center;gap:26px;padding:18px 0}}
.lid,.base{{background:#2b2b2b;border-radius:18px;box-shadow:0 0 0 2px #3a3a3a,0 8px 24px #000a}}
.lid{{padding:18px 26px}}
.base{{padding:16px 120px 30px}}
iframe{{display:block;border:0;background:#008000}}
</style></head><body>
<div id="thor">
  <div class="lid"><iframe id="top" title="Top screen" width="{tw}" height="{th}" allow="autoplay"></iframe></div>
  <div class="base"><iframe id="bottom" title="Bottom screen" width="{bw}" height="{bh}" allow="autoplay"></iframe></div>
</div>
<script>
const pages = {json.dumps({'top': page('top'), 'bottom': page('bottom')}).replace('</', '<\\/')};
const T = document.getElementById('top'), B = document.getElementById('bottom');
T.srcdoc = pages.top; B.srcdoc = pages.bottom;
// relay messages between the two screens, the way the Android app does
addEventListener('message', e => {{
  if (!e.data || typeof e.data.__mr !== 'string') return;
  const to = e.source === T.contentWindow ? B : e.source === B.contentWindow ? T : null;
  if (to) to.contentWindow.postMessage({{ __mr: e.data.__mr }}, '*');
}});
function fit() {{
  const el = document.getElementById('thor'); el.style.transform = 'none';
  const s = Math.min(1, innerWidth / el.offsetWidth, innerHeight / el.offsetHeight);
  el.style.transform = `translateX(-50%) scale(${{s}})`;
}}
addEventListener('resize', fit); fit();
</script>
</body></html>"""
out = root / 'thor-preview.html'
out.write_text(html, encoding='utf-8')
print(f'Wrote {out.name} ({len(html):,} bytes), top {tw}x{th}, bottom {bw}x{bh}')
