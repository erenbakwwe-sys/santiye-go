"""Sahne 1-3: şeffaf kesitli kalıp, mikser oluğu, usta"""
from ortak import *
X,Y0,Y1,YUK=.62,-.56,.44,1.02        # kalıbın iç ölçüsü (m)
AGIZ=(.43,-.30,1.56)                  # beton hüzmesinin çıktığı yer
def poz1(A,t):
    """0-4 sn: doğal duruş, önce yukarı/yana bakar, sonra şaşkınlıkla ayaklarına"""
    dik(A); w=lambda s,k: __import__('mathutils').noise.noise(V((t*s,k*9.7,.5)))
    br=math.sin(t*2*math.pi/2.6)
    b=float(Curve((0,0),(.35,0),(.95,1),(4,1))(t)); el=float(Curve((0,0),(.5,0),(1.15,1),(4,1))(t)); kb=float(Curve((0,0),(.35,0),(.62,.30),(.90,.38),(1.35,1),(4,1))(t))   # önce gözler, sonra baş iner
    A.turn('pelvis',2*b,0,1.5*w(.5,1),(0,.0,-.035)); A.turn('spine_01',4*b); A.turn('spine_02',5*b+.6*br); A.turn('spine_03',6*b+.6*br,1.5*w(.4,2),-3*b)
    A.turn('neck_01',13*kb+1*w(.7,3),0,-5*b); A.turn('head',17*kb+1.5*w(.9,4),2*w(.5,5),12*(1-b)-7*b)
    for sd,s in(('l',1),('r',-1)):
        A.foot(sd,(s*.165,-.015,.073),s*9); A.T['ayak_kutup_'+sd].location=(s*.26,-1.4,.55); A.turn('clavicle_'+sd,0,-s*(3+7*el),0)
        p=V((s*.335,-.06,.90)).lerp(V((s*.50,-.13,1.20+.01*w(1.1,6+s))),el); d=V((s*.06,-.16,-1)).lerp(V((s*.72,-.52,.30)),el); n=V((-s,.05,0)).lerp(V((-s*.10,-.15,-1)),el); A.hand(sd,p,d,n); A.T['el_kutup_'+sd].location=(s*.95,.9,.95); c=22*(1-el)+7*el; A.curl(sd,(c,c+3,c+7,c+10),(10,14))
    bl=blinks([.28,1.5,2.9])(t); A.face({'eyeBlinkLeft':max(bl,.05),'eyeBlinkRight':max(bl,.05),'browInnerUp':.15+.75*b,'browOuterUpLeft':.1+.6*b,'browOuterUpRight':.1+.6*b,'eyeWideLeft':.65*b,'eyeWideRight':.65*b,'jawOpen':.05+.42*b,'mouthFunnel':.15*b,'mouthFrownLeft':.1+.15*b,'mouthFrownRight':.1+.15*b}); A.look(10*(1-b)-4*b,-4*(1-b)+24*b)
