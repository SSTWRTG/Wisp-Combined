"""Build the offline player, browser kit and native sheets from one source."""
import base64,json,subprocess,sys,shutil
from pathlib import Path
root=Path(__file__).resolve().parents[1]
assets=root/'assets'
dist=root/'dist'
kit=dist/'Wisp-Kit'
def read(path):
    return json.loads(path.read_text(encoding='utf-8'))
def generate():
    for tool in ['normal_reference.py','gaze.py','poses.cjs','grid.cjs','eye_layer.py','parts.py']:
        command=['node'] if tool.endswith('cjs') else [sys.executable,'-B']
        subprocess.run([*command,'tools/'+tool],cwd=root,check=True)
def data():
    d=read(assets/'wisp.json')
    for key,file in [('beats','beats'),('parts','parts'),('eyes','eye-layer'),('guards','guards'),('routes','routes'),('grid','grid')]:
        d[key]=read(assets/(file+'.json'))
    for k,beats in d['beats'].items():
        spans=d['layout']['animationRows'][k[:-1]]['durationsMs']
        prev=-1
        for start,pose in beats:
            if not (prev<start<spans[int(k[-1])]) or (pose and 'local/'+pose not in d['parts']):
                raise ValueError('Check beats in '+k)
            prev=start
    def uri(name):
        return 'data:image/png;base64,'+base64.b64encode((assets/name).read_bytes()).decode()
    d['gridTexture']=uri(d['grid']['texture'])
    for k in ('normalTexture','normalCycle'):
        d[k]=uri(d[k])
    return json.dumps(d,separators=(',',':'))
def pack():
    version=read(root/'package.json')['version']
    def source(name):
        return (root/'src'/(name+'.js')).read_text(encoding='utf-8')
    web=kit/'web'
    web.mkdir(exist_ok=True,parents=True)
    common='\n'.join(source(name) for name in ['base','timeline','layers','renderer','particles','ui','input','player'])
    header='/* Wisp by SST_WRTG, code MIT, artwork CC BY 4.0 */\n(()=>{\n"use strict";\nconst VERSION='+json.dumps(version)+';\nconst D='+data()+';\n'
    header+=source('core')+'\nfunction createInstance(C,stage,config,owned){\n'+common+'\n'
    end='\nreturn api;\n}\n'
    script=header+source('studio')+end+'createInstance(document.querySelector("#cat"),document.querySelector(".stage"),{},false);\n})();'
    html=(root/'src/studio.html').read_text().replace('<!--PLAYER-->','<script>\n'+script+'\n</script>')
    font=base64.b64encode((assets/'fonts/wisp-pixel-sc-ui.ttf').read_bytes()).decode()
    html=html.replace('@@WISP_PIXEL_FONT@@','data:font/ttf;base64,'+font)
    (dist/'Wisp-Developer.html').write_text(html,encoding='utf-8')
    (web/'wisp.js').write_text(header+end+source('mount')+'\n})();\n',encoding='utf-8')
    (web/'wisp.mjs').write_text('import "./wisp.js";\nexport const {mount,version}=globalThis.WispKit;\n')
    if (root/'examples').exists():
        shutil.copytree(root/'examples',kit,dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns('.godot','*.import','*.uid','*.tmp'))
    shutil.copyfile(root/'LICENSE',kit/'LICENSE')
    shutil.copytree(root/'licenses',kit/'licenses',dirs_exist_ok=True)
    for filename,old,url in [
        ('CAT-normal.md','../originals/assets/Wisp_Base_Front_Pose.png','https://github.com/SSTWRTG/CAT-normal/blob/608dcbfd78a6e81db1b64a150756de97f957bdc9/assets/Wisp_Base_Front_Pose.png'),
        ('CAT-work-pet.md','../originals/Wisp_Action_Atlas.png','https://github.com/SSTWRTG/CAT-work-pet/tree/cd7170176b2c0cb489dc47e9fd98a08ed53051f6')]:
        target=kit/'licenses'/filename
        target.write_text(target.read_text().replace(old,url))
    print('Wisp',version,'built. HTML bytes:',len(html.encode()))
if __name__=='__main__':
    generate()
    pack()
    subprocess.run(['node','tools/export.cjs'],cwd=root,check=True)
