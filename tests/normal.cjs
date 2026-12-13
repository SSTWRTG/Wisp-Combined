const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});try{
 const p=await b.newPage();await p.goto(require('url').pathToFileURL(path.resolve('Wisp-Combined-RC1.html')).href+'?qa');await p.waitForSelector('[data-ready=yes]');
 const dir=process.argv[2];fs.mkdirSync(dir,{recursive:true});
 for(let i=0;i<240;i++){const data=await p.evaluate(i=>{Wisp.pause(true);WispQA.render(i*40);return document.querySelector('#cat').toDataURL().split(',')[1];},i);fs.writeFileSync(path.join(dir,i+'.png'),Buffer.from(data,'base64'));}
}finally{await b.close();}})();
