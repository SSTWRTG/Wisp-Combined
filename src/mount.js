function mount(host,options={}){
 if(!host||host.nodeType!==1)throw TypeError('WispKit.mount expects a container element');
 const canvas=document.createElement('canvas');
 canvas.width=424;canvas.height=456;
 canvas.setAttribute('aria-label',options.label||'Wisp');
 canvas.style.cssText='display:block;margin:auto;image-rendering:pixelated;touch-action:none';
 host.appendChild(canvas);
 try{return createInstance(canvas,host,options,true);}
 catch(e){canvas.remove();throw e;}
}
globalThis.WispKit=Object.freeze({mount,version:VERSION});
