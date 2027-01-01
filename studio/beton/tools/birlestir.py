"""Kareler + altyazı + kapanış + ses -> 1080x1920 30 fps MP4. python tools/birlestir.py kareler çıktı.mp4 [ilk_kare son_kare] [genişlik]"""
import sys,os,subprocess,numpy as np; from PIL import Image,ImageDraw,ImageFont,ImageFilter
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,R+'/scenes'); import zaman as Z; W_='/home/user/studio/beton' if os.path.isdir('/home/user/studio') else R+'/.uretim'
fd,out=sys.argv[1:3]; a=int(sys.argv[3]) if len(sys.argv)>3 else 0; b=int(sys.argv[4]) if len(sys.argv)>4 else Z.N; GW=int(sys.argv[5]) if len(sys.argv)>5 else 1080; W,H=1080,1920
F=lambda s: ImageFont.truetype(R+'/assets/font/Montserrat-ExtraBold.ttf',s); SARI=(255,205,20)
def temiz(s): return ''.join(c for c in s if c not in '.,?')
def plaka(ws):
    """en çok iki satır; vurgulu kelimeler sarı"""
    t=[Z.buyuk(w[0]) for w in ws]; sz=84; best=None
    while True:
        f=F(sz); L=lambda q: f.getlength(' '.join(q)); c=[[t]] if L(t)<=880 and len(t)<=2 else [[t[:i],t[i:]] for i in range(1,len(t))] or [[t]]; best=min(c,key=lambda s_: max(L(q) for q in s_)); 
        if max(L(q) for q in best)<=900 or sz<50: break
        sz-=3
    im=Image.new('RGBA',(W,360),(0,0,0,0)); d=ImageDraw.Draw(im); y=180-(len(best)-1)*sz*.56
    sh=Image.new('L',im.size,0); ds=ImageDraw.Draw(sh); yy=y
    for q in best: ds.text((W/2,yy+8),' '.join(q),font=f,fill=255,anchor='mm',stroke_width=10); yy+=sz*1.12
    im.paste((0,0,0,255),(0,0),sh.filter(ImageFilter.GaussianBlur(10)).point(lambda v:int(v*.55)))
    for kat in(0,1):
        yy=y
        for q in best:
            x=W/2-L(q)/2
            for k in q:
                v=temiz(k).replace("'YA",'') in Z.VURGU
                d.text((x,yy),k,font=f,fill=(0,0,0,255) if kat==0 else (*(SARI if v else (255,255,255)),255),anchor='lm',stroke_width=9 if kat==0 else 0,stroke_fill=(0,0,0,255)); x+=f.getlength(k+' ')
            yy+=sz*1.12
    return im
P=Z.parcalar(); PL=[]
for i,p in enumerate(P):
    t0=p[0][1]-.03; t1=p[-1][2]+.16; t1=min(t1,P[i+1][0][1]-.03) if i+1<len(P) else min(t1,Z.S6); PL.append((t0,t1,plaka(p)))
CY=1450
def yapistir(im,pl,s,al=1.,cy=CY):
    if s!=1: pl=pl.resize((int(pl.width*s),int(pl.height*s)),Image.BICUBIC)
    if al<1: pl=pl.copy(); pl.putalpha(pl.getchannel('A').point(lambda v:int(v*al)))
    x,y=int(W/2-pl.width/2),int(cy-pl.height/2); c=pl.crop((max(0,-x),0,min(pl.width,W-x),pl.height)); im.alpha_composite(c,(max(0,x),y))
def etiket(im,t):
    """sertleşme sahnesi: hızlandırılmış canlandırma notu + saat sayacı"""
    u=min(1,max(0,(t-4.05)/.2))*min(1,max(0,(8.85-t)/.2)); 
    if u<=0: return
    sa=int(round(24*min(1,max(0,(t-4.9)/2.5)))); k=Image.new('RGBA',(W,140),(0,0,0,0)); d=ImageDraw.Draw(k); f1,f2=F(30),F(46); a_='HIZLANDIRILMIŞ CANLANDIRMA'; b_=f'{sa}. SAAT'; w=max(f1.getlength(a_),300)+64; d.rounded_rectangle((W/2-w/2,4,W/2+w/2,136),26,fill=(16,32,56,205)); d.text((W/2,40),a_,font=f1,fill=(225,234,244,255),anchor='mm'); d.text((W/2,92),b_,font=f2,fill=(255,255,255,255),anchor='mm'); yapistir(im,k,1,u,235)
