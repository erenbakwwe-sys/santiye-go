"""Beton dökülme simülasyonu: viskoplastik (Bingham) MLS-MPM, parçacıktan ağa. GPU gerekmez.
python tools/simule.py hücre_m kare klasör  -> W/klasör/KKKK.npz (v,f)"""
import sys,time; sys.path[:0]=[__file__.rsplit('/tools',1)[0]+'/scenes']
from ortak import *
import kalip, numba as nb
from skimage.measure import marching_cubes; from scipy.ndimage import gaussian_filter
from mathutils.bvhtree import BVHTree
dx,nf,ad=float(sys.argv[1]),int(sys.argv[2]),sys.argv[3]; OUT=f'{W}/{ad}'; os.makedirs(OUT,exist_ok=True)
S=sahne(); A=usta(); kalip.poz1(A,0); bpy.context.view_layer.update(); D=bpy.context.evaluated_depsgraph_get(); Vs=[];Fs=[]
for o in A.rig.children:
    if o.name.split('_',1)[1] in('pantolon','ayakkabi_l','ayakkabi_r','konc_l','konc_r'):
        e=o.evaluated_get(D); me=e.to_mesh(); b=len(Vs); Vs+=[e.matrix_world@v.co for v in me.vertices]; Fs+=[[b+i for i in p.vertices] for p in me.polygons]; e.to_mesh_clear()
T=BVHTree.FromPolygons(Vs,Fs); PAD=3; X,Y0,Y1=kalip.X,kalip.Y0,kalip.Y1; ORG=np.array([-X,Y0,0.])-PAD*dx; TOP=1.75; G=tuple(int(np.ceil(q/dx))+2*PAD+1 for q in(2*X,Y1-Y0,TOP)); print('ızgara',G,flush=True)
SN=np.zeros((*G,3),'f4'); SM=np.zeros(G,'u1')   # bacak: içerideki düğümler ve yüzey normali
for i in range(G[0]):
    for j in range(G[1]):
        for k in range(int(.75/dx)+PAD):
            p=V(ORG+np.array([i,j,k])*dx); q,n,_,d=T.find_nearest(p,.06)
            if q is not None and ((p-q).dot(n)<0 or d<.35*dx): SM[i,j,k]=1; SN[i,j,k]=n
