import sys; sys.path[:0]=[__file__.rsplit('/tools',1)[0]+'/scenes']
from ortak import *; import park,time
S=sahne(); A=usta(); T,e,g=park.kur(); C=kamera(); render_ayar(S,int(sys.argv[1]),14); park.kilit_ekrani(W+'/kilit.png'); K=park.doku_mat('kilit',W+'/kilit.png',.9); Si=park.doku_mat('site',W+'/ekran/028.png',1.15); e.data.materials.append(K)
for x in sys.argv[2:]:
    if x=='4a': park.gunes(g,-62,34); park.poz_otur(A,T,14.5); bak(C,(.62,-1.38,.98),(-.05,-.10,1.10),None,35)
    if x=='4b': park.gunes(g,-70,30); park.poz_otur(A,T,17.5,2,20); bak(C,(-.75,-4.7,1.05),(.02,2,1.72),None,25)
    if x=='5a': e.data.materials[0]=Si; park.gunes(g,-62,36); park.poz_otur(A,T,19.5,0,30,.6); bpy.context.view_layer.update(); n=T.matrix_world.to_3x3()@V((0,0,1)); u=T.matrix_world.to_3x3()@V((0,1,0)); c=T.matrix_world.translation; bak(C,c+n*.235+u*.0+V((-.035,0,.01)),c,None,33)
    if x=='5b': e.data.materials[0]=Si; park.gunes(g,-62,36); park.poz_otur(A,T,22,0,22,1.); bak(C,(.50,-1.30,1.02),(-.02,-.12,1.12),None,36)
    bpy.context.view_layer.update(); S.render.filepath=f'{W}/k4_{x}.png'; q=time.time(); bpy.ops.render.render(write_still=True); print('SURE',x,round(time.time()-q,1),flush=True)
