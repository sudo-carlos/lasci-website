// Educational two-relaxation-time D2Q9 solver, uniform velocity inlet, pressure outlet,
// free-slip channel walls, half-way bounceback on fixed obstacles. Lattice units.
// The cross-stream obstacle width D, U and nu define Reynolds number.
#include <array>
#include <vector>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <algorithm>
#include <fstream>
#include <iostream>
#include <iomanip>
using namespace std;
constexpr int cx[9]={0,1,0,-1,0,1,-1,-1,1},cy[9]={0,0,1,0,-1,1,1,-1,-1},opp[9]={0,3,4,1,2,7,8,5,6},flipY[9]={0,1,4,3,2,8,7,6,5};
constexpr float wt[9]={4.f/9,1.f/9,1.f/9,1.f/9,1.f/9,1.f/36,1.f/36,1.f/36,1.f/36};
constexpr float U=.08f;
struct Cell{float f[9];};
struct Mac{float r,u,v;};
inline Mac macro(const Cell& a){
 float R=a.f[0]+a.f[1]+a.f[2]+a.f[3]+a.f[4]+a.f[5]+a.f[6]+a.f[7]+a.f[8];
 return {R,(a.f[1]-a.f[3]+a.f[5]-a.f[6]-a.f[7]+a.f[8])/R,(a.f[2]-a.f[4]+a.f[5]+a.f[6]-a.f[7]-a.f[8])/R};
}
inline Cell equilibrium(float r,float u,float v){
 Cell a;float us=1.5f*(u*u+v*v);
 for(int q=0;q<9;q++){float z=cx[q]*u+cy[q]*v;a.f[q]=wt[q]*r*(1+3*z+4.5f*z*z-us);}
 return a;
}
inline bool solidShape(const string& shape,float x,float y){
 if(shape=="circle")return x*x+y*y<=.25f;
 if(shape=="square")return fabsf(x)<=.5f&&fabsf(y)<=.5f;
 if(shape=="diamond")return fabsf(x)+fabsf(y)<=.5f;
 if(shape=="tri-tip"||shape=="tri-base"){
   // Equilateral triangle, same frontal width D. Centroid at origin.
   if(shape=="tri-base")x=-x;
   const float h=sqrtf(3.f)/2, tip=-2*h/3,base=h/3;
   return x>=tip&&x<=base&&fabsf(y)<=.5f*(x-tip)/h;
 }
 return false;
}
inline unsigned char quant(float a,float lo,float hi){return (unsigned char)lroundf(255*clamp((a-lo)/(hi-lo),0.f,1.f));}
int main(int argc,char**argv){
 if(argc<5)return 2;string shape=argv[1],key=argv[4];int Re=atoi(argv[2]),D=atoi(argv[3]);
 int NX=16*D,NY=8*D,x0=4*D,y0=4*D;int cropX=2*D,cropY=D,W=12*D/2,H=6*D/2;
 int maxSteps=argc>5?atoi(argv[5]):int(60*D/U+.5f),stride=int(.5f*D/U+.5f),probeStride=int(.1f*D/U+.5f);
 const int N=NX*NY;float nu=U*D/Re,tau=.5f+3*nu,omega=1/tau,omegaMinus=1/(.5f+(3.f/16)/(tau-.5f));
 vector<Cell> A(N),B(N);vector<unsigned char> mask(N);vector<array<int,9>> dest(N);vector<Mac> macros(N);
 int solids=0;for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){
  const int k=y*NX+x;float xx=(x+.5f-x0)/D,yy=(y+.5f-y0)/D;
  mask[k]=solidShape(shape,xx,yy);if(mask[k])solids++;
  float v=.035f*U*expf(-((xx-1.1f)*(xx-1.1f)+yy*yy)/.7f);
  A[k]=equilibrium(1,mask[k]?0:U,mask[k]?0:v);B[k]=A[k];
 }
 // Precompute streaming targets, using a negative index for a solid-wall link.
 // Reflection at top/bottom is specular (free slip); all other missing x-links
 // are reconstructed at the velocity/pressure boundaries.
 for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){
  int k=y*NX+x;for(int q=0;q<9;q++){
   int xx=x+cx[q],yy=y+cy[q],dir=q;
   if(xx<0||xx>=NX){dest[k][q]=-1;continue;}
   if(yy<0||yy>=NY){yy=y;dir=flipY[q];}
   int kk=yy*NX+xx;
   if(mask[kk])dest[k][q]=-2;else dest[k][q]=9*kk+dir;
  }
 }
 ofstream raw(key+".raw",ios::binary),forces(key+".csv"),info(key+".info");
 if(!raw||!forces||!info)return 3;
 info<<NX<<" "<<NY<<" "<<D<<" "<<cropX<<" "<<cropY<<" "<<W<<" "<<H<<" "<<stride<<" "<<probeStride<<" "<<U<<" "<<nu<<" "<<tau<<" "<<omegaMinus<<" "<<solids<<"\n";
 forces<<"t,cd,cl,probe,maxU,minR,maxR\n";
 int frames=0; double dxForce=0,dyForce=0;float maxU=0,minR=1,maxR=1;
 vector<unsigned char> frame(W*H*3);
 auto output=[&](int step,bool saveFrame){
  maxU=0;minR=1;maxR=1;
  for(int k=0;k<N;k++){
   macros[k]=mask[k]?Mac{1,0,0}:macro(A[k]);if(!mask[k]){auto m=macros[k];if(!isfinite(m.r)||!isfinite(m.u)||!isfinite(m.v)||m.r<.5f||m.r>1.5f){cerr<<"unstable "<<key<<" step "<<step<<"\n";exit(4);}maxU=max(maxU,sqrtf(m.u*m.u+m.v*m.v));minR=min(minR,m.r);maxR=max(maxR,m.r);}
  }
  const Mac m=macros[y0*NX+x0+3*D];
  double scale=.5*U*U*D;forces<<setprecision(8)<<step*double(U)/D<<","<<dxForce/scale<<","<<dyForce/scale<<","<<m.v/U<<","<<maxU/U<<","<<minR<<","<<maxR<<"\n";
  if(!saveFrame)return;
  for(int j=0;j<H;j++)for(int i=0;i<W;i++){
   int x=cropX+2*i,y=cropY+2*(H-1-j),k=y*NX+x;
   Mac m=macros[k];float ux=m.u,uy=m.v;
   float vort=((macros[k+1].v-macros[k-1].v)-(macros[k+NX].u-macros[k-NX].u))*.5f*D/U;
   float vel=sqrtf(ux*ux+uy*uy)/U;
   float cp=(2.f/3.f)*(m.r-1)/(U*U);
   int idx=j*W+i;frame[idx]=quant(vort,-3.5f,3.5f);frame[W*H+idx]=quant(vel,0,1.8f);frame[2*W*H+idx]=quant(cp,-2.5f,2.5f);
  }
  raw.write((char*)frame.data(),frame.size());frames++;
 };
 output(0,true);
 for(int step=1;step<=maxSteps;step++){
  double fx=0,fy=0;
  // Push post-collision populations into disjoint destination slots.
  
  for(int k=0;k<N;k++){
   if(mask[k])continue;
   const Cell& a=A[k];Mac m=macro(a);float ux=m.u,uy=m.v,r=m.r;
   const Cell eq=equilibrium(r,ux,uy);
   float post[9];post[0]=a.f[0]-omega*(a.f[0]-eq.f[0]);
   // TRT relaxation of symmetric and antisymmetric distribution pairs.
   for(int q=1;q<=4;q++){
     // opposite pairs are 1/3, 2/4, 5/7, 6/8
     int i=q<=2?q:q+2,j=opp[i];float di=a.f[i]-eq.f[i],dj=a.f[j]-eq.f[j];
     float plus=.5f*omega*(di+dj),minus=.5f*omegaMinus*(di-dj);
     post[i]=a.f[i]-plus-minus;post[j]=a.f[j]-plus+minus;
   }
   for(int q=0;q<9;q++){
    int dst=dest[k][q];
    if(dst>=0)B[dst/9].f[dst%9]=post[q];
    else if(dst==-2){B[k].f[opp[q]]=post[q];fx+=2.0*post[q]*cx[q];fy+=2.0*post[q]*cy[q];}
   }
  }
  // Zou–He velocity inlet (uniform streamwise velocity) and pressure outlet.
  // Extrapolate transverse outlet velocity from the adjacent interior cell.
  for(int y=0;y<NY;y++){
   Cell& a=B[y*NX];float u=U,v=0;
   float rho=(a.f[0]+a.f[2]+a.f[4]+2*(a.f[3]+a.f[6]+a.f[7]))/(1-u);
   a.f[1]=a.f[3]+2.f/3*rho*u;
   a.f[5]=a.f[7]+.5f*(a.f[4]-a.f[2])+rho*u/6+.5f*rho*v;
   a.f[8]=a.f[6]+.5f*(a.f[2]-a.f[4])+rho*u/6-.5f*rho*v;
   Cell& b=B[y*NX+NX-1];rho=1;
   u=-1+(b.f[0]+b.f[2]+b.f[4]+2*(b.f[1]+b.f[5]+b.f[8]))/rho;
   v=macro(B[y*NX+NX-2]).v;
   b.f[3]=b.f[1]-2.f/3*rho*u;
   b.f[6]=b.f[8]+.5f*(b.f[4]-b.f[2])-rho*u/6+.5f*rho*v;
   b.f[7]=b.f[5]+.5f*(b.f[2]-b.f[4])-rho*u/6-.5f*rho*v;
  }
  // Smooth outer 2D sponge, outside the rendered field, damps pressure reflections.
  // Blending targets the uniform upstream equilibrium; it is not a physical wall.
  const Cell farEq=equilibrium(1,U,0);
  for(int y=0;y<NY;y++)for(int x=14*D;x<NX;x++){
   float z=(x-14*D)/float(2*D-1),sigma=.075f*z*z;
   for(int q=0;q<9;q++)B[y*NX+x].f[q]=(1-sigma)*B[y*NX+x].f[q]+sigma*farEq.f[q];
  }
  A.swap(B);dxForce=fx;dyForce=fy;
  if(step%stride==0||step%probeStride==0)output(step,step%stride==0);
 }
 info<<frames<<"\n";cerr<<key<<" frames="<<frames<<" maxU/U="<<maxU/U<<" rho=["<<minR<<","<<maxR<<"]\n";
}