def beton_mat():
    """ıslaktan kuruya: 'kuru' özelliği 0..1 (nesne özelliği)"""
    m=bpy.data.materials.get('beton')
    if m: return m
    m=bpy.data.materials.new('beton'); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; p=N['Principled BSDF']; g=N.new('ShaderNodeNewGeometry'); at=N.new('ShaderNodeAttribute'); at.attribute_type='OBJECT'; at.attribute_name='kuru'; k=at.outputs['Fac']
    def noise(s,d,r=.55): t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=s; t.inputs['Detail'].default_value=d; t.inputs['Roughness'].default_value=r; L.new(g.outputs['Position'],t.inputs['Vector']); return t.outputs[0]
    def mr(o,a,b,c=0,d=1): q=N.new('ShaderNodeMapRange'); [setattr(q.inputs[i],'default_value',v) for i,v in((1,a),(2,b),(3,c),(4,d))]; L.new(o,q.inputs[0]); return q.outputs[0]
    def M(op,a,b): q=N.new('ShaderNodeMath'); q.operation=op; [L.new(x,q.inputs[i]) if hasattr(x,'node') else setattr(q.inputs[i],'default_value',x) for i,x in enumerate((a,b))]; return q.outputs[0]
    def mixc(f,a,b): x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L.new(f,x.inputs[0]); [L.new(c,x.inputs[i]) if hasattr(c,'node') else setattr(x.inputs[i],'default_value',(*c,1)) for i,c in((6,a),(7,b))]; return x.outputs[2]
    bn=mr(noise(5,8),.32,.68); wet=mixc(bn,(.135,.137,.136),(.215,.216,.212)); dry=mixc(bn,(.185,.172,.150),(.34,.325,.295))
    vo=N.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=46; L.new(g.outputs['Position'],vo.inputs['Vector']); por=mr(vo.outputs['Distance'],.16,.10); por=M('MULTIPLY',por,mr(noise(9,2),.5,.62)); dry=mixc(por,dry,(.16,.158,.15)); c=mixc(k,wet,dry); L.new(c,p.inputs['Base Color'])
    L.new(mr(k,0,1,.30,.93),p.inputs['Roughness']); p.inputs['Specular IOR Level'].default_value=.5; L.new(mr(k,0,.7,.28,0),p.inputs['Coat Weight']); p.inputs['Coat Roughness'].default_value=.18
    gr=M('ADD',M('MULTIPLY',noise(150,4,.7),.35),M('MULTIPLY',noise(34,6,.6),.65)); b=N.new('ShaderNodeBump'); b.inputs['Distance'].default_value=.008; L.new(mr(k,0,1,.62,.85),b.inputs['Strength']); L.new(gr,b.inputs['Height']); L.new(b.outputs[0],p.inputs['Normal']); L.new(b.outputs[0],p.inputs['Coat Normal']); return m
def kalip_kur(on=True):
    K=bos('kalip'); ply=mat('kontrplak',(.66,.46,.27),.62,var=.22,vscale=9,bump=.12,bscale=90); cel=mat('celik_boya',(.80,.26,.10),.42,var=.10,kir=0,bump=.05); civ=mat('celik',(.62,.64,.66),.32,metal=.9,var=.1); cam=cam_mat('akrilik'); t=.021; z=YUK/2
    kutu('taban',(0,(Y0+Y1)/2,-.045),(2*X+.30,Y1-Y0+.30,.09),mat('taban_beton',(.60,.61,.61),.85,var=.1,bump=.3,bscale=70),K,.012)
    kutu('arka',(0,Y1+t/2,z),(2*X+2*t,t,YUK),ply,K,.002)
    for i in range(5): # arka dikmeler ve kuşaklar
        kutu(f'dik{i}',(-X+.06+i*(2*X-.12)/4,Y1+t+.04,z),(.05,.08,YUK+.04),cel,K,.006)
    for h in(.25,.62,.99):
        kutu(f'kus{h}',(0,Y1+t+.115,h),(2*X+.28,.07,.075),cel,K,.008)
        for s in(-1,1): boru(f'tie{h}{s}',(s*(X+.09),Y1+t+.20,h),(s*(X+.09),Y1+t+.05,h),.012,civ,K,12); torna(f'somun{h}{s}',[(0,0),(.034,0),(.034,.02),(.018,.025),(.018,.045),(0,.045)],civ,K,6,'y').location=(s*(X+.09),Y1+t+.15,h)
    for s in((-1,1) if on else (-1,)): kutu(f'yan{s}',(s*(X+t/2),(Y0+Y1)/2,z),(t,Y1-Y0,YUK),cam,K,.003)
    if on: kutu('on',(0,Y0-t/2,z),(2*X+2*t,t,YUK),cam,K,.003)
    f=.045   # çelik çerçeve
    for s in(-1,1):
        kutu(f'kose{s}',(s*(X+t+f/2-.01),Y0-t-f/2+.03,z),(f,f,YUK+.05),cel,K,.006); kutu(f'kosea{s}',(s*(X+t+f/2-.01),Y1+.01,z),(f,f,YUK+.05),cel,K,.006)
        for h in(.0225,YUK+.005): kutu(f'yanc{s}{h}',(s*(X+t+f/2-.01),(Y0+Y1)/2,h),(f*.9,Y1-Y0,f),cel,K,.006)
    for h in(.0225,YUK+.005): kutu(f'onc{h}',(0,Y0-t-f/2+.03,h),(2*X+.1,f*.9,f),cel,K,.006)
    return K
