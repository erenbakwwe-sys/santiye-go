import sys; sys.path[:0]=[__file__.rsplit('/tools',1)[0]+'/scenes']
from ortak import *; import kalip,time
S=sahne(); A=usta(); kalip.isiklar(); kalip.kalip_kur(False); MK=kalip.mikser_kur(); C=kamera(); render_ayar(S,int(sys.argv[1]),14); o=kalip.kesit_kur()
for x in sys.argv[2:]:
    t=float(x); kalip.kesit(o,t,float(kalip.CAB(t)))
    if t<8.9: kalip.poz2(A,t); kalip.kam2(C,t)
    else: kalip.poz3(A,t); bpy.context.view_layer.update(); kalip.kam3(C,A,t); kalip.bak_noktaya(A,C.location)
    bpy.context.view_layer.update(); S.render.filepath=f'{W}/k2_{x}.png'; q=time.time(); bpy.ops.render.render(write_still=True); print('SURE',x,round(time.time()-q,1),flush=True)
