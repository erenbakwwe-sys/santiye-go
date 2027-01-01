"""Karakteri kurar: python characters/build.py sevket|psikolog  ->  assets/characters/<ad>/<ad>.blend + .glb + dokular"""
import sys,os; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE); sys.path.insert(0,HERE)
import bpy,numpy as np,scipy.sparse as sp,human_base as h,specs,json
from parts import *; import paint; from paint import C,mix,bake,save
from PIL import Image,ImageDraw
from mathutils import Vector,Matrix
who=sys.argv[1]; USTA=who=='usta'; SEV=who in('sevket','usta'); spec=specs.USTA if USTA else specs.SEVKET if SEV else specs.PSIKOLOG; HEIGHT=1.78 if SEV else 1.79
OUT=f"{ROOT}/assets/characters/{'usta' if USTA else 'sevket' if SEV else 'psychologist'}"; TEX=OUT+'/textures'; os.makedirs(TEX,exist_ok=True)
B=h.Base(); v=B.v+h.macro(**spec['macro'])+h.detail(spec['detail']); body=B.g=='body'
z0=v[:13380,2].min(); SC=HEIGHT/(v[:13380,2].max()-z0); v=(v-[0,0,z0])*SC; keys={k:d*SC for k,d in h.face_keys().items()}
bones,wj=h.rig('game_engine'); bn=[b for b in bones]+['eye_l','eye_r']; WT=np.zeros((N,len(bn)))
for b,l in wj.items():
    for i,w in l: WT[int(i),bn.index(b)]=w
J=lambda n:v[B.grp('joint-'+n)].mean(0)
ix=lambda *a:[bn.index(x) for x in a]
arm=WT[:,[i for i,b in enumerate(bn) if b.split('_')[0] in('upperarm','lowerarm','hand','index','middle','ring','pinky','thumb')]].sum(1)
F=B.f; UV=B.uv[B.ft]; fc=v[F].mean(1); uc=UV.mean(1)
inner=body&(uc[:,0]>.75)&(uc[:,1]<.15); pads=body&(uc[:,0]<.16)&(uc[:,1]>.54)&(uc[:,1]<.64)&(fc[:,2]>v[:13380,2].max()*.88)
neckz=J('neck')[2]; skin=body&~inner&~pads; headf=skin&(WT[F][:,:,ix('head','neck_01')].sum(2).mean(1)>.5)&(fc[:,2]>neckz-.035)&(np.abs(fc[:,0])<.13)
bodyv=v[:13380]; bF=F[body]; bnrm=normals(v,F[skin]); BD=Binder(v,F[skin&~pads])
EL,ER=v[B.grp('helper-l-eye')],v[B.grp('helper-r-eye')]; ec=(EL.max(0)+EL.min(0))/2; er=(EL[:,2].max()-EL[:,2].min())/2
P0=lambda i:v[i]
nose=P0(307); phil=P0(5342); lipt=P0(455); mouth=(P0(474)+P0(523))/2; lipb=P0(495); chin=P0(5162); corner=P0(11757); nasion=P0(136); brow=P0(237)
print('landmark',ec.round(3),round(er,4),mouth.round(3),corner.round(3),nasion.round(3))
parts=[]
# --- örtülme ve çukurluk
tri=np.concatenate([bF[:,[0,1,2]],bF[:,[0,2,3]]]); AO=np.ones(N); hv=np.unique(F[skin]); AO[hv]=ao(v[hv],bnrm[hv],tri,v[:13380],36,.12)
e,_=edges(F[skin]); L_,_d=lap(N,e); cav=np.einsum('ij,ij->i',L_@v-v,bnrm)*(_d>0); 
for _ in range(1): cav=cav*.5+(L_@cav)*.5
sc=np.percentile(np.abs(cav[hv][v[hv,2]>neckz]),92); cav=np.clip(cav/sc,-1,1)
I=sp.identity(N,format='csr')
def sub_part(name,sel,uvs,mat,**k):
    f=F[sel]; u,inv=np.unique(f,return_inverse=True); return Part(name,v[u],inv.reshape(f.shape),uvs,I[u],mat,**k)
ext=lambda p:np.concatenate([normals(p.P,p.F),(p.W@AO)[:,None],(p.W@cav)[:,None]],1)
def ext_self(p,n=24,dist=.12):
    nn=normals(p.P,p.F); t=np.concatenate([p.F[:,[0,1,2]],p.F[:,[0,2,3]]]); a=ao(p.P,nn,t,p.P,n,dist); e,_=edges(p.F); L,_=lap(len(p.P),e); c=np.einsum('ij,ij->i',L@p.P-p.P,nn)
    for _ in range(6): c=L@c
    c=c/max(np.percentile(np.abs(c),95),1e-9); return np.concatenate([nn,a[:,None],np.clip(c,-1,1)[:,None]],1)
# --- KAFA
top=v[:13380,2].max(); zb=neckz-.06
def cyl(P):
    t=np.arctan2(P[...,0],-(P[...,1]+.05)); 
    if P.ndim==3:
        s=np.sign(t.mean(1,keepdims=True)); wrap=np.abs(t).max(1,keepdims=True)>2.4; t=np.where(wrap&(np.sign(t)!=s)&(np.abs(t)>1.5),t+2*np.pi*s,t)
    q=t/np.pi; u=.5+.5*(1.3*q-.3*q**3); return np.stack([np.clip(u,0,1.0),(P[...,2]-zb)/(top+.005-zb)],-1)
head=sub_part('kafa',headf,cyl(v[F[headf]]),'kafa')
SK=C(.76,.52,.375) if SEV else C(.845,.655,.535)
HAIR=C(.10,.07,.05) if USTA else C(.115,.10,.095) if SEV else C(.23,.145,.09)
g=lambda P,c,sx,sz:np.exp(-((np.abs(P[:,0])-c[0])/sx)**2-((P[:,2]-c[2])/sz)**2)
hl=top-(.052 if SEV else .050)      # saç çizgisi
def hairmask(P):
    front=P[:,1]< -.05; ax=np.abs(P[:,0]); ey=ec[2]
    line=np.where(P[:,1]<-.105,hl+.35*np.maximum(ax-.02,0)*0, np.interp(P[:,1],[-.105,-.075,-.05,-.02,.02,.06,.1],[hl,hl-.028,ey+(.018 if SEV else .006),ey-(.012 if SEV else .022),ey-.045,ey-.075,ey-.085]))
    ear=(np.hypot((P[:,1]+.028)/.03,(P[:,2]-(ey-.018-(0 if SEV else .010)))/(.036 if SEV else .030))<1)
    return smooth01(-.005,.006,P[:,2]-line+fbm(P,.008,2,3)*.004)*(~ear)
