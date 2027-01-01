"""Çok yavaş hareketli yerlerde eksik tek kareleri iki komşusundan optik akışla üretir. python tools/ara_kare.py <kareler>"""
import sys,os,cv2,numpy as np; d=sys.argv[1]; n=0
for f in range(1,689):
    a,o,b=(f'{d}/{k:04d}.png' for k in(f-1,f,f+1))
    if os.path.exists(o) or not(os.path.exists(a) and os.path.exists(b)): continue
    A,B=cv2.imread(a),cv2.imread(b); g=[cv2.cvtColor(x,cv2.COLOR_BGR2GRAY) for x in(A,B)]; D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); F,G=D.calc(g[0],g[1],None),D.calc(g[1],g[0],None); h,w=g[0].shape; y,x=np.mgrid[0:h,0:w].astype('f'); W=lambda I,u: cv2.remap(I,x-.5*u[...,0],y-.5*u[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype('f'); P,Q=W(A,F),W(B,G); cv2.imwrite(o,((P+Q)/2).clip(0,255).astype('uint8')); n+=1
print('ara kare',n)
