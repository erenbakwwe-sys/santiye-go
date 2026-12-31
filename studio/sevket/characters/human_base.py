"""MakeHuman (CC0) temel insan modelini okur, hedefleri uygular. Saf numpy; Blender gerekmez.
Birim: metre, Blender ekseni (z yukarı, yüz -y'ye bakar)."""
import os,gzip,json,glob,numpy as np
MH=os.environ.get('MH_ROOT','/home/user/makehumancommunity')
D=f'{MH}/mpfb2/src/mpfb/data'; X=f'{MH}/extra-targets/assets'
N=19158
def b(v): v=np.asarray(v,float); return np.stack([v[...,0],-v[...,2],v[...,1]],-1)*.1
_c={}
def target(path):
    if path in _c: return _c[path]
    op=gzip.open if path.endswith('.gz') else open
    d=np.zeros((N,3))
    with op(path,'rt') as f:
        for l in f:
            if l[0]=='#' or not l.strip(): continue
            p=l.split(); d[int(p[0])]=[float(x) for x in p[1:4]]
    _c[path]=b(d); return _c[path]
def T(rel): return target(f'{D}/targets/{rel}.target.gz')
class Base:
    def __init__(s):
        v=[];vt=[];F=[];FT=[];G=[];g=None
        for l in open(f'{D}/3dobjs/base.obj'):
            p=l.split()
            if not p: continue
            if p[0]=='v': v.append([float(x) for x in p[1:4]])
            elif p[0]=='vt': vt.append([float(x) for x in p[1:3]])
            elif p[0]=='g': g=p[1]
            elif p[0]=='f':
                q=[x.split('/') for x in p[1:]]; q=q if len(q)==4 else q+[q[-1]]
                F.append([int(x[0])-1 for x in q]); FT.append([int(x[1])-1 for x in q]); G.append(g)
        s.v=b(v); s.uv=np.array(vt); s.f=np.array(F); s.ft=np.array(FT); s.g=np.array(G)
    def grp(s,name): return np.unique(s.f[s.g==name])
def macro(age_old,muscle,weight,height=0.0,race='caucasian',gender='male'):
    """age_old 0..1 (genç→yaşlı), muscle/weight -1..1, height -1..1"""
    d=np.zeros((N,3)); m=[('averagemuscle',1-abs(muscle)),('maxmuscle' if muscle>0 else 'minmuscle',abs(muscle))]
    w=[('averageweight',1-abs(weight)),('maxweight' if weight>0 else 'minweight',abs(weight))]
    for a,aw in (('young',1-age_old),('old',age_old)):
        if aw<=0: continue
        d+=aw*T(f'macrodetails/{race}-{gender}-{a}')
        for mn,mw in m:
            for wn,ww in w:
                if mw*ww>0:
                    d+=aw*mw*ww*T(f'macrodetails/universal-{gender}-{a}-{mn}-{wn}')
                    if height: d+=aw*mw*ww*abs(height)*T(f"macrodetails/height/{gender}-{a}-{mn}-{wn}-{'max' if height>0 else 'min'}height")
    return d
def detail(spec):
    """{'nose/nose-hump-incr':.5, 'eyes/*-eye-bag-incr':.8}; '*' = l ve r"""
    d=np.zeros((N,3))
    for k,w in spec.items():
        for s in (('l','r') if '*' in k else ('',)): d+=w*T(k.replace('*',s))
    return d
def face_keys():
    o={}
    for f in glob.glob(f'{X}/faceunits01/targets/faceunits/*.target')+glob.glob(f'{X}/visemes02/targets/visemes/*.target'): o[os.path.basename(f)[:-7]]=target(f)
    for f in glob.glob(f'{D}/targets/expression/units/caucasian/*.gz'): o['x_'+os.path.basename(f)[:-10]]=target(f)
    return o
def rig(name='game_engine'):
    r=json.load(open(f'{D}/rigs/standard/rig.{name}.json')); w=json.load(open(f'{D}/rigs/standard/weights.{name}.json'))
    return r.get('bones',r),w['weights']
