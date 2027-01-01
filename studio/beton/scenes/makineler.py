"""Sahne 4-5 makineleri: sarı paletli ekskavatör, mobil vinç, forklift, hafriyat kamyonu. Hepsi kodla modellenir; gerçek marka kullanılmaz.
Her makine +x yönüne bakar, zemini z=0, ölçüler metre."""
from ortak import *
def M():
    return dict(sari=mat('m_sari',(.93,.66,.07),.38,var=.07,kir=.75,coat=.25,bump=.04,bscale=30),siyah=mat('m_siyah',(.075,.078,.082),.55,var=.2,kir=.55,bump=.1),gri=mat('m_gri',(.30,.31,.32),.5,var=.12,kir=.6),cel=mat('m_celik',(.66,.67,.68),.22,metal=.95),paslı=mat('m_pas',(.34,.27,.22),.62,metal=.45,var=.3,vscale=7,kir=.5,bump=.2),lastik=mat('m_lastik',(.055,.055,.058),.85,var=.2,vscale=10,kir=.75,bump=.25,bscale=80),cam=mat('m_cam',(.07,.10,.12),.05,spec=.8,coat=.5),
        turuncu=mat('m_turuncu',(.90,.37,.07),.36,var=.06,kir=.55,coat=.3),beyaz=mat('m_beyaz',(.87,.87,.85),.35,var=.05,kir=.65,coat=.3),kirmizi=mat('m_kirmizi',(.70,.10,.07),.34,var=.06,kir=.6,coat=.35),far=mat('m_far',(.95,.95,.90),.08,coat=1,emis=.15),stop=mat('m_stop',(.70,.05,.04),.2,coat=1),uyari=mat('m_uyari',(.95,.45,.05),.2,coat=1),koltuk=mat('m_koltuk',(.10,.10,.11),.8))
def teker(n,c,R,w,m,ust,cift=False,dis=22,gen=.5):
    """gerçek diş desenli lastik + jant + bijon; ekseni y"""
    K=bos(n,c,ust); ws=[0] if not cift else [-w*.56,w*.56]; yon=1 if c[1]>0 else -1
    for a in ws:
        h=w/2; torna(n+'l',[(R*.60,a-h*.80),(R*.66,a-h*.96),(R*.80,a-h),(R*.91,a-h*.97),(R*.965,a-h*.84),(R*.975,a-h*.5),(R*.975,a+h*.5),(R*.965,a+h*.84),(R*.91,a+h*.97),(R*.80,a+h),(R*.66,a+h*.96),(R*.60,a+h*.80)],m['lastik'],K,48,'y')
        P=[];F=[]
        for i in range(dis):
            for s in(-1,1):
                t=2*math.pi*(i+(.5 if s>0 else 0))/dis; dt=math.pi/dis*gen; b=len(P)
                for rr in(R*.955,R):
                    for(tt,yy) in((t-dt,a+s*h*.06),(t+dt,a+s*h*.06),(t+dt*1.9,a+s*h*.93),(t,a+s*h*.93)): P.append((rr*math.cos(tt),yy,rr*math.sin(tt)))
                q=[(b+4,b+5,b+6,b+7),(b,b+1,b+5,b+4),(b+1,b+2,b+6,b+5),(b+2,b+3,b+7,b+6),(b+3,b,b+4,b+7)]; F+=q if s<0 else [x[::-1] for x in q]
        nesne(n+'d',P,F,m['lastik'],K)
    o=yon*(w*.5+(w*.56 if cift else 0)); d=yon; jm=m['gri'] if n.startswith('k') else m['sari'] if n.startswith('f') else m['beyaz']
    torna(n+'j',[(R*.61,o-d*w*.10),(R*.575,o-d*w*.03),(R*.55,o-d*w*.10),(R*.52,o-d*w*.34),(R*.30,o-d*w*.40),(R*.27,o-d*w*.22),(R*.20,o-d*w*.18),(R*.19,o+d*w*.02),(0,o+d*w*.03)],jm,K,40,'y')
    for i in range(10): a=2*math.pi*i/10; q=boru(n+f'b{i}',(R*.40*math.cos(a),o-d*w*.42,R*.40*math.sin(a)),(R*.40*math.cos(a),o-d*w*.30,R*.40*math.sin(a)),R*.032,m['cel'],K,6)
    return K
