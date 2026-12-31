"""2000'lerden kalma Türk psikolog muayenehanesi -> assets/environment/muayenehane.blend"""
import bpy,sys,os,math,numpy as np; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0,ROOT+'/characters')
from parts import fbm,noise,smooth01; from paint import save,mix,C
from PIL import Image,ImageDraw,ImageFont
from mathutils import Vector
TX=ROOT+'/assets/textures'; os.makedirs(TX,exist_ok=True); FONT=ROOT+'/assets/branding/Montserrat-Bold.ttf'
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; col=bpy.data.collections.new('muayenehane'); S.collection.children.link(col)
def P2(w,h): y,x=np.mgrid[0:h,0:w]; return x,y,np.stack([x,y,x*0],-1).reshape(-1,3).astype(float)
def N_(p,s,h,w,o=3,k=0): return fbm(p,s,o,k).reshape(h,w)
# ---- dokular
x,y,p=P2(512,512); pl=(x//64); off=(pl*171)%512; ln=((y+off)//200); r=np.random.default_rng(3).random((64,64)); tone=r[pl%64,ln%64]; g=N_(p*C(1,.06,1),5,512,512); a=C(.47,.30,.17)*(.78+.34*tone[...,None])*(1+.22*g[...,None]); a=mix(a,C(.12,.07,.04),((x%64<1.6)|((y+off)%200<1.6))*.85); a=mix(a,a*.8,np.clip(N_(p,60,512,512),0,1)); save(a,f'{TX}/parke.png')
a=C(.80,.725,.58)*(1+.05*N_(p,90,512,512)[...,None]+.025*noise(p,2.5,2).reshape(512,512)[...,None]); a=mix(a,C(.55,.45,.33),.35*smooth01(110,0,y)*(.6+.6*N_(p,30,512,512))); a=mix(a,C(.62,.52,.38),.25*np.clip(N_(p,45,512,512,4,5),0,1)); save(a,f'{TX}/duvar.png')
x,y,p=P2(256,256)
for n,c,q in(('ahsap_koyu',C(.24,.125,.065),.55),('ahsap',C(.40,.24,.13),.45)):
    g=N_(p*C(.10,1,1),9,256,256); a=c*(1+q*g[...,None]+.18*noise(p*C(.05,1,1),2,3).reshape(256,256)[...,None]); save(a,f'{TX}/{n}.png')
g=N_(p,26,256,256,4); cr=np.abs(noise(p,11,4).reshape(256,256)); a=C(.33,.17,.085)*(1+.30*g[...,None]); a=mix(a,C(.52,.32,.18),.40*smooth01(.1,.6,g)); a=mix(a,C(.13,.06,.03),.55*np.exp(-(cr/.045)**2)); save(a,f'{TX}/deri.png')
# kitaplar: sırtlar
rng=np.random.default_rng(11); im=Image.new('RGB',(512,512),(28,18,12)); d=ImageDraw.Draw(im); pal=[(112,34,28),(38,58,84),(60,74,44),(150,118,66),(84,56,38),(168,150,118),(52,40,60),(120,72,40),(34,72,70),(140,44,36),(92,92,88)]
for row in range(4):
    X=2; y1=(row+1)*128-1
    while X<506:
        w=int(rng.integers(9,26)); h=int(rng.integers(88,120)); c=np.array(pal[rng.integers(len(pal))])*rng.uniform(.75,1.15); c=tuple(int(min(255,q)) for q in c); d.rectangle([X,y1-h,X+w,y1],fill=c); d.line([X,y1-h,X,y1],fill=tuple(int(q*.5) for q in c)); d.line([X+w-1,y1-h,X+w-1,y1],fill=tuple(int(min(255,q*1.25)) for q in c))
        gd=(196,164,92) if rng.random()<.6 else (215,208,190); d.rectangle([X+3,y1-h+10,X+w-3,y1-h+13],fill=gd); d.rectangle([X+3,y1-16,X+w-3,y1-14],fill=gd)
        for k in range(int(rng.integers(3,7))): yy=y1-h+24+k*8; d.rectangle([X+w//2-2,yy,X+w//2+2,yy+4],fill=gd)
        X+=w+(1 if rng.random()<.9 else 14)
im.save(f'{TX}/kitaplar.png')
def F(s): return ImageFont.truetype(FONT,s)
im=Image.new('RGB',(512,384),(236,226,200)); d=ImageDraw.Draw(im); d.rectangle([18,18,493,365],outline=(130,96,40),width=5); d.rectangle([28,28,483,355],outline=(130,96,40),width=1); tc=lambda y,t,s,c=(50,38,28):d.text((256,y),t,font=F(s),fill=c,anchor='mm')
tc(70,'ANADOLU BİLİM ÜNİVERSİTESİ',22); tc(98,'EDEBİYAT FAKÜLTESİ',14); tc(150,'DİPLOMA',46,(120,36,28)); tc(200,'PSİKOLOJİ BÖLÜMÜ',18); 
for i in range(3): d.line([110,232+i*16,402,232+i*16],fill=(120,110,96),width=3)
d.ellipse([222,285,290,353],fill=(150,40,32)); d.line([70,330,180,330],fill=(60,60,110),width=3); d.line([330,330,440,330],fill=(60,60,110),width=3); im.save(f'{TX}/diploma.png')
im=Image.new('RGB',(256,256),(232,224,204)); d=ImageDraw.Draw(im)
for h in range(1,13): t=math.radians(h*30-90); d.text((128+96*math.cos(t),128+96*math.sin(t)),str(h),font=F(26),fill=(40,34,30),anchor='mm')
for m in range(60): t=math.radians(m*6); d.line([128+116*math.cos(t),128+116*math.sin(t),128+122*math.cos(t),128+122*math.sin(t)],fill=(60,50,44),width=2)
im.save(f'{TX}/saat_kadran.png')
im=Image.new('RGB',(512,384)); d=ImageDraw.Draw(im); [d.line([0,i,512,i],fill=(int(225-i*.02),int(214-i*.06),int(190-i*.13))) for i in range(384)]
for X,w,h,c in((-20,150,250,(196,160,128)),(120,120,190,(178,150,136)),(230,170,290,(205,176,140)),(390,150,220,(170,142,122))):
    d.rectangle([X,384-h,X+w,384],fill=c)
    for i in range(12):
        for j in range(12):
            wx,wy=X+14+i*34,384-h+16+j*36
            if wx+18<X+w: d.rectangle([wx,wy,wx+18,wy+20],fill=(112,112,118)); d.rectangle([wx-2,wy+22,wx+20,wy+27],fill=tuple(int(q*.86) for q in c))
im=im.resize((128,96)).resize((256,192),Image.BICUBIC); im.save(f'{TX}/disari.png')
x,y,p=P2(256,384); im=np.tile(C(.42,.10,.075),(384,256,1)); bx=np.minimum(np.minimum(x,255-x),np.minimum(y,383-y)); im=mix(im,C(.12,.13,.22),(bx<34)*1.); im=mix(im,C(.72,.60,.38),((bx>=34)&(bx<39)|(bx<5))*1.); dd=np.abs(((x-128)))/1.0+np.abs(((y-192)%96)-48)*1.0
im=mix(im,C(.74,.62,.40),((dd%24<7)&(dd<72)&(bx>42))*1.); im=mix(im,C(.13,.16,.25),((dd<20)&(bx>42))*1.); im=mix(im,C(.72,.60,.38),(((x+y)%22<9)&(bx>10)&(bx<28))*.8); im*= (1+.16*noise(p,2,1).reshape(384,256))[...,None]; save(im,f'{TX}/hali.png')
# ---- malzeme ve nesne yardımcıları
M={}
def mat(n,c=None,tex=None,rough=.7,metal=0,emit=0,alpha=1,spec=.3,scale=None):
    if n in M: return M[n]
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Alpha'].default_value=alpha; b.inputs['Specular IOR Level'].default_value=spec
    if tex:
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'{TX}/{tex}.png',check_existing=True); t.image.pack(); nt.links.new(t.outputs[0],b.inputs['Base Color'])
        if emit: nt.links.new(t.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=emit
    else: b.inputs['Base Color'].default_value=(*[q**2.2 for q in c],1); 
    if emit and c: b.inputs['Emission Color'].default_value=(*[q**2.2 for q in c],1); b.inputs['Emission Strength'].default_value=emit
    M[n]=m; return m
def obj(n,V,Fc,UV,m,smooth=False,bevel=0,seg=2):
    me=bpy.data.meshes.new(n); me.from_pydata([tuple(q) for q in V],[],Fc); u=me.uv_layers.new(name='UV'); u.data.foreach_set('uv',[c for f in UV for q in f for c in q]); me.materials.append(m); o=bpy.data.objects.new(n,me); col.objects.link(o)
    if smooth: me.shade_smooth()
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; me.shade_smooth(); w=o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
def box(n,c,s,m,uvs=1.0,bevel=.004,seg=1,rot=0,soft=0):
    c,s=np.array(c,float),np.array(s,float)/2; V=[c*0+s*[i,j,k] for i in(-1,1) for j in(-1,1) for k in(-1,1)]; Fc=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]; ax=[(1,2),(1,2),(0,2),(0,2),(0,1),(0,1)]; UV=[[((V[i][a]+s[a])*uvs+.013*k,(V[i][b]+s[b])*uvs) for i in f] for k,(f,(a,b)) in enumerate(zip(Fc,ax))]
    o=obj(n,V,Fc,UV,m,bevel=bevel,seg=seg); o.location=c; o.rotation_euler[2]=rot; return o
def lathe(n,pr,m,loc=(0,0,0),k=20,smooth=True):
    V=[];Fc=[];UV=[]
    for i in range(k): t=2*math.pi*i/k; V+=[(r*math.cos(t),r*math.sin(t),z) for r,z in pr]
    L=len(pr)
    for i in range(k):
        for j in range(L-1): a=i*L+j; b=((i+1)%k)*L+j; Fc.append((a,b,b+1,a+1)); UV.append([(i/k,j/(L-1)),((i+1)/k,j/(L-1)),((i+1)/k,(j+1)/(L-1)),(i/k,(j+1)/(L-1))])
    o=obj(n,V,Fc,UV,m,smooth); o.location=loc; return o
def quad(n,V,m,uv=((0,0),(1,0),(1,1),(0,1))): return obj(n,V,[(0,1,2,3)],[uv],m)
wood=mat('ahsap',tex='ahsap',rough=.5); dark=mat('ahsap_koyu',tex='ahsap_koyu',rough=.4); leather=mat('deri',tex='deri',rough=.42,spec=.4); wall=mat('duvar',tex='duvar',rough=.95); parq=mat('parke',tex='parke',rough=.38); white=mat('beyaz',(.86,.83,.76),rough=.5); brass=mat('pirinc',(.62,.47,.22),rough=.35,metal=.8); black=mat('siyah',(.07,.07,.07),rough=.4)
X0,X1,Y0,Y1,H=-2.15,2.15,-2.6,1.75,2.65
R=lambda w,h,k:((0,0),(w/k,0),(w/k,h/k),(0,h/k))
quad('zemin',[(X0,Y0,0),(X1,Y0,0),(X1,Y1,0),(X0,Y1,0)],parq,R(4.3,4.35,1.3)); quad('tavan',[(X0,Y1,H),(X1,Y1,H),(X1,Y0,H),(X0,Y0,H)],mat('tavan',(.84,.80,.70),rough=.95))
quad('duvar_sol',[(X0,Y0,0),(X0,Y1,0),(X0,Y1,H),(X0,Y0,H)],wall,((0,0),(1.65,0),(1.65,1),(0,1))); quad('duvar_sag',[(X1,Y1,0),(X1,Y0,0),(X1,Y0,H),(X1,Y1,H)],wall,((0,0),(1.65,0),(1.65,1),(0,1))); quad('duvar_on',[(X1,Y0,0),(X0,Y0,0),(X0,Y0,H),(X1,Y0,H)],wall,((0,0),(1.65,0),(1.65,1),(0,1)))
# pencere duvarı (boşluklu)
wx0,wx1,wz0,wz1=-.62,.78,.92,2.18
for i,(a,b,c,d) in enumerate(((X0,wx0,0,H),(wx1,X1,0,H),(wx0,wx1,0,wz0),(wx0,wx1,wz1,H))): quad(f'duvar_arka{i}',[(a,Y1,c),(b,Y1,c),(b,Y1,d),(a,Y1,d)],wall,[((q[0]-X0)/2.65,q[1]/2.65) for q in((a,c),(b,c),(b,d),(a,d))])
fr=mat('cerceve',(.72,.66,.55),rough=.5)
for n,c,s in(('a',(wx0+.03,Y1+.06,1.55),(.06,.12,1.26)),('b',(wx1-.03,Y1+.06,1.55),(.06,.12,1.26)),('c',((wx0+wx1)/2,Y1+.06,1.55),(.05,.07,1.26)),('d',((wx0+wx1)/2,Y1+.06,wz1-.03),(1.4,.12,.06)),('e',((wx0+wx1)/2,Y1+.0,wz0-.01),(1.5,.24,.035))): box('pencere_'+n,c,s,fr)
quad('disari',[(-3.2,Y1+2.2,-.4),(3.4,Y1+2.2,-.4),(3.4,Y1+2.2,3.6),(-3.2,Y1+2.2,3.6)],mat('disari',tex='disari',emit=1.15,rough=1)); bpy.data.objects['disari'].visible_shadow=False
sl=mat('jaluzi',(.80,.75,.63),rough=.55); n=27
for i in range(n):
    z=wz1-.05-i*.0455; o=box(f'jaluzi{i}',((wx0+wx1)/2,Y1-.045,z),(1.36,.044,.0016),sl,bevel=0); o.rotation_euler[0]=math.radians(38 if i%7 else 30)
for xx in(wx0+.2,wx1-.2): box('ip',(xx,Y1-.045,1.56),(.003,.003,1.22),white,bevel=0)
box('jaluzi_ust',((wx0+wx1)/2,Y1-.045,wz1),(1.4,.06,.04),sl)
for a,b in(((X0+.012,(Y0+Y1)/2),(.024,4.35)),((X1-.012,(Y0+Y1)/2),(.024,4.35)),((0,Y1-.012),(4.3,.024))): box('supurgelik',(*a,.045),(*b,.09),dark)
# klima
ac=mat('klima',(.80,.77,.67),rough=.45); box('klima',(-1.38,Y1-.10,2.26),(.86,.20,.27),ac,bevel=.025,seg=3); box('klima_agiz',(-1.38,Y1-.205,2.165),(.74,.012,.045),black,bevel=.002)
for i in range(4): box('klima_cizgi',(-1.38,Y1-.2025,2.25+i*.028),(.76,.006,.004),mat('klima_g',(.55,.52,.45)),bevel=0)
box('klima_led',(-1.03,Y1-.2045,2.20),(.012,.006,.006),mat('led',(.2,.8,.3),emit=2),bevel=0)
# kitaplık (sol duvar)
bx,by,bw,bh=X0+.16,.62,1.45,2.02
for yy in(-bw/2,0,bw/2): box('kitaplik_yan',(bx,by+yy,bh/2),(.30,.03,bh),dark,1.5)
for i in range(6): box('kitaplik_raf',(bx,by,.05+i*(bh-.07)/5),(.30,bw,.028),dark,1.5)
box('kitaplik_arka',(X0+.012,by,bh/2),(.012,bw,bh),dark,1.5)
bk=mat('kitaplar',tex='kitaplar',rough=.7); sh=(bh-.07)/5
for i in range(5):
    for s in(0,1):
        a=by-bw/2+.02+s*bw/2; b=a+bw/2-.05-(.12 if (i+s)%3==0 else 0); z=.065+i*sh; h=sh*.90; row=(i*2+s)%4; X=bx+.10-(.02*((i+s)%2)); u0=(i*.17+s*.4)%.4
        obj('kitap',[(X,a,z),(X,b,z),(X,b,z+h),(X,a,z+h),(X-.18,a,z),(X-.18,b,z),(X-.18,b,z+h*.8),(X-.18,a,z+h*.8)],[(0,1,2,3),(1,5,6,2),(3,2,6,7),(4,0,3,7)],[[(u0,row/4),(u0+.58,row/4),(u0+.58,(row+.97)/4),(u0,(row+.97)/4)]]+[[(.01,.005)]*4]*3,bk)
# çalışma masası (sağ arka)
dx,dy=1.62,1.18; box('masa_ust',(dx,dy,.745),(.95,.62,.04),dark,1.2,.006); [box('masa_yan',(dx+q,dy,.36),(.38 if q>0 else .04,.56,.72),dark,1.2) for q in(.27,-.44)]
[box('cekmece',(dx+.27,dy-.285,.18+i*.21),(.34,.012,.18),wood,1.2) for i in range(3)]; [lathe('kulp',[(0,0),(.012,0),(.012,.014),(0,.016)],brass,(dx+.27,dy-.29,.18+i*.21)) for i in range(3)]
for o in col.objects:
    if o.name.startswith('kulp'): o.rotation_euler[0]=math.radians(90)
# masa lambası
lathe('lamba_taban',[(0,.0),(.075,0),(.075,.012),(.02,.022),(.012,.03),(.011,.30),(.0,.31)],brass,(1.36,1.28,.765)); lathe('lamba_sapka',[(.135,.0),(.075,.15)],mat('sapka',(.86,.66,.36),emit=1.6,rough=.9),(1.36,1.28,1.02),k=24)
# peçete kutusu
tb=box('pecete',(1.72,1.02,.80),(.23,.12,.07),mat('pecete_k',(.42,.56,.55),rough=.7),bevel=.004,rot=.25); lathe('pecete_ucu',[(.0,0),(.028,.0),(.018,.03),(.034,.065),(.004,.055)],mat('kagit',(.93,.92,.89),rough=1),(1.72,1.02,.835),k=7,smooth=False)
box('defterler',(1.95,1.24,.79),(.22,.29,.05),wood,rot=.1)
# diploma + saat (sağ duvar)
def frame(yc,zc,w,h,tex,nm):
    X=X1-.006; quad(nm,[(X-.012,yc+w/2,zc-h/2),(X-.012,yc-w/2,zc-h/2),(X-.012,yc-w/2,zc+h/2),(X-.012,yc+w/2,zc+h/2)],mat(tex,tex=tex,rough=.3)); 
    for c,s in(((X-.012,yc,zc+h/2+.012),(.03,w+.05,.028)),((X-.012,yc,zc-h/2-.012),(.03,w+.05,.028)),((X-.012,yc+w/2+.012,zc),(.03,.028,h+.05)),((X-.012,yc-w/2-.012,zc),(.03,.028,h+.05))): box(nm+'_c',c,s,dark,1.5)
frame(.36,1.62,.50,.375,'diploma','diploma')
ck=lathe('saat_govde',[(0,.0),(.145,0),(.150,.02),(.145,.035),(.128,.035),(.126,.022)],dark,(X1,.88,1.90),k=28); ck.rotation_euler=(0,-math.pi/2,0)
q=.128; me=quad('saat_kadran',[(X1-.024,.88+q,1.90-q),(X1-.024,.88-q,1.90-q),(X1-.024,.88-q,1.90+q),(X1-.024,.88+q,1.90+q)],mat('saat_kadran',tex='saat_kadran',rough=.5)); 
k=24; me.data.clear_geometry(); me.data.from_pydata([(X1-.024,.88-.127*math.cos(2*math.pi*i/k),1.90+.127*math.sin(2*math.pi*i/k)) for i in range(k)],[],[tuple(range(k))]); u=me.data.uv_layers.new(name='UV'); u.data.foreach_set('uv',[c for i in range(k) for c in(.5+.5*math.cos(2*math.pi*i/k),.5+.5*math.sin(2*math.pi*i/k))])
for nm,l,w,a in(('saat_akrep',.06,.008,-125),('saat_yelkovan',.092,.006,60),('saat_saniye',.10,.0025,0)): o=box(nm,(0,0,0),(.002,w,l),black if nm!='saat_saniye' else mat('kirmizi',(.7,.1,.08)),bevel=0); [setattr(v_,'co',v_.co+Vector((0,0,l*.42))) for v_ in o.data.vertices]; o.location=(X1-.028-(.002 if nm!='saat_akrep' else 0),.88,1.90); o.rotation_euler[0]=math.radians(a)
# deri koltuklar
def chair(n,loc,rz):
    e=bpy.data.objects.new(n,None); col.objects.link(e); L=[]
    def b_(nm,c,s,bev,m=leather,t=0): o=box(n+nm,c,s,m,2.2,bev,4); o.parent=e; o.rotation_euler[0]=t; L.append(o); return o
    b_('_taban',(0,.04,.22),(.66,.70,.20),.03); b_('_minder',(0,-.02,.365),(.52,.62,.15),.055); b_('_sirt',(0,.375,.66),(.60,.17,.78),.07,t=-.20); b_('_yastik',(0,.285,.66),(.50,.10,.52),.05,t=-.20)
    for s in(-1,1): b_('_kol',(s*.335,.02,.40),(.14,.74,.42),.062); [b_('_ayak',(s*.28,q,.06),(.05,.05,.12),.006,dark) for q in(-.26,.34)]
    for s in(-.14,0,.14):
        for z in(.58,.76): o=lathe(n+'_dugme',[(0,.006),(.010,.004),(.013,0)],leather,(s,.285-.05-(.66-z)*.203-.004,z+.0),k=8); o.rotation_euler[0]=math.radians(78); o.parent=e
    e.location=loc; e.rotation_euler[2]=rz; return e
# önü -y'ye bakar; +90° -> +x'e döner
chair('koltuk_sevket',(-.80,0,0),math.radians(90-16)); chair('koltuk_psikolog',(.80,0,0),math.radians(-90+16))
# sehpa
T=(0,.42); lathe('sehpa_ust',[(0,.43),(.255,.43),(.262,.44),(.262,.455),(.255,.462),(0,.462)],dark,(*T,0),k=28); lathe('sehpa_ayak',[(.16,0),(.16,.02),(.05,.05),(.028,.12),(.028,.36),(.06,.43)],dark,(*T,0),k=14)
sc=mat('porselen',(.90,.88,.83),rough=.2,spec=.5); lathe('cay_tabagi',[(0,.004),(.03,.003),(.055,.012),(.058,.015),(.054,.0155),(.03,.007),(0,.007)],sc,(-.10,.33,.462),k=24); lathe('tabak_cizgi',[(.049,.0128),(.0525,.0143)],mat('kirmizi',(.7,.1,.08)),(-.10,.33,.4635),k=24)
su=mat('seker',(.95,.94,.90),rough=.9); [box('kupseker',(-.10+a,.33+b,.476+c),(.014,.014,.011),su,bevel=.001,rot=r_) for a,b,c,r_ in((.026,.012,0,.3),(.030,-.008,0,.9))]
lathe('sekerlik',[(0,.003),(.035,.003),(.05,.03),(.052,.045),(.049,.045),(.046,.03),(0,.012)],sc,(.10,.50,.462)); [box('kupseker',(.10+a,.50+b,.49+c),(.015,.015,.012),su,bevel=.001,rot=a*40) for a,b,c in((0,0,0),(.018,.01,0),(-.018,.008,.0),(.004,-.02,0),(.004,.018,.004),(.002,.002,.013),(-.014,-.014,.004))]
# saksı bitkisi (pencere önü, sol köşe)
lathe('saksi',[(0,.0),(.10,0),(.135,.21),(.145,.21),(.145,.245),(.125,.245),(.12,.20),(0,.20)],mat('saksi',(.62,.32,.20),rough=.85),(-.88,1.47,.0)); 
x,y,p=P2(64,128); lf=C(.16,.30,.12)*(1+.3*noise(p,6,2).reshape(128,64)[...,None]); lf=mix(lf,C(.45,.55,.28),np.exp(-((x-32)/2.2)**2)*.8); save(lf,f'{TX}/yaprak.png'); lm=mat('yaprak',tex='yaprak',rough=.45); rg=np.random.default_rng(5)
for i in range(22):
    a=i*2.4; ln_=rg.uniform(.32,.62); el=rg.uniform(.75,1.35); w=rg.uniform(.028,.045); V=[];Fc=[];UV=[]; d_=np.array([math.cos(a),math.sin(a)]); 
    for j in range(7):
        t=j/6; rr=ln_*t*math.cos(el)*(1+.7*t); z=.22+ln_*math.sin(el)*t*1.35-.38*ln_*t**3*(1.4-el*.6); ww=w*math.sin(math.pi*min(t*.92+.06,1))**.8; c=np.array([-.88,1.47])+d_*rr; pr=np.array([-d_[1],d_[0]]); V+=[(*(c-pr*ww),z+.006),(*c,z),(*(c+pr*ww),z+.006)]
    for j in range(6):
        for s in(0,1): k=j*3+s; Fc.append((k,k+1,k+4,k+3)); UV.append([(s/2,j/6),((s+1)/2,j/6),((s+1)/2,(j+1)/6),(s/2,(j+1)/6)])
    obj('yaprak',V,Fc,UV,lm,True)
o=quad('hali',[(-1.0,-1.15,.006),(1.0,-1.15,.006),(1.0,1.15,.006),(-1.0,1.15,.006)],mat('hali',tex='hali',rough=1),((0,0),(0,1),(1,1),(1,0))); 
# ---- ışık: öğleden sonra güneşi + sıcak dolgu
def light(n,t,loc,tgt,e,c,**k): l=bpy.data.lights.new(n,t); l.energy=e; l.color=c; [setattr(l,a,b) for a,b in k.items()]; o=bpy.data.objects.new(n,l); col.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
light('gunes','SUN',(1.1,4.2,3.6),(-.35,0,.75),9.0,(1,.80,.55),angle=.012)
light('pencere_isik','AREA',(.08,Y1-.12,1.6),(.0,0,1.0),60,(1,.88,.70),shape='RECTANGLE',size=1.3,size_y=1.2); light('dolgu','AREA',(0,-2.3,2.3),(0,0,1.0),75,(1,.90,.78),shape='RECTANGLE',size=2.4,size_y=1.2); light('lamba','POINT',(1.36,1.28,1.09),(0,0,0),5,(1,.68,.36),shadow_soft_size=.05)
for n in('pencere_isik','dolgu'): bpy.data.objects[n].visible_camera=False
w=bpy.data.worlds.new('dunya'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.42,.38,.33,1); w.node_tree.nodes['Background'].inputs[1].default_value=.6
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/muayenehane.blend',compress=True); print('KAYDEDİLDİ muayenehane',len(col.objects))
