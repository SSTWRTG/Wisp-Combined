"""Build the offline studio using only the Python standard library."""
import base64
import json
from pathlib import Path
root = Path(__file__).resolve().parents[1]
assets = root / 'assets'
data = json.loads((assets / 'wisp.json').read_text())
for key in ('normalTexture','workTexture','normalCycle','gazeTexture'):
    png = (assets / data[key]).read_bytes()
    data[key] = 'data:image/png;base64,' + base64.b64encode(png).decode()
parts = ['core','base','timeline','renderer','particles','ui','input','player']
code = '\n'.join((root / 'src' / (name+'.js')).read_text() for name in parts)
script = '<script>\n(()=>{\n"use strict";\nconst D='+json.dumps(data,separators=(',',':'))+';\n'+code+'\n})();\n</script>'
html = (root/'src/studio.html').read_text().replace('<!--PLAYER-->',script)
(root/'Wisp-Combined-RC1.html').write_text(html)
