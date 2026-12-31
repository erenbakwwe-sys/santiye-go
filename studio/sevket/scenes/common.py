"""Bölümlerden bağımsız sahne altyapısı: karakter yükleme, IK iskelet kontrolü, dudak senkronu, anahtar kare eğrileri."""
import bpy,json,os,math,numpy as np; from mathutils import Vector,Matrix,Quaternion,Euler
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); FPS=30
V=Vector
def ease(t): return t*t*(3-2*t)
class Curve:
    """[(zaman,değer),...] yumuşak geçişli; değer sayı ya da vektör"""
    def __init__(s,*k): s.k=[(t,np.array(v,float)) for t,v in k]
    def __call__(s,t):
        k=s.k
        if t<=k[0][0]: return k[0][1]
        for (a,x),(b,y) in zip(k,k[1:]):
            if t<=b: return x+(y-x)*ease((t-a)/(b-a)) if b>a else y
        return k[-1][1]
def blinks(times,d=.17):
    def f(t):
        for b in times:
            q=(t-b)/d
            if 0<=q<=1: return 1-abs(2*q-1)**1.6
        return 0.
    return f
VIS={**dict.fromkeys('a','viseme_aa'),**dict.fromkeys('eɛæ','viseme_E'),**dict.fromkeys('iɪɯj','viseme_I'),**dict.fromkeys('oɔ','viseme_O'),**dict.fromkeys('uʊyøœ','viseme_U'),**dict.fromkeys('pbm','viseme_PP'),**dict.fromkeys('fv','viseme_FF'),**dict.fromkeys('tdl','viseme_DD'),**dict.fromkeys('n','viseme_nn'),**dict.fromkeys('sz','viseme_SS'),**dict.fromkeys('ʃʒ','viseme_CH'),**dict.fromkeys('kgɟchɫ','viseme_kk'),**dict.fromkeys('rɾ','viseme_RR')}
JAW={'viseme_aa':.42,'viseme_E':.26,'viseme_I':.13,'viseme_O':.28,'viseme_U':.12,'viseme_DD':.10,'viseme_nn':.08,'viseme_kk':.14,'viseme_RR':.12,'viseme_SS':.04,'viseme_CH':.08}
def override_fit(path,ph):
    """elle konan kaydın konuşma kısmını bulur; hece zamanlarını ona göre uzatır/kısaltır"""
    import soundfile as sf; x,f=sf.read(path); x=np.abs(x if x.ndim==1 else x.mean(1)); w=int(f*.02); e=np.convolve(x,np.ones(w)/w,'same'); i=np.where(e>.08*e.max())[0]; return i[0]/f,((i[-1]-i[0])/f)/sum(d for _,d in ph)
def lipsync(ep,who,n,gain=1.0):
    """ses-ses zaman bilgisinden kare başına ağız şekli ağırlıkları"""
    o={k:np.zeros(n) for k in set(VIS.values())|{'jawOpen'}}; H=240; N=int(n/FPS*H)+H; hi={k:np.zeros(N) for k in o}
    for l in ep['lines']:
        if l['who']!=who: continue
        t=l['at']; J=json.load(open(f"{ROOT}/assets/audio/voice/{l['id']}.json")); k=1.; ov=f"{ROOT}/assets/audio/voice_override/{l['id']}.wav"
        if os.path.exists(ov): lead,k=override_fit(ov,J['phonemes']); t+=lead
        for ph,d in J['phonemes']:
            d*=k
            c=[x for x in ph if x in VIS]
            if c:
                v=VIS[c[0]]; a,b=int((t-.03)*H),max(int((t+d-.03)*H),int((t-.03)*H)+int(.045*H)); hi[v][a:b]=1; hi['jawOpen'][a:b]=JAW.get(v,0)
            t+=d
    g=np.exp(-(np.arange(-24,25)/ (H*.028))**2); g/=g.sum()
    for k in hi:
        s=np.convolve(hi[k],g,'same'); o[k]=np.interp(np.arange(n)/FPS,np.arange(N)/H,s)*(gain if k!='jawOpen' else gain)
    return o