def silindir(n,a,b,r,oran,m,ust,govde='siyah'):
    """hidrolik silindir: gövde + krom mil + uç gözleri"""
    a,b=V(a),V(b); c=a.lerp(b,oran); boru(n+'g',a,c,r,m[govde],ust,20); boru(n+'k',c,c+(b-a).normalized()*r*.5,r*1.12,m[govde],ust,20); boru(n+'m',c,b,r*.52,m['cel'],ust,16)
    for q in(a,b): boru(n+'p',q+V((0,-r*1.5,0)),q+V((0,r*1.5,0)),r*.85,m['gri'],ust,16)
def camurluk(n,c,R,w,m,ust,a0=8,a1=172):
    P=[];F=[];k=22
    for i in range(k+1):
        t=math.radians(a0+(a1-a0)*i/k)
        for r,y in((R,-w/2),(R+.035,-w/2),(R+.035,w/2),(R,w/2)): P.append((r*math.cos(t),y,r*math.sin(t)))
        if i: a=(i-1)*4; F+=[(a+j,a+(j+1)%4,a+4+(j+1)%4,a+4+j) for j in range(4)]
    F+=[(0,3,2,1),(4*k,4*k+1,4*k+2,4*k+3)]; o=nesne(n,P,F,m,ust); o.location=c; return pah(o,.008)
def korkuluk(n,pts,r,m,ust): 
    for i in range(len(pts)-1): boru(f'{n}{i}',pts[i],pts[i+1],r,m,ust,10)
