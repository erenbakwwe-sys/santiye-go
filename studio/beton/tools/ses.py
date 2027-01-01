"""Ses tasarımı: bütün efektler ve müzik burada üretilir (özgün, telifsiz). -> W/miks.wav"""
import sys,os,subprocess,numpy as np,soundfile as sf; from scipy import signal as sg
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,R+'/scenes'); import zaman as Z; SR=48000; W='/home/user/studio/beton' if os.path.isdir('/home/user/studio') else R+'/.uretim'; NN=int(Z.SON*SR); r=np.random.default_rng(3); T=np.arange(NN)/SR
def f_(x,a,b=None,o=2): return sg.sosfilt(sg.butter(o,[a,b] if a and b else (b or a),'band' if a and b else 'low' if b else 'high',fs=SR,output='sos'),x,axis=0)
def zr(k): t,v=zip(*k); return np.interp(T,t,v)
def ekle(M,x,t,g=1,pan=0):
    i=int(t*SR); x=x if x.ndim==2 else np.stack([x*np.sqrt((1-pan)/2),x*np.sqrt((1+pan)/2)],1); m=min(len(x),NN-i); M[i:i+m]+=x[:m]*g
def ir(d,k,s): q=np.random.default_rng(s).standard_normal((int(d*SR),2))*np.exp(-np.arange(int(d*SR))/SR/(d/5))[:,None]; q=f_(q,None,k); return q/np.sqrt((q**2).sum(0))
def yanki(x,I,w): return x+w*np.stack([sg.fftconvolve(x[:,k],I[:,k])[:len(x)] for k in(0,1)],1)
hall=ir(3.0,3000,1); oda=ir(.5,4500,2); bos=lambda: np.zeros((NN,2))
# anlatıcı
x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',R+'/assets/ses/anlatici.mp3','-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout,'f4').astype(float); x=f_(x,75); x=x+.28*f_(x,100,240)+.25*f_(x,3000,7000); a=f_(np.abs(x),None,12,1)+1e-4; x*=np.minimum(1,.10/a)**.45; x*=.12/np.sqrt((x[a>.012]**2).mean()); V=bos(); ekle(V,x[int(-Z.KAY*SR):],0); V=yanki(V,oda,.05)
# beton: gürültü + kalın lop lop sesler
E=bos(); g=zr([(0,.8),(.15,1),(3.3,1),(4.0,.75),(4.7,0),(Z.SON,0)]); w=r.standard_normal((NN,2)); mod=1+.5*f_(r.standard_normal(NN),None,7)*40; E+=(f_(w,90,420)*1.5+f_(w,500,2200)*.45+f_(w,2500,6000)*.07)*(g*np.clip(mod,.3,1.9))[:,None]*.16
for t in np.arange(0,4.5,.055): # loplama
    t=t+r.uniform(0,.05); d=r.uniform(.05,.14); n=int(d*SR); q=np.arange(n)/SR; f0=r.uniform(90,260); ekle(E,np.sin(2*np.pi*np.cumsum(f0*(1+1.3*q/d))/SR)*np.hanning(n),t,r.uniform(.02,.085)*np.interp(t,[0,3.6,4.5],[1,1,.2]),r.uniform(-.5,.5))
def vurus(f0=52,d=1.3): n=int(d*SR); q=np.arange(n)/SR; return np.sin(2*np.pi*np.cumsum(f0*(1+1.6*np.exp(-q/.045)))/SR)*np.exp(-q/(d/3.6))+.10*f_(r.standard_normal(n),None,900)*np.exp(-q/.03)
def whoosh(d=.45,a=300,b=5200,tepe=.62): 
    n=int(d*SR); q=np.arange(n)/n; z=r.standard_normal((n,2)); o=np.zeros((n,2)); k=12; c=np.geomspace(a,b,k)
    for i in range(k): m=np.exp(-((np.minimum(q/tepe,(1-q)/(1-tepe))-i/(k-1))/.16)**2); o+=f_(z,c[i]*.75,c[i]*1.33)*m[:,None]
    return o*np.minimum(1,np.minimum(q/.12,(1-q)/.15))[:,None]