def headpaint(P,n,a,c):
    col=np.tile(SK,(len(P),1)); ax=np.abs(P[:,0]); fr=smooth01(.1,.5,-n[:,1])
    col=col*(1+.05*fbm(P,.03,3)[:,None]+.035*noise(P,.004,2)[:,None])
    red=C(.74,.36,.27) if SEV else C(.86,.55,.46)
    col=mix(col,red,.38*g(P,[.047,0,ec[2]-.032],.022,.022)*fr+.42*g(P,nose+[0,0,.004],.017,.02)*fr+.35*(np.abs(P[:,1]+.03)<.035)*(ax>.082))
    col=mix(col,SK*1.13,.35*g(P,[0.0,0,nasion[2]+.05],.045,.018)*fr+.3*g(P,[0,0,nose[2]+.02],.006,.02)*fr+.25*g(P,[.045,0,ec[2]-.022],.018,.008)*fr)
    # sakal gölgesi
    low=smooth01(nose[2]-.002,nose[2]-.02,P[:,2]-.25*np.maximum(ax-.03,0))*smooth01(neckz-.01,neckz+.035,P[:,2])*smooth01(.03,-.05,P[:,1])
    st=low*(.40 if SEV else .13)*(1+.45*noise(P,.0022,5)); col=mix(col,C(.33,.30,.29) if SEV else C(.5,.42,.38),np.clip(st,0,.6))
    # göz altı, göz çevresi
    eb=g(P,[ec[0],0,ec[2]-.0185],.017,.0075)*fr; col=mix(col,C(.47,.28,.25),(.30 if USTA else .55 if SEV else .28)*eb)
    es=g(P,[ec[0],0,ec[2]+.012],.021,.0095)*fr; col=mix(col,col*C(.70,.62,.60),(.36 if SEV else .22)*es)
    q=np.clip((ax-ec[0])/(er*1.02),-1,1); lz=ec[2]+(.0046)*(1-q**2)-.0002; col=mix(col,C(.12,.07,.06),.5*np.exp(-((P[:,2]-lz-.0008)/.0014)**2)*(np.abs(ax-ec[0])<er*1.02)*fr)
    # dudak
    lx=np.clip(ax/(corner[0]*.98),0,1); up=mouth[2]+(lipt[2]-mouth[2])*(1-lx**2)*1.15; dn=mouth[2]-(mouth[2]-lipb[2])*1.75*(1-lx**2.2); cz=mouth[2]+(corner[2]-mouth[2])*lx**2
    lm=smooth01(-.0012,.0012,up-P[:,2])*smooth01(-.0015,.0015,P[:,2]-np.minimum(dn,cz-.0005))*(ax<corner[0])*(P[:,1]<-.1); col=mix(col,C(.60,.33,.28) if SEV else C(.74,.45,.40),.62*lm)
    seam=np.exp(-((P[:,2]-cz)/.0011)**2)*smooth01(corner[0]*.93,corner[0]*.82,ax)*fr; col=mix(col,C(.24,.11,.09),.75*seam)
    # kırışıklıklar
    k=.28 if USTA else 1.0 if SEV else .10
    for i,zz in enumerate((.020,.0285,.037)):
        w=nasion[2]+.012+zz+.0022*np.sin(ax*95+i*1.4)-ax*.05; li=np.exp(-((P[:,2]-w)/.00115)**2)*smooth01(.052,.03,ax)*fr; col=mix(col,col*C(.68,.58,.55),.75*k*li); col=mix(col,np.minimum(col*1.1,1),.5*k*np.exp(-((P[:,2]-w+.0022)/.0013)**2)*smooth01(.05,.03,ax)*fr)
    for i in(-1,0,1):
        t=ax-(ec[0]+.024); w=ec[2]-.002+i*(.0045+t*.42); col=mix(col,col*C(.7,.6,.57),.6*k*np.exp(-((P[:,2]-w)/.0009)**2)*smooth01(0,.004,t)*smooth01(.026,.014,t)*smooth01(-.088,-.104,P[:,1]))
    for sx in(1,): col=mix(col,col*.72,.6*k*np.exp(-((ax-.0085)/.0011)**2)*smooth01(nasion[2]+.004,nasion[2]+.01,P[:,2])*smooth01(nasion[2]+.026,nasion[2]+.016,P[:,2])*fr)
    nl=.021+ (nose[2]+.002-P[:,2])*.62; col=mix(col,col*C(.70,.58,.54),(.75 if SEV else .12)*np.exp(-((ax-nl)/.0021)**2)*smooth01(corner[2]-.012,corner[2]+.004,P[:,2])*smooth01(nose[2]+.012,nose[2]+.002,P[:,2])*fr)
    # kaş altı boya + saç
    bz=ec[2]+.024+np.interp(ax,[.008,.035,.062],[-.002,.0035,-.004])*1; bm=np.exp(-((P[:,2]-bz)/.0052)**2)*smooth01(.007,.014,ax)*smooth01(.064,.052,ax)*fr; col=mix(col,HAIR,.6*bm)
    hm=hairmask(P); s=noise(np.stack([P[:,0]*1.6,P[:,1]*1.6,P[:,2]*.25],1),.0022,4); hc=HAIR*(1+.5*s[:,None])
    if SEV and not USTA: hc=mix(hc,C(.52,.50,.48),np.clip(.30+.42*noise(np.stack([P[:,0],P[:,1],P[:,2]*.3],1),.003,9)+.25*smooth01(ec[2]+.03,ec[2]-.03,P[:,2]),0,.8))
    col=mix(col,hc,hm*.93)
    # ben + ışık/örtülme pişirme
    if SEV and not USTA: col=mix(col,C(.28,.16,.12),smooth01(.0026,.0014,np.linalg.norm(P-BDray(.044,ec[2]-.052),axis=1)))
    shade=(.50+.50*np.clip(a,0,1)**.9)*(1-(.20 if SEV else .06)*np.clip(c,0,1))*(1+.07*np.clip(-c,0,1)); return col*shade[:,None]*C(1,.985,.97)
def BDray(x,z): q=BD.ray((x,-.4,z),(0,1,0))[0]; return np.array(q)
bake(head,1024 if USTA else 512,headpaint,ext(head),f'{TEX}/kafa.png',3)
parts.append(head)
def skinpaint(P,n,a,c):
    col=np.tile(SK*(C(.95,.93,.92) if SEV else 1),(len(P),1))*(1+.05*fbm(P,.04,3)[:,None]); 
    if SEV: col=mix(col,C(.25,.2,.17),np.clip(.07*smooth01(.0,.9,fbm(P,.02,3,8))*smooth01(.30,.36,np.abs(P[:,0])),0,.4)); col=mix(col,C(.4,.33,.28),.10*smooth01(.1,.6,fbm(P,.05,3,2)))
    return col*((.55+.45*a)*(1-.28*np.clip(c,0,1)))[:,None]
# --- GÖZLER
def eye(s,b):
    n1,n2=14,20; th=np.linspace(0,np.pi,n1); ph=np.linspace(0,2*np.pi,n2,endpoint=False); G=np.array([[[np.sin(t)*np.cos(p),-np.cos(t),np.sin(t)*np.sin(p)] for t in th] for p in ph]); R=er*.985
    c=ec*[s,1,1]; P,f,_=grid(G*R+c,True); d=(P-c)/R; u=np.stack([.5+d[:,0]*.5*np.where(d[:,1]<0,1,.98),.5+d[:,2]*.5],1); W=sp.csr_matrix((len(P),N)); return Part('goz_'+b,P,f[:,::-1],u[f[:,::-1]],W,'goz',rigid='eye_'+b)
