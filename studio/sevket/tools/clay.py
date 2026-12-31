import sys,os; sys.path.insert(0,os.path.join(os.path.dirname(__file__),'../characters'))
import bpy,numpy as np,human_base as h,specs,math
from mathutils import Vector
B=h.Base(); bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
keep=[g in('body','helper-l-eye','helper-r-eye') for g in B.g]
for i,n in enumerate(('SEVKET','PSIKOLOG')):
    sp=getattr(specs,n); v=B.v+h.macro(**sp['macro'])+h.detail(sp['detail']); v=v-[0,0,v[:13380,2].min()]; print(n,'boy',v[:13380,2].max())
    for j,a in enumerate((0,.8,1.57)):
        c,s=math.cos(a),math.sin(a); w=v@np.array([[c,s,0],[-s,c,0],[0,0,1]]); me=bpy.data.meshes.new(n); me.from_pydata((w+[j*.34+i*1.05,0,-v[:13380,2].max()]).tolist(),[],B.f[keep].tolist()); me.shade_smooth()
        o=bpy.data.objects.new(n,me); S.collection.objects.link(o)
        w=w+[j*.75+i*2.4,5,-v[:13380,2].max()]; 
def cam(loc,t,lens): 
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(t)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); c.lens=lens; S.camera=o
l=bpy.data.lights.new('a','AREA'); l.energy=60; l.size=1.5; o=bpy.data.objects.new('a',l); S.collection.objects.link(o); o.location=(-1,-2.5,1.5); o.rotation_euler=(Vector((.9,0,-.1))-o.location).to_track_quat('-Z','Y').to_euler()
S.world=bpy.data.worlds.new('w'); S.world.use_nodes=True; S.world.node_tree.nodes['Background'].inputs[0].default_value=(.25,.27,.3,1)
S.render.engine='CYCLES'; S.cycles.samples=12; S.cycles.use_denoising=True; S.render.resolution_x=1500; S.render.resolution_y=420; S.view_settings.view_transform='Standard'
cam((.87,-4,-.12),(.87,0,-.14),66); S.render.filepath='/home/user/studio/prev/clay_face.png'; bpy.ops.render.render(write_still=True)
cam((.87,-9,-.8),(.87,0,-.9),66); S.render.resolution_y=1000; S.render.filepath='/home/user/studio/prev/clay_body.png'; bpy.ops.render.render(write_still=True)
