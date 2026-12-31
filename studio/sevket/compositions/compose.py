"""Kareler + altyazı + renk/gren + ses -> 1080x1920 60 fps MP4.  python compositions/compose.py sahne.json kare_klasörü çıktı.mp4 [ilk_sn son_sn]"""
import sys,os,json,subprocess,numpy as np; from PIL import Image,ImageDraw,ImageFont,ImageFilter
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sc,fd,out=sys.argv[1:4]; ep=json.load(open(sc)); FPS=30; W,H=1080,1920; END=dict(ep['cuts'])['SON']; a=float(sys.argv[4]) if len(sys.argv)>4 else 0; b=float(sys.argv[5]) if len(sys.argv)>5 else END
FT=ImageFont.truetype(R+'/assets/branding/Montserrat-Bold.ttf',66); CY=int(H*.725)
def dur(l):
    p=f"{R}/assets/audio/voice_override/{l['id']}.wav"
    if os.path.exists(p): import soundfile as sf; return sf.info(p).duration
    return json.load(open(f"{R}/assets/audio/voice/{l['id']}.json"))['dur']
subs=[]; L=ep['lines']
for i,l in enumerate(L):
    if not l.get('sub'): continue
    t1=l['at']+dur(l)+.28; j=i+1
    while j<len(L) and not L[j].get('sub'): t1=L[j]['at']+dur(L[j])+.28; j+=1
    if j<len(L): t1=min(t1,L[j]['at'])
    subs.append((l['at']-.02,t1,l['sub']))
def plate(t):
    im=Image.new('RGBA',(W,H),(0,0,0,0)); s=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); ds=ImageDraw.Draw(s); ls=t.split('\n'); y=CY-(len(ls)-1)*40
    for q in ls: ds.text((W/2+2,y+6),q,font=FT,fill=255,anchor='mm',stroke_width=5); y+=80
    sh=s.filter(ImageFilter.GaussianBlur(9)).point(lambda v:int(v*.72)); im.paste((0,0,0,255),(0,0),sh); d=ImageDraw.Draw(im); y=CY-(len(ls)-1)*40
    for q in ls: d.text((W/2,y),q,font=FT,fill=(255,255,255,255),anchor='mm',stroke_width=3,stroke_fill=(18,14,12,255)); y+=80
    x=np.asarray(im).astype('f'); return x[...,:3],x[...,3:]/255
PL=[(p,q,*plate(t)) for p,q,t in subs]
yy,xx=np.mgrid[0:H,0:W]; vg=(1-.20*np.clip(((xx/W-.5)**2*1.5+(yy/H-.5)**2*1.35)*1.9-.12,0,1))[...,None].astype('f'); rg=np.random.default_rng(3); GR=[]
for i in range(10): g=Image.fromarray((rg.standard_normal((H*5//8,W*5//8))*40+128).clip(0,255).astype('uint8')).resize((W,H),Image.BILINEAR); GR.append(((np.asarray(g).astype('f')-128)/40*5.2)[...,None])
LUT=np.arange(256)/255.; LUT=np.clip(LUT*1.10+.004,0,1); LUT=LUT+.055*np.sin((LUT-.5)*2*np.pi)*.9; LUT=np.clip(LUT,0,1); LR=(np.stack([.018+.975*LUT**.965,.014+.965*LUT**.995,.020+.94*LUT**1.04],1)*255).astype('f')   # hafif sıcak, siyahları azıcık kalkık
ff=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-ss',str(a),'-t',str(b-a),'-i',f"{R}/assets/audio/mix/{os.path.basename(sc)[:-5]}.wav",'-vf','fps=60,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','medium','-crf','17','-maxrate','14M','-bufsize','24M','-profile:v','high','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart',out],stdin=subprocess.PIPE)
for f in range(round(a*FPS),round(b*FPS)):
    im=Image.open(f'{fd}/{f:04d}.png').convert('RGB'); sm=im.resize((135,240),Image.BOX); gl=np.asarray(sm.filter(ImageFilter.GaussianBlur(5)).resize((W,H),Image.BILINEAR)).astype('f'); x=np.asarray(im.resize((W,H),Image.LANCZOS)); x=np.take_along_axis(LR,x.reshape(-1,3).astype(int),0).reshape(H,W,3); lu=(x@np.array([.3,.59,.11],'f'))[...,None]; x=lu+(x-lu)*.87; x=(x+.10*np.maximum(gl-120,0))*vg+GR[(f*7)%10]*(1.1-.5*x/255); t=(f+.5)/FPS
    for p,q,c,al in PL:
        if p<=t<q: x=x*(1-al)+c*al
    ff.stdin.write(np.clip(x,0,255).astype('uint8').tobytes())
ff.stdin.close(); ff.wait(); print('VİDEO',out,os.path.getsize(out)//1024,'KB')
