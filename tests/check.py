from pathlib import Path
import json, struct
root=Path(__file__).resolve().parents[1]
d=json.loads((root/'assets/wisp.json').read_text())
assert len(d['normalIds'])==len(d['anchors'])==240
assert len(d['workAnchors'])==73
assert len(d['events'])==30
for e in d['events']:
    assert sorted(e['order'])==list(range(len(e['tiles'])))
for k in ('workTexture','normalTexture'):
    image=(root/'assets'/d[k]).read_bytes()
    assert image[:8]==b'\x89PNG\r\n\x1a\n'
    if k=='workTexture': assert struct.unpack('>II',image[16:24])==(1536,2288)
assert (root/'Wisp-Combined-RC1.html').stat().st_size<5000000
print('240 ticks, 73 cells, 30 shard events, valid atlas dimensions and HTML size')