def mikser_kur():
    """transmikserin arkası: tambur, hazne, oluk"""
    K=bos('mikser'); bey=mat('tambur',(.90,.90,.88),.35,var=.04,coat=.3); tur=mat('tambur_serit',(.93,.42,.07),.35,coat=.3); gri=mat('sase',(.16,.17,.18),.5,var=.15); met=mat('oluk',(.58,.59,.60),.38,metal=.75,var=.18,vscale=12,bump=.1)
    T=bos('tambur',(2.15,.55,2.30),K,(0,math.radians(-16),math.radians(-12)))
    pr=[(.28,-1.05),(.36,-1.05),(.38,-1.0),(.42,-.9),(.86,.05),(1.02,.5),(1.05,.9),(1.02,1.3),(.86,2.0),(.50,2.3),(0,2.34)]; torna('tambur',pr,bey,T,56,'x'); torna('agiz',[(.26,-1.05),(.25,-.5),(0,-.4)],gri,T,40,'x')
    R=lambda q:np.interp(q,[a[1] for a in pr[2:]],[a[0] for a in pr[2:]])
    for s in range(2): # helisel şerit
        P=[];F=[]; n=130
        for i in range(n):
            q=-.85+2.9*i/n; a=i*.115+s*math.pi; 
            for e in(-.07,.07): r=R(q+e)+.004; P.append((q+e,r*math.cos(a),r*math.sin(a)))
            if i: F.append((2*i-2,2*i-1,2*i+1,2*i))
        nesne(f'serit{s}',P,F,tur,T,True)
    torna('bilezik',[(.44,-.84),(.475,-.84),(.475,-.74),(.47,-.74)],mat('celik',(.62,.64,.66),.32,metal=.9,var=.1),T,48,'x')
    H=V((.95,.10,2.06))     # hazne -> oluk
    P=[];F=[]; 
    for r,h in((.34,.34),(.17,.0)): P+=[(H.x+r*math.cos(a),H.y+r*math.sin(a),H.z+h) for a in np.linspace(0,2*math.pi,24,endpoint=False)]
    F=[(i,(i+1)%24,24+(i+1)%24,24+i) for i in range(24)]; o=nesne('hazne',P,F,met,K,True); o.modifiers.new('k','SOLIDIFY').thickness=.012
    a,b=V((.98,.06,2.03)),V((AGIZ[0]+.03,AGIZ[1]+.01,AGIZ[2]+.045)); d=(b-a); w=d.cross(V((0,0,1))).normalized(); up=w.cross(d).normalized(); P=[];F=[];n=15;r=.165
    for k in range(13):
        q=a+d*(k/12); 
        for i in range(n): t=math.radians(-95+190*i/(n-1)); P.append(q+w*r*math.sin(t)-up*(r*math.cos(t)-r*.55)*1.0)
        if k: F+=[((k-1)*n+i,(k-1)*n+i+1,k*n+i+1,k*n+i) for i in range(n-1)]
    o=nesne('oluk',P,F,met,K,True); q=o.modifiers.new('k','SOLIDIFY'); q.thickness=.009; q.offset=1
    for k in(.06,.5,.94):
        c=a+d*k; hortum(f'oring{k}',[c+w*(r+.013)*math.sin(math.radians(t))-up*((r+.013)*math.cos(math.radians(t))-r*.55) for t in range(-95,96,19)],.012,tur,K)
    # oluktaki akan beton
    P=[];F=[]
    for k in range(25):
        q=a+d*(k/24*1.02)
        for i in range(n): u=-1+2*i/(n-1); th=.085+.012*math.sin(k*1.3+u*2); P.append(q+w*r*.80*u-up*(r*.45-.075-th*(1-u*u)**.5*.75+.0))
        if k: F+=[((k-1)*n+i,(k-1)*n+i+1,k*n+i+1,k*n+i) for i in range(n-1)]
    o=nesne('oluk_beton',P,F,beton_mat(),K,True); o['kuru']=0.0
    boru('oluk_ayak',(.95,.10,2.0),(1.18,.16,1.35),.03,gri,K); kutu('sase_ust',(2.5,.55,1.30),(2.9,.16,.20),gri,K,.02); kutu('sase_ust2',(2.5,1.1,1.30),(2.9,.16,.20),gri,K,.02); kutu('tasiyici',(1.35,.8,1.66),(.16,.9,.62),gri,K,.03); kutu('tampon',(1.08,.8,1.12),(.10,1.5,.22),tur,K,.02)
    for s in(.18,1.42): kutu(f'stop{s}',(1.02,s,1.13),(.03,.16,.10),mat('stop',(.75,.05,.04),.25,coat=1),K,.01)
    return K
