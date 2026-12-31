"""Psikoloğun elleri defterin içinden geçiyor mu: python tools/check_notebook.py ilk son adım  (kare)"""
import sys; R=__file__.rsplit('/tools',1)[0]; sys.path[:0]=[R+'/scenes',R+'/cameras']
import numpy as np, bolum01 as b, bpy
a,z,st=map(int,sys.argv[1:4]); fr=list(range(a,z,st)); S,A,B=b.build(fr); D=bpy.context.evaluated_depsgraph_get(); nb=bpy.data.objects['defter']; T={}
for o in bpy.data.objects:
    if o.type!='MESH' or not any(m.type=='ARMATURE' and m.object==B.rig for m in o.modifiers): continue
    for sd in 'lr':
        g={v.index for v in o.vertex_groups if v.name.endswith('_'+sd) and v.name.split('_')[0] in('hand','index','middle','ring','pinky','thumb')}
        ix=[v.index for v in o.data.vertices if sum(q.weight for q in v.groups if q.group in g)>.6]
        if ix: T[o.name,sd]=ix
kotu=0
for f in fr:
    S.frame_set(f); D.update(); M=np.array(nb.evaluated_get(D).matrix_world.inverted())
    for (n,sd),ix in T.items():
        e=bpy.data.objects[n].evaluated_get(D); me=e.to_mesh(); co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); W=M@np.array(e.matrix_world); p=co[ix]@W[:3,:3].T+W[:3,3]; e.to_mesh_clear()
        i=(abs(p[:,0])<.079)&(abs(p[:,1])<.109); q=p[i]; d=(q[:,2]<.006)&(q[:,2]>-.09)   # sayfanın altında kalan noktalar
        if d.any(): kotu+=1; print(f'kare {f} {f/b.FPS:.2f}sn {sd} {n}: {d.sum()} nokta, en derin {(q[d,2].min()-.0095)*1000:.0f} mm')
print('SONUÇ',kotu,'sorun')
