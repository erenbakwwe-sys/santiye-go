"""python renders/render.py sahne.blend klasör genişlik örnek ilk son [adım]  – kare kare; var olan kareyi atlar (yarıda kalırsa devam eder)"""
import bpy,sys,os,time
f,out,w,spp,a,b=sys.argv[1:7]; st=int(sys.argv[7]) if len(sys.argv)>7 else 1; w=int(w); bpy.ops.wm.open_mainfile(filepath=f); S=bpy.context.scene; os.makedirs(out,exist_ok=True)
S.render.engine='CYCLES'; c=S.cycles; c.samples=int(spp); c.use_adaptive_sampling=False; c.use_denoising=True; c.denoising_quality='FAST'; c.denoising_prefilter='ACCURATE'; c.max_bounces=1; c.transparent_max_bounces=6; c.caustics_reflective=c.caustics_refractive=False; c.sample_clamp_indirect=3; S.render.use_persistent_data=True; S.view_settings.view_transform='Standard'
S.render.resolution_x,S.render.resolution_y,S.render.resolution_percentage=w,w*16//9,100; S.render.image_settings.file_format='PNG'; S.render.image_settings.compression=30
T=os.environ.get('THREADS'); 
if T: S.render.threads_mode='FIXED'; S.render.threads=int(T)
t0=time.time(); n=0
for i in range(int(a),int(b),st):
    p=f'{out}/{i:04d}.png'
    if os.path.exists(p): continue
    S.frame_set(i); S.render.filepath=p+'.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(p+'.tmp.png',p); n+=1
    if n%20==0: print('KARE',i,round((time.time()-t0)/n,2),'sn/kare',flush=True)
print('BİTTİ',n,round(time.time()-t0))
