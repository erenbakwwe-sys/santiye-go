"""telefonun içinden geçmeyen, arkasına oturan tutuşu arar"""
import sys; sys.path[:0]=[__file__.rsplit('/tools',1)[0]+'/scenes']
from ortak import *; import park
S=sahne(); A=Actor('usta','usta',(0,0,0),0); T,e=park.telefon(); o=bpy.data.objects['usta_ten']; g={v.index for v in o.vertex_groups if v.name.endswith('_r') and v.name.split('_')[0] in('hand','index','middle','ring','pinky','thumb')}; ix=[v.index for v in o.data.vertices if sum(q.weight for q in v.groups if q.group in g)>.5]
for x in list(A.rig.children):
    if x.type=='MESH' and x.name not in('usta_ten','usta_kafa'): bpy.data.objects.remove(x)
def puan(p):
    park.TUT[:]=p; park.poz_otur(A,T,14.5); bpy.context.view_layer.update(); D=bpy.context.evaluated_depsgraph_get(); x=o.evaluated_get(D); me=x.to_mesh(); c=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',c); M=np.array(T.matrix_world.inverted()@x.matrix_world); q=c.reshape(-1,3)[ix]@M[:3,:3].T+M[:3,3]; x.to_mesh_clear()
    ic=(abs(q[:,0])<.0365)&(abs(q[:,1])<.0775); dl=np.where(ic&(q[:,2]>-.0052),np.minimum(.03,q[:,2]+.0052),0); ark=q[ic&(q[:,2]<0)]; bosluk=max(0,-.0052-ark[:,2].max()) if len(ark) else .03
    return dl.sum()*40+(dl>0).sum()*.02+bosluk*60+abs(p[2]-.012)*6+abs(p[5]-25)*.004, (dl>0).sum(), dl.max()
rng=np.random.default_rng(1); b=list(park.TUT); s=puan(b); print('ilk',s); lo=[.07,.025,-.01,-14,0,8,-25,-15]; hi=[.115,.060,.04,20,40,55,40,40]; sg=[.008,.006,.008,6,8,9,12,10]; import time; t0=time.time(); k=0
while time.time()-t0<70:
    f=1. if k<60 else .45; n=[float(min(h,max(l,x+rng.normal()*g_*f*(rng.random()<.6)))) for x,g_,l,h in zip(b,sg,lo,hi)]; r=puan(n); k+=1
    if r[0]<s[0]: b,s=n,r
print('deneme',k,'son',s,[round(x,4) for x in b])