y,x=np.mgrid[0:256,0:256]; r=np.hypot(x-127.5,y-127.5)/127.5; an=np.arctan2(y-127.5,x-127.5); ro=np.stack([x,y,x*0],-1).reshape(-1,3)
E=np.tile(C(.83,.79,.73) if SEV else C(.87,.85,.81),(256,256,1)); E*=(1-.35*smooth01(.45,.95,r))[...,None]; vein=np.clip(noise(ro*C(1,1,1),7,3).reshape(256,256),0,1)**2*smooth01(.45,.8,r); E=mix(E,C(.7,.3,.25),.55*vein)
iris=C(.27,.155,.08) if SEV else C(.20,.125,.07); ir=.42; m=smooth01(ir+.015,ir-.015,r); ic=iris*(1+.45*np.sin(an*23+3*np.sin(an*7))*.5+.9*smooth01(.1,ir,r)*(r<ir*.85)*.6)[...,None]; E=mix(E,ic,m); E=mix(E,C(.07,.04,.03),np.exp(-((r-ir)/.035)**2)*.85); E=mix(E,C(.015,.012,.012),smooth01(.185,.155,r))
E=mix(E,C(1,1,.97),.95*smooth01(.075,.045,np.hypot(x-127.5+.15*127,y-127.5-.17*127)/127.5)); E*=(1-.45*smooth01(.12,.62,(y-127.5)/127.5))[...,None]; save(E,f'{TEX}/goz.png')
parts+=[eye(1,'l'),eye(-1,'r')]
# --- AĞIZ İÇİ, DİŞ, DİL, KİRPİK
for nm,sel,mt in (('agiz',inner,'agiz'),('disler',np.isin(B.g,['helper-upper-teeth','helper-lower-teeth']),'dis'),('dil',B.g=='helper-tongue','agiz')): parts.append(sub_part(nm,sel,UV[sel],mt))
parts.append(sub_part('gozcukuru',pads&(fc[:,2]>1.3),UV[pads&(fc[:,2]>1.3)],'agiz'))
0 and sub_part('kirpik',np.isin(B.g,['helper-l-eyelashes-1','helper-r-eyelashes-1']),UV[np.isin(B.g,['helper-l-eyelashes-1','helper-r-eyelashes-1'])],'kirpik')
# --- KAŞ / BIYIK (yüze bağlı ayrı hacimler)
def hairtex(path,col,grey,seed,size=128,ver=True):
    y,x=np.mgrid[0:size,0:size]; q=np.stack([x*(1 if ver else .12),y*(.12 if ver else 1),x*0+seed],-1).reshape(-1,3).astype(float); s=noise(q,2.2,seed).reshape(size,size); s2=noise(q,5,seed+3).reshape(size,size)
    o=col*(1+.75*s+.35*s2)[...,None]; o=mix(o,C(.55,.53,.50),np.clip(grey*(s2*1.4+.35)*(s>.1),0,.75)); save(o,path)
hairtex(f'{TEX}/kil.png',HAIR,.35 if SEV else 0,2); hairtex(f'{TEX}/kil_yatay.png',HAIR,.2 if SEV else 0,5,ver=False)
jl=np.linalg.norm(keys['jawOpen'],axis=1)[F].max(1); BDU=Binder(v,F[skin&~pads&(jl<.004)&(fc[:,2]>mouth[2]-.004)])
def ribbon(name,ctr,wid,th,nu,nv,mat,droop=0,jag=0,bd=None):
    """ctr(u)->(x,z), wid(u)=yarım yükseklik, th(u)=kalınlık; yüz yüzeyine oturan kabarık şerit"""
    G=np.zeros((nu,nv,3))
    for i,u in enumerate(np.linspace(0,1,nu)):
        cx,cz=ctr(u); w=wid(u); t=th(u)
        for j,q in enumerate(np.linspace(-1,1,nv)):
            zz=cz+q*w-(jag*w*(.5+.5*np.sin(i*2.6))*(q<-.9)); p=BDray(cx,np.clip(zz,cz-w,None)); nn=np.array(BD.ray((cx,-.4,zz),(0,1,0))[1]); prof=np.sqrt(max(1-q*q,0)); prof=prof*(1.15 if q<0 else .85)
            G[i,j]=p+nn*(t*prof-.0012*(prof<.05))+[0,-droop*t*max(-q,0),-droop*w*max(-q,0)]
    P,f,u=grid(G); W=(bd or BD).bind(P); return Part(name,P,f[:,::-1],u[:,::-1],W,mat)
bz=ec[2]+.0245
for s,b in((1,'l'),(-1,'r')):
    k=.82 if USTA else 1.0 if SEV else .62
    pt=lambda u,s=s:(s*np.interp(u,[0,1],[.0085 if SEV else .012,.060]),bz+np.interp(u,[0,.55,1],[-.0035,.0035,-.0045] if SEV else [-.001,.005,-.003]))
    q=ribbon('kas_'+b,pt,lambda u:k*.0068*np.interp(u,[0,.12,.5,1],[.75,1.05,.95,.25]),lambda u:k*.0052*np.interp(u,[0,.2,.7,1],[.6,1,.8,.15]),13,6,'kil_yatay'); 
    if s<0: q.F=q.F[:,::-1]; q.UV=q.UV[:,::-1]
    parts.append(q)
if SEV and not USTA:
    mz=(phil[2]+lipt[2])/2+.0022
    par=lambda u:abs(2*u-1)
    parts.append(ribbon('biyik',lambda u:((2*u-1)*.0425,mz-.0135*par(u)**2.2-.0005),lambda u:.0080*np.interp(par(u),[0,.08,.45,.85,1],[.78,.95,1.12,.80,.30]),lambda u:.0135*np.interp(par(u),[0,.10,.45,.85,1],[.72,1.0,1.0,.55,.12]),25,8,'kil',droop=.22,jag=.25,bd=BDU))
# --- SAÇ
hm=hairmask(v); hs=headf&(hm[F].mean(1)>.45); 
def hoff(P):
    if SEV: return .0035+.0015*noise(P,.012,1)
    t=smooth01(ec[2]+.0,top-.01,P[:,2]); part_=np.exp(-((P[:,0]-.035)/.007)**2)*smooth01(-.02,-.06,P[:,1])*0; sweep=.004*np.sin((P[:,0]*85+P[:,1]*55)+2*noise(P,.03,2)); return .004+.013*t+.007*t*smooth01(-.02,-.10,P[:,1])*(.7-6*np.clip(P[:,0]-.02,-.1,.1))+sweep*t+.002*noise(P,.008,3)-.006*part_
