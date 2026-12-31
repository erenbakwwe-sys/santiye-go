"""Karakter önizlemesi: python tools/turn.py sevket çıktı.png [yüz]"""
import bpy,sys,os,math,json; from mathutils import Vector
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); who=sys.argv[1]; d='sevket' if who=='sevket' else 'psychologist'
bpy.ops.wm.open_mainfile(filepath=f'{R}/assets/characters/{d}/{who}.blend'); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=16; S.cycles.use_denoising=True; S.view_settings.view_transform='Standard'; H=json.load(open(f'{R}/assets/characters/{d}/{who}.json'))
S.world=bpy.data.worlds.new('w'); S.world.use_nodes=True; S.world.node_tree.nodes['Background'].inputs[0].default_value=(.32,.31,.30,1)
def L(loc,t,e,s,c): l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=s; l.color=c; o=bpy.data.objects.new('a',l); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler(); return o
piv=bpy.data.objects.new('p',None); S.collection.objects.link(piv)
for o in(L((-1.6,-2.2,2.4),(0,0,1.4),70,1,(1,.93,.82)),L((2,-1,1.8),(0,0,1.3),18,1.5,(.75,.85,1))): o.parent=piv
c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); S.collection.objects.link(co); S.camera=co; co.parent=piv
keys=bpy.data.objects[who+'_kafa'].data.shape_keys.key_blocks
def shot(p,ang,z,dist,lens,w,h,k={}):
    for b in keys[1:]: b.value=k.get(b.name,0)
    piv.rotation_euler=(0,0,ang); co.location=(0,-dist,z+.02); co.rotation_euler=(Vector((0,-.05,z))-co.location).to_track_quat('-Z','Y').to_euler(); c.lens=lens; S.render.resolution_x,S.render.resolution_y=w,h; S.render.filepath=p; bpy.ops.render.render(write_still=True)
out=sys.argv[2]; ez=H['ec'][2]; fs=[]; mode=sys.argv[3] if len(sys.argv)>3 else 'hepsi'
if mode in('yuz','hepsi'):
    for i,a in enumerate((0,.78,1.57)): shot(f'{out}_f{i}.png',a,ez-.01,1.25,85,560,640); fs.append(f'{out}_f{i}.png')
if mode in('govde','hepsi'):
    for i,a in enumerate((0,.78,1.57,3.14)): shot(f'{out}_b{i}.png',a,.92,4.2,72,420,840); fs.append(f'{out}_b{i}.png')
if mode=='mimik':
    for i,k in enumerate(({'eyeBlinkLeft':1,'eyeBlinkRight':1},{'viseme_aa':1},{'viseme_O':1},{'viseme_PP':1},{'browInnerUp':1,'browOuterUpLeft':1,'browOuterUpRight':1},{'jawOpen':.5})): shot(f'{out}_m{i}.png',.35,ez-.02,1.1,95,400,480,k); fs.append(f'{out}_m{i}.png')
from PIL import Image; ims=[Image.open(f).convert('RGB') for f in fs]; hh=max(i.height for i in ims); ims=[i.resize((i.width*hh//i.height,hh)) for i in ims]; W=Image.new('RGB',(sum(i.width for i in ims),hh)); x=0
for i in ims: W.paste(i,(x,0)); x+=i.width
W.save(out+'.png'); [os.remove(f) for f in fs]
