"""Ortak yardımcılar: malzeme, ağ kurma, ışık, kamera. Karakter altyapısı ../sevket/scenes/common.py'den gelir."""
import sys,os,math,json; import numpy as np, bpy; from mathutils import Vector as V, Matrix, Euler, Quaternion
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SEV=os.path.join(os.path.dirname(ROOT),'sevket'); sys.path[:0]=[SEV+'/scenes']
from common import Actor,Curve,blinks,ease
FPS=30; W='/home/user/studio/beton' if os.path.isdir('/home/user/studio') else ROOT+'/.uretim'
def sahne(): bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.fps=FPS; return S
_m={}
def mat(n,c=(.5,.5,.5),r=.6,metal=0,alpha=1,spec=.5,coat=0,bump=0,bscale=60,var=0,vscale=4,kir=0,emis=0):
    """düz renk + isteğe bağlı gürültü: var=ton oynaması, bump=yüzey pürüzü, kir=toz/çamur (aşağı doğru artar)"""
    if n in _m:
        try: _m[n].name; return _m[n]
        except ReferenceError: pass
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; p=N['Principled BSDF']; lc=(*[x**2.2 for x in c],1); p.inputs['Base Color'].default_value=lc; p.inputs['Roughness'].default_value=r; p.inputs['Metallic'].default_value=metal; p.inputs['Alpha'].default_value=alpha; p.inputs['Specular IOR Level'].default_value=spec; p.inputs['Coat Weight'].default_value=coat
    if emis: p.inputs['Emission Color'].default_value=lc; p.inputs['Emission Strength'].default_value=emis
    g=None
    if var or bump or kir: g=N.new('ShaderNodeNewGeometry')
    def noise(s,d=5): t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=s; t.inputs['Detail'].default_value=d; L.new(g.outputs['Position'],t.inputs['Vector']); return t
    def mixc(f,a,b):
        x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L.new(f,x.inputs[0]); 
        if hasattr(a,'type'): L.new(a,x.inputs[6])
        else: x.inputs[6].default_value=a
        x.inputs[7].default_value=b; return x.outputs[2]
    def ramp(o,a,b): q=N.new('ShaderNodeMapRange'); q.inputs[1].default_value=a; q.inputs[2].default_value=b; L.new(o,q.inputs[0]); return q.outputs[0]
    col=None
    if var: col=mixc(ramp(noise(vscale).outputs[0],.3,.7),tuple(x*(1-var) for x in lc[:3])+(1,),tuple(min(1,x*(1+var)) for x in lc[:3])+(1,))
    if kir:
        s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],s.inputs[0]); h=ramp(s.outputs[2],2.6,0.0); n=ramp(noise(2.6,8).outputs[0],.42,.68); a=N.new('ShaderNodeMath'); a.operation='MULTIPLY'; L.new(h,a.inputs[0]); L.new(n,a.inputs[1]); b=N.new('ShaderNodeMath'); b.operation='MULTIPLY'; L.new(a.outputs[0],b.inputs[0]); b.inputs[1].default_value=kir
        col=mixc(b.outputs[0],col if col else lc,(.30,.215,.14,1)); rr=N.new('ShaderNodeMath'); rr.operation='ADD'; rr.use_clamp=True; L.new(b.outputs[0],rr.inputs[0]); rr.inputs[1].default_value=r; L.new(rr.outputs[0],p.inputs['Roughness'])
    if col: L.new(col,p.inputs['Base Color'])
    if bump: b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.01; L.new(noise(bscale,6).outputs[0],b.inputs['Height']); L.new(b.outputs[0],p.inputs['Normal'])
    _m[n]=m; return m
def cam_mat(n='cam',c=(.75,.92,.97),a=.035,r=.02,kenar=.16):
    """ucuz cam/akrilik: saydam + yansıma, kırılma yok"""
    m=bpy.data.materials.get(n)
    if m: return m
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear(); o=N.new('ShaderNodeOutputMaterial'); t=N.new('ShaderNodeBsdfTransparent'); d=N.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value=(*c,1); g=N.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=r; f=N.new('ShaderNodeLayerWeight'); f.inputs[0].default_value=.25
    a1=N.new('ShaderNodeMixShader'); a1.inputs[0].default_value=a; L.new(t.outputs[0],a1.inputs[1]); L.new(d.outputs[0],a1.inputs[2]); a2=N.new('ShaderNodeMixShader'); k=N.new('ShaderNodeMath'); k.operation='MULTIPLY'; k.inputs[1].default_value=kenar; L.new(f.outputs['Facing'],k.inputs[0]); L.new(k.outputs[0],a2.inputs[0]); L.new(a1.outputs[0],a2.inputs[1]); L.new(g.outputs[0],a2.inputs[2]); L.new(a2.outputs[0],o.inputs[0]); return m