LG=Image.open(SEVL:=os.path.join(os.path.dirname(R),'sevket/assets/branding/logo_sade.png')).convert('RGBA'); from scipy import ndimage as nd
_a=np.asarray(LG).copy(); _l,_n=nd.label(_a[...,3]>20); _s=nd.sum(np.ones_like(_l),_l,range(1,_n+1)); _k=np.isin(_l,1+np.where(_s>_s.max()*.004)[0]); _a[...,3]=np.where(nd.binary_dilation(_k,iterations=2),_a[...,3],0); LG=Image.fromarray(_a); LG=LG.crop(LG.getbbox())   # slogandan kalan lekeler
LG=LG.resize((820,int(LG.height*820/LG.width)),Image.LANCZOS)
yy=np.linspace(0,1,H)[:,None,None]; BG=Image.fromarray((np.array([255,255,255.])*(1-yy)+np.array([226,233,241.])*yy).repeat(W,1).astype('uint8')).convert('RGBA')
def es(x): x=min(1,max(0,x)); return 1-(1-x)**3
def kapanis(t):
    """logo: turuncu perde açılır, logo yerine oturur, yazılar yükselir"""
    u=t-Z.S6; im=BG.copy(); d=ImageDraw.Draw(im); p=es(u/.42); s=1.10-.10*es(u/.5); q=LG.resize((int(LG.width*s),int(LG.height*s)),Image.LANCZOS); m=Image.new('L',q.size,0); ImageDraw.Draw(m).rectangle((0,0,int(q.width*p),q.height),fill=255); A=q.getchannel('A'); q.putalpha(Image.fromarray(np.minimum(np.asarray(A),np.asarray(m)))); y0=760; im.alpha_composite(q,((W-q.width)//2,int(y0-q.height/2)))
    if p<1: x=(W-q.width)//2+int(q.width*p); d.rectangle((x-5,y0-q.height/2-14,x+5,y0+q.height/2+14),fill=(238,117,18,255))
    e=es((u-.34)/.35); 
    if e>0:
        k=Image.new('RGBA',(W,360),(0,0,0,0)); dk=ImageDraw.Draw(k); dk.text((W/2,80),'Makinen boşta kalmasın.',font=F(66),fill=(15,39,71,255),anchor='mm'); k.putalpha(k.getchannel('A').point(lambda v:int(v*e))); im.alpha_composite(k,(0,int(985+36*(1-e))))
    e=es((u-.58)/.35)
    if e>0:
        k=Image.new('RGBA',(W,200),(0,0,0,0)); dk=ImageDraw.Draw(k); f=F(62); w=f.getlength('santiyego.com')/2+52; dk.rounded_rectangle((W/2-w,24,W/2+w,152),30,fill=(238,117,18,255)); dk.text((W/2,86),'santiyego.com',font=f,fill=(255,255,255,255),anchor='mm'); k.putalpha(k.getchannel('A').point(lambda v:int(v*e))); im.alpha_composite(k,(0,int(1150+36*(1-e))))
    return im
yg,xg=np.mgrid[0:H,0:W]; VG=(1-.16*np.clip(((xg/W-.5)**2*1.4+(yg/H-.5)**2*1.3)*1.9-.12,0,1))[...,None].astype('f')
def kare(f):
    t=Z.cz(f)
    if t>=Z.S6: return kapanis(t)
    im=Image.open(f'{fd}/{f:04d}.png').convert('RGB'); im=im.resize((W,H),Image.LANCZOS); im=im.filter(ImageFilter.UnsharpMask(1.6,45,2)) if im.size else im; x=np.asarray(im).astype('f')*VG; im=Image.fromarray(x.clip(0,255).astype('uint8')).convert('RGBA'); etiket(im,t)
    for t0,t1,pl in PL:
        if t0<=t<t1: k=(t-t0)/.13; yapistir(im,pl,1 if k>=1.6 else (.78+.30*es(k) if k<1 else 1.08-.08*es((k-1)/.6)),min(1,.4+k*2),350 if 19.6<t0<21 else CY)
    return im
if __name__=='__main__':
    if out.endswith('.png'): kare(a).convert('RGB').save(out); sys.exit()
    GH=GW*16//9; pr=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','30','-i','-','-ss',str(a/30),'-t',str((b-a)/30),'-i',W_+'/miks.wav','-vf',f'scale={GW}:{GH}:out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','medium','-crf','17','-maxrate','16M','-bufsize','28M','-profile:v','high','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart',out],stdin=subprocess.PIPE)
    for f in range(a,b): pr.stdin.write(np.asarray(kare(f).convert('RGB')).tobytes())
    pr.stdin.close(); pr.wait(); print('VİDEO',out,os.path.getsize(out)//1024,'KB')
