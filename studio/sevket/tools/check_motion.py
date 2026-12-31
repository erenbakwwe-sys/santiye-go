"""Hareket denetimi: ani sıçrama, IK'nin hedefe yetişmemesi, elin/bardağın kafaya girmesi. python tools/check_motion.py sahne.blend"""
import bpy,sys,numpy as np; from mathutils import Vector as V
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); S=bpy.context.scene; N=S.frame_end+1; bad=0
for who in('sevket','psikolog'):
    r=bpy.data.objects[who+'_iskelet']; B=['head','hand_l','hand_r','lowerarm_l','lowerarm_r','index_03_r','foot_l','foot_r','calf_l']; P=np.zeros((N,len(B),3)); Er=np.zeros((N,4)); pr=[]
    for f in range(N):
        S.frame_set(f)
        for i,b in enumerate(B): P[f,i]=r.pose.bones[b].head
        for j,(b,t) in enumerate((('hand_l','el_l'),('hand_r','el_r'),('foot_l','ayak_l'),('foot_r','ayak_r'))): Er[f,j]=(r.pose.bones[b].head-bpy.data.objects[f'{who}_{t}'].location).length
    d=np.linalg.norm(np.diff(P,axis=0),axis=2); j=np.linalg.norm(np.diff(P,2,axis=0),axis=2)
    for i,b in enumerate(B):
        k=j[:,i].argmax(); print(f'{who:9}{b:12} en hızlı {d[:,i].max()*30:5.2f} m/sn @{d[:,i].argmax()/30:5.2f}  en sert değişim {j[k,i]*1000:5.1f} mm @{k/30:5.2f}'); bad+=j[k,i]>.03
    print(who,'IK sapması mm (sol el, sağ el, ayaklar):',(Er.max(0)*1000).round(1),'@',(Er.argmax(0)/30).round(2)); bad+=(Er.max()>.02)
print('SONUÇ','sorun yok' if not bad else f'{bad} uyarı')
