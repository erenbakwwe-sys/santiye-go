"""Bölüm 1 koreografisi. python scenes/bolum01.py -> /…/bolum01.blend (tüm kareler anahtarlı)"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from common import *; import props
from mathutils import noise as mn
sys.path.insert(0,ROOT+'/cameras')
EP=json.load(open(ROOT+'/scenes/bolum01.json')); CUT=dict(EP['cuts']); END=CUT['SON']; N=int(round(END*FPS)); AT={l['id']:l['at'] for l in EP['lines']}
RZ=math.radians(74); SL=V((-.80,0,0)); PL=V((.80,0,0))
def wob(t,s,k): return mn.noise(V((t*s,k*9.7,.5)))   # küçük canlılık sallantısı
def build(frames=None,env='muayenehane_pisik.blend'):
    bpy.ops.wm.open_mainfile(filepath=ROOT+'/assets/environment/'+env); S=bpy.context.scene; S.render.fps=FPS; bpy.data.objects['gunes'].data.energy=6.2; S.frame_start=0; S.frame_end=N-1
    A=Actor('sevket','sevket',SL,RZ); B=Actor('psikolog','psychologist',PL,-RZ); g=props.glass(); g.parent=A.rig; nb=props.notebook(); nb.parent=B.rig; pn=props.pen(); pn.parent=B.rig
    for m in bpy.data.materials:
        if m.name.split('.')[0].endswith('agiz') and 'cam' not in m.name: q=m.node_tree.nodes['Principled BSDF']; q.inputs['Emission Color'].default_value=(.17,.045,.035,1); q.inputs['Emission Strength'].default_value=.55   # ağız içi simsiyah kalmasın
    LA,LB=lipsync(EP,'sevket',N,1.15),lipsync(EP,'psikolog',N,.82); c=CUT
    # ---------- ŞEVKET eğrileri
    sip=Curve((0,0),(3.50,0),(4.00,1),(4.45,1),(5.1,0),(c['H']+2.72,0),(c['H']+3.12,1),(c['H']+3.70,1),(c['H']+4.4,0)); tilt=Curve((0,4),(3.85,8),(4.12,44),(4.42,46),(4.7,6),(c['H']+3.0,8),(c['H']+3.25,44),(c['H']+3.65,48),(c['H']+4,6))
    lean=Curve((0,-9),(c['F']+.15,-9),(c['F']+.95,-15.5),(c['G'],-15.5),(c['H'],-11)); 
    hy=Curve((0,13),(c['D'],13),(c['D']+.4,8),(c['D']+1.3,12),(c['F']+.2,13),(c['F']+1.1,24),(18.2,22),(19.0,20),(c['G'],25),(c['H'],12),(24.7,11),(24.9,6),(c['I'],6))
    hp=Curve((0,3),(2.72,3),(2.86,5.5),(3.1,2.5),(3.6,2),(4.1,-3),(4.45,-4),(5,3),(c['D']+.1,2),(c['D']+.5,-7),(9.4,-5),(9.62,3),(10,1.5),(c['F']+.3,3),(c['F']+1,8),(18.3,9),(18.6,6),(20.2,11),(c['G'],12),(c['H'],2),(23.05,2),(23.3,5),(24.6,2.5),(25.1,1),(25.6,-3),(26.2,-3))
    hr=Curve((0,0),(c['D']+.1,0),(c['D']+.6,4),(9.5,3),(9.8,0),(c['F']+1,-3),(c['G'],-4),(c['H'],0))
    PE=lambda: B.eye_w; SE=lambda: A.eye_w; WIN=V((.1,1.9,1.42)); UP=V((.9,.7,2.35)); CAMS=V((-.02,-.62,1.18))
    ga=Curve((0,0),(c['D']+.08,0),(c['D']+.16,1),(9.35,1),(9.45,0)); gw=Curve((0,0),(c['F']+.42,0),(c['F']+.56,1),(c['G'],1),(c['G']+.01,0)); gc=Curve((0,0),(24.78,0),(24.86,1))
    gest=Curve((0,0),(15.55,0),(15.95,1),(16.5,.65),(17.0,1),(17.6,.75),(18.1,.3),(18.45,1),(19.0,.8),(19.6,1),(20.3,0),(c['H'],0),(23.05,0),(23.35,.55),(24.2,.45),(24.7,0)); ges2=Curve((0,0),(9.40,0),(9.85,1),(10.3,.8),(10.9,0))
    ba=blinks([1.2,3.35,9.0,10.55,13.2,16.6,17.95,20.45,22.8,24.35,26.15]); sad=Curve((0,0),(17.6,0),(20.4,1),(c['G'],1),(c['H'],.35),(24.8,.0))
    # ---------- PSİKOLOG eğrileri
    write=Curve((0,0),(2.4,0),(2.5,1),(4.72,1),(4.80,0),(10.4,0),(10.5,1),(13.9,1),(14.1,0),(c['G'],0)); lift=Curve((0,1),(2.0,1),(2.35,0),(4.75,0),(4.95,.55),(5.3,.55),(6.3,.55),(9.9,.5),(10.3,0),(13.95,0),(14.4,.6),(c['G'],.75),(c['I'],.95),(c['I']+.9,.9),(c['I']+2.0,.12),(END,.0))
    adj=Curve((0,0),(4.86,0),(5.32,1),(5.62,1),(5.98,0)); drop=Curve((0,0),(c['I']+1.55,0),(c['I']+1.95,1))
    pl=Curve((0,3),(2.2,5),(4.6,6),(5.3,2),(8,4),(10.9,9),(13.6,9),(14.3,4),(c['G'],3),(c['I'],1),(c['I']+2,-3),(END,-3.5))
    py=Curve((0,-13),(2.3,-13),(c['E1'],-6),(12.0,-6),(12.5,-12),(13.3,-9),(14.2,-13)); 
    pp=Curve((0,16),(.10,15),(.42,2),(1.0,4),(1.6,1),(2.1,3),(4.6,17),(4.9,16),(5.15,1),(5.4,3),(5.75,1),(5.95,-3),(6.35,1),(7,4),(7.6,1),(8.3,3),(10.9,24),(11.6,23),(12.0,5),(12.8,3),(13.15,11),(13.55,4),(14.6,3),(c['G'],2),(21.0,2),(21.4,5),(22.2,2),(c['I'],1),(27.9,2),(28.6,4),(END,5))
    pr=Curve((0,0),(.6,-3),(2,-2),(5.2,0),(6.5,4),(8.3,3),(11,0),(12.6,-4),(14.7,-3),(c['G'],5),(22.4,6),(c['I'],2),(28,0))
    gp=Curve((0,1),(.12,1),(.26,0),(2.3,0),(2.35,1),(4.70,1),(4.80,0),(10.4,0),(10.5,1),(11.72,1),(11.84,0),(13.0,0),(13.08,1),(13.5,1),(13.58,0)); gb=Curve((0,0),(28.25,0),(28.5,1))
    bb=blinks([.55,2.05,4.95,6.9,8.1,12.7,14.4,21.1,22.3,27.55,27.95]); shock=Curve((0,0),(4.75,0),(4.9,1),(5.9,.6),(8,.35),(10.9,0),(20.8,.0),(21.5,.5),(22.3,.8),(c['I'],1.0),(27.8,.7),(END,.5)); deep=Curve((0,0),(26.35,0),(27.1,1),(27.9,-.3),(END,-.3))
    A.eye_w=A.world((0,-.12,1.25)); B.eye_w=B.world((0,-.12,1.25)); mouthA=V((0,-.163,A.info['ec'][2]-.0745)); eA=V((0,-.13,A.info['ec'][2])); eB=V((0,-.13,B.info['ec'][2]))
    bpy.context.view_layer.update(); out=[]
    def hm(X,p): return X.pb['head'].matrix@X.rest['head'].inverted()@p
    def gaze(X,pt,t,k):
        L=X.rest['head']@X.pb['head'].matrix.inverted()@(X.M.inverted()@pt); e=V((0,-.13,X.info['ec'][2])); d=L-e; yw=math.degrees(math.atan2(d.x,-d.y)); pt_=math.degrees(math.atan2(-d.z,math.hypot(d.x,d.y))); s=1.1*round(wob(t,1.6,k)*2)/2; X.look(max(-32,min(32,yw+s)),max(-24,min(26,pt_+.4*s))); return pt_
    for f in (frames if frames is not None else range(N)):
        t=f/FPS
        # ===== ŞEVKET gövde
        br=math.sin(t*2*math.pi/3.6); L=float(lean(t))
        A.turn('pelvis',L*.55,0,0,(0,.115,-.418)); A.turn('spine_01',L*.25+1); A.turn('spine_02',L*.2+.7*br+2); A.turn('spine_03',3+.5*br+.8*wob(t,.5,1),wob(t,.35,2)); 
        A.turn('neck_01',(-L*.55+float(hp(t))*.35),float(hr(t))*.4,float(hy(t))*.35); A.turn('head',(-L*.25+float(hp(t))*.65+.6*wob(t,.8,3)),float(hr(t))*.6,float(hy(t))*.65+1.0*wob(t,.6,4))
        for sd,sg in(('l',1),('r',-1)): A.turn('clavicle_'+sd,0,sg*(-1.2*br-2),0); A.foot(sd,(sg*.235,-.50,.074),sg*16); A.T['ayak_kutup_'+sd].location=(sg*.55,-1.6,1.1)
        A.T['el_kutup_r'].location=(-1.0,.45,.25); A.T['el_kutup_l'].location=(1.0,.6,.2)
        # ===== PSİKOLOG gövde
        b2=math.sin(t*2*math.pi/3.9+1)+2.2*float(deep(t)); L2=float(pl(t))
        B.turn('pelvis',L2*.45-3,0,0,(0,.075,-.410)); B.turn('spine_01',L2*.3); B.turn('spine_02',L2*.25+3-.7*b2); B.turn('spine_03',4-.6*b2+.6*wob(t,.5,6)); P_,Y_,R_=float(pp(t)),float(py(t)),float(pr(t))
        B.turn('neck_01',P_*.4-L2*.3-2,R_*.4,Y_*.35); B.turn('head',P_*.6-L2*.3-2+.5*wob(t,.7,7),R_*.6,Y_*.65+.9*wob(t,.6,8))
        for sd,sg in(('l',1),('r',-1)): B.turn('clavicle_'+sd,0,sg*(-1.6*b2-1),0); B.foot(sd,(sg*.115,-.47,.075),sg*6); B.T['ayak_kutup_'+sd].location=(sg*.16,-1.6,1.1)
        B.T['el_kutup_r'].location=(-1.0,.5,.2); B.T['el_kutup_l'].location=(1.0,.5,.2)
        bpy.context.view_layer.update(); A.eye_w=A.M@hm(A,eA); B.eye_w=B.M@hm(B,eB)
        # ===== çay
        s=float(sip(t)); th=math.radians(float(tilt(t))); up=V((0,math.sin(th),math.cos(th))); bk=V((0,math.cos(th),-math.sin(th))); lip=hm(A,mouthA)+V((0,-.004,-.002)); drink=lip-up*.046-bk*.022
        hold=V((-.155,-.335,.905+.004*br))+V((wob(t,.7,11),wob(t,.6,12),wob(t,.8,13)))*.006; q=hold.lerp(drink,s)+V((0,-.05,0))*math.sin(math.pi*s)*.6; g.location=q; Rg=Euler((-th if 0 else -th,0,0)).to_matrix(); g.rotation_quaternion=Rg.to_quaternion()
        d=V((.62,-.76,.10)).lerp(V((.70,-.45,.25)),s); p=V((.76,.62,.0)); d,p=Rg@d,Rg@p; d.normalize(); p=(p-d*p.dot(d)).normalized(); A.hand('r',q-d*.098-p*.036-(Rg@V((0,0,1)))*.027,d,p); A.curl('r',((24,42,30),(27,46,32),(34,52,34),(42,58,36)),(10,22))
        # sol el: kolçakta, konuşurken küçük jestler
        G_=max(float(gest(t)),float(ges2(t))*.8); rest=V((.33,-.190+max(0,-L-9)*.0115,.676)); up_=V((.215+.012*wob(t,1.7,15),-.285,.875+.02*wob(t,2.3,14))); A.hand('l',rest.lerp(up_,G_),V((-.05,-.96,-.22)).lerp(V((-.45,-.85,.22)),G_),V((0,-.2,-1)).lerp(V((-.85,.05,.50)),G_)); cu=1-G_; A.curl('l',(16+14*cu,20+14*cu,24+12*cu,28+10*cu),(8,12)); tap=0
        # ===== defter, kalem, eller
        nb.location=V((.035,-.300,.682)); nb.rotation_euler=(math.radians(-24),0,math.radians(5)); NR=nb.rotation_euler.to_matrix(); nl=nb.location
        w,li,ad,dr=float(write(t)),float(lift(t)),float(adj(t)),float(drop(t)); cy=(t*.62)%1; ret=max(0,(cy-.80)/.20); xx=cy/.80 if ret==0 else 1-ease(ret); tip=nl+NR@V((-.040+.075*xx+.004*math.sin(t*41)*w,-.005-.016*math.floor(t*.62)%3*.0+.005*math.sin(t*33+1)*w*(ret==0),.0105+.012*math.sin(math.pi*ret)*w)); tip=tip.lerp(nl+NR@V((.0,-.01,.0105)),1-w) if w<1 else tip
        tip=tip.lerp(nl+V((-.075,-.015,.150)),li)
        hd=V((.42,-.80,-.42)); hpv=V((.80,.12,-.58)); GR=lambda d,p:(d.normalized()*.112+p.normalized()*.026+d.cross(p).normalized()*.028); AX=lambda d,p:(d.normalized()*-.62+d.cross(p).normalized()*.78).normalized(); ax=AX(hd,hpv)   # kalem baş ile işaret parmağı arasında
        if ad>0: 
            br_=hm(B,V((.0,-.172,B.info['ec'][2]+.004))); d2=V((.42,.38,.82)).normalized(); p2=V((.55,.62,-.56)); tgt=br_-d2*.178+V((0,-.004,.010)); 
        hpos=tip+ax*.040-GR(hd,hpv)
        if ad>0: hpos=hpos.lerp(tgt,ad)+V((-.03,-.07,0))*math.sin(math.pi*ad); hd=hd.lerp(d2,ad); hpv=hpv.lerp(p2,ad)
        if dr>0:   # sahne sonu: el defterin üstüne düz iner (içinden geçmez)
            hd=hd.normalized().lerp(NR@V((.22,-.95,.10)),dr); hpv=hpv.normalized().lerp(NR@V((.03,-.10,-1)),dr); hpos=hpos.lerp(nl+NR@V((-.070,.115,.036)),dr)+NR@V((0,.02,.045))*math.sin(math.pi*dr)
        R=B.hand('r',hpos,hd,hpv); 
        i0=(34,48,34); B.curl('r',((30*(1-ad)+6*ad,42*(1-ad)+10*ad,26*(1-ad)+8*ad),(38+22*ad,50+18*ad,32),(52+14*ad,62+8*ad,40),(60+10*ad,66+4*ad,42)) if dr==0 else tuple(tuple(a+(b-a)*dr for a,b in zip(q,z)) for q,z in zip(((30,42,26),(38,50,32),(52,62,40),(60,66,42)),((0,0,0),(0,0,0),(0,0,0),(1,1,0)))),(16-32*dr,24-(32+8)*dr))
        # kalem eli izler; en sonda defterin üstüne düşer
        ph=hpos+GR(hd,hpv)-ax*.040; pax=ax
        if ad>0: 
            pax=ax.lerp(V((-.80,-.60,.10)),ad).normalized(); ph=hpos+GR(hd,hpv).lerp(hd.normalized()*.098+hpv.normalized()*.030,ad)-pax*(.040-.022*ad)
        if dr>0: e=min(1,dr*1.0); land=nl+NR@V((.050,-.092,.0145)); lax=(NR@V((-.93,.30,.02))).normalized(); ph=ph.lerp(land,e); pax=pax.lerp(lax,e).normalized()
        pn.location=ph; pn.rotation_quaternion=V((0,0,1)).rotation_difference(pax)
        B.hand('l',nl+NR@V((.150,.030,.040)),NR@V((-.50,-.85,-.10)),NR@V((-.10,0,-1))); B.curl('l',((9,14,8),(8,14,8),(10,15,8),(13,17,9)),(4,8))
        # ===== bakışlar
        tA=B.eye_w.lerp(UP,float(ga(t))).lerp(WIN,float(gw(t))).lerp(CAMS,float(gc(t))); pa=gaze(A,tA,t,21); tB=A.eye_w.lerp(B.M@(nl+V((0,0,.01))),float(gp(t))).lerp(A.eye_w+V((0,0,-.03)),float(gb(t))); pb_=gaze(B,tB,t,22)
        # ===== yüzler
        ka={k:v[f] for k,v in LA.items()}; bl=ba(t); sd_=float(sad(t)); talk=min(1,ka['jawOpen']*3); sq=.12
        sp=s*(1 if tilt(t)>20 else 0); bru=float(Curve((0,0),(c['D']+.1,0),(c['D']+.35,1),(9.3,.8),(9.7,.15),(23.0,.0),(23.3,.3),(24.5,.1))(t)); bs=float(Curve((0,.0),(2.7,0),(2.9,.35),(3.4,.1),(9.55,.1),(9.8,.5),(10.6,.2),(15.6,.2),(17.6,.4),(18.5,.2))(t))
        lidd=max(0,min(1,pa/30)); lidu=max(0,min(1,-pa/30))
        A.face({**ka,'eyeBlinkLeft':max(bl,sq+.10*sd_+.35*lidd),'eyeBlinkRight':max(bl,sq+.10*sd_+.35*lidd),'eyeWideLeft':.35*lidu,'eyeWideRight':.35*lidu,'browDownLeft':.30*(1-bru)*(1-sd_),'browDownRight':.30*(1-bru)*(1-sd_),'browInnerUp':.55*bru+.95*sd_,'browOuterUpLeft':.6*bru+.5*bs,'browOuterUpRight':.35*bru+.1*bs,'mouthFrownLeft':.12+.4*sd_,'mouthFrownRight':.12+.4*sd_,'mouthPucker':.55*sp,'mouthFunnel':.1*sp,'cheekSquintLeft':.1,'cheekSquintRight':.1})
        kb={k:v[f] for k,v in LB.items()}; bl=bb(t); sh=float(shock(t)); ld=max(0,min(1,pb_/30)); dz=float(Curve((0,0),(27.9,0),(28.5,1))(t))
        B.face({**kb,'eyeBlinkLeft':max(bl,.42*ld+.05+.12*dz),'eyeBlinkRight':max(bl,.42*ld+.05+.12*dz),'eyeWideLeft':.40*sh*(1-dz),'eyeWideRight':.40*sh*(1-dz),'browInnerUp':.10+.42*sh*(1-.6*dz),'browOuterUpLeft':.45*sh*(1-.7*dz),'browOuterUpRight':.22*sh*(1-.7*dz),'browDownLeft':.12*(1-sh),'browDownRight':.12*(1-sh),'mouthPressLeft':.25*sh,'mouthPressRight':.25*sh,'mouthSmileLeft':.16*(t<4.6),'mouthSmileRight':.16*(t<4.6),'jawOpen':kb['jawOpen']+.10*dz})
        A.key(f); B.key(f)
        for o in(g,pn): o.keyframe_insert('location',frame=f); o.keyframe_insert('rotation_quaternion',frame=f)
    return S,A,B
if __name__=='__main__':
    import time; t0=time.time(); S,A,B=build(); from shots import setup; setup(S,CUT,FPS); out=sys.argv[1]; bpy.ops.wm.save_as_mainfile(filepath=out,compress=True); print('KAYDEDİLDİ',N,'kare',round(time.time()-t0),'sn')