hp=shell('sac',v,F,UV,hs,'sac',sub=1,off=hoff,it=3,bit=10,taper=.010 if SEV else .022); hp.UV=cyl(hp.P[hp.F]); 
def hairpaint(P,n,a,c):
    q=np.stack([P[:,0]*1.15+P[:,1]*.25,P[:,1]*.10,P[:,2]*.16],1) if not SEV else np.stack([P[:,0]*1.6,P[:,1]*1.6,P[:,2]*.25],1)
    s=noise(q,.0024,4); s2=noise(q,.006,6); col=HAIR*(1.05+.6*s+(.35 if SEV else .15)*s2)[:,None]
    if SEV and not USTA: col=mix(col,C(.54,.52,.50),np.clip(.32+.5*noise(np.stack([P[:,0],P[:,1],P[:,2]*.3],1),.003,9),0,.8))
    else: col=mix(col,C(.46,.31,.19),.45*smooth01(.2,.8,n[:,2])*smooth01(-.2,.5,s2))
    return col*(.6+.4*a)[:,None]
bake(hp,512 if not SEV else 256,hairpaint,ext_self(hp),f'{TEX}/sac.png'); parts.append(hp)
# --- KIYAFET
def fit(uv): a=uv.reshape(-1,2); lo,hi=a.min(0),a.max(0); return (uv-lo)/(hi-lo)*.98+.01
def wrinkle(P,n,amp=.004): return n*(amp*(1-np.abs(fbm(P*C(1,1,1.7),.075,3,2))*2.2))[:,None]
t_fore=lambda P:np.where(P[:,0]>0,1,-1)
def along(P,a,b): # kol/bacak boyunca 0..1
    s=np.sign(P[:,0])[:,None]*[1,0,0]+[0,1,1]; A,Bb=J(a),J(b); d=Bb-A; return ((P*s-A)@d)/(d@d)
ta=along(fc,'l-elbow','l-hand'); wrist_lim=.34 if SEV else .90
armf=arm[F].mean(1); legw=WT[:,ix('thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r','ball_l','ball_r')].sum(1)
waist=J('spine-4')[2]-.02; hand=(armf>.5)&(ta>wrist_lim)
upper=skin&(fc[:,2]>waist-.012)&~hand&(legw[F].mean(1)<.6); upper&=~((fc[:,2]>neckz-.028+ (fc[:,1]+.02)*.35)&(np.abs(fc[:,0])<.12))
vopen=.022 if SEV else .012
upper&=~((np.abs(fc[:,0])<vopen*smooth01(neckz-.14,neckz-.02,fc[:,2])*2.2)&(fc[:,1]<-.02)&(fc[:,2]>neckz-(.13 if SEV else .062)))
shirt=shell('gomlek',v,F,fit(UV),upper,'gomlek',sub=1,off=.011 if SEV else .010,it=14,bit=8,push=wrinkle)
def hang(shirt): # gömlek göğüsten aşağı serbest dökülsün, vücuda yapışmasın
    Q=shirt.P; zt=neckz-.10; hw=J('l-shoulder')[0]-.035; fr_=(Q[:,1]<-.005)&(np.abs(Q[:,0])<hw)&(Q[:,2]<zt+.03)&(Q[:,2]>waist-.01); I=np.where(fr_)[0]; y0=Q[I,1].copy(); Y=y0.copy()
    for a_,i in enumerate(I):
        k=(np.abs(Q[I,0]-Q[i,0])<.016)&(Q[I,2]>=Q[i,2]-.004); Y[a_]=y0[k].min()
    ymin=np.array([Y[np.abs(Q[I,2]-Q[i,2])<.012].min() for i in I]); cx=np.clip(1-(np.abs(Q[I,0])/hw)**2.6,0,1); Y=np.minimum(Y,ymin*cx+Y*(1-cx)+.004*cx)
    dd=np.linalg.norm(Q[I][:,None]-Q[I][None],axis=2); K=np.exp(-(dd/.020)**2); Y=(K@Y)/K.sum(1); w_=smooth01(waist-.005,waist+.06,Q[I,2])*smooth01(zt+.03,zt-.03,Q[I,2])*smooth01(hw,hw-.035,np.abs(Q[I,0])); shirt.P[I,1]=y0+(np.minimum(Y,y0)-y0)*w_
if not SEV: hang(shirt)
SH=C(.86,.845,.80) if SEV else C(.58,.71,.83)
def shirtpaint(P,n,a,c):
    col=np.tile(SH,(len(P),1))*(1+.05*fbm(P,.05,3)[:,None]); 
    fr=(P[:,1]<-.02)&(n[:,1]<0); pl=fr*np.exp(-((np.abs(P[:,0]-.0)-.016)/.0016)**2); col=mix(col,col*.72,.8*pl)
    zz=(P[:,2]-waist)/.085; bt=fr*smooth01(.0062,.0045,np.hypot(P[:,0],((zz%1)-.5)*.085)); col=mix(col,C(.93,.91,.86) if SEV else C(.9,.92,.95),bt); col=mix(col,col*.6,fr*np.exp(-((np.hypot(P[:,0],((zz%1)-.5)*.085)-.0062)/.0011)**2)*.8)
    if SEV: col=mix(col,C(.52,.43,.33),np.clip(.45*smooth01(.15,.75,fbm(P,.09,4,5))+.18*smooth01(.3,.8,fbm(P,.02,2,6)),0,.5))
    else: col=mix(col,col*.93,(np.sin(P[:,0]*900)>.55)*.5)
    return col*((.50+.5*a)*(1-.26*np.clip(c,0,1))*(1+.05*np.clip(-c,0,1)))[:,None]
bake(shirt,512,shirtpaint,ext_self(shirt),f'{TEX}/gomlek.png'); parts.append(shirt); BS=Binder(shirt.P,shirt.F)
# kol kıvrımı (manşet)
def tube(name,a,b,t0,t1,rad,mat,s,n=18,m=5,lift=.006,wob=.0):
    A,Bb=J(a)*[s,1,1],J(b)*[s,1,1]; d=(Bb-A)/np.linalg.norm(Bb-A); L=np.linalg.norm(Bb-A); u=np.cross(d,[0,0,1]); u/=np.linalg.norm(u); w=np.cross(d,u); G=np.zeros((n,m+1,3))
    for i in range(n):
        an=2*np.pi*i/n; dr=u*np.cos(an)+w*np.sin(an)
        for j in range(m):
            q=j/(m-1); o=A+d*L*(t0+(t1-t0)*q); hit=BD.ray(o,dr)[0]; r=min(np.linalg.norm(np.array(hit)-o) if hit else rad,rad*1.6); G[i,j]=o+dr*(r+lift*(1+.9*np.sin(np.pi*q))+wob*np.sin(an*3+q*2))
        G[i,m]=o+dr*(r-.004)-d*.004   # manşet ağzını bileğe kapat
    P,f,uv=grid(G,True); 
    if s>0: f,uv=f[:,::-1],uv[:,::-1]
    return Part(name,P,f,uv,BD.bind(P),mat)
for s,b in((1,'l'),(-1,'r')): 
    if SEV: parts.append(tube('manset_'+b,'l-elbow','l-hand',.20,.37,.06,'kumas_acik',s,lift=.012,wob=.0015))
    else: parts.append(tube('manset_'+b,'l-elbow','l-hand',.80,.96,.04,'kumas_acik',s,lift=.009))
