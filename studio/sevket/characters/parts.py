"""Karakter parçaları: her köşe temel insan modeline (W matrisiyle) bağlıdır. Böylece mimik hedefleri ve
iskelet ağırlıkları kıyafete, bıyığa, kaşa kendiliğinden geçer."""
import numpy as np, scipy.sparse as sp
from scipy.ndimage import map_coordinates
from mathutils.bvhtree import BVHTree
from mathutils import Vector
N=19158
_r=np.random.default_rng(7); _vol=_r.random((32,32,32))
def noise(p,s,seed=0): 
    q=(np.asarray(p)/s+seed*7.31).T; return map_coordinates(_vol,q,order=1,mode='grid-wrap')*2-1
def fbm(p,s,o=3,seed=0): return sum(noise(p,s/2**i,seed+i)/2**i for i in range(o))/1.75
def smooth01(a,b,x): t=np.clip((np.asarray(x)-a)/(b-a),0,1); return t*t*(3-2*t)
def normals(P,F):
    a=P[F[:,2]]-P[F[:,0]]; b=P[F[:,3]]-P[F[:,1]]; n=np.cross(a,b); o=np.zeros_like(P)
    for i in range(4): np.add.at(o,F[:,i],n)
    return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)
def edges(F): 
    e=np.sort(np.concatenate([F[:,[i,(i+1)%4]] for i in range(4)]),1); e=e[e[:,0]!=e[:,1]]; return np.unique(e,axis=0,return_counts=True)
def lap(n,e): 
    A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(n,n)).tocsr(); d=np.asarray(A.sum(1)).ravel(); return sp.diags(1/np.maximum(d,1))@A,d
def relax(P,F,it,lam=.5,bit=6,pin=None):
    e,c=edges(F); L,_=lap(len(P),e); be=e[c==1]; bv=np.unique(be); P=P.copy()
    if len(be):
        Lb,_=lap(len(P),be)
        for _ in range(bit): P[bv]=(P*.5+(Lb@P)*.5)[bv]
    m=np.ones(len(P),bool); m[bv]=0
    if pin is not None: m&=~pin
    for _ in range(it): Q=L@P; P[m]=P[m]*(1-lam)+Q[m]*lam
    return P
class Part:
    def __init__(s,name,P,F,UV,W,mat,**kw): s.name,s.P,s.F,s.UV,s.W,s.mat,s.kw=name,P,F,UV,W,mat,kw
def shell(name,v,F,UV,sel,mat,sub=1,off=.01,it=6,bit=6,lam=.5,push=None,taper=0,**kw):
    """v: tüm köşeler, sel: yüz maskesi. push(P,n)->ek kaydırma"""
    F=F[sel]; UV=UV[sel]; u,inv=np.unique(F,return_inverse=True); F=inv.reshape(F.shape)
    W=sp.csr_matrix((np.ones(len(u)),(np.arange(len(u)),u)),(len(u),N))
    for _ in range(sub): W,F,UV=subdiv(W,F,UV)
    P=relax(W@v,F,it,lam,bit); n=normals(P,F); o=off(P) if callable(off) else np.full(len(P),off)
    if taper:
        from scipy.spatial import cKDTree
        e,c=edges(F); d=cKDTree(P[np.unique(e[c==1])]).query(P)[0]; o=o*np.sqrt(smooth01(0,taper,d))-.0015*(d<1e-6)
    P=P+n*o[:,None]
    if push is not None: P=P+push(P,n)
    return Part(name,P,F,UV,W,mat,**kw)
def subdiv(W,F,UV):
    n=W.shape[0]; e,_=edges(F); idx={(a,b):i for i,(a,b) in enumerate(map(tuple,e))}
    E=np.array([[idx.get((min(f[i],f[(i+1)%4]),max(f[i],f[(i+1)%4])),-1) for i in range(4)] for f in F])
    We=(W[e[:,0]]+W[e[:,1]])*.5; C=sp.csr_matrix((np.full(F.size,.25),(np.repeat(np.arange(len(F)),4),F.ravel())),(len(F),n))@W
    W2=sp.vstack([W,We,C]).tocsr(); m=np.where(E>=0,n+E,F); c=n+len(e)+np.arange(len(F)); o=[];uv=[]; uc=UV.mean(1)
    for i in range(4):
        p=(i-1)%4; o.append(np.stack([F[:,i],m[:,i],c,m[:,p]],1)); uv.append(np.stack([UV[:,i],(UV[:,i]+UV[:,(i+1)%4])/2,uc,(UV[:,i]+UV[:,p])/2],1))
    return W2,np.concatenate(o),np.concatenate(uv)
class Binder:
    def __init__(s,v,F): s.v=v; s.tri=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]); s.t=BVHTree.FromPolygons([Vector(x) for x in v],s.tri.tolist())
    def bind(s,P):
        r=[];c=[];w=[]
        for i,p in enumerate(P):
            q,_,ti,_=s.t.find_nearest(Vector(p)); t=s.tri[ti]; a,b,d=s.v[t]; e0,e1,e2=b-a,d-a,np.array(q)-a
            G=np.array([[e0@e0,e0@e1],[e0@e1,e1@e1]]); 
            try: y=np.linalg.solve(G,[e2@e0,e2@e1])
            except np.linalg.LinAlgError: y=np.zeros(2)
            r+=[i]*3; c+=list(t); w+=[1-y.sum(),*y]
        return sp.csr_matrix((w,(r,c)),(len(P),N))
    def ray(s,o,d): return s.t.ray_cast(Vector(o),Vector(d))
def grid(P,closed=False):
    """P: (nu,nv,3) -> köşeler, yüzler, uv"""
    nu,nv=P.shape[:2]; F=[];U=[]
    for i in range(nu if closed else nu-1):
        for j in range(nv-1):
            a=i*nv+j; b=((i+1)%nu)*nv+j; F.append([a,b,b+1,a+1]); U.append([[i/(nu-(not closed)),j/(nv-1)],[(i+1)/(nu-(not closed)),j/(nv-1)],[(i+1)/(nu-(not closed)),(j+1)/(nv-1)],[i/(nu-(not closed)),(j+1)/(nv-1)]])
    return P.reshape(-1,3),np.array(F),np.array(U)
def ao(P,Nn,tris,Pb,n=40,dist=.25):
    t=BVHTree.FromPolygons([Vector(x) for x in Pb],tris.tolist()); r=np.random.default_rng(1); d=r.normal(size=(n,3)); d/=np.linalg.norm(d,axis=1,keepdims=True); o=np.zeros(len(P))
    for i in range(len(P)):
        k=d*np.sign(d@Nn[i])[:,None]; w=k@Nn[i]; h=0; q=Vector(P[i]+Nn[i]*.0015)
        for a,b in zip(k,w):
            if t.ray_cast(q,Vector(a),dist)[0] is not None: h+=b
        o[i]=1-h/w.sum()
    return o