NT=nb.get_num_threads(); C0=14.; NU=.030; TY=.32; NUM=.20; MAXN=900000; RH,RD=[float(q) for q in os.environ.get('RH','.06,9.2').split(',')]
@nb.njit(parallel=True,fastmath=True)
def adim(n,x,v,C,J,gv,gm,tv,tm,dt,dx,ORG,SM,SN,PAD,NT,nx,ny,nz):
    inv=1/dx; ch=(n+NT-1)//NT
    for th in nb.prange(NT):
        tv[th,:,:,:,:]=0.; tm[th,:,:,:]=0.
        for p in range(th*ch,min(n,(th+1)*ch)):
            fx=(x[p,0]-ORG[0])*inv; fy=(x[p,1]-ORG[1])*inv; fz=(x[p,2]-ORG[2])*inv; bi=int(fx-.5);bj=int(fy-.5);bk=int(fz-.5); ax=fx-bi;ay=fy-bj;az=fz-bk
            wx=(.5*(1.5-ax)**2,.75-(ax-1)**2,.5*(ax-.5)**2); wy=(.5*(1.5-ay)**2,.75-(ay-1)**2,.5*(ay-.5)**2); wz=(.5*(1.5-az)**2,.75-(az-1)**2,.5*(az-.5)**2)
            c=C[p]; tr=(c[0,0]+c[1,1]+c[2,2])/3; s=0.
            for a in range(3):
                for b in range(3): q=.5*(c[a,b]+c[b,a])-(tr if a==b else 0.); s+=q*q
            g=np.sqrt(2*s); nu=min(NUM,NU+TY/(g+1.2)); pr=C0*C0*(1-J[p]); k4=-dt*4*inv*inv
            m00=c[0,0]+k4*(2*nu*(c[0,0]-tr)-pr); m11=c[1,1]+k4*(2*nu*(c[1,1]-tr)-pr); m22=c[2,2]+k4*(2*nu*(c[2,2]-tr)-pr)
            a01=k4*nu*(c[0,1]+c[1,0]); a02=k4*nu*(c[0,2]+c[2,0]); a12=k4*nu*(c[1,2]+c[2,1])
            for i in range(3):
                for j in range(3):
                    for k in range(3):
                        w=wx[i]*wy[j]*wz[k]; d0=(i-ax)*dx;d1=(j-ay)*dx;d2=(k-az)*dx; I,Q,K=bi+i,bj+j,bk+k
                        tm[th,I,Q,K]+=w; tv[th,I,Q,K,0]+=w*(v[p,0]+m00*d0+(c[0,1]+a01)*d1+(c[0,2]+a02)*d2); tv[th,I,Q,K,1]+=w*(v[p,1]+(c[1,0]+a01)*d0+m11*d1+(c[1,2]+a12)*d2); tv[th,I,Q,K,2]+=w*(v[p,2]+(c[2,0]+a02)*d0+(c[2,1]+a12)*d1+m22*d2)
    for i in nb.prange(nx):
        for j in range(ny):
            for k in range(nz):
                m=0.;a=0.;b=0.;c_=0.
                for th in range(NT): m+=tm[th,i,j,k]; a+=tv[th,i,j,k,0]; b+=tv[th,i,j,k,1]; c_+=tv[th,i,j,k,2]
                if m>0:
                    a/=m;b/=m;c_=c_/m-9.81*dt
                    if SM[i,j,k]:
                        n0,n1,n2=SN[i,j,k]; q=a*n0+b*n1+c_*n2
                        if q<0: a-=q*n0;b-=q*n1;c_-=q*n2
                        a*=.90;b*=.90;c_*=.90
                    if i<=PAD: a=max(a,0.);b*=.97;c_*=.97
                    if i>=nx-1-PAD: a=min(a,0.);b*=.97;c_*=.97
                    if j<=PAD: b=max(b,0.);a*=.97;c_*=.97
                    if j>=ny-1-PAD: b=min(b,0.);a*=.97;c_*=.97
                    if k<=PAD: c_=max(c_,0.);a*=.90;b*=.90
                gv[i,j,k,0]=a;gv[i,j,k,1]=b;gv[i,j,k,2]=c_;gm[i,j,k]=m
    lo=(ORG[0]+(PAD-.4)*dx,ORG[1]+(PAD-.4)*dx,ORG[2]+(PAD-.4)*dx); hi=(ORG[0]+(nx-1-PAD+.4)*dx,ORG[1]+(ny-1-PAD+.4)*dx,ORG[2]+(nz-3)*dx)
    for p in nb.prange(n):
        fx=(x[p,0]-ORG[0])*inv; fy=(x[p,1]-ORG[1])*inv; fz=(x[p,2]-ORG[2])*inv; bi=int(fx-.5);bj=int(fy-.5);bk=int(fz-.5); ax=fx-bi;ay=fy-bj;az=fz-bk
        wx=(.5*(1.5-ax)**2,.75-(ax-1)**2,.5*(ax-.5)**2); wy=(.5*(1.5-ay)**2,.75-(ay-1)**2,.5*(ay-.5)**2); wz=(.5*(1.5-az)**2,.75-(az-1)**2,.5*(az-.5)**2)
        v0=0.;v1=0.;v2=0.;c00=0.;c01=0.;c02=0.;c10=0.;c11=0.;c12=0.;c20=0.;c21=0.;c22=0.;den=0.
        for i in range(3):
            for j in range(3):
                for k in range(3):
                    w=wx[i]*wy[j]*wz[k]; I,Q,K=bi+i,bj+j,bk+k; a=w*gv[I,Q,K,0];b=w*gv[I,Q,K,1];c_=w*gv[I,Q,K,2]; d0=i-ax;d1=j-ay;d2=k-az; v0+=a;v1+=b;v2+=c_; den+=w*gm[I,Q,K]
                    c00+=a*d0;c01+=a*d1;c02+=a*d2;c10+=b*d0;c11+=b*d1;c12+=b*d2;c20+=c_*d0;c21+=c_*d1;c22+=c_*d2
        q=4*inv; C[p,0,0]=c00*q;C[p,0,1]=c01*q;C[p,0,2]=c02*q;C[p,1,0]=c10*q;C[p,1,1]=c11*q;C[p,1,2]=c12*q;C[p,2,0]=c20*q;C[p,2,1]=c21*q;C[p,2,2]=c22*q
        v[p,0]=v0;v[p,1]=v1;v[p,2]=v2; J[p]*=1+dt*(c00+c11+c22)*q; J[p]+=RH*(min(1.,RD/max(den,1e-6))-J[p])   # hacim yoğunluktan düzeltilir, beton şişmez
        J[p]=min(max(J[p],.6),1.0)
        for a_ in range(3): x[p,a_]=min(max(x[p,a_]+dt*v[p,a_],lo[a_]),hi[a_])
