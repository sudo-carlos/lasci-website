from pathlib import Path
from PIL import Image
import numpy as np,csv,statistics as s,concurrent.futures,json,math,hashlib
import argparse
p=argparse.ArgumentParser();p.add_argument('--input',type=Path,default=Path('cases'));p.add_argument('--output',type=Path,default=Path('.'));args=p.parse_args()
dest=args.output/'assets/wake';dest.mkdir(parents=True,exist_ok=True)
def readstats(path):
 rows=[{k:float(v) for k,v in r.items()} for r in csv.DictReader(open(path))]
 # statistics in last 30 dimensionless units; separate coherent resolved oscillations from noise
 a=[r for r in rows if r['t']>=34.9999];m=s.mean(x['probe'] for x in a);rms=s.pstdev(x['probe'] for x in a);cross=[]
 for x,y in zip(a,a[1:]):
  x1=x['probe']-m;y1=y['probe']-m
  if x1<0<=y1 and y1!=x1:cross.append(x['t']+(y['t']-x['t'])*(-x1)/(y1-x1))
 periods=[b-a for a,b in zip(cross,cross[1:])]
 st=1/s.median(periods) if len(periods)>=3 and rms>.02 and s.pstdev(periods)/s.mean(periods)<.2 else None
 return rows,dict(st=round(st,4) if st else None,cd=round(s.mean(x['cd'] for x in a),4),rms=round(rms,5),cycles=len(periods) if st else 0,minR=round(min(x['minR'] for x in a),5),maxR=round(max(x['maxR'] for x in a),5),maxMach=round(max(x['maxU'] for x in a)*.08*math.sqrt(3),4))
def pack(path):
 key=path.stem;shape,re=key.rsplit('-',1);info=list(map(float,path.with_suffix('.info').read_text().split()));nx,ny,D,cx,cy,W,H,stride,probeStride,U,nu,tau,omegaMinus,solids,frames=info;W,H,frames=map(int,(W,H,frames))
 raw=np.fromfile(path,np.uint8).reshape(frames,3,H,W)
 # Quantize to 6 bits per displayed scalar (maximum quantization error 1/126
 # of range plus original 8-bit quantization), store three scalar channels in
 # lossless WebP sprite atlas. No source fields are invented or interpolated across cases.
 quant=np.rint(raw.astype(np.float32)*63/255).astype(np.uint8)*4
 atlas=np.zeros((H*math.ceil(frames/12),W*12,3),np.uint8)
 for i,f in enumerate(quant):atlas[(i//12)*H:(i//12+1)*H,(i%12)*W:(i%12+1)*W,:]=np.moveaxis(f,0,-1)
 target=dest/(key+'.webp')
 Image.fromarray(atlas).save(target,lossless=True,method=5,exact=True)
 assert np.array_equal(np.asarray(Image.open(target)),atlas)
 rows,stats=readstats(path.with_suffix('.csv'));assert len(rows)==651 and frames==131
 assert all(.95<r['minR']<1.05 and .95<r['maxR']<1.08 for r in rows if r['t']>=35)
 return key,dict(shape=shape,re=int(re),file='assets/wake/'+target.name,width=W,height=H,frames=frames,cols=12,dt=.5,probeDt=.1,probe=[round(r['probe'],5) for r in rows],**stats,sha256=hashlib.sha256(target.read_bytes()).hexdigest(),bytes=target.stat().st_size)
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool: data=dict(pool.map(pack,sorted(args.input.glob('*.raw'))))
assert len(data)==20
meta={'cases':data,'encoding':'lossless-webp-rgb-6bit','ranges':[[-3.5,3.5],[0,1.8],[-2.5,2.5]],'width':144,'height':72,'frameDt':.5,'window':[35,65],'grid':[384,192],'D':24,'U':.08}
(args.output/'wake-cases.js').write_text('window.WakeCases='+json.dumps(meta,separators=(',',':'))+';\n')
print('PACKED',len(data),'total',sum(x['bytes'] for x in data.values()),'max',max(x['bytes'] for x in data.values()))
for k,v in data.items():print(k,v['bytes'],v['st'],v['cd'],v['rms'],v['maxMach'])