ekle(E,vurus(),0.02,.50); ekle(E,whoosh(.75),.62,.42); ekle(E,vurus(46,1.0),1.50,.34); ekle(E,whoosh(.5),3.62,.42); ekle(E,vurus(48,1),3.92,.30)
# sertleşme: alçalan pes uğultu + çıtırtılar
q=zr([(0,0),(4.9,0),(7.3,1),(8.9,.8),(9.2,0),(Z.SON,0)]); fr=zr([(0,70),(5,70),(7.4,38),(Z.SON,38)]); E+=(np.tanh(1.8*np.sin(2*np.pi*np.cumsum(fr)/SR))*.13*q)[:,None]+f_(r.standard_normal((NN,2)),40,130)*.5*(q*.35)[:,None]
for i in range(46): t=4.9+3.2*r.beta(3,2); n=int(r.uniform(.008,.03)*SR); ekle(E,f_(r.standard_normal(n),800,5200)*np.exp(-np.arange(n)/n*5),t,r.uniform(.08,.34),r.uniform(-.7,.7))
for t in(6.1,6.75,7.4): n=int(.16*SR); ekle(E,f_(r.standard_normal(n),250,1600)*np.hanning(n),t,.20)   # kumaş / zorlanma
ekle(E,whoosh(.55),8.72,.42); ekle(E,vurus(44,1.4),10.24,.36); ekle(E,whoosh(.40,250,7000,.85),12.84,.80)
# kalp atışı (yüze yaklaşırken)
for t in(9.6,10.55,11.5): ekle(E,vurus(50,.28),t,.30); ekle(E,vurus(46,.28),t+.24,.20)
# açık hava: rüzgâr, uzak kuş, sandalye gıcırtısı, telefonun masaya konması
rz=zr([(0,0),(13.05,0),(13.25,1),(18.5,1),(20,.35),(23.6,.25),(23.9,0),(Z.SON,0)]); gu=np.clip(1+f_(r.standard_normal(NN),None,.7)*150,.25,2.2); E+=(f_(r.standard_normal((NN,2)),180,750)*.9+f_(r.standard_normal((NN,2)),900,2600)*.16)*(rz*gu)[:,None]*.075
for t,p in((14.3,-.6),(14.52,-.6),(17.2,.6),(17.38,.6),(17.55,.6)): n=int(.11*SR); u=np.arange(n)/SR; ekle(E,np.sin(2*np.pi*np.cumsum(3900-900*np.sin(u*60))/SR)*np.hanning(n),t,.014,p)
ekle(E,vurus(170,.10),15.95,.22,-.3); n=int(.03*SR); ekle(E,f_(r.standard_normal(n),1200,5000)*np.exp(-np.arange(n)/n*6),15.95,.30,-.3); n=int(1.0*SR); ekle(E,f_(r.standard_normal(n),350,2200)*np.hanning(n)**1.5,16.35,.075)   # telefon + iç çekme
ekle(E,whoosh(1.0,200,3000,.5),16.75,.22); ekle(E,whoosh(.5),18.66,.46); ekle(E,whoosh(.45),23.53,.45); ekle(E,vurus(55,1.9),23.82,.52)
# müzik
M=bos(); hz=lambda m: 440*2**((m-69)/12)
def ped(ns,t,d,g,det=.004,fc=900,a=.4,rl=.5):
    n=int(d*SR); q=np.arange(n)/SR; o=np.zeros((n,2))
    for m in ns:
        for k,c in((1-det,0),(1,0),(1,1),(1+det,1)): ph=2*np.pi*hz(m)*k*q+r.uniform(0,6); o[:,c]+=sum(np.sin(ph*h)/h**1.25 for h in range(1,9))
    o=f_(o,None,fc)*np.minimum(1,np.minimum(q/a,np.maximum(0,(d-q))/rl))[:,None]; ekle(M,o/len(ns),t,g)
