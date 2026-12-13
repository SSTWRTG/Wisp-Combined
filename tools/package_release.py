"""Create reproducible release attachments and a detached SHA-256 manifest."""
import hashlib
import shutil
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = root / 'dist'
out.mkdir(exist_ok=True)
version = 'Wisp-Combined-RC1'
sources = ['assets', 'docs', 'evidence', 'example', 'licenses', 'originals', 'release',
           'src', 'tests', 'tools', '.github']
files = [p for name in sources for p in (root/name).rglob('*')
         if p.is_file() and '__pycache__' not in p.parts]
files.extend(root/name for name in ['README.md','LICENSE','CHANGELOG.md','CONTRIBUTING.md',
                                     'ACCEPTANCE.md','.gitignore',version+'.html'])
archive = out / (version+'-Source.zip')
with zipfile.ZipFile(archive,'w') as bundle:
    for p in sorted(files):
        item = zipfile.ZipInfo(version+'/'+p.relative_to(root).as_posix(), (2026,1,1,0,0,0))
        item.create_system = 3
        item.external_attr = 0o100644 << 16
        bundle.writestr(item,p.read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
attachments = [archive]
for file in [root/(version+'.html'),root/'evidence'/(version+'-Replay.gif'),
             root/'evidence'/(version+'-Contact.png')]:
    dest = out/file.name
    shutil.copyfile(file,dest)
    attachments.append(dest)
manifest = ''.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.name+'\n' for p in attachments)
(out/'SHA256SUMS.txt').write_text(manifest)
print(manifest,end='')
