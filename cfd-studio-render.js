/* LaSCI CFD Studio — visualization of computed cell-centered fields.
 * Renderer makes no flow prediction: streamline and tracer overlays sample the
 * supplied velocity snapshot; the solid geometry is exactly the solver mask.
 */
(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory();
  else root.CFDStudioRender=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const finite=Number.isFinite;
  const SOLID=[39,64,70], INVALID=[230,235,234], PAPER=[244,248,246];
  const SEQ=[[22,33,71],[38,61,123],[32,109,136],[44,153,137],[120,190,111],[220,221,97],[253,239,151]];
  const DIV=[[36,73,145],[79,132,184],[173,207,224],[245,246,241],[231,179,146],[191,92,73],[130,42,63]];
  const FIELDS={
    speed:{signed:false,units:'m/s'},pressure:{signed:true,units:'Pa'},
    vorticity:{signed:true,units:'s⁻¹'},u:{signed:true,units:'m/s'},
    v:{signed:true,units:'m/s'},mesh:{signed:false,units:''},temperature:{signed:false,units:'K'},liquid:{signed:false,units:'α'}
  };
  function makeLut(stops){
    const out=new Uint8ClampedArray(256*3);
    for(let t=0;t<256;t++){
      const z=t/255*(stops.length-1),i=Math.min(stops.length-2,Math.floor(z)),f=z-i;
      for(let k=0;k<3;k++)out[t*3+k]=Math.round(stops[i][k]*(1-f)+stops[i+1][k]*f);
    }
    return out;
  }
  const THERM=[[27,48,112],[57,117,171],[124,192,192],[240,237,188],[241,160,76],[205,69,52],[118,20,41]];
  const VOF=[[242,244,238],[190,221,218],[105,184,199],[35,129,177],[15,73,132]];
  const LUT={sequential:makeLut(SEQ),diverging:makeLut(DIV),thermal:makeLut(THERM),liquid:makeLut(VOF)};
  function validSnapshot(s){
    if(!s||!Number.isInteger(s.nx)||!Number.isInteger(s.ny)||s.nx<1||s.ny<1||!(s.lx>0)||!(s.ly>0)||!finite(s.lx)||!finite(s.ly))return false;
    const n=s.nx*s.ny;
    return !!(s.u&&s.v&&s.mask&&s.u.length===n&&s.v.length===n&&s.mask.length===n);
  }
  function sampleField(s,field,i){
    if(field==='speed') return Math.hypot(s.u[i],s.v[i]);
    const values=field==='pressure'?s.p:field==='vorticity'?s.omega:s[field];
    return values&&values.length===s.nx*s.ny?values[i]:NaN;
  }
  function fieldRange(s,field){
    let actualMin=Infinity,actualMax=-Infinity,maxSpeed=0,count=0;
    for(let i=0;i<s.nx*s.ny;i++){
      if(s.mask[i])continue;
      const speed=Math.hypot(s.u[i],s.v[i]);if(finite(speed))maxSpeed=Math.max(maxSpeed,speed);
      if(field==='mesh')continue;
      const q=field==='speed'?speed:sampleField(s,field,i);
      if(finite(q)){actualMin=Math.min(actualMin,q);actualMax=Math.max(actualMax,q);count++}
    }
    const units=FIELDS[field].units;
    if(field==='liquid'&&count&&s.liquid)return {min:0,max:1,actualMin,actualMax,maxSpeed,field,units};
    if(field==='temperature'&&count&&s.thermal)return {min:s.thermal.cold,max:s.thermal.hot,actualMin,actualMax,maxSpeed,field,units};
    if(field==='mesh'||!count)return {min:null,max:null,actualMin:null,actualMax:null,maxSpeed,field,units};
    // Signed variables are always zero-centered. All extrema are retained.
    // Degenerate all-zero fields have an exactly zero scale, not an invented range.
    const abs=Math.max(Math.abs(actualMin),Math.abs(actualMax));
    return {
      min:FIELDS[field].signed&&abs!==0?-abs:0,
      max:FIELDS[field].signed?abs:Math.max(0,actualMax),
      actualMin,actualMax,maxSpeed,field,units
    };
  }
  function colorIndex(q,stats){
    const span=stats.max-stats.min;
    if(!(span>0))return FIELDS[stats.field].signed?128:0;
    return clamp(Math.round((q-stats.min)/span*255),0,255);
  }
  function isFluid(s,x,y){
    if(!(x>=0&&y>=0&&x<s.lx&&y<s.ly))return false;
    const i=clamp(Math.floor(x/s.lx*s.nx),0,s.nx-1),j=clamp(Math.floor(y/s.ly*s.ny),0,s.ny-1);
    const n=j*s.nx+i;
    return !s.mask[n]&&finite(s.u[n])&&finite(s.v[n]);
  }
  // Bilinear interpolation of fluid cell centers only. A trajectory may not
  // pass through a solid cell or outside the computational domain.
  function velocityAt(s,x,y){
    if(!isFluid(s,x,y))return null;
    const fx=clamp(x/s.lx*s.nx-.5,0,s.nx-1),fy=clamp(y/s.ly*s.ny-.5,0,s.ny-1);
    const i0=Math.floor(fx),j0=Math.floor(fy),i1=Math.min(s.nx-1,i0+1),j1=Math.min(s.ny-1,j0+1);
    const tx=fx-i0,ty=fy-j0;
    let u=0,v=0,sum=0;
    for(let b=0;b<2;b++)for(let a=0;a<2;a++){
      const k=(b?j1:j0)*s.nx+(a?i1:i0),w=(a?tx:1-tx)*(b?ty:1-ty);
      if(!w||s.mask[k]||!finite(s.u[k])||!finite(s.v[k]))continue;
      u+=w*s.u[k];v+=w*s.v[k];sum+=w;
    }
    return sum>0?{u:u/sum,v:v/sum}:null;
  }
  function advance(s,x,y,dt,arcLength=false){
    const a=velocityAt(s,x,y);if(!a)return null;
    let aU=a.u,aV=a.v;
    if(arcLength){const q=Math.hypot(aU,aV);if(q<1e-10)return null;aU/=q;aV/=q}
    const b=velocityAt(s,x+.5*dt*aU,y+.5*dt*aV);if(!b)return null;
    let bU=b.u,bV=b.v;
    if(arcLength){const q=Math.hypot(bU,bV);if(q<1e-10)return null;bU/=q;bV/=q}
    const nx=x+dt*bU,ny=y+dt*bV;
    if(!isFluid(s,nx,ny))return null;
    return {x:nx,y:ny};
  }
  function streamline(s,x,y,direction,maxSteps=360){
    const pts=[{x,y}],ds=.42*Math.min(s.lx/s.nx,s.ly/s.ny)*direction;
    let pos={x,y};
    for(let n=0;n<maxSteps;n++){
      const next=advance(s,pos.x,pos.y,ds,true);if(!next)break;
      if(n>12&&Math.hypot(next.x-x,next.y-y)<Math.abs(ds)*.8)break;
      pts.push(next);pos=next;
    }
    return pts;
  }
  function makeScratch(canvas){
    const owner=canvas.ownerDocument||globalThis.document;
    if(owner&&typeof owner.createElement==='function')return owner.createElement('canvas');
    if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(1,1);
    return null;
  }
  class Renderer{
    constructor(canvas){
      if(!canvas||typeof canvas.getContext!=='function')throw new TypeError('CFD Studio renderer needs a canvas');
      this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});this.scratch=makeScratch(canvas);
      this.sc=this.scratch&&this.scratch.getContext('2d',{alpha:false});this.pixels=null;this.plot=null;
      this.particles=[];this.particleTime=null;this.domainKey='';this.randomState=123456789;
      this.lastStats=null;this.lastSnapshot=null;this.rangeCache=null;this.rasterCache=null;
    }
    fit(s){
      const c=this.canvas,r=c.getBoundingClientRect();
      const w=c.clientWidth||r.width,h=c.clientHeight||r.height;
      if(!(w>0&&h>0)||!this.ctx){this.plot=null;return false}
      const dpr=clamp((typeof devicePixelRatio==='number'?devicePixelRatio:1)||1,1,2.5);
      const pw=Math.max(1,Math.round(w*dpr)),ph=Math.max(1,Math.round(h*dpr));
      if(c.width!==pw)c.width=pw;if(c.height!==ph)c.height=ph;
      this.ctx.setTransform(pw/w,0,0,ph/h,0,0);
      const pad=clamp(Math.min(w,h)*.025,5,14);
      const scale=Math.max(.001,Math.min((w-2*pad)/s.lx,(h-2*pad)/s.ly));
      const width=scale*s.lx,height=scale*s.ly;
      this.plot={x:(w-width)/2,y:(h-height)/2,w:width,h:height,lx:s.lx,ly:s.ly,canvasW:w,canvasH:h};
      return true;
    }
    screen(x,y){const p=this.plot;return [p.x+x/p.lx*p.w,p.y+(1-y/p.ly)*p.h]}
    point(event){
      const p=this.plot;if(!p||!event)return null;
      const c=this.canvas,r=c.getBoundingClientRect();
      const clientX=event.clientX,clientY=event.clientY;
      if(!finite(clientX)||!finite(clientY)||!r.width||!r.height)return null;
      // Account for Canvas border and any CSS zoom; return normalized domain coordinates.
      const scaleX=r.width/(c.offsetWidth||r.width),scaleY=r.height/(c.offsetHeight||r.height);
      const x=(clientX-r.left)/scaleX-(c.clientLeft||0),y=(clientY-r.top)/scaleY-(c.clientTop||0);
      if(x<p.x||y<p.y||x>p.x+p.w||y>p.y+p.h)return null;
      return {x:clamp((x-p.x)/p.w,0,1),y:clamp(1-(y-p.y)/p.h,0,1)};
    }
    raster(s,stats){
      if(!this.scratch||!this.sc)return false;
      if(!this.pixels||this.scratch.width!==s.nx||this.scratch.height!==s.ny){
        this.scratch.width=s.nx;this.scratch.height=s.ny;this.pixels=this.sc.createImageData(s.nx,s.ny);
      }
      // A snapshot is immutable after transfer from the worker. Repaint overlays
      // or resize without rebuilding identical cell pixels.
      const previous=this.rasterCache;
      if(previous&&previous.snapshot===s&&previous.field===stats.field&&previous.min===stats.min&&previous.max===stats.max)return true;
      const p=this.pixels.data,field=stats.field,table=field==='liquid'?LUT.liquid:field==='temperature'?LUT.thermal:FIELDS[field].signed?LUT.diverging:LUT.sequential;
      for(let j=0;j<s.ny;j++)for(let i=0;i<s.nx;i++){
        const k=j*s.nx+i,idx=((s.ny-1-j)*s.nx+i)*4;
        let rgb=s.mask[k]?SOLID:field==='mesh'?PAPER:null;
        if(rgb){p[idx]=rgb[0];p[idx+1]=rgb[1];p[idx+2]=rgb[2]}
        else {
          const value=sampleField(s,field,k);
          if(finite(value)&&stats.min!==null){
            const a=colorIndex(value,stats)*3;p[idx]=table[a];p[idx+1]=table[a+1];p[idx+2]=table[a+2];
          }else{p[idx]=INVALID[0];p[idx+1]=INVALID[1];p[idx+2]=INVALID[2]}
        }
        p[idx+3]=255;
      }
      this.sc.putImageData(this.pixels,0,0);this.rasterCache={snapshot:s,field:stats.field,min:stats.min,max:stats.max};return true;
    }
    mesh(s){
      const c=this.ctx,p=this.plot;
      const di=Math.max(1,Math.ceil(2*s.nx/p.w)),dj=Math.max(1,Math.ceil(2*s.ny/p.h));
      c.lineWidth=.65;c.strokeStyle='rgba(43,76,77,.22)';c.beginPath();
      for(let i=di;i<s.nx;i+=di){const x=p.x+i*p.w/s.nx;c.moveTo(x,p.y);c.lineTo(x,p.y+p.h)}
      for(let j=dj;j<s.ny;j+=dj){const y=p.y+j*p.h/s.ny;c.moveTo(p.x,y);c.lineTo(p.x+p.w,y)}
      c.stroke();
    }
    vectors(s,stats){
      if(!(stats.maxSpeed>1e-12))return;
      const c=this.ctx,p=this.plot,dx=s.lx/s.nx,dy=s.ly/s.ny;
      const di=Math.max(1,Math.ceil(30*s.nx/p.w)),dj=Math.max(1,Math.ceil(30*s.ny/p.h));
      const maxLen=Math.min(22,.77*Math.min(di*p.w/s.nx,dj*p.h/s.ny));
      c.lineWidth=1.15;c.strokeStyle='rgba(255,255,255,.83)';c.fillStyle='rgba(255,255,255,.86)';
      c.shadowColor='rgba(0,33,39,.65)';c.shadowBlur=1.3;
      for(let j=Math.floor(dj/2);j<s.ny;j+=dj)for(let i=Math.floor(di/2);i<s.nx;i+=di){
        const k=j*s.nx+i;if(s.mask[k])continue;
        const u=s.u[k],v=s.v[k],mag=Math.hypot(u,v);
        if(!finite(mag)||mag<stats.maxSpeed*.025)continue;
        const [x,y]=this.screen((i+.5)*dx,(j+.5)*dy),len=Math.max(2,maxLen*mag/stats.maxSpeed),ux=u/mag,uy=-v/mag;
        const ax=x-len*.42*ux,ay=y-len*.42*uy,bx=x+len*.58*ux,by=y+len*.58*uy;
        c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke();
        if(len>=5){const h=Math.min(4,len*.35);c.beginPath();c.moveTo(bx,by);c.lineTo(bx-h*ux-h*.62*uy,by-h*uy+h*.62*ux);c.lineTo(bx-h*ux+h*.62*uy,by-h*uy-h*.62*ux);c.closePath();c.fill()}
      }
      c.shadowBlur=0;
    }
    streamlines(s){
      const c=this.ctx,p=this.plot,seeds=[],dx=s.lx/s.nx,dy=s.ly/s.ny;
      const m=clamp(Math.floor(p.h/17),5,22);
      // Interior seeds capture recirculation as well as inlet-connected paths.
      for(let j=0;j<m;j++)seeds.push([dx*.55,(j+.5)/m*s.ly]);
      for(const x of [.28,.52,.76])for(let j=0;j<3;j++)seeds.push([x*s.lx,(j+.5)/3*s.ly]);
      const maxSteps=clamp(Math.ceil(1.6*Math.max(s.nx,s.ny)/.42),80,420);
      c.lineWidth=1.15;c.strokeStyle='rgba(255,255,255,.74)';
      c.shadowColor='rgba(10,30,45,.75)';c.shadowBlur=1.6;
      for(const [x,y] of seeds){
        if(!isFluid(s,x,y))continue;
        const b=streamline(s,x,y,-1,maxSteps),f=streamline(s,x,y,1,maxSteps);
        if(b.length+f.length<4)continue;
        c.beginPath();let first=true;
        for(let n=b.length-1;n>=0;n--){const q=this.screen(b[n].x,b[n].y);first?(c.moveTo(q[0],q[1]),first=false):c.lineTo(q[0],q[1])}
        for(let n=1;n<f.length;n++){const q=this.screen(f[n].x,f[n].y);c.lineTo(q[0],q[1])}
        c.stroke();
      }
      c.shadowBlur=0;
    }
    random(){
      this.randomState=(Math.imul(1664525,this.randomState)+1013904223)>>>0;
      return this.randomState/4294967296;
    }
    seed(s,inlet=false){
      for(let a=0;a<30;a++){
        const x=inlet?(this.random()*.7+.15)*s.lx/s.nx:this.random()*s.lx;
        const y=this.random()*s.ly;
        if(isFluid(s,x,y))return {x,y};
      }
      return null;
    }
    tracers(s,stats){
      const key=[s.nx,s.ny,s.lx,s.ly].join('/'),t=finite(s.time)?s.time:null;
      const reset=key!==this.domainKey||t===null||this.particleTime===null||t<this.particleTime;
      const n=clamp(Math.round(this.plot.w*this.plot.h/2000),28,110);
      if(reset){this.particles=[];this.randomState=123456789}
      this.domainKey=key;
      while(this.particles.length<n)this.particles.push(this.seed(s));
      if(this.particles.length>n)this.particles.length=n;
      const dt=!reset&&t!==null?t-this.particleTime:0;
      if(dt>0&&stats.maxSpeed>0){
        // Integrate only physical elapsed time, with CFL-like bounded substeps.
        // Paused frames cannot advance time; a deliberate single solver step can.
        // A large discontinuous snapshot gap reseeds rather than implying a trajectory.
        const sub=Math.ceil(dt*stats.maxSpeed/(.42*Math.min(s.lx/s.nx,s.ly/s.ny)));
        if(sub>64)this.particles=this.particles.map(()=>this.seed(s));
        else{
          const h=dt/Math.max(1,sub);
          this.particles=this.particles.map(q=>{
            if(!q||!isFluid(s,q.x,q.y))return this.seed(s,true);
            let p=q;
            for(let i=0;i<sub;i++){p=advance(s,p.x,p.y,h,false);if(!p)return this.seed(s,true)}
            return p;
          });
        }
      }
      this.particleTime=t;
      const c=this.ctx;c.fillStyle='#ffde8a';c.strokeStyle='rgba(22,43,48,.8)';c.lineWidth=.65;
      for(const q of this.particles){
        if(!q||!isFluid(s,q.x,q.y))continue;
        const [x,y]=this.screen(q.x,q.y);c.beginPath();c.arc(x,y,2.35,0,2*Math.PI);c.fill();c.stroke();
      }
    }
    selected(options){
      if(!Number.isInteger(options.selected)||options.selected<0||!Array.isArray(options.obstacles))return;
      const ob=options.obstacles[options.selected];if(!ob)return;
      // Obstacle centroid (normalized coordinates) only; the underlying mask is
      // authoritative, so the interface does not draw substitute solid outlines.
      const x=ob.x??ob.cx,y=ob.y??ob.cy;
      if(!finite(x)||!finite(y)||x<0||y<0||x>1||y>1)return;
      const c=this.ctx,p=this.plot,[px,py]=this.screen(x*p.lx,y*p.ly);
      c.lineWidth=2;c.strokeStyle='#f4bd64';c.beginPath();c.arc(px,py,8,0,2*Math.PI);
      c.moveTo(px-12,py);c.lineTo(px-5,py);c.moveTo(px+5,py);c.lineTo(px+12,py);
      c.moveTo(px,py-12);c.lineTo(px,py-5);c.moveTo(px,py+5);c.lineTo(px,py+12);c.stroke();
    }
    probe(probe){
      const x=probe&&probe.x,y=probe&&probe.y,p=this.plot;
      if(!finite(x)||!finite(y)||x<0||x>1||y<0||y>1)return;
      const c=this.ctx,[px,py]=this.screen(x*p.lx,y*p.ly);
      c.lineWidth=1.5;c.strokeStyle='#fff';c.fillStyle='#a95031';
      c.beginPath();c.arc(px,py,5.5,0,Math.PI*2);c.fill();c.stroke();
      c.lineWidth=1;c.strokeStyle='#fff';c.beginPath();
      c.moveTo(px-9,py);c.lineTo(px+9,py);c.moveTo(px,py-9);c.lineTo(px,py+9);c.stroke();
    }
    clear(){
      if(!this.ctx)return;
      const c=this.canvas;this.ctx.setTransform(1,0,0,1,0,0);this.ctx.fillStyle='#edf3f0';
      this.ctx.fillRect(0,0,c.width,c.height);this.plot=null;this.particleTime=null;this.particles=[];this.rangeCache=null;this.rasterCache=null;this.lastSnapshot=null;
    }
    // Marching squares on actual cell-centre α values, linear crossing
    // interpolation. This is only a contour of the computed field, not a
    // geometrically reconstructed interface used by the solver.
    interfaceContour(s){
      if(!s.liquid)return;
      const c=this.ctx,alpha=s.liquid,dx=s.lx/s.nx,dy=s.ly/s.ny;
      c.save();c.lineWidth=1.25;c.strokeStyle='rgba(248,255,250,.96)';c.shadowColor='rgba(9,39,54,.95)';c.shadowBlur=2;c.beginPath();
      for(let j=0;j<s.ny-1;j++)for(let i=0;i<s.nx-1;i++){
        const k=j*s.nx+i,a0=alpha[k],a1=alpha[k+1],a2=alpha[k+s.nx+1],a3=alpha[k+s.nx];if((a0>=.5)===(a1>=.5)&&(a0>=.5)===(a2>=.5)&&(a0>=.5)===(a3>=.5))continue;const v=[a0,a1,a2,a3];
        const corners=[[(i+.5)*dx,(j+.5)*dy],[(i+1.5)*dx,(j+.5)*dy],[(i+1.5)*dx,(j+1.5)*dy],[(i+.5)*dx,(j+1.5)*dy]];
        let hits=[];for(let e=0;e<4;e++){const q=(e+1)%4,a=v[e],b=v[q];if((a>=.5)===(b>=.5))continue;const t=(.5-a)/(b-a),x=corners[e][0]+t*(corners[q][0]-corners[e][0]),y=corners[e][1]+t*(corners[q][1]-corners[e][1]);hits.push(this.screen(x,y));}
        const seg=(a,b)=>{c.moveTo(...a);c.lineTo(...b);};if(hits.length===2)seg(hits[0],hits[1]);else if(hits.length===4){const center=(v[0]+v[1]+v[2]+v[3])*.25;if((center>=.5)===(v[0]>=.5)){seg(hits[0],hits[1]);seg(hits[2],hits[3]);}else{seg(hits[0],hits[3]);seg(hits[1],hits[2]);}}
      }
      c.stroke();c.restore();
    }
    inertialParticles(s){
      if(!s.particles)return;const ctx=this.ctx,arr=s.particles;ctx.save();
      for(let i=0;i<arr.length;i+=5){const state=arr[i+4];if(state===2||state===3)continue;const[x,y]=this.screen(arr[i],arr[i+1]);ctx.beginPath();ctx.arc(x,y,state===1?2.6:3.2,0,Math.PI*2);ctx.fillStyle=state===1?'#e8a73e':'#fff4c5';ctx.strokeStyle='#522f1c';ctx.lineWidth=1.1;ctx.fill();ctx.stroke();}
      ctx.restore();
    }
    draw(snapshot,options={}){
      const opts=Object.assign({field:'speed',vectors:true,streamlines:true,tracers:false,obstacles:[],selected:-1,paused:false,probe:null},options||{});
      if(!Object.prototype.hasOwnProperty.call(FIELDS,opts.field))opts.field='speed';
      if(!validSnapshot(snapshot)){
        this.clear();this.lastSnapshot=null;
        return {min:null,max:null,field:opts.field,units:FIELDS[opts.field].units,maxSpeed:0};
      }
      const s=snapshot;
      if(this.rangeCache?.snapshot!==s||this.rangeCache.field!==opts.field)this.rangeCache={snapshot:s,field:opts.field,stats:fieldRange(s,opts.field)};
      const stats={...this.rangeCache.stats};
      if(opts.range && finite(opts.range.min) && finite(opts.range.max) && opts.range.min<=opts.range.max && opts.field!=='mesh'){stats.min=opts.range.min;stats.max=opts.range.max;}
      this.lastStats=stats;this.lastSnapshot=s;
      if(!this.fit(s))return stats;
      const c=this.ctx,p=this.plot;
      c.fillStyle='#edf3f0';c.fillRect(0,0,p.canvasW,p.canvasH);
      c.fillStyle='#f3f6f5';c.fillRect(p.x,p.y,p.w,p.h);
      c.imageSmoothingEnabled=false;
      if(this.raster(s,stats))c.drawImage(this.scratch,p.x,p.y,p.w,p.h);
      c.save();c.beginPath();c.rect(p.x,p.y,p.w,p.h);c.clip();
      if(opts.field==='mesh')this.mesh(s);
      else{
        if(opts.streamlines&&stats.maxSpeed>0)this.streamlines(s);
        if(opts.vectors)this.vectors(s,stats);
      }
      if(opts.tracers)this.tracers(s,stats);
      else{this.particleTime=null;this.particles=[]}
      if(opts.interfaceLine!==false)this.interfaceContour(s);if(opts.inertial!==false)this.inertialParticles(s);this.selected(opts);this.probe(opts.probe);
      c.restore();
      c.strokeStyle='#64827d';c.lineWidth=1;c.strokeRect(p.x+.5,p.y+.5,Math.max(0,p.w-1),Math.max(0,p.h-1));
      return stats;
    }
  }
  return {Renderer,fieldRange,velocityAt,advance,streamline,palettes:{sequential:SEQ,diverging:DIV}};
});