def nesne(n,vs,fs,m=None,ust=None,yumusak=False):
    me=bpy.data.meshes.new(n); me.from_pydata([tuple(map(float,v)) for v in vs],[],[tuple(map(int,f)) for f in fs]); me.update(); o=bpy.data.objects.new(n,me); bpy.context.scene.collection.objects.link(o)
    if m: me.materials.append(m)
    if yumusak: me.shade_smooth()
    if ust: o.parent=ust
    return o
def bos(n,loc=(0,0,0),ust=None,rot=(0,0,0)): o=bpy.data.objects.new(n,None); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; o.parent=ust; return o
def pah(o,w,seg=2,aci=35): b=o.modifiers.new('pah','BEVEL'); b.width=w; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=math.radians(aci); o.data.shade_smooth(); n=o.modifiers.new('n','WEIGHTED_NORMAL'); n.keep_sharp=True; return o
def kutu(n,c,s,m,ust=None,b=.01,rot=None):
    x,y,z=[q/2 for q in s]; o=nesne(n,[(i*x,j*y,k*z) for i in(-1,1) for j in(-1,1) for k in(-1,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,ust); o.location=c
    if rot: o.rotation_euler=rot
    return pah(o,min(b,min(s)*.45)) if b else o
def profil(n,pts,y0,y1,m,ust=None,b=.02,eksen='y'):
    """xz düzlemindeki çokgeni y boyunca kalınlaştırır"""
    k=len(pts); P=[(x,y0,z) for x,z in pts]+[(x,y1,z) for x,z in pts]
    ar=sum(pts[i][0]*pts[(i+1)%k][1]-pts[(i+1)%k][0]*pts[i][1] for i in range(k)); F=[list(range(k)),list(range(2*k-1,k-1,-1))]+[[i,k+i,k+(i+1)%k,(i+1)%k] for i in range(k)]
    if ar<0: F=[f[::-1] for f in F]
    o=nesne(n,P,F,m,ust); return pah(o,b) if b else o
def boru(n,a,b,r,m,ust=None,seg=20,r2=None,b_=.0):
    a,b=V(a),V(b); d=(b-a).normalized(); u=d.orthogonal().normalized(); w=d.cross(u); r2=r2 or r; P=[];F=[]
    for q,R in((a,r),(b,r2)): P+=[q+u*R*math.cos(2*math.pi*i/seg)+w*R*math.sin(2*math.pi*i/seg) for i in range(seg)]
    F=[(i,(i+1)%seg,seg+(i+1)%seg,seg+i) for i in range(seg)]+[list(range(seg))[::-1],list(range(seg,2*seg))]; o=nesne(n,P,F,m,ust); return pah(o,b_ or r*.12,2)
def torna(n,prof,m,ust=None,seg=32,eksen='z'):
    """(yarıçap, yükseklik) profili döndürür"""
    P=[];F=[];k=len(prof)
    for i in range(seg):
        t=2*math.pi*i/seg; c,s=math.cos(t),math.sin(t)
        for r,h in prof: P.append({'z':(r*c,r*s,h),'y':(r*c,h,r*s),'x':(h,r*c,r*s)}[eksen])
    for i in range(seg):
        for j in range(k-1): a=i*k+j; b=((i+1)%seg)*k+j; F.append((a,b,b+1,a+1) if eksen!='y' else (a,a+1,b+1,b))
    o=nesne(n,P,F,m,ust); o.data.shade_smooth(); e=o.modifiers.new('e','EDGE_SPLIT'); e.split_angle=math.radians(38); return o
def hortum(n,pts,r,m,ust=None):
    c=bpy.data.curves.new(n,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=3; s=c.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u=True; s.order_u=min(4,len(pts))
    for p,q in zip(s.points,pts): p.co=(*q,1)
    o=bpy.data.objects.new(n,c); bpy.context.scene.collection.objects.link(o); c.materials.append(m); o.parent=ust; return o
def isik(n,loc,hedef,guc,boy,renk=(1,1,1),tip='AREA'):
    l=bpy.data.lights.new(n,tip); l.energy=guc; l.color=renk; o=bpy.data.objects.new(n,l); bpy.context.scene.collection.objects.link(o)
    if tip=='AREA': l.size=boy
    elif tip=='SUN': l.angle=boy
    o.location=loc; o.rotation_euler=(V(hedef)-V(loc)).to_track_quat('-Z','Y').to_euler(); return o
def dunya(c,g=1.0):
    w=bpy.data.worlds.new('d'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*c,1); b.inputs[1].default_value=g; return w
def fon(renk=(.60,.83,.95),boy=40):
    """kenarsız açık mavi stüdyo zemini"""
    m=mat('fon',renk,.9,spec=.1,emis=.42); n=24; P=[];F=[]; prof=[(0,0),(6,0),(9,.25),(11.5,1.2),(13.5,3.2),(14.5,6),(15,12),(15,26)]
    for i in range(48):
        t=2*math.pi*i/48
        for r,h in prof: P.append((r*math.cos(t),r*math.sin(t),h))
    k=len(prof)
    for i in range(48):
        for j in range(k-1): a=i*k+j; b=((i+1)%48)*k+j; F.append((a,a+1,b+1,b))
    return nesne('fon',P,F,m,None,True)
def kamera(): c=bpy.data.cameras.new('kamera'); o=bpy.data.objects.new('kamera',c); S=bpy.context.scene; S.collection.objects.link(o); S.camera=o; c.sensor_fit='VERTICAL'; c.sensor_height=36; c.sensor_width=20.25; c.clip_start=.01; c.clip_end=400; return o
def bak(o,p,h,f=None,lens=None,roll=0):
    o.rotation_mode='QUATERNION'; o.location=p; q=(V(h)-V(p)).to_track_quat('-Z','Y'); q=q@Quaternion((0,0,1),math.radians(roll))
    if getattr(o,'_q',None) is None and 'q' in o: 
        if Quaternion(o['q']).dot(q)<0: q=-q
    o['q']=list(q); o.rotation_quaternion=q
    if lens: o.data.lens=lens
    if f is not None:
        o.keyframe_insert('location',frame=f); o.keyframe_insert('rotation_quaternion',frame=f)
        if lens: o.data.keyframe_insert('lens',frame=f)
def render_ayar(S,w=540,spp=16,thr=None):
    S.render.engine='CYCLES'; c=S.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.1; c.adaptive_min_samples=4; c.use_light_tree=False; c.use_denoising=True; c.denoising_prefilter='FAST'; c.max_bounces=2; c.diffuse_bounces=1; c.glossy_bounces=1; c.transparent_max_bounces=8; c.caustics_reflective=c.caustics_refractive=False; c.sample_clamp_indirect=3; S.render.use_persistent_data=True; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.render.resolution_x,S.render.resolution_y,S.render.resolution_percentage=w,w*16//9,100; S.render.image_settings.file_format='PNG'
def usta(loc=(0,0,0),rz=0):
    A=Actor('usta','usta',loc,rz)
    for o in A.rig.children:
        if o.type!='MESH': continue
        m=o.data.materials[0]; p=m.node_tree.nodes.get('Principled BSDF')
        if p and ('_kafa' in m.name or '_ten' in m.name): p.inputs['Subsurface Weight'].default_value=.12; p.inputs['Subsurface Radius'].default_value=(.012,.004,.002); p.inputs['Subsurface Scale'].default_value=1; p.inputs['Roughness'].default_value=.5
        if p and '_goz' in m.name: p.inputs['Roughness'].default_value=.10; p.inputs['Specular IOR Level'].default_value=.22
        if o.name.split('_',1)[1] in('kafa','ten','baret','yelek','gomlek','pantolon','ayakkabi_l','ayakkabi_r','kas_l','kas_r','goz_l','goz_r'): s=o.modifiers.new('sub','SUBSURF'); s.levels=0; s.render_levels=1
    return A
def dik(A,sway=0):
    """ayakta duruş için ayak ve dirsek/diz kutupları"""
    for sd,s in(('l',1),('r',-1)):
        a=A.rig.data.bones['calf_'+sd].tail_local; A.foot(sd,(a.x,a.y,a.z)); A.T['ayak_kutup_'+sd].location=(a.x*1.1,-1.2,.55); A.T['el_kutup_'+sd].location=(s*.75,.75,1.05)
