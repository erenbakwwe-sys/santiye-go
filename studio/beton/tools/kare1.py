import sys; sys.path[:0]=[__file__.rsplit('/tools',1)[0]+'/scenes']
from ortak import *; import kalip
out=sys.argv[1]; w=int(sys.argv[2]); sim=sys.argv[3]; S=sahne(); A=usta(); kalip.isiklar(); kalip.kalip_kur(); kalip.mikser_kur(); C=kamera(); render_ayar(S,w,12); import time
for x in sys.argv[4:]:
    t=float(x); kalip.poz1(A,t); kalip.sivi_ag(int(t*30),sim); kalip.kam1(C,t); bpy.context.view_layer.update(); S.render.filepath=f'{out}_{x}.png'; q=time.time(); bpy.ops.render.render(write_still=True); print('SURE',x,round(time.time()-q,1),flush=True)
