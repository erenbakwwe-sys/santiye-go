"""Seçili karelerin hızlı kontrolü: python tools/still.py çıktı.png kare kare ..."""
import sys; R=__file__.rsplit('/tools',1)[0]; sys.path[:0]=[R+'/scenes',R+'/cameras']
import bolum01 as b,shots,bpy; from PIL import Image
fr=[int(float(x)*b.FPS) for x in sys.argv[2:]]; S,A,B=b.build(sorted(fr)); shots.setup(S,b.CUT,b.FPS); S.render.engine='CYCLES'; S.cycles.samples=10; S.cycles.use_denoising=True; S.cycles.max_bounces=3; S.view_settings.view_transform='Standard'; S.render.resolution_percentage=36
P=[]
for f in fr: S.frame_set(f); S.render.filepath=f'/home/user/studio/prev/st_{f}.png'; bpy.ops.render.render(write_still=True); P.append(Image.open(S.render.filepath).convert('RGB'))
W=Image.new('RGB',(sum(i.width for i in P),P[0].height)); x=0
for i in P: W.paste(i,(x,0)); x+=i.width
W.save(sys.argv[1])
