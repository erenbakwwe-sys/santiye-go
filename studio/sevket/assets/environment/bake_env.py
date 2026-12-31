"""Oda ışığını dokulara pişirir (PS2 usulü lightmap): muayenehane.blend -> muayenehane_pisik.blend + textures/isik_*.exr"""
import sys,os,time; R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path[:0]=[R+'/scenes',R+'/cameras']
import bolum01 as b,bpy,numpy as np
from scipy import ndimage as nd
SPP=int(sys.argv[1]) if len(sys.argv)>1 else 48; SZ=1024
S,A,B=b.build([100],env='muayenehane.blend'); S.frame_set(100); col=bpy.data.collections['muayenehane']; vl=bpy.context.view_layer
for e in(b.bpy.data.objects['cay_bardagi'],): [setattr(c,'hide_render',True) for c in e.children]
KEEP=('disari','lamba_sapka','klima_led'); ms=[o for o in col.objects if o.type=='MESH' and not o.name.startswith(KEEP)]
dg=vl.depsgraph; dg.update()
for o in ms: me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),depsgraph=dg); o.modifiers.clear(); o.data=me
def big(o): return o.name.startswith(('zemin','tavan','duvar','hali','supurgelik'))
def join(L,n):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; vl.objects.active=L[0]; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.join(); o=vl.objects.active; o.name=n; return o
G=[join([o for o in ms if big(o)],'oda'),None]; G[1]=join([o for o in ms if o.name!='oda' and o.name in bpy.data.objects] if 0 else [o for o in col.objects if o.type=='MESH' and o.name!='oda' and not o.name.startswith(KEEP)],'esyalar')
S.render.engine='CYCLES'; S.cycles.samples=SPP; S.cycles.max_bounces=4; S.cycles.use_denoising=False; S.cycles.sample_clamp_indirect=4; S.cycles.caustics_reflective=S.cycles.caustics_refractive=False; S.render.bake.margin=6; S.render.bake.use_pass_color=False
for o in G:
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); vl.objects.active=o; t=time.time()
    uv=o.data.uv_layers.new(name='isik'); o.data.uv_layers.active=uv; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.003,area_weight=0,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); o.data.uv_layers['UV'].active_render=True; o.data.uv_layers.active=o.data.uv_layers['isik']
    im=bpy.data.images.new('isik_'+o.name,SZ,SZ,float_buffer=True,alpha=True); N={}
    for i,sl in enumerate(o.material_slots):
        m=sl.material.copy(); sl.material=m; nt=m.node_tree; nt.nodes['Principled BSDF'].inputs['Metallic'].default_value=0; n=nt.nodes.new('ShaderNodeTexImage'); n.image=im; u=nt.nodes.new('ShaderNodeUVMap'); u.uv_map='isik'; nt.links.new(u.outputs[0],n.inputs[0]); nt.nodes.active=n; N[m]=n
    bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},use_clear=True); a=np.empty(SZ*SZ*4,'f'); im.pixels.foreach_get(a); a=a.reshape(SZ,SZ,4)
    msk=(a[...,3]>.5).astype('f'); w=nd.gaussian_filter(msk,.9)+1e-6; c=np.stack([nd.gaussian_filter(np.minimum(nd.median_filter(a[...,k],3),6)*msk,.9)/w for k in range(3)],-1); a[...,:3]=np.where(msk[...,None]>0,c,a[...,:3]); a[...,3]=1; im.pixels.foreach_set(a.ravel()); im.filepath_raw=f'{R}/assets/textures/isik_{o.name}.exr'; im.file_format='OPEN_EXR'; im.save(); im.pack()
    for m,n in N.items():
        nt=m.node_tree; p=nt.nodes['Principled BSDF']; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; l=p.inputs['Base Color'].links
        if l: nt.links.new(l[0].from_socket,mx.inputs[6])
        else: mx.inputs[6].default_value=p.inputs['Base Color'].default_value
        nt.links.new(n.outputs[0],mx.inputs[7]); e=nt.nodes.new('ShaderNodeEmission'); nt.links.new(mx.outputs[2],e.inputs[0]); nt.links.new(e.outputs[0],nt.nodes['Material Output'].inputs[0]); m.cycles.emission_sampling='NONE'
    print('PİŞTİ',o.name,round(time.time()-t),'sn',flush=True)
for m in bpy.data.materials:
    if m.name.startswith(('disari','sapka','led')): m.cycles.emission_sampling='NONE'
keep=set(col.objects); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o not in keep]; [col.objects.unlink(o) or bpy.data.objects.remove(o) for o in list(col.objects) if o.type=='EMPTY']; bpy.data.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.dirname(os.path.abspath(__file__))+'/muayenehane_pisik.blend',compress=True); print('KAYDEDİLDİ pişik oda')
