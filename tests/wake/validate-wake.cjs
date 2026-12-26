const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=process.argv[2]||path.join(__dirname,'../..'),ctx={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'wake-cases.js'),'utf8'),ctx);
const {cases}=ctx.window.WakeCases;
assert.equal(Object.keys(cases).length,20);
let n=0;
for(const shape of ['circle','square','diamond','tri-tip','tri-base']) for(const re of [20,60,100,150]){
 const c=cases[shape+'-'+re];assert.ok(c);assert.equal(c.re,re);assert.equal(c.shape,shape);assert.equal(c.frames,131);assert.equal(c.probe.length,651);assert.ok(c.cd>0&&c.maxMach<.25);
 const bytes=fs.readFileSync(path.join(root,c.file));assert.equal(bytes.length,c.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),c.sha256);
 const y=c.probe.slice(350),m=y.reduce((s,x)=>s+x,0)/y.length,rms=Math.sqrt(y.reduce((s,x)=>s+(x-m)**2,0)/y.length);
 assert.ok(Math.abs(rms-c.rms)<0.00003);
 if(re===20){assert.equal(c.st,null);assert.ok(rms<.002)}else{
 const cross=[];for(let i=1;i<y.length;i++)if(y[i-1]<m&&y[i]>=m)cross.push((i-1+(m-y[i-1])/(y[i]-y[i-1]))*.1);
 const periods=cross.slice(1).map((x,i)=>x-cross[i]).sort((a,b)=>a-b);assert.ok(periods.length>=3);
 const h=Math.floor(periods.length/2),med=periods.length%2?periods[h]:(periods[h-1]+periods[h])/2;
 assert.ok(Math.abs(1/med-c.st)<.0002);n++;
 }
}
console.log('PASS: 20 verified atlases, 20 probe metrics, '+n+' resolved shedding frequencies');