def ekskavator(loc,rz,poz=(0,0,0)):
    m=M(); K=bos('ekskavator',loc,None,(0,0,rz)); L=3.9; R=.43
    for s in(-1,1): # paletler
        y=s*1.18; T=bos('palet',(0,y,0),K); w=.60; r=.40; a=L/2-r; per=2*2*a+2*math.pi*r; n=46
        for i in range(n):
            d=per*i/n
            if d<2*a: p=(-a+d,2*r); g=0
            elif d<2*a+math.pi*r: g=(d-2*a)/r; p=(a+r*math.sin(g),r+r*math.cos(g)); g=g
            elif d<4*a+math.pi*r: p=(a-(d-2*a-math.pi*r),0); g=math.pi
            else: g=math.pi+(d-4*a-math.pi*r)/r; p=(-a+r*math.sin(g),r+r*math.cos(g))
            q=per/n; B=bos('pb',(p[0],0,p[1]+.045),T,(0,g,0)); kutu('pabuc',(0,0,0),(q*.93,w,.035),m['paslı'],B,.006); kutu('tirnak',(q*.2,0,.03),(.022,w*.96,.05),m['paslı'],B,.004); kutu('zincir',(0,0,-.05),(q*.9,.17,.07),m['siyah'],B,.01)
        kutu('pgovde',(0,-s*.02,r+.045),(2*a+.1,.30,.34),m['siyah'],T,.05)
        for x,rr in((a,.33),(-a,.34)): torna('disli',[(0,-.15),(rr*.45,-.15),(rr*.5,-.09),(rr*.95,-.07),(rr,-.05),(rr,.05),(rr*.95,.07),(rr*.5,.09),(rr*.45,.15),(0,.15)],m['siyah'] if x>0 else m['sari'],T,28,'y').location=(x,0,r+.045)
        for i in range(7): torna('makara',[(0,-.14),(.09,-.14),(.115,-.10),(.115,.10),(.09,.14),(0,.14)],m['gri'],T,18,'y').location=(-a+.42+i*(2*a-.84)/6,0,.16)
        for x in(-.6,.6): torna('ustm',[(0,-.1),(.07,-.1),(.07,.1),(0,.1)],m['gri'],T,14,'y').location=(x,0,2*r-.05)
    kutu('sase',(0,0,.62),(2.2,1.9,.32),m['siyah'],K,.06); torna('donus',[(0,.76),(.66,.76),(.70,.80),(.70,.93),(0,.93)],m['gri'],K,40)
    U=bos('ust',(0,0,.98),K,(0,0,poz[0])); S_,Y=m['siyah'],m['sari']
    profil('platform',[(-2.2,.0),(1.55,0),(1.62,.06),(1.62,.16),(-2.2,.16)],-1.27,1.27,S_,U,.03)
    P=[];n=14 # yuvarlak arkalı karşı ağırlık
    out=[(-1.50,-1.27)]+[(-1.50-.78*math.sin(math.pi*i/n)**.62,-1.27+2.54*i/n) for i in range(1,n)]+[(-1.50,1.27)]; k=len(out); zz=[(.10,.97),(.22,1),(.95,1),(1.12,.97),(1.20,.90)]; F=[]
    for z,q in zz: P+=[(-1.5+(x+1.5)*q,y*(.5+.5*q),z) for x,y in out]
    for j in range(len(zz)-1): F+=[(j*k+i,(j+1)*k+i,(j+1)*k+i+1,j*k+i+1) for i in range(k-1)]
    F+=[list(range((len(zz)-1)*k,len(zz)*k))[::-1],list(range(k))]; pah(nesne('agirlik',P,F,Y,U),.03); kutu('ag_serit',(-2.285,0,.34),(.02,1.0,.10),m['uyari'],U,.004)
    profil('motor',[(-1.52,.16),(.25,.16),(.25,1.05),(.05,1.15),(-1.52,1.20)],-1.25,-.42,Y,U,.035); profil('motor2',[(-1.52,.16),(-.55,.16),(-.55,1.10),(-1.52,1.20)],-.46,1.25,Y,U,.035); profil('yanpanel',[(-.53,.16),(.30,.16),(.30,.52),(-.53,.62)],.32,1.25,Y,U,.03)
    for sy in(-1.256,1.256):
        for i in range(7): kutu('izgara',(-1.05,sy,.50+i*.075),(.62,.014,.032),S_,U,.004,(math.radians(25),0,0))
    for x in(-.62,-.05): kutu('kapak',(x,-1.256,.62),(.50,.012,.72),Y,U,.01); kutu('kol',(x+.18,-1.268,.62),(.09,.02,.03),S_,U,.005)
    boru('egzoz',(-1.0,-.75,1.18),(-1.0,-.75,1.58),.055,m['paslı'],U); torna('egz',[(.075,0),(.085,.02),(.085,.26),(.075,.28)],m['gri'],U).location=(-1.0,-.75,1.18)
    korkuluk('kork',[(-.45,-1.18,1.14),(-.45,-1.18,1.50),(-1.45,-1.18,1.50),(-1.45,-1.18,1.18)],.018,S_,U)
    # kabin (sol ön)
    x0,x1,y0,y1=.32,1.55,.36,1.24; z0,z1=.16,1.86; fr=[(x0,z0),(x1,z0),(x1+.02,.72),(x1-.16,z1-.06),(x1-.26,z1),(x0,z1)]
    profil('kabin_ic',[(x+(.04 if x<1 else -.05),z+(.04 if z<1 else -.05)) for x,z in fr],y0+.04,y1-.04,m['cam'],U,.03); profil('kabin_alt',[(x0,z0),(x1,z0),(x1+.02,.66),(x0,.66)],y0,y1,Y,U,.03)
    profil('cati',[(x0-.03,z1-.05),(x1-.12,z1-.05),(x1-.22,z1+.045),(x0-.03,z1+.05)],y0-.02,y1+.02,Y,U,.025)
    for y in(y0+.02,y1-.02):
        boru('dirA',(x1-.02,y,.66),(x1-.19,y,z1-.02),.035,S_,U,10); boru('dirB',(x0+.03,y,.3),(x0+.03,y,z1),.035,S_,U,10); boru('dirC',(.86,y,.3),(.86,y,z1),.025,S_,U,10); boru('dirD',(x0,y,.68),(x1,y,.68),.022,S_,U,10)
    kutu('kapikol',(.95,y1+.012,.80),(.13,.03,.035),S_,U,.006); korkuluk('tut',[(1.52,y1+.03,.45),(1.56,y1+.05,.75),(1.44,y1+.05,1.35)],.014,S_,U)
    for y in(.55,1.05): kutu('far',(x1-.22,y,z1+.09),(.06,.13,.09),m['far'],U,.015)
    kutu('ayna',(1.70,1.38,1.35),(.03,.17,.28),S_,U,.02); boru('aynak',(1.50,1.24,1.1),(1.69,1.37,1.30),.012,S_,U,8); torna('tepe',[(0,0),(.05,0),(.05,.07),(.035,.10),(0,.11)],m['uyari'],U,18).location=(.55,.8,z1+.05)
    # bom – kol – kova (y=-.03 düzleminde)
    A=V((.72,-.05,.50)); b1,b2=.46+poz[1],0; C=V((2.75,-.05,2.72+poz[1])); E=V((5.05,-.05,2.15+poz[1]*1.3)); w=.22
    bom=[(.55,.42),(.86,.36),(1.9,1.75),(2.95,2.38+poz[1]),(5.0,1.98+poz[1]*1.3),(5.16,2.12+poz[1]*1.3),(5.08,2.30+poz[1]*1.3),(3.6,2.82+poz[1]),(2.55,2.90+poz[1]),(1.55,2.25),(.60,.66)]
    profil('bom',bom,-.05-w,-.05+w,Y,U,.03)
    for s in(-1,1): silindir('bsil',(1.30,-.05+s*.33,.28),(2.28,-.05+s*.33,2.12),.085,.62,m,U)
    boru('bompim',(2.28,-.45,2.12),(2.28,.35,2.12),.07,m['gri'],U); boru('bpm',(.72,-.42,.50),(.72,.32,.50),.10,m['gri'],U); boru('kpm',(E.x,-.40,E.z),(E.x,.30,E.z),.09,m['gri'],U)
    silindir('ksil',(2.75,-.05,2.98+poz[1]),(5.02,-.05,2.78+poz[1]*1.3),.088,.58,m,U)
    G=V((4.30,-.05,.10+poz[2])) # kol ucu
    d=(G-E); ud=d.normalized(); nn=V((-ud.z,0,ud.x)); q=lambda a,b_: (lambda v:(v.x,v.z))(E+ud*a+nn*b_)
    profil('kol',[q(-.62,.16),q(-.66,.30),q(-.05,.33),q(d.length*.5,.24),q(d.length+.06,.11),q(d.length+.06,-.09),q(.3,-.20),q(-.05,-.17)],-.05-.17,-.05+.17,Y,U,.025)
    k1=E+ud*(d.length-.42)+nn*-.02; k2=k1+nn*.34+ud*.10; silindir('vsil',E+ud*.30+nn*.42,k2,.07,.66,m,U); 
    kb=G-nn*0+nn*.30+ud*.18
    for s in(-1,1): boru('mafsal',k1+V((0,s*.19,0)),k2+V((0,s*.19,0)),.04,m['gri'],U,12); boru('mafsal2',k2+V((0,s*.12,0)),kb+V((0,s*.12,0)),.045,m['gri'],U,12)
    boru('gpm',G+V((0,-.3,0)),G+V((0,.3,0)),.06,m['gri'],U)
    # kova: geriye kıvrık kesit
    B=[G+nn*.36+ud*.10,G+ud*-.02-nn*.02,G+ud*.28-nn*.22]; cs=[(.36,.06),(.50,.30),(.50,.62),(.36,.88),(.10,1.02),(-.22,1.00),(-.50,.86)]; pt=[G+nn*a+ud*b_ for a,b_ in cs]; wd=.48; P=[];F=[]
    for p in pt: P+=[(p.x,-.05-wd,p.z),(p.x,-.05+wd,p.z)]
    F=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(pt)-1)]; o=nesne('kova',P,F,m['paslı'],U,True); z=o.modifiers.new('k','SOLIDIFY'); z.thickness=.035
    for s in(-1,1): pr=[(p.x,p.z) for p in [G+nn*-.02+ud*.02]+pt+[G-nn*.34+ud*.55]]; profil('kovay',pr,-.05+s*wd-.015,-.05+s*wd+.015,m['paslı'],U,.006)
    e=pt[-1]; dr=(pt[-1]-pt[-2]).normalized()
    for i in range(5): y=-.05-wd+.09+i*(2*wd-.18)/4; boru('dis',V((e.x,y,e.z))-dr*.05,V((e.x,y,e.z))+dr*.19,.052,m['gri'],U,8,.02)
    for s in(-1,1): hortum('hrt',[(.9,-.05+s*.10,.9),(1.5,-.05+s*.12,2.45),(2.6,-.05+s*.12,3.02+poz[1]),(3.6,-.05+s*.1,2.92+poz[1]),(4.9,-.05+s*.1,2.62+poz[1]*1.2)],.022,S_,U)
    return K