def sivi_ag(f,ad='simd',n='sivi'):
    o=bpy.data.objects.get(n); z=np.load(f'{W}/{ad}/{max(0,f):04d}.npz'); v,t=z['v'],z['f']; me=bpy.data.meshes.new('sivi'); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(len(t)*3); me.loops.foreach_set('vertex_index',t[:,::-1].ravel()); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start',np.arange(0,len(t)*3,3)); me.polygons.foreach_set('loop_total',np.full(len(t),3)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',np.ones(len(t),bool)); me.materials.append(beton_mat())
    if o is None: o=bpy.data.objects.new(n,me); bpy.context.scene.collection.objects.link(o); o['kuru']=0.0
    else: old=o.data; o.data=me; bpy.data.meshes.remove(old)
    return o
def isiklar(): 
    dunya((.70,.80,.88),.62); fon().location.z=-.09; isik('ana',(-3.2,-3.6,4.6),(0,0,.8),620,1.3,(1,.95,.88)); isik('dolgu',(3.6,-3.0,2.2),(0,0,.9),90,2.5,(.85,.93,1)); isik('kenar',(1.6,3.8,3.6),(0,0,1.2),280,1.2,(1,1,1))
def kam1(C,t,f=None):
    """yüzden başlar, ustanın bakışını izleyerek kalıbın üstünden botlara iner; sonra alçalıp yaklaşır"""
    u=float(Curve((0,0),(.68,0),(1.30,1),(4,1))(t)); q=float(Curve((1.5,0),(4,1))(t)); g=min(t,.9)/.9; w=lambda s,k: __import__('mathutils').noise.noise(V((t*s,k*5.1,.2)))*.008
    p=V((-.40,-1.22,1.66)).lerp(V((-.10,-.455,1.34)),u)+V((.05,.10,-.02))*g*(1-u)+V((.02,-.03,-.34))*q; h=V((.06,0,1.545)).lerp(V((.035,-.085,.05)),u); bak(C,p+V((w(1.5,1),w(1.3,2),w(1.7,3))),h+V((w(1.2,4),0,w(1.4,5)))*.8,f,27-4*math.sin(math.pi*u)-4*u+1*q)