class Actor:
    def __init__(s,who,folder,loc,rz):
        with bpy.data.libraries.load(f'{ROOT}/assets/characters/{folder}/{who}.blend') as (a,b): b.collections=[who]
        bpy.context.scene.collection.children.link(b.collections[0]); s.who=who; s.rig=bpy.data.objects[who+'_iskelet']; s.info=json.load(open(f'{ROOT}/assets/characters/{folder}/{who}.json')); s.rig.location=loc; s.rig.rotation_euler=(0,0,rz)
        s.pb=s.rig.pose.bones; s.keys=bpy.data.objects[who+'_kafa'].data.shape_keys.key_blocks; s.rest={b.name:b.matrix_local.copy() for b in s.rig.data.bones}; s.M=Matrix.LocRotScale(V(loc),Euler((0,0,rz)),None)
        for b in s.pb: b.rotation_mode='QUATERNION'
        for k in s.keys[1:]: k.value=0   # dosyada açık kalan mimikleri kapat
        s.T={}
        for sd in 'lr':
            for nm,bone,ln in(('el','lowerarm',2),('ayak','calf',2)):
                t=s.empty(f'{nm}_{sd}'); p=s.empty(f'{nm}_kutup_{sd}'); c=s.pb[f'{bone}_{sd}'].constraints.new('IK'); c.target=t; c.chain_count=ln; c.pole_target=p; c.use_tail=True; s.T[f'{nm}_{sd}']=t; s.T[f'{nm}_kutup_{sd}']=p; s.pole_angle(c,bone,sd)
            for nm,bone in(('el','hand'),('ayak','foot')): c=s.pb[f'{bone}_{sd}'].constraints.new('COPY_ROTATION'); c.target=s.T[f'{nm}_{sd}']; c.target_space='LOCAL_WITH_PARENT' if 0 else 'WORLD'; c.owner_space='WORLD'
        h=lambda n:V(s.rest[n].translation)
        s.hf={}
        for sd,sg in(('l',1),('r',-1)):
            d=(h('middle_01_'+sd)-h('hand_'+sd)).normalized(); w=(h('index_01_'+sd)-h('pinky_01_'+sd)); w=(w-d*w.dot(d)).normalized(); p=(d.cross(w) if sg<0 else w.cross(d)).normalized(); s.hf[sd]=(d,p) # p: avuç yönü
            if (h('index_03_'+sd)-h('index_01_'+sd)-d*(h('index_03_'+sd)-h('index_01_'+sd)).dot(d)).dot(p)<0: s.hf[sd]=(d,-p)
    def empty(s,n): e=bpy.data.objects.new(f'{s.who}_{n}',None); bpy.context.scene.collection.objects.link(e); e.parent=s.rig; e.rotation_mode='QUATERNION'; e.empty_display_size=.05; return e
    def pole_angle(s,c,bone,sd):
        up='upperarm' if bone=='lowerarm' else 'thigh'; b=s.rig.data.bones[f'{up}_{sd}']; e=s.rig.data.bones[f'{bone}_{sd}']
        # dinlenme duruşundaki dirsek/diz yönü kutup açısını belirler
        a,k,t=b.head_local,b.tail_local,e.tail_local; ax=(t-a).normalized(); pol=(k-a)-ax*(k-a).dot(ax); pol=pol.normalized(); 
        bz=b.matrix_local.to_3x3(); y=(k-a).normalized(); x=bz.col[0]; pp=pol-y*pol.dot(y); pp.normalize(); c.pole_angle=math.atan2(-x.cross(pp).dot(y)*-1, x.dot(pp))*-1 if 0 else x.angle(pp)*(-1 if x.cross(pp).dot(y)>0 else 1); c.pole_angle=-c.pole_angle if 0 else c.pole_angle
    def turn(s,bone,rx=0,ry=0,rz=0,loc=None):
        """dinlenme eksenlerinde derece: rx=öne eğ(+), ry=yana yat, rz=sola dön"""
        q=Euler((math.radians(rx),math.radians(ry),math.radians(rz))).to_matrix(); r=s.rest[bone].to_3x3(); s.pb[bone].rotation_quaternion=(r.inverted()@q@r).to_quaternion()
        if loc is not None: s.pb[bone].location=r.inverted()@V(loc)
    def curl(s,sd,amt,thumb=(20,20),spread=0):
        d,p=s.hf[sd]; ax=d.cross(p).normalized()
        for i,f in enumerate(('index','middle','ring','pinky')):
            a=amt[i] if hasattr(amt[i],'__len__') else (amt[i],amt[i]*1.1,amt[i]*.7)
            for j in range(3): b=f'{f}_0{j+1}_{sd}'; r=s.rest[b].to_3x3(); s.pb[b].rotation_quaternion=Quaternion(r.inverted()@ax,math.radians(a[j]))
        t0=V(s.rest[f'thumb_02_{sd}'].translation)-V(s.rest[f'thumb_01_{sd}'].translation); tax=t0.cross(p).normalized()
        for j,a in enumerate((thumb[0],thumb[1],thumb[1]*.8)): b=f'thumb_0{j+1}_{sd}'; r=s.rest[b].to_3x3(); s.pb[b].rotation_quaternion=Quaternion(r.inverted()@tax,math.radians(a))
    def hand_rot(s,sd,d,p):
        """parmak yönü d, avuç yönü p (karakter ekseninde) -> kemik dönüşü"""
        f=lambda a,b:Matrix((a,b,a.cross(b))).transposed(); d=V(d).normalized(); p=V(p); p=(p-d*p.dot(d)).normalized(); d0,p0=s.hf[sd]; p0=(p0-d0*p0.dot(d0)).normalized(); return f(d,p)@f(d0,p0).inverted()
    def hand(s,sd,pos,d,p): 
        R=s.hand_rot(sd,d,p); t=s.T['el_'+sd]; t.location=V(pos); t.rotation_quaternion=(R@s.rest['hand_'+sd].to_3x3()).to_quaternion(); return R
    def foot(s,sd,pos,yaw=0,pitch=0):
        t=s.T['ayak_'+sd]; t.location=V(pos); t.rotation_quaternion=(Euler((math.radians(pitch),0,math.radians(yaw))).to_matrix()@s.rest['foot_'+sd].to_3x3()).to_quaternion()
    def key(s,f):
        for b in s.pb:
            b.keyframe_insert('rotation_quaternion',frame=f)
        s.pb['pelvis'].keyframe_insert('location',frame=f)
        for t in s.T.values(): t.keyframe_insert('location',frame=f); t.keyframe_insert('rotation_quaternion',frame=f)
        for k in s.used: s.keys[k].keyframe_insert('value',frame=f)
    used=[]
    def face(s,d):
        s.used=sorted(set(s.used)|set(d))
        for k,v in d.items(): s.keys[k].value=float(v)
    def look(s,yaw,pitch):
        for sd in 'lr': r=s.rest['eye_'+sd].to_3x3(); s.pb['eye_'+sd].rotation_quaternion=(r.inverted()@(Euler((math.radians(-pitch) if 0 else math.radians(pitch),0,math.radians(yaw))).to_matrix())@r).to_quaternion()
    def world(s,p): return s.M@V(p)