def kamyon(loc,rz,damper=0):
    """3 dingilli hafriyat kamyonu"""
    m=M(); K=bos('kamyon',loc,None,(0,0,rz)); G=m['kirmizi']; S_=m['siyah']
    for s in(-1,1): kutu('sasi',(-.3,s*.40,.98),(7.6,.09,.26),S_,K,.015)
    for x in(2.75,): [teker('kt',(x,s*1.03,.52),.52,.32,m,K) for s in(-1,1)]
    for x in(-1.55,-2.90): [teker('kt',(x,s*.92,.52),.52,.28,m,K,True) for s in(-1,1)]; boru('dingil',(x,-.8,.52),(x,.8,.52),.10,S_,K)
    boru('dingilo',(2.75,-.9,.52),(2.75,.9,.52),.08,S_,K)
    # kabin
    y=1.22; pr=[(1.80,.98),(2.15,.98),(2.26,1.14),(3.26,1.14),(3.34,.98),(3.66,.98),(3.72,1.62),(3.60,2.62),(3.42,2.86),(1.80,2.90)]; profil('kabin',pr,-y,y,G,K,.05); profil('oncam',[(3.655,1.80),(3.705,1.80),(3.60,2.56),(3.55,2.56)],-y+.13,y-.13,m['cam'],K,.012)
    for s in(-1,1):
        profil('yancam',[(2.30,1.80),(3.48,1.80),(3.40,2.50),(2.30,2.55)],s*y-.008 if s>0 else s*y-.008,s*y+.008,m['cam'],K,.004); kutu('kapi',(2.86,s*(y+.001),1.48),(1.16,.012,.60),G,K,.006); kutu('kapkol',(2.42,s*(y+.018),1.68),(.15,.03,.035),S_,K,.006)
        kutu('basam',(2.75,s*1.20,.98),(.0,.0,.0),S_,K,0) if 0 else None
        camurluk('camurluk',(2.75,s*1.06,.53),.60,.36,S_,K,2,178)
        kutu('farg',(3.68,s*.92,1.14),(.10,.42,.20),S_,K,.03); kutu('far',(3.735,s*.92,1.15),(.03,.34,.13),m['far'],K,.02); kutu('sinyal',(3.70,s*1.17,1.15),(.07,.07,.13),m['uyari'],K,.015)
        boru('aynak',(3.45,s*1.20,2.45),(3.62,s*1.43,2.42),.018,S_,K,8); kutu('ayna',(3.62,s*1.47,2.12),(.09,.20,.52),S_,K,.03); kutu('aynac',(3.57,s*1.47,2.12),(.01,.16,.46),m['cel'],K,.003)
        kutu('basamak',(2.10,s*1.12,.62),(.42,.22,.05),m['gri'],K,.01)
    kutu('tampon',(3.72,0,.78),(.20,2.46,.34),G,K,.05); kutu('izg',(3.715,0,1.44),(.03,1.55,.30),S_,K,.03)
    for i in range(4): kutu('izgc',(3.735,0,1.33+i*.07),(.02,1.50,.018),m['cel'],K,.004)
    kutu('sis',(3.80,0,.78),(.05,1.2,.14),S_,K,.02); kutu('gunes',(3.68,0,2.72),(.28,2.1,.03),S_,K,.01,(0,math.radians(18),0))
    for s in(-.7,.7): hortum('silecek',[(3.72,s,1.80),(3.69,s+.28,2.0),(3.66,s+.42,2.22)],.010,S_,K)
    boru('yakit',(1.15,-1.02,.86),(.05,-1.02,.86),.30,m['cel'],K,28); kutu('aku',(.6,1.0,.86),(.9,.42,.46),S_,K,.03); torna('egz',[(.07,.0),(.10,.05),(.10,.9),(.06,1.0),(.05,1.45)],m['cel'],K,20).location=(1.62,-1.02,1.35)
    # damper
    D=bos('damper',(-3.55,0,1.16),K,(0,-damper,0)); L=5.05; H=1.38; wy=1.24; t=.05; Dm=m['turuncu']
    kutu('dtaban',(L/2,0,.10),(L,2*wy-.2,.10),Dm,D,.01); kutu('doN',(L-.02,0,.10+H/2),(.06,2*wy,H),Dm,D,.01); kutu('siper',(L+.42,0,H+.13),(.95,2*wy,.05),Dm,D,.012)
    for s in(-1,1):
        o=kutu('dyan',(L/2,s*wy,.12+H/2),(L,t,H),Dm,D,.008); kutu('dust',(L/2,s*(wy+.02),H+.13),(L+.05,.12,.10),Dm,D,.02); kutu('dalt',(L/2,s*(wy+.02),.16),(L,.11,.13),Dm,D,.02)
        for i in range(8): kutu('dikme',(.12+i*(L-.24)/7,s*(wy+.055),.12+H/2),(.11,.09,H-.05),Dm,D,.015)
    kutu('kapak',(.02,0,.12+H*.47),(.06,2*wy,H*.94),Dm,D,.01,(0,math.radians(4),0)); 
    for yy in(-.8,0,.8): kutu('kapd',(-.04,yy,.12+H*.47),(.07,.10,H*.9),Dm,D,.015,(0,math.radians(4),0))
    for s in(-1,1): kutu('stop',(-.02+0,s*1.0,.02),(.06,.34,.13),m['stop'],D,.02); kutu('paca',(-3.62,s*.95,.52),(.02,.60,.56),S_,K,.005)
    silindir('dsil',(.9,0,1.05),(1.25,0,1.9),.10,.7,m,K)
    return K