save(np.tile(SH*(C(.93,.9,.86) if SEV else 1),(32,32,1))*(1+.12*np.random.default_rng(1).random((32,32,1))-.1),f'{TEX}/kumas_acik.png')
# yaka
def collar():
    n=29; c=np.array([0,-.018 if SEV else -.012,0]); zc=neckz-.03; G=np.zeros((n,7,3))
    for i,t in enumerate(np.linspace(-1,1,n)):
        an=t*np.pi*.955; dr=np.array([-np.sin(an),np.cos(an),0]); fr=abs(t)**3; z=zc+.012-.040*fr
        def R(zz):
            q=BD.ray(c+[0,0,zz],dr); return np.linalg.norm(np.array(q[0])-c-[0,0,zz]) if q[0] else .07
        r=min(R(z),.12); up=(.028 if SEV else .034)-.004*fr; ln=(.034 if SEV else .025)+(.026 if SEV else .022)*smooth01(.72,.97,abs(t))
        rs=max(min(R(z+up),.12),r*.8)
        q_=1.0 if SEV else .52; G[i]=[c+dr*(r+.004)+[0,0,z-.012],c+dr*(rs+.005)+[0,0,z+up*.6],c+dr*(rs+.007)+[0,0,z+up],c+dr*(rs+.007+.006*q_)+[0,0,z+up-.001],c+dr*(rs+.008+.011*q_)+[0,0,z+up-ln*.35],c+dr*(r+.012+(.010+.006*fr)*q_)+[0,0,z+up-ln*.7],c+dr*(r+.013+(.013+.012*fr)*q_)+[0,0,z+up-ln]]
    P,f,u=grid(G); return Part('yaka',P,f[:,::-1],u[:,::-1],BD.bind(P),'kumas_acik',solid=.0025)
parts.append(collar())
# pantolon
lt=along(fc,'l-knee','l-ankle'); lower=skin&(fc[:,2]<waist+.005)&(fc[:,2]>J('l-ankle')[2]+(.055 if SEV else -.005))&~(armf>.4)
pants=shell('pantolon',v,F,fit(UV),lower,'pantolon',sub=1,off=lambda P:.013+.012*smooth01(.6,.12,P[:,2]),it=16,bit=8,push=lambda P,n:wrinkle(P,n,.0045))
PN=C(.115,.145,.235) if SEV else C(.40,.285,.185)
def pantpaint(P,n,a,c):
    col=np.tile(PN,(len(P),1))*(1+.16*fbm(P,.05,4)[:,None]+.08*noise(P,.003,1)[:,None]); sx=np.abs(np.abs(P[:,0])-np.interp(P[:,2],[0,1],[.19,.10]))
    if SEV: col=mix(col,C(.45,.40,.33),np.clip(.35*smooth01(.1,.7,fbm(P,.08,4,8))+.35*smooth01(.25,.08,P[:,2])*smooth01(-.3,.5,fbm(P,.05,3,2))+.22*np.exp(-((P[:,2]-.52)/.07)**2)*(n[:,1]<0),0,.6))
    else: col=mix(col,col*1.22,(n[:,1]<0)*np.exp(-(sx/.003)**2)*.7)
    return col*((.5+.5*a)*(1-.22*np.clip(c,0,1)))[:,None]
bake(pants,512,pantpaint,ext_self(pants),f'{TEX}/pantolon.png'); parts.append(pants)
belt=shell('kemer',v,F,fit(UV),skin&(np.abs(fc[:,2]-waist)<.022)&~(armf>.3),'deri_koyu',sub=1,off=.021,it=10,bit=10); parts.append(belt)
# ayakkabı / bot
for s,b in((1,'l'),(-1,'r')):
    an=J('l-ankle')*[s,1,1]; fv=v[np.unique(F[skin&(fc[:,2]<an[2]+.03)&(np.sign(fc[:,0])==s)&~(armf>.3)])]; y0,y1=fv[:,1].min()-.016,fv[:,1].max()+.010; ny,nx=18,18; ys=y0+(y1-y0)*(.5-.5*np.cos(np.linspace(0,np.pi,ny))); lo=[];hi=[];tp=[]
    for yy in ys:
        q=fv[np.abs(fv[:,1]-np.clip(yy,y0+.03,y1-.02))<.016]; lo.append(q[:,0].min()); hi.append(q[:,0].max()); tp.append(min(q[:,2].max(),an[2]+.03))
    sm=lambda a_:np.convolve(np.pad(a_,2,'edge'),np.ones(5)/5,'valid'); lo,hi,tp=sm(lo),sm(hi),sm(tp); G=np.zeros((nx,ny,3)); tp=np.maximum(tp,np.interp(ys,[y0,y0+.06,y1],[.052,.064,.09]))
    for j,yy in enumerate(ys):
        e_=np.interp(yy,[y0,y0+.004,y0+.03,y1-.02,y1-.002,y1],[.30,.55,.96,1,.75,.45]); cx=(lo[j]+hi[j])/2; hw=(hi[j]-lo[j])/2+.007; hh=tp[j]+.012
        for i in range(nx):
            t=2*np.pi*i/nx; cs,sn=np.cos(t),np.sin(t); X=np.sign(cs)*abs(cs)**.7*hw*e_; Z=(np.sign(sn)*abs(sn)**.75*.5+.5)*hh*(.55+.45*e_) 
            if sn<-.2: Z=0.
            if 0<=Z<.024: X*=1.07
            G[i,j]=[cx+X,yy,Z-.001]
    P,f,u=grid(G,True); caps=[]; f=f[:,::-1]; u=u[:,::-1]
    for jj,rev in((0,0),(ny-1,1)):
        k0=len(P); P=np.vstack([P,G[:,jj].mean(0)]); cf=np.array([[i*ny+jj,((i+1)%nx)*ny+jj,k0,k0] for i in range(nx)]); f=np.vstack([f,cf[:,[1,0,2,3]] if rev else cf]); u=np.concatenate([u,np.full((nx,4,2),.5)])
    bt=Part('ayakkabi_'+b,P,f,u,BD.bind(P),'ayakkabi_'+b); parts.append(bt)
    if SEV: parts.append(tube('konc_'+b,'l-knee','l-ankle',.70,1.02,.06,'konc',s,lift=.013,wob=.001))
    if s>0: bl=bt
    else: br_=bt
SHO=C(.40,.245,.125) if SEV else C(.20,.115,.07)
def shoepaint(P,n,a,c):
    col=np.tile(SHO,(len(P),1))*(1+.2*fbm(P,.03,3)[:,None]); yy=P[:,1]; 
    lace=(np.abs(np.abs(P[:,0])-(np.abs(P[:,0])).mean())<.02)*(n[:,1]<-.2)*(P[:,2]>.07)*(np.sin(P[:,2]*420)>.1); col=mix(col,C(.75,.62,.38) if SEV else C(.1,.06,.04),.8*lace)
    if SEV: col=mix(col,C(.58,.52,.43),np.clip(.6*smooth01(-.2,.6,fbm(P,.04,3,4))*smooth01(.12,.03,P[:,2]),0,.7))
    col=mix(col,C(.13,.11,.10),smooth01(.031,.027,P[:,2])); return col*((.5+.5*a)*(1-.2*np.clip(c,0,1)))[:,None]
