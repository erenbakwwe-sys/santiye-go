"""Ele alınan eşyalar: ince belli çay bardağı, not defteri, kalem"""
import bpy,math; from mathutils import Vector
def _m(n,c,rough=.3,alpha=1,spec=.5,metal=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*[x**2.2 for x in c],1); b.inputs['Roughness'].default_value=rough; b.inputs['Alpha'].default_value=alpha; b.inputs['Specular IOR Level'].default_value=spec; b.inputs['Metallic'].default_value=metal; return m
def lathe(n,pr,m,k=20):
    V=[];F=[];L=len(pr)
    for i in range(k): t=2*math.pi*i/k; V+=[(r*math.cos(t),r*math.sin(t),z) for r,z in pr]
    for i in range(k):
        for j in range(L-1): a=i*L+j; b=((i+1)%k)*L+j; F.append((a,b,b+1,a+1))
    me=bpy.data.meshes.new(n); me.from_pydata(V,[],F); me.materials.append(m); me.shade_smooth(); o=bpy.data.objects.new(n,me); bpy.context.scene.collection.objects.link(o); return o
def glass():
    e=bpy.data.objects.new('cay_bardagi',None); bpy.context.scene.collection.objects.link(e); e.rotation_mode='QUATERNION'
    w=[(.0205,0),(.0215,.004),(.0225,.018),(.0205,.034),(.0178,.050),(.0190,.066),(.0235,.086),(.0245,.092)]
    a=lathe('bardak_cam',[(0,0)]+w,_m('cam_bardak',(.95,.55,.28),.06,.06,.6)); t=lathe('cay',[(0,.003)]+[(r-.0016,max(z,.003)) for r,z in w[:-1]]+[(0,.086)],_m('cay_m',(.36,.075,.015),.12)); r=lathe('bardak_agiz',[(.0242,.0905),(.0250,.0925),(.0240,.0935)],_m('cam_agiz',(.90,.88,.84),.1,.40)); d=lathe('bardak_dip',[(0,-.001),(.0207,-.001),(.0212,.0035)],_m('cam_dip',(.80,.62,.50),.1,.8))
    b_=t.data.materials[0].node_tree.nodes['Principled BSDF']; b_.inputs['Emission Color'].default_value=(.42,.06,.004,1); b_.inputs['Emission Strength'].default_value=.22   # demli çayın içinden geçen ışık
    for o in(a,t,r,d): o.parent=e; o.location=(0,0,-.046)   # merkez: bardağın beli
    return e
def box(n,s,m):
    x,y,z=[q/2 for q in s]; me=bpy.data.meshes.new(n); me.from_pydata([(i*x,j*y,k*z) for i in(-1,1) for j in(-1,1) for k in(-1,1)],[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); me.materials.append(m); o=bpy.data.objects.new(n,me); bpy.context.scene.collection.objects.link(o); return o
def notebook():
    e=bpy.data.objects.new('defter',None); bpy.context.scene.collection.objects.link(e); k=box('defter_kapak',(.165,.225,.012),_m('kapak',(.13,.16,.22),.6)); p=box('defter_kagit',(.158,.218,.004),_m('kagit2',(.93,.91,.83),.9)); p.location=(0,0,.0075); ln=_m('cizgi',(.60,.66,.74),.9); ink=_m('murekkep',(.10,.12,.32),.9); L=[k,p]
    import random; random.seed(4)
    for i in range(11):
        o=box('satir',(.140,.0008,.0003),ln); o.location=(0,.085-i*.0165,.0097); L.append(o)
        if i<5:
            x=-.066
            while x<.05*(1 if i<4 else -.3): w=random.uniform(.006,.022); o=box('yazi',(w,.0035,.0003),ink); o.location=(x+w/2,.088-i*.0165,.0098); x+=w+.005; L.append(o)
    for i in range(12): o=lathe('spiral',[(.0055,-.0012),(.0067,0),(.0055,.0012)],_m('tel',(.6,.6,.6),.3,metal=.8),10); o.rotation_euler=(0,math.pi/2,0); o.location=(-.066+i*.012,.112,.004); L.append(o)
    for o in L: o.parent=e; o.location.x*=-1; o.location.y*=-1   # yazı, tutan kişiye düz
    return e
def pen():
    e=bpy.data.objects.new('kalem',None); bpy.context.scene.collection.objects.link(e); e.rotation_mode='QUATERNION'; a=lathe('kalem_govde',[(0,0),(.0008,.001),(.0040,.016),(.0044,.02),(.0044,.125),(.0036,.138),(0,.139)],_m('kalem_m',(.10,.16,.42),.3),10); b=lathe('kalem_halka',[(.0047,.082),(.0047,.088)],_m('halka',(.75,.65,.35),.3,metal=.8),10); 
    for o in(a,b): o.parent=e
    return e