def forklift(loc,rz,catal=.12):
    m=M(); K=bos('forklift',loc,None,(0,0,rz)); Y=m['sari']; S_=m['siyah']
    for s in(-1,1): teker('ft',(.78,s*.50,.345),.345,.24,m,K,dis=18); teker('ft',(-.78,s*.46,.275),.275,.19,m,K,dis=16)
    profil('govde',[(-1.12,.30),(.42,.28),(.50,.55),(.18,.62),(.08,.98),(-.95,1.04),(-1.12,.95)],-.50,.50,Y,K,.05); P=profil('agirlik',[(-1.42,.32),(-.98,.22),(-.98,1.02),(-1.22,1.00),(-1.40,.82)],-.54,.54,S_,K,.07); profil('ondas',[(.38,.28),(.72,.28),(.72,1.02),(.60,1.12),(.46,1.10),(.40,.62)],-.46,.46,Y,K,.03)
    kutu('kat',(.25,0,.55),(.5,.95,.04),S_,K,.01); kutu('koltuk',(-.38,0,1.10),(.48,.46,.13),m['koltuk'],K,.05); kutu('sirt',(-.60,0,1.38),(.13,.44,.50),m['koltuk'],K,.05,(0,math.radians(-10),0))
    boru('dircol',(.52,0,1.05),(.30,0,1.38),.03,S_,K); o=torna('direksiyon',[(.165,-.012),(.185,-.012),(.185,.012),(.165,.012),(.165,-.012)],S_,K,28); o.location=(.29,0,1.39); o.rotation_euler=(0,math.radians(-35),0)
    for a in(0,2.1,4.2): o2=boru('kolc',(0,0,0),(.17*math.cos(a),.17*math.sin(a),0),.010,S_,o,8)
    for s in(-1,1): korkuluk('tavan',[(.58,s*.46,1.05),(.36,s*.46,2.12),(-.72,s*.46,2.14),(-.98,s*.46,1.02)],.032,S_,K)
    for x in np.linspace(.34,-.70,8): kutu('tavc',(x,0,2.135),(.035,.90,.03),S_,K,.006)
    for s in(-1,1): boru('farb',(.44,s*.46,1.86),(.52,s*.46,1.86),.07,m['far'],K,18,.085)
    torna('tepe',[(0,0),(.05,0),(.05,.07),(.03,.10),(0,.11)],m['uyari'],K,16).location=(-.66,.3,2.15)
    # asansör
    for s in(-1,1): kutu('dir1',(.94,s*.33,1.18),(.13,.07,2.12),S_,K,.008); kutu('dir2',(.94,s*.255,1.20),(.10,.05,2.10),m['gri'],K,.008); silindir('kald',(.86,s*.18,.22),(.86,s*.18,2.10),.045,.6,m,K); hortum('zin',[(.98,s*.10,.3),(.98,s*.10,1.2),(.98,s*.10,2.14)],.016,m['gri'],K)
    for z in(.18,1.15,2.20): kutu('tra',(.94,0,z),(.10,.72,.09),S_,K,.01)
    C=bos('catal',(0,0,catal),K)
    for z in(.10,.46): kutu('tas',(1.04,0,z),(.05,1.02,.10),S_,C,.01)
    for s in(-1,1): kutu('tasd',(1.04,s*.42,.28),(.05,.08,.42),S_,C,.01); profil('cat',[(1.07,.52),(1.115,.52),(1.12,.045),(2.22,.018),(2.22,.0),(1.10,-.01),(1.07,.03)],s*.26-.065,s*.26+.065,m['gri'],C,.006)
    for yy in np.linspace(-.46,.46,7): kutu('arkal',(1.04,yy,.86),(.03,.025,.72),S_,C,.004)
    kutu('arkau',(1.04,0,1.22),(.04,1.0,.045),S_,C,.008)
    return K
