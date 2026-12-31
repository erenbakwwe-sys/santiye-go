"""Planlar: her kesme için kamera. (konum, hedef, lens mm, son konum, son lens) – 9:16, sensör yüksekliği 36 mm sayılır."""
import bpy; from mathutils import Vector as V
# hedef: 'S' Şevket yüzü, 'P' psikolog yüzü + kaydırma
SHOTS={
 'A': dict(at='P',off=(0,0,-.115),pos=(-.32,-.66,1.20),lens=44),
 'B': dict(at='S',off=(0,0,-.035),pos=(.30,-.60,1.13),lens=50),
 'C': dict(at='P',off=(0,0,-.07),pos=(-.16,-.60,1.20),lens=52),
 'D': dict(at='S',off=(0,0,-.03),pos=(.12,-.72,1.12),lens=50),
 'E1':dict(at='P',off=(0,0,-.17),pos=(-1.22,-.50,1.42),lens=44),
 'E2':dict(at='P',off=(0,0,-.10),pos=(-.52,-.66,1.22),lens=46,push=.17),
 'F': dict(at='S',off=(-.015,0,-.125),pos=(.40,-.92,1.17),lens=47,push=.12),
 'G': dict(at='P',off=(0,0,-.02),pos=(-.12,-.50,1.19),lens=66),
 'H': dict(at='S',off=(-.045,0,-.030),pos=(.10,-.55,1.16),lens=66,punch=(24.75,88)),
 'I': dict(at='P',off=(0,0,-.135),pos=(-.40,-.68,1.22),lens=43,push=.10),
}
FACE={'S':V((-.655,-.035,1.205)),'P':V((.655,-.035,1.195))}
def setup(S,CUT,fps,shots=SHOTS,face=FACE):
    for m in list(S.timeline_markers): S.timeline_markers.remove(m)
    ks=[k for k in CUT if k!='SON']; ts=[CUT[k] for k in ks]+[CUT['SON']]
    for i,k in enumerate(ks):
        d=shots[k]; c=bpy.data.cameras.new(k); c.sensor_fit='VERTICAL'; c.sensor_height=36; c.clip_start=.02; o=bpy.data.objects.new('kam_'+k,c); S.collection.objects.link(o); t=(face[d['at']] if isinstance(d['at'],str) else V(d['at']))+V(d['off']); p=V(d['pos'])
        f0,f1=round(ts[i]*fps),round(ts[i+1]*fps); o.rotation_mode='QUATERNION'; c.lens=d['lens']; o.location=p; o.rotation_quaternion=(t-p).to_track_quat('-Z','Y')
        if 'push' in d:
            for f in range(f0,f1+1): u=(f-f0)/(f1-f0); o.location=p.lerp(t,d['push']*u); o.keyframe_insert('location',frame=f)
        if 'punch' in d:
            T,l2=d['punch']; f=round(T*fps); c.lens=d['lens']; c.keyframe_insert('lens',frame=f); c.lens=l2*1.04; c.keyframe_insert('lens',frame=f+3); c.lens=l2; c.keyframe_insert('lens',frame=f+6)
        c.dof.use_dof=True; c.dof.focus_object=bpy.data.objects[('sevket' if d['at']=='S' else 'psikolog')+'_iskelet']; c.dof.focus_subtarget='eye_r' if d['at']=='S' else 'eye_l'; c.dof.aperture_fstop=5.6 if d['lens']>40 else 11
        m=S.timeline_markers.new(k,frame=f0); m.camera=o
    S.render.resolution_x,S.render.resolution_y=1080,1920
