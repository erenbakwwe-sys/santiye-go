import sys; sys.path[:0]=[__file__.rsplit('/tools',1)[0]+'/scenes']
from ortak import *
S=sahne(); A=usta(); dik(A); bpy.context.view_layer.update()
for sd in 'lr': print('AYAK',sd,[round(x,3) for x in A.rig.data.bones['calf_'+sd].tail_local],'BILEK',[round(x,3) for x in A.rest['hand_'+sd].translation],'OMUZ',[round(x,3) for x in A.rest['upperarm_'+sd].translation], 'hf',[tuple(round(y,2) for y in x) for x in A.hf[sd]])
print('GOZ',A.info['ec'],A.info['er'],'PELVIS',A.rest['pelvis'].translation[:], 'KEMIK',[b.name for b in A.pb if 'spine' in b.name or 'neck' in b.name or 'head' in b.name or 'clav' in b.name])
