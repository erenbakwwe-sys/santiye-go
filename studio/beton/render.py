"""python render.py çıktı_klasörü genişlik örnek ilk_kare son_kare [adım]  – var olan kareyi atlar, yarıda kalırsa devam eder"""
import sys,os,time; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__))+'/scenes']
import zaman as Z; from ortak import *
out,w,spp,a,b=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]); st=int(sys.argv[6]) if len(sys.argv)>6 else 1; os.makedirs(out,exist_ok=True)
ARA={f for a_,b_ in((286,364),(382,436),(624,688)) for f in range(a_+1,b_,2)} if os.environ.get('ARA') else set()   # ağır çekim yerler: ara kareler tools/ara_kare.py ile
fr=[f for f in (eval(os.environ['KARE_LISTE']) if os.environ.get('KARE_LISTE') else range(a,b,st)) if f not in ARA and Z.cz(f)<Z.S6 and not os.path.exists(f'{out}/{f:04d}.png')]; no=lambda t: 1 if t<Z.S2 else 2 if t<Z.S4 else 4
def cek(f): p=f'{out}/{f:04d}.png'; S.render.filepath=p+'.tmp.png'; bpy.context.view_layer.update(); bpy.ops.render.render(write_still=True); os.replace(p+'.tmp.png',p); print('KARE',f,round(time.time()-T0,1),flush=True)
T0=time.time()
for bolum in(1,2,4):
    L=[f for f in fr if no(Z.cz(f))==bolum]
    if not L: continue
    S=sahne()
    import ortak; ortak._m.clear(); A=usta(); C=kamera()
    if bolum==1:
        import kalip; isk=kalip.isiklar(); kalip.kalip_kur(); kalip.mikser_kur(); render_ayar(S,w,spp)
        for f in L: t=Z.cz(f); kalip.poz1(A,t); kalip.sivi_ag(min(119,int(round(t*30))),'sim1'); kalip.kam1(C,t); cek(f)
    if bolum==2:
        import kalip; kalip.isiklar(); kalip.kalip_kur(False); MK=kalip.mikser_kur(); render_ayar(S,w,spp); o=kalip.kesit_kur(); g=bpy.data.objects['ana']
        for f in L:
            t=Z.cz(f); kalip.mikser_git(MK,t); kalip.kesit(o,t,float(kalip.CAB(t))); u=float(Curve((4.9,0),(7.4,1),(20,1))(t)); an=math.radians(-132)+2*math.pi*2*u; yk=4.6; g.location=(4.8*math.cos(an),4.8*math.sin(an),yk); g.rotation_euler=(V((0,0,.8))-g.location).to_track_quat('-Z','Y').to_euler()   # hızlı ışık dönüşü = zaman atlaması
            if t<Z.S3: kalip.poz2(A,t); kalip.kam2(C,t)
            else: kalip.poz3(A,t); bpy.context.view_layer.update(); kalip.kam3(C,A,t); kalip.bak_noktaya(A,C.location if t<12.7 else V((.015,-.66,1.665)))
            for q in MK.children_recursive: q.hide_render=t>4.9
            cek(f)
    if bolum==4:
        import park; import park_kamera as pk; T,e,g=park.kur(); render_ayar(S,w,spp); pk.hazirla(T,e)
        for f in L: pk.kare(A,T,e,g,C,Z.cz(f)); cek(f)
print('BİTTİ',len(fr),round(time.time()-T0))