def tus(m,t,g,d=1.5,pan=0): n=int(d*SR); q=np.arange(n)/SR; ekle(M,sum(np.sin(2*np.pi*hz(m)*h*q)*np.exp(-q*(2+1.5*h))/h**1.5 for h in range(1,7)),t,g,pan)
ped([26,33,38],0,12.40,.10,fc=420,a=.05,rl=.02); ped([62,63],4.2,8.2,.020,fc=1700,a=3.5,rl=.02); ped([50,53,57],8.9,3.5,.045,fc=1100,a=1.6,rl=.02)
t=.0; i=0
while t<12.35: tus((50,57,53,57,51,57,53,48)[i%8]+(0 if t<9 else 12),t,.030*np.interp(t,[0,1,9,12.3],[.6,1,1.2,1.7]),.6,(-.35,.35)[i%2]); t+=.30 if t<9 else .225; i+=1
for s in((12.38,12.72),): pass
# ters köşe: boş, hüzünlü-alaycı piyano
for t,ns in((13.35,(45,60)),(14.15,(64,)),(14.55,(63,)),(15.0,(41,57)),(15.8,(60,)),(16.2,(59,)),(16.6,(38,53)),(17.4,(57,)),(17.8,(56,))): [tus(n_,t,.075 if n_>50 else .06,2.2,.1) for n_ in ns]
# çözüm: ritim + majör yükseliş (120 bpm)
t0=18.95; b=.5
def kick(): n=int(.24*SR); q=np.arange(n)/SR; return np.sin(2*np.pi*np.cumsum(48+110*np.exp(-q/.03))/SR)*np.exp(-q/.09)
def alkis(): n=int(.16*SR); return f_(r.standard_normal(n),900,5200)*np.exp(-np.arange(n)/SR/.045)
def hat(): n=int(.05*SR); return f_(r.standard_normal(n),7000)*np.exp(-np.arange(n)/SR/.014)
ak=[(50,57,62,66),(47,54,59,62),(43,50,59,62),(45,52,61,64)]; i=0; t=t0
while t<23.74:
    c=ak[int((t-t0)/1.21)%4]; u=(t-t0)/4.9; ekle(M,kick(),t,.26); ekle(M,hat(),t+b/2,.05+.03*u); ekle(M,hat(),t+b*.75,.03)
    if i%2: ekle(M,alkis(),t,.10)
    for j in range(4): tus(c[j%4]+12,t+j*b/4,.050+.02*u,.6,(-.4,.4)[j%2])
    i+=1; t+=b
for j in range(4): ped(ak[j],t0+j*1.21,1.26,.050+.012*j,fc=1400+450*j,a=.06,rl=.1)
ped([38,50,57,62,66,69],23.80,2.05,.12,fc=3200,a=.02,rl=1.2); [tus(n_,23.82+k*.07,.10,2.0,(k-2)*.2) for k,n_ in enumerate((62,66,69,74,78))]; ekle(M,alkis(),23.82,.16)
M=yanki(M,hall,.22); s0,s1=int(12.40*SR),int(12.84*SR)   # ters köşeden önce mutlak sessizlik
kes=np.ones(NN); kes[s0:int(13.1*SR)]=0; kes[int(12.37*SR):s0]=np.linspace(1,0,s0-int(12.37*SR)); M*=kes[:,None]; ek=np.ones(NN); ek[int(12.38*SR):s1]=.0; E=yanki(E,oda,.08)*ek[:,None]; 
duck=np.clip(f_(np.abs(V).max(1),None,5,1)/.05,0,1)[:,None]; X=V+E*(1-.48*duck)*.80+M*(1-.42*duck)*.95; X[:int(.01*SR)]*=np.linspace(0,1,int(.01*SR))[:,None]; X[-int(.25*SR):]*=np.linspace(1,0,int(.25*SR))[:,None]
k=10**(-14.3/20)/max(1e-9,np.sqrt((f_(X,120)**2).mean())*1.55); X*=k; p=np.abs(X).max(1); e=np.maximum.accumulate(p[::-1])[::-1]*0+sg.sosfiltfilt(sg.butter(1,30,'low',fs=SR,output='sos'),np.array([0.]*0) if 0 else p); gn=np.minimum(1,.86/np.maximum(np.maximum(e*1.25,p),1e-6)); gn=np.minimum(gn,sg.filtfilt(np.ones(240)/240,1,gn)); X=np.clip(X*gn[:,None],-.89,.89); sf.write(W+'/miks0.wav',X,SR); subprocess.run(['ffmpeg','-y','-v','error','-i',W+'/miks0.wav','-af',f'atempo={Z.HIZ}',W+'/miks.wav'],check=True); rms=lambda a_,a,b: 20*np.log10(np.sqrt((a_[int(a*SR):int(b*SR)]**2).mean())+1e-9)
for n_,a,b in(('beton',.3,2.2),('sertleşme',5,8.6),('sessizlik',12.5,12.7),('park',13.3,18.8),('çözüm',19,23.2)): print(n_,'ses',round(rms(V*k,a,b),1),'efekt',round(rms(E*k*.8*(1-.48*duck),a,b),1),'müzik',round(rms(M*k*(1-.42*duck)*.95,a,b),1))
