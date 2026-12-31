"""Karakterleri GLB, bölüm hareketlerini tekrar kullanılabilir .blend kitaplığı olarak yazar. python tools/export_assets.py [bolum.blend ad]"""
import bpy,sys,os; R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for w,f in(('sevket','sevket'),('psikolog','psychologist')):
    bpy.ops.wm.open_mainfile(filepath=f'{R}/assets/characters/{f}/{w}.blend')
    for o in bpy.data.objects:
        if o.type=='MESH' and o.data.shape_keys: [setattr(k,'value',0) for k in o.data.shape_keys.key_blocks[1:] if not (o.data.shape_keys.animation_data and o.data.shape_keys.animation_data.drivers)]
    p=f'{R}/assets/characters/{f}/{w}.glb'; bpy.ops.export_scene.gltf(filepath=p,export_format='GLB',export_morph=True,export_skins=True,export_animations=False,export_apply=False,export_morph_normal=False,export_image_format='JPEG'); print('GLB',w,os.path.getsize(p)//1024,'KB')
if len(sys.argv)>2:
    bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); 
    for o in bpy.data.objects:
        for ad in(o.animation_data,getattr(getattr(o.data,'shape_keys',None),'animation_data',None) if o.type=='MESH' else None):
            if ad and ad.action: ad.action.name=f'{sys.argv[2]}_{o.name}'; ad.action.use_fake_user=True
    A=set(bpy.data.actions); p=f'{R}/assets/animations/{sys.argv[2]}.blend'; bpy.data.libraries.write(p,A,fake_user=True,compress=True); print('HAREKET',len(A),os.path.getsize(p)//1024,'KB')