bake(bl,256,shoepaint,ext_self(bl),f'{TEX}/ayakkabi_l.png'); bake(br_,256,shoepaint,ext_self(br_),f'{TEX}/ayakkabi_r.png')
# görünen ten (eller, kol, göğüs V'si)
vis=skin&~headf&(hand|((armf>.5)&(ta>wrist_lim-.12))|((fc[:,2]>neckz-.17)&(np.abs(fc[:,0])<.11)&(fc[:,1]<.03)))
sk=sub_part('ten',vis,fit(UV[vis]),'ten'); bake(sk,512,skinpaint,ext(sk),f'{TEX}/ten.png'); parts.append(sk)
if SEV:
    # --- YELEK
    zv=waist-.045; ax=np.abs(fc[:,0]); gap=np.interp(fc[:,2],[zv,waist+.16,neckz-.10,neckz+.02],[.030,.040,.062,.085])
    vs=skin&(fc[:,2]>zv)&(armf<.30)&(fc[:,2]<neckz-.012+(fc[:,1]+.02)*.30)&~((ax<gap)&(fc[:,1]<0))&(ax<J('l-shoulder')[0]-.012); vs&=~((ax<.072)&(fc[:,2]>neckz-.045)&(fc[:,1]<.035))
    vest=shell('yelek',v,F,fit(UV),vs,'yelek',sub=1,off=.027,it=16,bit=14,push=lambda P,n:wrinkle(P,n,.004)); vest.kw['solid']=.004
    O=C(.93,.36,.08); 
    def vestpaint(P,n,a,c):
        col=np.tile(O,(len(P),1))*(1+.07*fbm(P,.05,3)[:,None]); col=mix(col,C(.40,.27,.17),np.clip(.42*smooth01(.1,.75,fbm(P,.08,4,3))+.3*smooth01(.25,.8,fbm(P,.022,3,7)),0,.55)); ax=np.abs(P[:,0])
        def band(m,col):
            g_=mix(np.tile(C(.76,.77,.74),(len(P),1)),C(.52,.50,.45),np.clip(.5+.8*fbm(P,.03,3,4),0,.7)); g_=g_*(1+.07*((np.sin(P[:,0]*700)*np.sin(P[:,2]*700))>0))[:,None]; return mix(col,g_,m)
        for zz in (waist+.055,waist+.165): 
            d=np.abs(P[:,2]-zz); col=mix(col,C(.80,.86,.18)*.92,smooth01(.034,.032,d)); col=band(smooth01(.0235,.0215,d),col)
        vb=np.abs(ax-.128)*1.0; up=smooth01(waist+.185,waist+.19,P[:,2]); col=mix(col,C(.80,.86,.18)*.92,up*smooth01(.027,.025,vb)); col=band(up*smooth01(.0185,.017,vb),col)
        return col*((.5+.5*a)*(1-.24*np.clip(c,0,1))*(1+.05*np.clip(-c,0,1)))[:,None]
    bake(vest,512,vestpaint,ext_self(vest),f'{TEX}/yelek.png'); parts.append(vest); BV=Binder(vest.P,vest.F)
    # logo yaması: yeleğin sol göğsü + sırt
    def patch(name,x0,z0,w,hh,d,mat,nu=11,nv=5):
        G=np.zeros((nu,nv,3)); y=-.6*d
        for i in range(nu):
            for j in range(nv):
                X=x0+(i/(nu-1)-.5)*w*d; Z=z0+(j/(nv-1)-.5)*hh; q=BV.ray((X,y,Z),(0,d,0)); G[i,j]=np.array(q[0])+[0,-.0034*d,0] if q[0] else [X,-.12*d,Z]
        P,f,u=grid(G); 
        # yelekle aynı bağ
        t=BVB.bind(P) ; return Part(name,P,f,u,t,mat)
    class VB:
        def bind(s,P):
            r=BVraw.bind(P); return r
    from mathutils.bvhtree import BVHTree as _T
    vt=Binder(vest.P,vest.F)
    class BVB:
        @staticmethod
        def bind(P):
            r=[];tri=vt.tri
            for p in P:
                _,_,ti,_=vt.t.find_nearest(Vector(p)); t=tri[ti]; w=1/np.maximum(np.linalg.norm(vest.P[t]-p,axis=1),1e-5); r.append(sp.csr_matrix(w/w.sum())@vest.W[t])
            return sp.vstack(r).tocsr()
    lg=Image.open(f'{ROOT}/assets/branding/santiyego-logo-orijinal.jpg').convert('RGB'); a=np.asarray(lg).astype(float)/255; dk=(a.min(2)<.80); ys,xs=np.where(dk); W_=a.shape[1]
    al=np.clip((.97-a.min(2))/.25,0,1); 
    box=(xs.min()-8,ys.min()-8,xs.max()+8,ys.max()+8); rgba=np.dstack([a,al]); im=Image.fromarray((rgba*255).astype('uint8')).crop(box); im.save(f'{ROOT}/assets/branding/logo_seffaf.png')
    def plate(src,size,bg,path,pad=.06):
        w,hh=size; p=Image.new('RGBA',size,tuple(int(255*x) for x in bg)+(255,)); s=min(w*(1-2*pad)/src.width,hh*(1-2*pad)/src.height); q=src.resize((int(src.width*s),int(src.height*s)),Image.LANCZOS); p.alpha_composite(q,((w-q.width)//2,(hh-q.height)//2)); p.convert('RGB').save(path)
    # slogansız sürüm (göğüste okunur kalsın): alt yazı satırını kes
    ar=np.asarray(im)[...,3]; rows=(ar[:,int(im.width*.42):]>80).sum(1); cut=max(i for i in range(int(im.height*.45),int(im.height*.86)) if rows[i]==0) if (rows[int(im.height*.45):int(im.height*.86)]==0).any() else int(im.height*.77)
    A2=np.asarray(im).copy(); A2[cut:,int(im.width*.36):,3]=0; im2=Image.fromarray(A2); im2=im2.crop(im2.getbbox()); im2.save(f'{ROOT}/assets/branding/logo_sade.png')
    plate(im2,(512,160),(.93,.92,.88),f'{TEX}/logo_gogus.png',.05); plate(im,(512,160),(.93,.92,.88),f'{TEX}/logo_sirt.png',.04)
    if not USTA: parts.append(patch('logo_gogus',.101,waist+.275,.090,.0285,1,'logo_gogus')); parts.append(patch('logo_sirt',0,waist+.285,.26,.081,-1,'logo_sirt',15,6))
    # --- BARET
    c=np.array([0,-.052,0]); rim=ec[2]+.052; n=36; prof=[(.0,1.0),(.012,1.0),(.035,.985),(.06,.94),(.082,.84),(.099,.68),(.110,.47),(.116,.24),(.118,.02)]; a_,b_=.103,.128; G=np.zeros((n,len(prof)+3,3)); 
    tilt=lambda q:q+np.array([0,0,1])*(-(q[1]-c[1])*.12)
    for i in range(n):
        t=2*np.pi*i/n; dx,dy=np.sin(t),-np.cos(t); fr=max(-dy,0); vis_=.012+.030*fr**3
        ring=lambda s,z,ex=0:tilt(np.array([c[0]+dx*(a_*s+ex),c[1]+dy*(b_*s+ex),rim+z]))
        G[i,0]=ring(.93,.004); G[i,1]=ring(1.0,-.004-.006*fr,vis_); G[i,2]=ring(1.0,.001-.004*fr,vis_)
        for j,(z,s) in enumerate(prof):
            q=ring(s,z*1.0,.003 if j==0 else 0); rib=max(np.exp(-(q[0]/.011)**2),.7*np.exp(-((abs(q[0])-.036)/.007)**2))*smooth01(.03,.075,z); q[2]+=.0045*rib; G[i,3+j]=q
    P,f,u=grid(G,True); hat=Part('baret',P,f,u,sp.csr_matrix((len(P),N)),'baret',rigid='head'); 
    def hatpaint(P,n,a,c):
        col=np.tile(C(.95,.72,.10),(len(P),1))*(1+.05*fbm(P,.05,3)[:,None]); col=mix(col,C(.55,.42,.22),np.clip(.38*smooth01(.2,.8,fbm(P,.06,4,2))+.5*smooth01(.55,.85,noise(P*C(1,.3,1),.006,3)),0,.55)); col=mix(col,C(.98,.86,.42),.35*smooth01(.75,.95,n[:,2])); return col*((.55+.45*a)*(1-.15*np.clip(c,0,1)))[:,None]
    bake(hat,256,hatpaint,ext_self(hat),f'{TEX}/baret.png'); parts.append(hat)
    HB=Binder(hat.P,hat.F); G=np.zeros((9,5,3))
    for i in range(9):
        for j in range(5):
            X=(i/8-.5)*.066; Z=rim+.040+(j/4-.5)*.0215; q=HB.ray((X,-.5,Z+.012),(0,1,0)); G[i,j]=np.array(q[0])+[0,-.0012,0.0002]
    P,f,u=grid(G); plate(im2,(256,80),(.95,.93,.86),f'{TEX}/logo_baret.png',.05); USTA or parts.append(Part('logo_baret',P,f,u,sp.csr_matrix((len(P),N)),'logo_baret',rigid='head'))
    # çene kayışı yok; kol saati
    A,Bb=J('l-elbow'),J('l-hand'); d=(Bb-A)/np.linalg.norm(Bb-A); L=np.linalg.norm(Bb-A); parts.append(tube('saat_kayis','l-elbow','l-hand',.855,.925,.03,'metal',1,n=20,m=4,lift=.0028))
    o=A+d*L*.89; hd=v[B.grp('joint-l-hand-3')].mean(0) if 'joint-l-hand-3' in B.g else o; 
    out=np.cross(d,[0,1,0]); out/=np.linalg.norm(out); out=out if out[2]>0 else -out; q=np.array(BD.ray(o,out)[0]); u1=np.cross(d,out); G=np.zeros((18,4,3))
    for i in range(18):
        t=2*np.pi*i/18; r_=d*np.cos(t)+u1*np.sin(t); G[i]=[q+out*.001+r_*.0175,q+out*.0085+r_*.0175,q+out*.0095+r_*.0150,q+out*.0092]
    P,f,u=grid(G,True); u=np.stack([.5+((P-q)@d)/.036,.5+((P-q)@u1)/.036],1)[f]; parts.append(Part('saat',P,f,u,BD.bind(np.tile(q,(len(P),1))),'saat'))
    y,x=np.mgrid[0:64,0:64]; r=np.hypot(x-31.5,y-31.5)/32; an=np.arctan2(y-31.5,x-31.5); S=np.where((r<.80)[...,None],C(.86,.84,.76),C(.55,.55,.55)); S=mix(S,C(.1,.1,.1),((np.abs(((an/(2*np.pi)*12)%1)-.0)<.09)&(r>.6)&(r<.75))*1.); S=mix(S,C(.08,.08,.08),(((np.abs(x-31.5)<1.3)&(y>31)&(y<50))|((np.abs(y-31.5)<1.3)&(x>31)&(x<45)))*1.); save(S,f'{TEX}/saat.png')
else:
    # --- GÖZLÜK
    fy=ec[1]-er-.0135; R=.0225
    def wire(pts,r,name,closed=False,m=6):
        pts=np.array(pts,float); n=len(pts); G=np.zeros((n,m+1,3)); 
        for i in range(n):
            a_=pts[(i-1)%n] if closed or i>0 else pts[i]; b_=pts[(i+1)%n] if closed or i<n-1 else pts[i]; d=b_-a_; d/=np.linalg.norm(d); u=np.cross(d,[0,.3,1]); u/=np.linalg.norm(u); w=np.cross(d,u)
            for j in range(m+1): t=2*np.pi*j/m; G[i,j]=pts[i]+r*(u*np.cos(t)+w*np.sin(t))
        P,f,u=grid(G,closed); return Part(name,P,f,u,sp.csr_matrix((len(P),N)),'cerceve',rigid='head')
    zc=ec[2]-.002
    for s,b in((1,'l'),(-1,'r')):
        cx=s*(ec[0]+.0015); ring=[[cx+R*np.cos(t),fy+.0035*(np.cos(t)*s)**2*(1 if np.cos(t)*s>0 else 0),zc+R*np.sin(t)] for t in np.linspace(0,2*np.pi,28,endpoint=False)]; parts.append(wire(ring,.0016,'gozluk_'+b,True))
        P=np.array(ring+[[cx,fy-.001,zc]]); f=np.array([[i,(i+1)%28,28,28] for i in range(28)]); f=f if s>0 else f; parts.append(Part('cam_'+b,P,f,np.zeros((28,4,2)),sp.csr_matrix((29,N)),'cam',rigid='head'))
        earx=np.abs(v[headf_v:=np.unique(F[headf])][:,0]).max()-.012; parts.append(wire([[s*(ec[0]+.0015+R),fy+.003,zc+.004],[s*(ec[0]+R+.008),fy+.010,zc+.006],[s*max(earx-.004,.074),-.085,zc+.008],[s*(earx-.004),-.04,zc+.006],[s*(earx-.007),-.018,zc-.004],[s*(earx-.012),-.008,zc-.022]],.0015,'sap_'+b))
    parts.append(wire([[-(ec[0]+.0015-R),fy+.001,zc+.005],[-.005,fy-.003,zc+.009],[.005,fy-.003,zc+.009],[ec[0]+.0015-R,fy+.001,zc+.005]],.0015,'kopru'))
# ================= BLENDER =================
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; col=bpy.data.collections.new(who); S.collection.children.link(col)
ar=bpy.data.armatures.new(who+'_iskelet'); ao_=bpy.data.objects.new(who+'_iskelet',ar); col.objects.link(ao_); bpy.context.view_layer.objects.active=ao_; bpy.ops.object.mode_set(mode='EDIT')
def pos(s):
    if s['strategy']=='CUBE': return v[B.grp(s['cube_name'])].mean(0)
    if s['strategy']=='MEAN': return v[s['vertex_indices']].mean(0)
    raise ValueError(s['strategy'])
for b in bones:
    eb=ar.edit_bones.new(b); eb.head=pos(bones[b]['head']); eb.tail=pos(bones[b]['tail']); eb.roll=bones[b]['roll']
for b in bones:
    p=bones[b]['parent']
    if p: ar.edit_bones[b].parent=ar.edit_bones[p]; ar.edit_bones[b].use_connect=bones[b]['use_connect']
for s,b in((1,'l'),(-1,'r')): eb=ar.edit_bones.new('eye_'+b); eb.head=ec*[s,1,1]; eb.tail=ec*[s,1,1]+[0,-.03,0]; eb.roll=0; eb.parent=ar.edit_bones['head']
bpy.ops.object.mode_set(mode='OBJECT')
MT={'kafa':('kafa.png',.62),'ten':('ten.png',.62),'goz':('goz.png',.18),'agiz':((.44,.17,.15),.5),'dis':((.80,.74,.62) if SEV else (.88,.85,.78),.35),'kirpik':((.04,.03,.03),.8),'kil':('kil.png',.7),'kil_yatay':('kil_yatay.png',.7),'sac':('sac.png',.6),'gomlek':('gomlek.png',.9),'kumas_acik':('kumas_acik.png',.9),'pantolon':('pantolon.png',.9),'deri_koyu':((.07,.045,.035),.45),'konc':((.36,.215,.11),.7),'ayakkabi_l':('ayakkabi_l.png',.6 if SEV else .35),'ayakkabi_r':('ayakkabi_r.png',.6 if SEV else .35),'yelek':('yelek.png',.8),'logo_gogus':('logo_gogus.png',.75),'logo_sirt':('logo_sirt.png',.75),'logo_baret':('logo_baret.png',.5),'baret':('baret.png',.38),'metal':((.50,.50,.49),.32),'saat':('saat.png',.25),'cerceve':((.10,.07,.05),.3),'cam':((1,1,1),.05)}
mats={}
def mat(k):
    if k in mats: return mats[k]
    m=bpy.data.materials.new(f'{who}_{k}'); m.use_nodes=True; nt=m.node_tree; p=nt.nodes['Principled BSDF']; c,r=MT[k]; p.inputs['Roughness'].default_value=r; p.inputs['Specular IOR Level'].default_value=.25 if k not in('goz','baret','saat','metal') else .5
    if isinstance(c,str): t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'{TEX}/{c}'); t.image.pack(); t.extension='EXTEND'; nt.links.new(t.outputs[0],p.inputs['Base Color'])
    else: p.inputs['Base Color'].default_value=(*[x**2.2 for x in c],1)
    if k=='metal': p.inputs['Metallic'].default_value=.85
    if k=='cam': p.inputs['Alpha'].default_value=.025
    if k in('kafa','ten'): p.inputs['Subsurface Weight'].default_value=.0
    mats[k]=m; return m
used=['browDownLeft','browDownRight','browInnerUp','browOuterUpLeft','browOuterUpRight','cheekPuff','cheekSquintLeft','cheekSquintRight','eyeBlinkLeft','eyeBlinkRight','eyeLookDownLeft','eyeLookDownRight','eyeLookUpLeft','eyeLookUpRight','eyeSquintLeft','eyeSquintRight','eyeWideLeft','eyeWideRight','jawOpen','jawForward','jawLeft','mouthClose','mouthFrownLeft','mouthFrownRight','mouthFunnel','mouthPucker','mouthPressLeft','mouthPressRight','mouthLeft','mouthRight','mouthShrugLower','mouthShrugUpper','mouthSmileLeft','mouthSmileRight','mouthStretchLeft','mouthStretchRight','mouthRollLower','mouthRollUpper','noseSneerLeft','noseSneerRight']+[k for k in keys if k.startswith('viseme')]
master=None; stats={}
for p in parts:
    me=bpy.data.meshes.new(f'{who}_{p.name}'); fs=[list(dict.fromkeys(f)) for f in p.F.tolist()]; ok=[len(f)>2 for f in fs]; me.from_pydata(p.P.tolist(),[],[f for f,o in zip(fs,ok) if o]); 
    ul=me.uv_layers.new(name='UV'); uvs=[]
    for f0,u0,o in zip(p.F.tolist(),p.UV,ok):
        if o:
            seen=set()
            for a_,b_ in zip(f0,u0):
                if a_ not in seen: seen.add(a_); uvs+=[*b_]
    ul.data.foreach_set('uv',uvs); me.shade_smooth(); me.materials.append(mat(p.mat)); ob=bpy.data.objects.new(me.name,me); col.objects.link(ob); ob.parent=ao_; stats[p.name]=len(me.polygons)
    if 'rigid' in p.kw: g_=ob.vertex_groups.new(name=p.kw['rigid']); g_.add(range(len(p.P)),1,'REPLACE')
    else:
        w=np.asarray(p.W@WT)
        if p.name in('yelek','logo_gogus','logo_sirt'): # bacak ağırlığını kalçaya al: yelek etekleri bacakla savrulmasın
            li=ix('thigh_l','thigh_r'); w[:,bn.index('pelvis')]+=w[:,li].sum(1); w[:,li]=0
        w/=np.maximum(w.sum(1,keepdims=True),1e-9)
        for bi in np.where(w.max(0)>.004)[0]:
            g_=ob.vertex_groups.new(name=bn[bi])
            for i in np.where(w[:,bi]>.004)[0]: g_.add([int(i)],float(w[i,bi]),'REPLACE')
        ks=[k for k in used if np.abs(p.W@keys[k]).max()>1e-5] if p.P[:,2].max()>neckz else []
        if ks:
            ob.shape_key_add(name='Basis')
            for k in ks: kb=ob.shape_key_add(name=k); kb.data.foreach_set('co',(p.P+p.W@keys[k]).ravel()); kb.slider_max=1.5; kb.slider_min=-.5
            if p.name=='kafa': master=ob
            elif master:
                for k in ks:
                    d=ob.data.shape_keys.key_blocks[k].driver_add('value').driver; d.type='AVERAGE'; va=d.variables.new(); va.targets[0].id_type='KEY'; va.targets[0].id=master.data.shape_keys; va.targets[0].data_path=f'key_blocks["{k}"].value'
    m=ob.modifiers.new('iskelet','ARMATURE'); m.object=ao_; m.use_deform_preserve_volume=p.name not in('yelek','logo_gogus','logo_sirt')
    if p.name in('pantolon','gomlek','yelek'): m=ob.modifiers.new('duzelt','CORRECTIVE_SMOOTH'); m.iterations=6; m.factor=.5; m.use_only_smooth=False
    if 'solid' in p.kw: m=ob.modifiers.new('kalinlik','SOLIDIFY'); m.thickness=p.kw['solid']; m.offset=-1
json.dump({'height':HEIGHT,'ec':ec.tolist(),'er':er,'tris':sum(stats.values())*2,'parts':stats},open(f'{OUT}/{who}.json','w'),indent=1)
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{who}.blend',compress=True); print('KAYDEDİLDİ',who,sum(stats.values())*2,'üçgen')
