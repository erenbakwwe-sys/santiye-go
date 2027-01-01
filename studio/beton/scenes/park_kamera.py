"""Sahne 4-5: oyunculuk, kamera, güneş ve telefon ekranı (zaman = çizelge saniyesi)"""
from ortak import *; import park,os; wob=park.wob
E1=17.0   # masaya bırakma bitti
EL=Curve((0,0),(15.25,0),(16.0,1),(16.75,2),(18.9,2),(18.95,0),(30,0)); NEF=Curve((0,0),(16.2,0),(16.95,2.6),(17.25,2.4),(18.3,-1.2),(18.9,0),(30,0)); BAS=Curve((0,25),(15.2,25),(16,30),(16.9,14),(18.2,26),(18.9,26),(18.95,23),(20.9,20),(21.6,16),(30,15)); UMUT=Curve((0,0),(18.9,.15),(19.6,.45),(21.6,1),(30,1))
KAYDIR=Curve((18.9,13),(19.75,14),(20.35,60),(30,60))   # ilk ilan -> hızlı kaydırma -> ekskavatör ilanı
def hazirla(T,e):
    park.kilit_ekrani(W+'/kilit.png'); hazirla.kilit=park.doku_mat('kilit',W+'/kilit.png',.9); hazirla.site=park.doku_mat('site',W+'/ekran/006.png',1.15); e.data.materials.clear(); e.data.materials.append(hazirla.kilit)
    hazirla.im=[n.image for n in hazirla.site.node_tree.nodes if n.type=='TEX_IMAGE'][0]; hazirla.son=-1
def kare(A,T,e,g,C,t,f=None):
    s5=t>=18.9; e.data.materials[0]=hazirla.site if s5 else hazirla.kilit
    if s5:
        k=int(round(float(KAYDIR(t))))
        if k!=hazirla.son: hazirla.im.filepath=f'{W}/ekran/{k:03d}.png'; hazirla.im.reload(); hazirla.son=k
    park.poz_otur(A,T,t,float(EL(t)),float(BAS(t)),float(UMUT(t)) if s5 else 0,float(NEF(t))); bpy.context.view_layer.update(); w=lambda s,k: wob(t,s,k)*.006
    b=bpy.data.materials; 
    for m in b:
        if m.use_nodes and 'bulut' in m.node_tree.nodes: m.node_tree.nodes['bulut'].inputs[1].default_value[0]=.02*t+.10*max(0,t-16.9)
    wn=bpy.context.scene.world.node_tree.nodes.get('bulut')
    if wn: wn.inputs[1].default_value[0]=.02*t+.10*max(0,min(1.9,t-16.9))
    C.data.shift_y=0.
    if not s5:
        u=ease(min(1,max(0,(t-16.55)/1.9))); q=ease(min(1,max(0,(t-16.9)/1.9)))     # geri çekiliş + güneşin kayması
        park.gunes(g,-62-76*q,34-14*q); z=min(1,max(0,(t-13.1)/3.4)); p=V((.66,-1.50,.98)).lerp(V((.44,-1.34,1.02)),z); h=V((-.05,-.10,1.08)).lerp(V((.0,-.10,1.10)),z); y=ease(min(1,max(0,(t-14.9)/.95))); p=p.lerp(V((.62,-1.95,1.24)),y); h=h.lerp(V((-.25,-.15,.92)),y); p=p.lerp(V((-.75,-4.7,1.05)),u); h=h.lerp(V((.02,2,1.72)),u); bak(C,p+V((w(.6,21),w(.5,22),w(.7,23))),h,f,35-10*u)
    else:
        park.gunes(g,-62,36); n=T.matrix_world.to_3x3()@V((0,0,1)); c=T.matrix_world.translation.copy(); a=ease(min(1,max(0,(t-18.9)/.55))); cikis=ease(min(1,max(0,(t-21.05)/.75)))
        p0=V((.44,-1.25,1.06)); p1=c+n*.165; q0=V((0,-.15,1.10)); p=p0.lerp(p1,a); h=q0.lerp(c,a); yk=.05*max(0,t-21.8)
        p=p.lerp(V((.50,-1.30,1.00+yk)),cikis)+(V((.10,-.22,-.02))*math.sin(math.pi*a) if a<1 else V((0,0,0)))+V((.10,-.20,.02))*math.sin(math.pi*cikis); h=h.lerp(V((-.075,-.12,1.12)),cikis); bak(C,p+V((w(.6,21),w(.5,22),w(.7,23)))*.6,h,f,35-11.5*a*(1-cikis)+1*cikis); C.data.shift_y=.095*a*(1-cikis)   # telefon aşağıda, altyazı üstte