@nb.njit(parallel=True,fastmath=True)
def yogun(n,x,h,o,sh,R,g):
    ch=(n+3)//4
    for th in nb.prange(4):
        for p in range(th*ch,min(n,(th+1)*ch)):
            a=(x[p,0]-o[0])/h;b=(x[p,1]-o[1])/h;c=(x[p,2]-o[2])/h; r=int(R)+1
            for i in range(max(0,int(a)-r),min(sh[0],int(a)+r+2)):
                for j in range(max(0,int(b)-r),min(sh[1],int(b)+r+2)):
                    for k in range(max(0,int(c)-r),min(sh[2],int(c)+r+2)):
                        q=1-((i-a)**2+(j-b)**2+(k-c)**2)/(R*R)
                        if q>0: g[th,i,j,k]+=q*q*q
def puruzsuz(v,f,it=16):
    import scipy.sparse as sp; e=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); n=len(v); L=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(n,n)).tocsr(); L.data[:]=1; d=np.maximum(np.asarray(L.sum(1)).ravel(),1)[:,None]
    for i in range(it): v=v+(.55 if i%2==0 else -.50)*((L@v)/d-v)   # hacmi koruyan (Taubin) yumuşatma
    return v
x=np.zeros((MAXN,3));v=np.zeros((MAXN,3));C=np.zeros((MAXN,3,3));J=np.ones(MAXN); gv=np.zeros((*G,3));gm=np.zeros(G);tv=np.zeros((NT,*G,3));tm=np.zeros((NT,*G)); n=0; rng=np.random.default_rng(4); pv=dx**3/8; dt=min(.28*dx/C0,.16*dx*dx/NUM); alt=int(np.ceil(1/30/dt)); dt=1/30/alt; print('adım/kare',alt,flush=True); t0=time.time(); borc=0.; AG=np.array(kalip.AGIZ); ONCE=6; h=dx*.62
V0=np.array([-.20,-.10,-1.35]); mc=None
for f in range(-ONCE,nf):
    for s in range(alt):
        tt=(f+s/alt)/30; borc+=(.0095*(1+.30*math.sin(tt*9.3)+.18*math.sin(tt*23+1)))*dt/pv; k=int(borc)
        if k and n+k<MAXN:
            borc-=k; r=np.sqrt(rng.random(k)); a=rng.random(k)*2*np.pi; cx=.016*math.sin(tt*7.1)+.010*math.sin(tt*17); cy=.018*math.sin(tt*5.3+2); rx=.037+.006*math.sin(tt*11); ry=.043+.007*math.sin(tt*8+1)
            x[n:n+k]=AG+np.stack([r*np.cos(a)*rx+cx,r*np.sin(a)*ry+cy,rng.random(k)*dt*-V0[2]],1); v[n:n+k]=V0+rng.normal(0,.008,(k,3)); C[n:n+k]=0; J[n:n+k]=1; n+=k
        adim(n,x,v,C,J,gv,gm,tv,tm,dt,dx,ORG,SM,SN,PAD,NT,*G)
    if f<0: continue
    o=np.array([-X,Y0,0])-3*h; sh=tuple(int(q/h)+8 for q in(2*X,Y1-Y0,TOP+.1)); gg=np.zeros((4,*sh),np.float32); yogun(n,x,h,o,sh,2.5*dx/h,gg); g=gaussian_filter(gg.sum(0),1.35); iv=3.0
    vv,ff,_,_=marching_cubes(g,iv); vv=puruzsuz(vv,ff); vv=vv*h+o; vv[:,0]=np.clip(vv[:,0],-X,X); vv[:,1]=np.clip(vv[:,1],Y0,Y1); vv[:,2]=np.maximum(vv[:,2],0)
    np.savez_compressed(f'{OUT}/{f:04d}.npz',v=vv.astype('f4'),f=ff.astype('i4'))
    if f%10==0: q=x[:n]; pz=q[(np.abs(q[:,0]+.35)<.15),2]; print(f'KARE beklenen={n*pv/(2*X*(Y1-Y0)):.3f} orta={2*np.median(pz) if len(pz)>50 else 0:.3f} {f} n={n} ağ={len(vv)} sol seviye={np.percentile(pz,98) if len(pz)>50 else 0:.3f} sağ={np.percentile(q[np.abs(q[:,0]-.5)<.08,2],98) if (np.abs(q[:,0]-.5)<.08).sum()>50 else 0:.3f} hız={np.abs(v[:n]).max():.1f} {time.time()-t0:.0f}sn',flush=True)