# ---------- Sahne 2-3
XC=.204; SEV2=.40     # kesit düzlemi (sol bacağın ortası), son beton seviyesi
KURU=Curve((3.9,0),(5.2,.05),(7.3,1),(20,1)); DOLUM=Curve((3.6,.20),(5.0,SEV2),(20,SEV2))
def saydam_beton():
    """kesilip alınan kısım: içi görünen beton (teknik kesit dili)"""
    m=bpy.data.materials.new('beton_saydam'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; o=N('ShaderNodeOutputMaterial'); mx=N('ShaderNodeMixShader'); tr=N('ShaderNodeBsdfTransparent'); d=N('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value=(.42,.44,.45,1); lw=N('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.35; mr=N('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.30; mr.inputs['To Max'].default_value=.62
    L=nt.links.new; L(lw.outputs['Facing'],mr.inputs['Value']); L(mr.outputs[0],mx.inputs[0]); L(tr.outputs[0],mx.inputs[1]); L(d.outputs[0],mx.inputs[2]); L(mx.outputs[0],o.inputs[0]); return m
def kesit_kur():
    r=[]
    for ad in('kesit','hayalet'): o=bpy.data.objects.new(ad,bpy.data.meshes.new(ad)); bpy.context.scene.collection.objects.link(o); r.append(o)
    r[0]['kuru']=0.0; r[1].visible_shadow=False; r[0]['h']=1; kesit.sm=saydam_beton(); kesit.sab={}; kesit_kur.h=r[1]; return r[0]
def kesit(o,t,it=0.):
    """x<XC dolu beton + kesit yüzü; x>XC aynı betonun saydam kısmı"""
    k=float(KURU(t)); o['kuru']=k; h0=float(DOLUM(t)); tw=min(t,6.2); amp=(1-k)**1.5; mn=__import__('mathutils').noise; ys=np.linspace(Y0+.002,Y1-.002,150)
    def parca(ad,xs,duvarlar,mt,ob):
        nx,ny=len(xs),len(ys); gx,gy=np.meshgrid(xs,ys,indexing='ij')
        if ad not in kesit.sab: kesit.sab[ad]=np.array([[mn.fractal(V((x*5,y*5,3.3)),1,2,5)*.011+mn.noise(V((x*26,y*26,1)))*.0024 for y in ys] for x in xs])
        z=h0+kesit.sab[ad]*(.35+.65*k)
        for lx,ph in((.165,0),(-.165,1.7)):
            r=np.hypot(gx-lx,gy); z+=amp*(.010+.016*it)*np.sin(r*34-tw*13+ph)*np.exp(-r*5)+.016*np.exp(-((r-.095)/.035)**2)*(.35+.65*k)
        z+=amp*.007*np.sin(gx*9+tw*5)*np.cos(gy*11-tw*4); P=[np.stack([gx,gy,z],-1).reshape(-1,3)]; F=[(i*ny+j,(i+1)*ny+j,(i+1)*ny+j+1,i*ny+j+1) for i in range(nx-1) for j in range(ny-1)]; b=nx*ny; nz=22
        for d in duvarlar:
            pts,zs,ters=(([(x,ys[0]) for x in xs],z[:,0],0) if d=='on' else ([(xs[-1],y) for y in ys],z[-1],0) if d=='sag' else ([(xs[0],y) for y in ys],z[0],1)); n=len(pts); P.append(np.array([(x,y,zt*(1-w/(nz-1))+.001) for (x,y),zt in zip(pts,zs) for w in range(nz)])); q=[(b+i*nz+m,b+i*nz+m+1,b+(i+1)*nz+m+1,b+(i+1)*nz+m) for i in range(n-1) for m in range(nz-1)]; F+=[f[::-1] for f in q] if ters else q; b+=n*nz
        me=bpy.data.meshes.new(ad); me.from_pydata(np.vstack(P).tolist(),[],F); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool)); me.materials.append(mt); old=ob.data; ob.data=me; bpy.data.meshes.remove(old)
    parca('kesit',np.linspace(-X+.002,XC,120),('on','sag','sol'),beton_mat(),o); parca('hayalet',np.linspace(XC,X-.006,48),('on','sag'),kesit.sm,kesit_kur.h)
CAB=Curve((3.9,0),(4.25,1),(4.55,0),(4.9,1),(5.3,0),(5.8,.55),(6.1,0))   # ıslakken ayak kaldırma çabası
ZOR=Curve((5.9,0),(6.25,1),(6.5,.25),(6.85,1),(7.1,.2),(7.5,1),(7.8,.3),(8.2,.9),(8.7,.3),(9.2,0))   # sertleşince boşa asılma
def poz2(A,t):
    dik(A); w=lambda s,k: __import__('mathutils').noise.noise(V((t*s,k*9.7,.5))); c=float(CAB(t)); z=float(ZOR(t)); k=float(KURU(t)); yon=math.sin(t*3.4); br=math.sin(t*2*math.pi/1.5); ky=float(Curve((3.9,1),(8.6,1),(9.5,0))(t)) # ky: ayağa bakma
    A.turn('pelvis',4*ky+5*z,3*yon*z,7*yon*z+4*c,(.020*yon*z+.018*c,.012*z,-.040-.018*z)); A.turn('spine_01',5*ky+4*z); A.turn('spine_02',5*ky+3*z+1.1*br,-3*yon*z); A.turn('spine_03',5*ky+1.1*br,-3*yon*z,-6*yon*z)
    A.turn('neck_01',11*ky+w(.7,3),0,-5*yon*z); A.turn('head',13*ky+1.5*w(.9,4)-6*(1-ky)*0,3*w(.6,5),-6*yon*z*ky)
    for sd,s in(('l',1),('r',-1)):
        kal=c*(.055 if s<0 else .0)*(1-k)+ (.018*c if s>0 else 0)*(1-k); A.foot(sd,(s*.165,-.015-.01*c*(s<0),.073+kal),s*9,-5*c*(s<0)); A.T['ayak_kutup_'+sd].location=(s*(.26+.05*yon*z*s),-1.4,.55); A.turn('clavicle_'+sd,0,-s*(5+5*z),0)
        # eller uylukta: bacağını çekmeye çalışır
        up=V((s*.43,-.25,1.10+.02*w(1.2,6+s))); tut=V((s*.235,-.185,.755-.02*z)); q=ky*min(1,float(Curve((3.9,0),(4.5,1),(20,1))(t))); p=up.lerp(tut,q); d=V((s*.40,-.74,.25)).lerp(V((-s*.10,-.55,-.83)),q); n=V((-s*.10,-.15,-1)).lerp(V((-s*.55,.75,-.35)),q); A.hand(sd,p,d,n); A.T['el_kutup_'+sd].location=(s*1.0,.75,.95); cc=10+10*q; A.curl(sd,(cc,cc+5,cc+8,cc+12),(8,12))
    bl=blinks([4.4,5.9,7.2,8.4,9.9])(t); e=min(1,.35+.65*k); A.face({'eyeBlinkLeft':max(bl,.04),'eyeBlinkRight':max(bl,.04),'browInnerUp':.35+.6*e,'browDownLeft':.25*z,'browDownRight':.25*z,'browOuterUpLeft':.2,'browOuterUpRight':.2,'eyeWideLeft':.35+.4*e,'eyeWideRight':.35+.4*e,'jawOpen':.10+.10*e+.06*z,'mouthFrownLeft':.45*e,'mouthFrownRight':.45*e,'mouthFunnel':0,'mouthPressLeft':.25*z,'mouthPressRight':.25*z}); A.look(-3*yon*z,16*ky)
def poz3(A,t):
    """doğrudan kameraya bakar"""
    poz2(A,9.6+(t-9.0)*.0); w=lambda s,k: __import__('mathutils').noise.noise(V((t*s,k*9.7,.5))); u=float(Curve((9.0,0),(9.7,1),(20,1))(t)); br=math.sin(t*2*math.pi/2.2)*(1 if t<12.35 else .25)
    A.turn('spine_02',2+.9*br); A.turn('spine_03',2+.7*br); A.turn('neck_01',9*(1-u)+w(.6,3)*.8,0,0); A.turn('head',12*(1-u)+2*u+w(.7,4)*1.0,w(.5,5)*1.5,0)
    bl=blinks([9.9,11.55])(t); A.face({'eyeBlinkLeft':max(bl,.02),'eyeBlinkRight':max(bl,.02),'browInnerUp':.85,'browDownLeft':0,'browDownRight':0,'browOuterUpLeft':.25,'browOuterUpRight':.25,'eyeWideLeft':.55,'eyeWideRight':.55,'jawOpen':.07+.03*br,'mouthFrownLeft':.5,'mouthFrownRight':.5,'mouthPressLeft':0,'mouthPressRight':0,'mouthFunnel':0})
def goz(A,sd='l'):
    s=1 if sd=='l' else -1; e=A.info['ec']; return A.M@(A.pb['head'].matrix@A.rest['head'].inverted()@V((s*e[0],e[1],e[2])))
def bak_noktaya(A,p):
    """gözleri dünya noktasına kilitler"""
    L=A.rest['head']@A.pb['head'].matrix.inverted()@(A.M.inverted()@V(p)); d=L-V((0,A.info['ec'][1],A.info['ec'][2])); A.look(math.degrees(math.atan2(d.x,-d.y)),math.degrees(math.atan2(-d.z,math.hypot(d.x,d.y))))
def mikser_git(K,t): K.location.x=9*ease(min(1,max(0,(t-3.95)/.9)))   # döküm bitince mikser hızla çekilir
def kam2(C,t,f=None):
    u=(t-3.9)/5.0; u=max(0,min(1,u)); u=u*.55+ease(u)*.45; a=math.radians(-44+118*u); R=2.50-.30*u; bak(C,(R*math.sin(a),-R*math.cos(a)-.02,1.35-.35*u),(0,-.02,.84-.06*u),f,28)
def kam3(C,A,t,f=None):
    u=float(Curve((8.9,0),(10.0,.80),(12.45,1))(t)); v=float(Curve((12.55,0),(13.12,1))(t)); g=goz(A); p=V((.10,-1.55,1.50)).lerp(V((.015,-.66,1.665)),u); h=V((0,-.1,1.50)).lerp(V((0,-.13,1.652)),u); e=V((g.x+.0,g.y-.030,g.z)); q=1-(1-v)**1.0; p=p.lerp(e,ease(v)**.55 if v>0 else 0); h=h.lerp(V((g.x,g.y,g.z)),min(1,v*2.2)); bak(C,p,h,f,38)
