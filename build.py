"""Builds index.html (the whole game in one file) from the files in src/.
Run:  python3 build.py
"""
import base64, json, pathlib

root = pathlib.Path(__file__).resolve().parent
src = root / 'src'
b64 = lambda p: base64.b64encode(p.read_bytes()).decode()

html = (src / 'shell.html').read_text(encoding='utf-8')
html = html.replace('__FONT_REG__', b64(src / 'fonts' / 'ms_sans_serif.woff2'))
html = html.replace('__FONT_BOLD__', b64(src / 'fonts' / 'ms_sans_serif_bold.woff2'))
for key, name in [('__CSS__', 'style.css'), ('__CORE__', 'core.js'), ('__CARDS__', 'pixcards.js'), ('__LINK__', 'link.js'), ('__UI__', 'ui.js'), ('__BOTTOM__', 'bottom.js')]:
    code = (src / name).read_text(encoding='utf-8')
    html = html.replace(key, code.replace("if (typeof module !== 'undefined') module.exports = MR;", ''))
avatars = {n: 'data:image/png;base64,' + b64(src / 'avatars' / f'avatar_{n.lower()}.png') for n in ['Mike', 'Dorine', 'Cathy', 'Reid', 'Brooke']}
html = html.replace('__AVATARS__', json.dumps(avatars))
(root / 'index.html').write_text(html, encoding='utf-8')
print(f'Wrote index.html ({len(html):,} bytes)')
