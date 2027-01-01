import sys; sys.path[:0]=[__file__.rsplit('/tools',1)[0]+'/scenes']
from ortak import *; import makineler as mk
S=sahne(); w=sys.argv[1]; getattr(mk,w)((0,0,0),0); dunya((.62,.78,.92),.9); fon((.62,.60,.56)); isik('g',(4,-6,8),(0,0,0),3.2,.02,(1,.95,.86),'SUN'); C=kamera(); render_ayar(S,560,12); S.render.resolution_y=420; C.data.sensor_fit='HORIZONTAL'; C.data.sensor_width=36; d={'ekskavator':(8.5,1.6,1.4),'kamyon':(9.5,0,1.4),'forklift':(4.6,.3,1),'vinc':(13.5,.5,2.1)}[w]
for i,a in enumerate((-.75,.95)): bak(C,(d[1]+d[0]*math.cos(a-.35*0),d[0]*math.sin(a),d[0]*.28+.6),(d[1],0,d[2]),None,38); S.render.filepath=f'{W}/mk_{w}{i}.png'; bpy.ops.render.render(write_still=True)
