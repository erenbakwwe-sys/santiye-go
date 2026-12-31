"""Doku boyama: her pikselin 3 boyutlu yerini bilerek boyar (PS2 dönemi el boyaması görünümü)."""
import numpy as np
from PIL import Image, ImageFilter
from parts import noise,fbm,smooth01
def raster(F,UV,attrs,size):
    """attrs: (nköşe,k). döner: (size,size,k), maske"""
    k=attrs.shape[1]; img=np.zeros((size,size,k)); mk=np.zeros((size,size),bool)
    for f,uv in zip(F,UV):
        q=uv*size-.5
        for t in ((0,1,2),(0,2,3)):
            a,b,c=q[list(t)]; x0,y0=np.floor(np.minimum(np.minimum(a,b),c)).astype(int); x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)
            x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,size-1),min(y1,size-1)
            if x1<x0 or y1<y0: continue
            d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
            if abs(d)<1e-9: continue
            X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); l0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d; l1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d; l2=1-l0-l1
            m=(l0>=-.02)&(l1>=-.02)&(l2>=-.02)
            if not m.any(): continue
            A=attrs[f[list(t)]]; val=l0[m][:,None]*A[0]+l1[m][:,None]*A[1]+l2[m][:,None]*A[2]; img[Y[m],X[m]]=val; mk[Y[m],X[m]]=1
    return img,mk
def dilate(im,mk,n=6):
    for _ in range(n):
        acc=np.zeros_like(im); c=np.zeros(mk.shape)
        for dy,dx in ((0,1),(1,0),(0,-1),(-1,0)):
            m=np.roll(mk,(dy,dx),(0,1)); acc+=np.roll(im,(dy,dx),(0,1))*m[...,None]; c+=m
        n_=(~mk)&(c>0); im[n_]=acc[n_]/c[n_][:,None]; mk=mk|n_
    return im
def bake(part,size,fn,extra,path,ss=2):
    """extra: köşe başına ek nitelikler (n,ao,çukurluk). fn(P,n,ao,cav)->rgb[0..1]"""
    a=np.concatenate([part.P,extra],1); im,mk=raster(part.F,part.UV,a,size*ss); o=np.zeros((size*ss,size*ss,3)); p=im[mk]
    o[mk]=np.clip(fn(p[:,:3],p[:,3:6],p[:,6],p[:,7]),0,1); o=dilate(o,mk,8)
    save(o,path,size)
def save(o,path,size=None):
    i=Image.fromarray((np.clip(o[::-1],0,1)*255+.5).astype('uint8')); 
    if size and i.size[0]!=size: i=i.resize((size,size*i.size[1]//i.size[0]),Image.LANCZOS)
    i.save(path)
C=lambda *a:np.array(a,float)
def mix(a,b,t): t=np.asarray(t)[...,None]; return a*(1-t)+b*t
