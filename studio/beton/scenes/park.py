"""Sahne 4-5: makine parkı, plastik sandalye, telefon"""
from ortak import *; import makineler as mk
from mathutils import noise as mn
wob=lambda t,s,k: mn.noise(V((t*s,k*9.7,.5)))
TUT=[.073,.0563,.012,-10.9,15.4,25,-25,28.8]   # telefonu tutuş: uzaklıklar ve parmak bükümü (tools/tutus.py ile bulunur)
MASA=V((-.66,-.34,.60))
def doku_mat(n,yol,emis=1.0,adet=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; p=nt.nodes['Principled BSDF']; t=nt.nodes.new('ShaderNodeTexImage'); im=bpy.data.images.load(yol); t.image=im; t.extension='EXTEND'
    if adet: im.source='SEQUENCE'; t.image_user.frame_duration=adet; t.image_user.use_auto_refresh=True
    nt.links.new(t.outputs[0],p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value=emis; p.inputs['Base Color'].default_value=(.01,.01,.01,1); p.inputs['Roughness'].default_value=.08; p.inputs['Coat Weight'].default_value=.3; return m
def telefon():
    K=bos('telefon'); w,h,d=.0745,.1565,.0083; g=mat('tel_cerceve',(.16,.17,.19),.28,metal=.8); ca=mat('tel_cam',(.012,.012,.014),.06,coat=1)
    def yuv(a,b,r,z,n=8): return [((a/2-r)*sx+r*math.cos(t),(b/2-r)*sy+r*math.sin(t),z) for sx,sy,t0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)) for t in np.radians(np.linspace(t0,t0+90,n))]
    A=yuv(w,h,.011,-d/2); B=yuv(w,h,.011,d/2); n=len(A); o=nesne('tel_govde',A+B,[list(range(n))[::-1],list(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],g,K); pah(o,.0016,3)
    nesne('tel_on',yuv(w-.003,h-.003,.010,d/2+.0002),[list(range(n))],ca,K)
    sw,sh=.0690,.0690*844/390; P=yuv(sw,sh,.0075,d/2+.0005); e=nesne('ekran',P,[list(range(n))],None,K); uv=e.data.uv_layers.new(name='UV'); 
    for l in e.data.loops: q=P[l.vertex_index]; uv.data[l.index].uv=(q[0]/sw+.5,q[1]/sh+.5)
    kutu('tel_kamera',(-.021,.058,-d/2-.0008),(.026,.030,.0024),ca,K,.004)
    for y in(.050,.064): torna('mercek',[(0,-.0015),(.0052,-.0015),(.0052,0),(0,0)],g,K,20).location=(-.021,y,-d/2-.0018)
    return K,e
def kilit_ekrani(yol):
    """bildirimsiz, aramasız sade kilit ekranı"""
    from PIL import Image,ImageDraw,ImageFont; W_,H_=780,1688; y=np.linspace(0,1,H_)[:,None]; a=np.zeros((H_,W_,3)); a[:]=np.array([52,72,96])*(1-y[...,None])+np.array([20,28,40])*y[...,None]; im=Image.fromarray(a.astype('uint8')); d=ImageDraw.Draw(im); f=lambda s: ImageFont.truetype(SEV+'/assets/branding/Montserrat-Bold.ttf',s)
    d.text((W_/2,330),'Salı, 14 Ocak',font=f(40),fill=(225,232,240),anchor='mm'); d.text((W_/2,460),'14:37',font=f(190),fill=(245,248,252),anchor='mm'); d.rounded_rectangle((270,1640,510,1650),5,fill=(235,238,242)); im.save(yol)
def sandalye(c,rz=0):
    """beyaz monoblok plastik sandalye"""
    K=bos('sandalye',c,None,(0,0,rz)); m=mat('plastik',(.90,.90,.87),.42,var=.05,spec=.4); hs=.425
    P=[];F=[];nu,nv=13,26 # oturak + sırt tek kabuk
    def yzy(v):
        if v<.5: q=v/.5; return V((0,-.22+.42*q,hs-.018*math.sin(math.pi*q)+.012*(1-q)))
        q=(v-.5)/.5; a=.07; return V((0,.20+.03*math.sin(min(1,q*4)*math.pi/2)+.10*q,hs+.02*min(1,q*4)+.43*q))
    for j in range(nv+1):
        v=j/nv; c0=yzy(v); gen=.225-.02*max(0,v-.5)*2; 
        for i in range(nu): u=-1+2*i/(nu-1); kv=.045*u*u if v>.5 else .012*u*u; P.append(c0+V((u*gen*(1-.12*max(0,v-.9)*10*u*u),-kv if v>.5 else 0,kv if v<=.5 else -.05*u*u*max(0,v-.9)*10)))
    for j in range(nv):
        for i in range(nu-1):
            if 16<=j<=23 and i%2==1 and 1<=i<=10: continue   # sırt yarıkları
            a=j*nu+i; F.append((a,a+1,a+nu+1,a+nu))
    o=nesne('kabuk',P,F,m,K,True); z=o.modifiers.new('k','SOLIDIFY'); z.thickness=.008; s=o.modifiers.new('s','SUBSURF'); s.levels=1; s.render_levels=1
    for s in(-1,1):
        for y0,y1 in((-.20,-.27),(.19,.29)): 
            a,b=V((s*.205,y0,hs-.01)),V((s*.255,y1,0)); profil_=boru('bacak',a,b,.027,m,K,12,.019)
        hortum('kol',[(s*.235,-.21,hs),(s*.275,-.225,hs+.12),(s*.285,-.17,hs+.205),(s*.285,.05,hs+.21),(s*.265,.20,hs+.20),(s*.215,.262,hs+.19)],.019,m,K)
    return K
def zemin():
    m=bpy.data.materials.new('toprak'); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; p=N['Principled BSDF']; g=N.new('ShaderNodeNewGeometry'); p.inputs['Roughness'].default_value=.95; p.inputs['Specular IOR Level'].default_value=.15
    def no(s,d,sx=1): mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(sx,1,1); L.new(g.outputs['Position'],mp.inputs[0]); t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=s; t.inputs['Detail'].default_value=d; L.new(mp.outputs[0],t.inputs[0]); return t.outputs[0]
    r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.30; e[0].color=(.155,.115,.078,1); e[1].position=.70; e[1].color=(.40,.335,.255,1); q=e.new(.5); q.color=(.28,.225,.165,1); L.new(no(.9,9),r.inputs[0])
    v=N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=42; L.new(g.outputs['Position'],v.inputs['Vector']); mr=N.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.05; mr.inputs[2].default_value=.32; mr.inputs[3].default_value=1; mr.inputs[4].default_value=0; L.new(v.outputs['Distance'],mr.inputs[0]); mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; ml=N.new('ShaderNodeMath'); ml.operation='MULTIPLY'; ml.inputs[1].default_value=.45; L.new(mr.outputs[0],ml.inputs[0]); L.new(ml.outputs[0],mx.inputs[0]); L.new(r.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(.46,.42,.36,1); L.new(mx.outputs[2],p.inputs['Base Color'])
    b=N.new('ShaderNodeBump'); b.inputs['Distance'].default_value=.05; b.inputs['Strength'].default_value=.6; ad=N.new('ShaderNodeMath'); ad.operation='ADD'; L.new(no(5,10),ad.inputs[0]); m2=N.new('ShaderNodeMath'); m2.operation='MULTIPLY'; m2.inputs[1].default_value=.08; L.new(mr.outputs[0],m2.inputs[0]); L.new(m2.outputs[0],ad.inputs[1]); L.new(ad.outputs[0],b.inputs['Height']); L.new(b.outputs[0],p.inputs['Normal'])
    o=nesne('zemin',[(-60,-30,0),(60,-30,0),(60,90,0),(-60,90,0)],[(0,1,2,3)],m); rng=np.random.default_rng(5); tas=mat('tas',(.52,.48,.42),.9,var=.25,vscale=6,bump=.3); P=[];F=[]; ico=[(0,0,1),(.89,0,.45),(.28,.85,.45),(-.72,.53,.45),(-.72,-.53,.45),(.28,-.85,.45),(.72,.53,-.45),(-.28,.85,-.45),(-.89,0,-.45),(-.28,-.85,-.45),(.72,-.53,-.45),(0,0,-1)]; fi=[(0,1,2),(0,2,3),(0,3,4),(0,4,5),(0,5,1),(1,6,2),(2,7,3),(3,8,4),(4,9,5),(5,10,1),(2,6,7),(3,7,8),(4,8,9),(5,9,10),(1,10,6),(11,7,6),(11,8,7),(11,9,8),(11,10,9),(11,6,10)]
    for i in range(900):
        x,y=rng.uniform(-9,9),rng.uniform(-5,13); s=rng.gamma(2,.009)+.008
        if abs(x+.1)<.75 and -.95<y<.5: continue
        b_=len(P); sc=rng.uniform(.6,1.3,3)*s; P+=[(x+a*sc[0]*rng.uniform(.8,1.2),y+c*sc[1]*rng.uniform(.8,1.2),d*sc[2]*.7+s*.2) for a,c,d in ico]; F+=[tuple(b_+j for j in f) for f in fi]
    nesne('taslar',P,F,tas); return o
def ot(yerler):
    """uzun süre kıpırdamayan makinelerin dibinde biten otlar"""
    m=mat('ot',(.42,.50,.20),.8,var=.3,vscale=9); rng=np.random.default_rng(8); P=[];F=[]
    for (x,y,r,n) in yerler:
        for i in range(n):
            a=rng.uniform(0,6.28); d=r*math.sqrt(rng.random()); bx,by=x+d*math.cos(a),y+d*math.sin(a); h=rng.uniform(.10,.34); k=rng.uniform(0,6.28); w=.006; l=V((math.cos(k),math.sin(k),0)); s=V((-l.y,l.x,0))*w; b=len(P); q=V((bx,by,0)); e=rng.uniform(.25,.7)*h
            P+=[q-s,q+s,q+l*e*.35+V((0,0,h*.6))+s*.7,q+l*e*.35+V((0,0,h*.6))-s*.7,q+l*e+V((0,0,h))]; F+=[(b,b+1,b+2,b+3),(b+3,b+2,b+4)]
    nesne('ot',P,F,m)
def gok():
    w=dunya((.5,.7,.95),1.0); nt=w.node_tree; N=nt.nodes; L=nt.links; b=N['Background']; tc=N.new('ShaderNodeTexCoord'); s=N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'],s.inputs[0]); r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.0; e[0].color=(.74,.84,.90,1); e[1].position=.55; e[1].color=(.17,.40,.72,1); L.new(s.outputs[2],r.inputs[0])
    mp=N.new('ShaderNodeMapping'); mp.name='bulut'; mp.inputs['Scale'].default_value=(1.3,1.3,4.2); L.new(tc.outputs['Generated'],mp.inputs[0]); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.1; n.inputs['Detail'].default_value=9; n.inputs['Roughness'].default_value=.58; L.new(mp.outputs[0],n.inputs[0]); q=N.new('ShaderNodeMapRange'); q.inputs[1].default_value=.52; q.inputs[2].default_value=.72; L.new(n.outputs[0],q.inputs[0]); mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; L.new(q.outputs[0],mx.inputs[0]); L.new(r.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(.95,.95,.94,1); L.new(mx.outputs[2],b.inputs[0]); b.inputs[1].default_value=.85; return w
def cit():
    m=mat('sac_cit',(.55,.60,.63),.5,metal=.35,var=.12,kir=.7); P=[];F=[];n=620
    for i in range(n):
        x=-31+i*.1; y=17+.045*(1 if (i//2)%2 else -1); P+=[(x,y,.02),(x,y,2.25)]
        if i: F.append((2*i-2,2*i,2*i+1,2*i-1))
    nesne('cit',P,F,m); kn=mat('konteyner',(.20,.40,.58),.5,var=.1,kir=.6); K=bos('ofis',(-7.4,13.2,0),None,(0,0,math.radians(8))); kutu('kont',(0,0,1.42),(6,2.4,2.55),kn,K,.03)
    for i in range(28): kutu('olk',(-2.85+i*.211,-1.215,1.42),(.09,.04,2.3),kn,K,.01)
    kutu('pen',(1.2,-1.245,1.65),(1.3,.05,.9),mat('m_cam',(.07,.10,.12),.05,spec=.8,coat=.5),K,.01); kutu('kapi',(-1.4,-1.245,1.15),(.9,.05,2.0),mat('m_beyaz',(.87,.87,.85),.35,var=.05,kir=.65,coat=.3),K,.01)
def kur():
    zemin(); gok(); cit(); mk.ekskavator((-4.0,6.6,0),math.radians(-38),(math.radians(8),0,0)); mk.kamyon((4.3,8.2,0),math.radians(-118)); mk.forklift((-2.05,3.1,0),math.radians(-62)); mk.vinc((1.2,12.6,0),math.radians(196),33,3)
    ot([(-2.6,3.5,.5,50),(-1.7,2.6,.4,40),(-4.0,5.6,.9,110),(-2.9,6.9,.8,70),(3.6,5.6,.7,90),(4.7,6.2,.6,60),(-1.5,12.4,1.2,100),(3.5,12.4,1,80),(.9,1.6,.2,18)])
    sandalye((0,.115,0)); m=mat('masa',(.88,.88,.86),.45,var=.05); K=bos('masa',(MASA.x,MASA.y,0)); torna('tabla',[(0,.575),(.27,.575),(.285,.583),(.285,.592),(.275,MASA.z),(0,MASA.z)],m,K,40); torna('ayak',[(.025,.04),(.025,.575)],mat('m_gri',(.30,.31,.32),.5,var=.12,kir=.6),K,16); torna('taban',[(0,0),(.20,0),(.20,.02),(.05,.045),(0,.045)],mat('m_gri',(.30,.31,.32)),K,32)
    import props; g=props.glass(); g.location=(MASA.x-.10,MASA.y+.12,MASA.z+.012); g.scale=(.9,)*3
    T,e=telefon(); gs=isik('gunes',(0,0,10),(0,0,0),4.2,.012,(1,.93,.82),'SUN'); return T,e,gs
def gunes(o,a,yuk): # a: yatay açı, yuk: yükseklik (derece)
    d=V((math.cos(math.radians(a))*math.cos(math.radians(yuk)),math.sin(math.radians(a))*math.cos(math.radians(yuk)),math.sin(math.radians(yuk)))); o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y'); k=min(1,yuk/38); o.data.color=(1,.62+.33*k,.36+.50*k); o.data.energy=2.6+2.0*k
def poz_otur(A,T,t,el=0.,bas=25,umut=0.,nefes=0.,tel=None,govde=5):
    """el: 0 telefon elde, 1 masaya bırakılmış. umut: 0 üzgün, 1 umutlu"""
    br=math.sin(t*2*math.pi/3.6)*.7+nefes; L=govde+5*el
    A.turn('pelvis',L*.5,0,0,(0,.10,-.490)); A.turn('spine_01',L*.35+2); A.turn('spine_02',L*.35-1.1*br+2,0,-5*el); A.turn('spine_03',5-1.0*br+.6*wob(t,.5,1),wob(t,.4,2),-4*el)
    A.turn('neck_01',bas*.42-L*.3,0,-4); A.turn('head',bas*.58-L*.25+.7*wob(t,.7,3),2+1.5*wob(t,.4,4),-5+1.5*wob(t,.5,5))
    for sd,s in(('l',1),('r',-1)): A.turn('clavicle_'+sd,0,s*(-1.4*br-1),0); A.foot(sd,(s*.17,-.44 if s>0 else -.50,.073),s*11); A.T['ayak_kutup_'+sd].location=(s*.34,-1.6,.95)
    P0=V((-.105,-.430,.945))+V((wob(t,.6,6),wob(t,.5,7),wob(t,.7,8)))*.008; n0=V((.13,.74,.66)).normalized(); u0=V((0,.75,-.66)); u0=(V((0,-.75,.66))-n0*V((0,-.75,.66)).dot(n0)).normalized()
    P1=MASA+V((.06,-.03,.0052)); n1=V((0,0,1)); u1=V((.25,-.97,0)).normalized(); e=ease(min(1,max(0,el))); P=P0.lerp(P1,e)+V((0,0,.11))*math.sin(math.pi*e); n=n0.lerp(n1,e).normalized(); u=u0.lerp(u1,e); u=(u-n*u.dot(n)).normalized(); r=u.cross(n).normalized(); Mx=Matrix((r,u,n)).transposed(); T.rotation_mode='QUATERNION'; T.location=A.M@P; T.rotation_quaternion=(A.M.to_3x3()@Mx).to_quaternion()
    # sağ el: telefonun arkasından sarar; bırakınca dizine döner
    d=(r*.78+u*.50).normalized(); w=P-d*TUT[0]-n*TUT[1]-u*.010-r*TUT[2]
    if el<=1: A.hand('r',w,d,n); A.curl('r',((TUT[3],TUT[4],TUT[5]),(TUT[3],TUT[4],TUT[5]),(TUT[3]+1,TUT[4]+1,TUT[5]),(TUT[3]+2,TUT[4]+2,TUT[5])),(TUT[6],TUT[7]))
    else:
        q=ease(min(1,el-1)); w1=P1-V((.0,0,0)); d1=V((.78,0,0)); wr=(P1-V((r*.78+u*.5).normalized())*.098-n*.032).lerp(V((-.17,-.33,.575)),q)+V((0,0,.10))*math.sin(math.pi*q); dd=d.lerp(V((.28,-.90,-.22)),q); pp=n.lerp(V((.12,-.20,-1)),q); A.hand('r',wr,dd,pp); c=8*q; A.curl('r',((20-c,34-c,22),(22-c,36-c,24),(24-c,38-c,26),(28-c,42-c,30)),(14,16))
    A.T['el_kutup_r'].location=(-1.0,.55,.35); A.T['el_kutup_l'].location=(1.0,.55,.35); A.hand('l',(.165,-.325,.580),(-.22,-.94,-.20),(-.05,-.2,-1)); A.curl('l',((14,20,14),(16,22,16),(18,24,18),(22,26,18)),(10,14))
    s=1-umut; bl=blinks([13.5,14.9,16.3,17.6,19.6,21.1,22.6])(t); lid=.30*s*(el<.5)+.12; A.face({'eyeBlinkLeft':max(bl,lid),'eyeBlinkRight':max(bl,lid),'browInnerUp':.75*s+.30*umut,'browOuterUpLeft':.35*umut,'browOuterUpRight':.35*umut,'eyeWideLeft':.25*umut,'eyeWideRight':.25*umut,'mouthFrownLeft':.62*s,'mouthFrownRight':.62*s,'mouthSmileLeft':.62*umut,'mouthSmileRight':.62*umut,'cheekSquintLeft':.3*umut,'cheekSquintRight':.3*umut,'mouthPressLeft':.2*s,'mouthPressRight':.2*s,'jawOpen':.04+.10*max(0,nefes)*.3,'mouthFunnel':0,'browDownLeft':0,'browDownRight':0}); A.look(-2,16*(el<.6)+2)