def vinc(loc,rz,aci=14,bom=3):
    """4 dingilli mobil (lastik tekerlekli) vinç; bomu yarı kalkık"""
    m=M(); K=bos('vinc',loc,None,(0,0,rz)); Y=m['sari']; S_=m['siyah']
    profil('sasi',[(-5.3,.95),(4.0,.95),(4.0,1.35),(-5.1,1.42),(-5.3,1.30)],-1.0,1.0,Y,K,.05); kutu('gv',(-.6,0,1.44),(8.4,2.45,.10),S_,K,.02)
    for x in(3.1,1.55,-2.15,-3.75):
        for s in(-1,1): teker('vt',(x,s*1.05,.68),.68,.44,m,K,dis=24); camurluk('cam',(x,s*1.05,.69),.76,.48,Y,K,14,166)
        boru('ding',(x,-.9,.68),(x,.9,.68),.11,S_,K)
    for x in(-.3,): 
        for s in(-1,1): kutu('dolap',(x,s*1.02,.98),(1.9,.38,.74),Y,K,.03); [kutu('dolk',(x-.5+i*.5,s*1.216,.98),(.44,.012,.60),Y,K,.008) for i in range(3)]
    # alt kabin
    profil('kab',[(4.0,.62),(5.62,.62),(5.75,1.05),(5.68,1.50),(5.42,2.24),(5.25,2.34),(4.0,2.34)],-1.26,1.26,Y,K,.06); profil('kabc',[(5.69,1.52),(5.74,1.52),(5.47,2.20),(5.42,2.20)],-1.12,1.12,m['cam'],K,.012)
    for s in(-1,1): profil('kaby',[(4.30,1.50),(5.52,1.50),(5.32,2.16),(4.30,2.18)],s*1.26-.009,s*1.26+.009,m['cam'],K,.004); kutu('vfar',(5.74,s*.95,.98),(.04,.34,.16),m['far'],K,.02); kutu('vsin',(5.72,s*1.19,.98),(.05,.08,.16),m['uyari'],K,.01); kutu('ayna',(5.62,s*1.45,1.78),(.08,.18,.46),S_,K,.03); boru('ak',(5.45,s*1.25,2.08),(5.62,s*1.43,2.0),.016,S_,K,8)
    kutu('vtam',(5.72,0,.66),(.16,2.5,.28),S_,K,.04)
    for x in(-5.0,.95): # destek ayakları
        for s in(-1,1): kutu('dk',(x,s*.95,1.14),(.26,.70,.28),S_,K,.02); boru('da',(x,s*1.24,1.42),(x,s*1.24,.50),.085,m['gri'],K); torna('dt',[(0,0),(.22,0),(.22,.05),(.08,.10),(0,.10)],m['gri'],K,20).location=(x,s*1.24,.42)
    U=bos('ust',(-1.1,0,1.5),K); torna('don',[(0,0),(.85,0),(.85,.16),(0,.16)],m['gri'],U,40); profil('kule',[(-1.55,.16),(.85,.16),(.85,.50),(.30,1.35),(-.55,1.55),(-1.20,1.35),(-1.55,.9)],-.72,.28,Y,U,.05); profil('karsi',[(-2.55,.18),(-1.5,.18),(-1.5,1.20),(-2.35,1.20),(-2.55,1.0)],-1.25,1.25,S_,U,.06)
    for i in range(3): kutu('ags',(-2.565,0,.36+i*.25),(.01,2.1,.03),m['uyari'],U,.003)
    boru('tambur',(-1.25,-.5,1.45),(-1.25,.45,1.45),.24,m['cel'],U,28)
    profil('opk',[(-.15,.22),(1.20,.22),(1.34,.85),(1.05,1.66),(-.15,1.70)],.42,1.26,m['cam'],U,.04); profil('opa',[(-.18,.16),(1.23,.16),(1.34,.74),(-.18,.74)],.40,1.28,Y,U,.03); kutu('opt',(.42,.84,1.72),(1.30,.92,.07),Y,U,.02)
    for y in(.43,1.25): boru('opd',(1.31,y,.74),(1.04,y,1.70),.03,S_,U,8); boru('opd2',(-.13,y,.5),(-.13,y,1.7),.035,S_,U,8); boru('opd3',(.5,y,.7),(.5,y,1.7),.022,S_,U,8)
    B=bos('bom',(-.85,-.22,1.28),U,(0,-math.radians(aci),0)); x=-.3; L=6.6; h,w=.62,.52; cur=-.35
    for i in range(bom):
        q=1-.13*i; hh,ww=h*q/2,w*q/2; x1=(L if i==0 else L+1.05*i); x0_=-.35 if i==0 else L-1; P=[(-ww,-hh*.55),(-ww*.55,-hh),(ww*.55,-hh),(ww,-hh*.55),(ww,hh*.7),(ww*.75,hh),(-ww*.75,hh),(-ww,hh*.7)]; n=len(P); Vv=[(x0_,a,b) for a,b in P]+[(x1,a,b) for a,b in P]; Ff=[list(range(n))[::-1],list(range(n,2*n))]+[(j,(j+1)%n,n+(j+1)%n,n+j) for j in range(n)]; pah(nesne(f'bom{i}',Vv,Ff,Y if i%2==0 else m['beyaz'],B),.015); kutu(f'bilez{i}',(x1-.04,0,0),(.12,w*q*1.10,h*q*1.10),S_,B,.02)
    xe=L+1.05*(bom-1)+.1; kutu('bas',(xe+.12,0,-.05),(.42,.34,.50),S_,B,.03); 
    for zz in(.18,-.24): torna('makara',[(0,-.05),(.16,-.05),(.13,0),(.16,.05),(0,.05)],m['gri'],B,24,'y').location=(xe+.28,0,zz)
    silindir('bsil',(.55,-.22,.42),tuple(V((-.85,-.22,1.28))+Euler((0,-math.radians(aci),0)).to_matrix()@V((3.3,0,-.30))),.14,.72,m,U,'gri')
    tip=V((-1.1,0,1.5))+V((-.85,-.22,1.28))+Euler((0,-math.radians(aci),0)).to_matrix()@V((xe+.42,0,-.24)); hk=tip-V((0,0,1.35))
    for a in(-.05,.05): boru('halat',tip+V((0,a,0)),hk+V((0,a,.1)),.010,S_,K,6)
    kutu('kanca_b',hk,(.20,.22,.36),m['kirmizi'] if 0 else Y,K,.04); hortum('kanca',[hk+V((0,0,-.18)),hk+V((0,0,-.34)),hk+V((.11,0,-.42)),hk+V((.06,0,-.55)),hk+V((-.07,0,-.52)),hk+V((-.09,0,-.42))],.030,m['gri'],K); hortum('halatu',[(-2.35,-.22,3.0),tuple(V((-1.95,-.22,2.78))+Euler((0,-math.radians(aci),0)).to_matrix()@V((3,0,.42))),tuple(V((-1.95,-.22,2.78))+Euler((0,-math.radians(aci),0)).to_matrix()@V((xe+.2,0,.34)))],.010,S_,K)
    return K
