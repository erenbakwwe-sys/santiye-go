"""S1: kol/gövde akan betonun içine giriyor mu (bacaklar hariç)"""
import sys; sys.path[:0]=[__file__.rsplit('/tools',1)[0]+'/scenes']
from ortak import *; import kalip; from scipy.spatial import cKDTree
S=sahne(); A=usta(); o=bpy.data.objects
ms=[x for x in A.rig.children if x.type=='MESH']; 
for x in ms:
    for m in x.modifiers:
        if m.type=='SUBSURF': m.show_viewport=False
for t in [float(x) for x in sys.argv[1:]] or (0,.2,.4,.6,.8,1,1.2,1.4,1.7,2.2,3,3.8):
    kalip.poz1(A,t); bpy.context.view_layer.update(); D=bpy.context.evaluated_depsgraph_get(); d=np.load(f'{W}/sim1/{min(119,round(t*30)):04d}.npz'); k=list(d.keys()); v=d[k[0]].astype(float); f=d[k[1]]; v=v if v.shape[1]==3 else f
    from mathutils.bvhtree import BVHTree; b=BVHTree.FromPolygons(v.tolist(),np.asarray(f).tolist()); en=(0,'');say=0
    for x in ms:
        e=x.evaluated_get(D); me=e.to_mesh(); c=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',c); M=np.array(e.matrix_world); q=c.reshape(-1,3)@M[:3,:3].T+M[:3,3]; e.to_mesh_clear(); q=q[(q[:,2]>.55)&(q[:,0]>0)][::4]
        for p in q:
            l,n,i,ds=b.find_nearest(V(p),.12)
            if l is None: continue
            # içerde mi: ışın say
            h=0; s=V(p); 
            for _ in range(20):
                r=b.ray_cast(s,V((.13,.97,.2)).normalized()); 
                if r[0] is None: break
                h+=1; s=r[0]+V((.13,.97,.2)).normalized()*1e-4
            if h%2: say+=1; en=max(en,(ds,x.name))
    P=A.M@A.pb['hand_l'].head; kol=v[abs(v[:,2]-P.z)<.05]; print('t',t,'içerde',say,'en derin',round(en[0]*100,1),'cm',en[1],'el',[round(z,2) for z in P],'akış x',[round(float(z),2) for z in (kol[:,0].min(),kol[:,0].max(),kol[:,1].min(),kol[:,1].max())] if len(kol) else None,flush=True)
