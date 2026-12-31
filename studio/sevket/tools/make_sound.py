"""Bütün efektler ve müzik burada sıfırdan üretilir (telifsiz, özgün). python tools/make_sound.py scenes/bolum01.json -> assets/audio/mix/bolum01.wav + ayrı kanallar"""
import sys,os,json,numpy as np,soundfile as sf; from scipy import signal as sg
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SR=48000; ep=json.load(open(sys.argv[1])); C=dict(ep['cuts']); END=C['SON']; N=int(END*SR); r=np.random.default_rng(7); AU=R+'/assets/audio'; os.makedirs(AU+'/mix',exist_ok=True); os.makedirs(AU+'/sfx',exist_ok=True); at={l['id']:l['at'] for l in ep['lines']}
def bp(x,a,b,o=2): return sg.sosfilt(sg.butter(o,[a,b],'band',fs=SR,output='sos'),x,axis=0)
def lp(x,a,o=2): return sg.sosfilt(sg.butter(o,a,'low',fs=SR,output='sos'),x,axis=0)
def wn(d): return r.standard_normal(int(d*SR))
def env(n,a,d): t=np.arange(n)/SR; return np.minimum(t/a,1)*np.exp(-np.maximum(t-a,0)/d)
class Track:
    def __init__(s): s.x=np.zeros((N+SR*4,2))
    def add(s,x,t,g=1,pan=0):
        i=int(t*SR); 
        if x.ndim==1: x=np.stack([x*np.sqrt((1-pan)/2),x*np.sqrt((1+pan)/2)],1)*1.0
        i0=max(0,-i); x=x[i0:]; i=max(i,0); m=min(len(x),len(s.x)-i); s.x[i:i+m]+=x[:m]*g
def ir(d,dark,seed): q=np.random.default_rng(seed).standard_normal((int(d*SR),2)); q*=np.exp(-np.arange(len(q))/SR/(d/5))[:,None]; q=lp(q,dark); return q/np.sqrt((q**2).sum(0))
def rev(x,I,w): return x+w*np.stack([sg.fftconvolve(x[:,k],I[:,k])[:len(x)] for k in(0,1)],1)
room=ir(.35,3500,1); hall=ir(2.8,3200,2)
# --- konuşma (voice_override/<id>.wav varsa onu kullanır)
V=Track()
for l in ep['lines']:
    p=f"{AU}/voice_override/{l['id']}.wav"; p=p if os.path.exists(p) else f"{AU}/voice/{l['id']}.wav"; x,f=sf.read(p); x=x if x.ndim==1 else x.mean(1); x=sg.resample_poly(x,SR//np.gcd(SR,f),f//np.gcd(SR,f)); S_=l['who']=='sevket'
    x=sg.sosfilt(sg.butter(2,75,'high',fs=SR,output='sos'),x); x=x+(.30 if S_ else .12)*bp(x,110,300)+.22*bp(x,2500,5500); a=np.abs(x); e=sg.sosfilt(sg.butter(1,14,'low',fs=SR,output='sos'),a)+1e-4; x=x*np.minimum(1,(.10/e))**.45; act=e>.01; x*=.105/np.sqrt((x[act]**2).mean()); f_=int(.006*SR); x[:f_]*=np.linspace(0,1,f_); x[-f_:]*=np.linspace(1,0,f_)
    V.add(x,l['at'],1.0 if l['id']!='s6' else .85,-.10 if S_ else .10)
v=rev(V.x,room,.13)
# --- efekt üreticileri
def tick(k): n=int(.05*SR); t=np.arange(n)/SR; return (np.sin(2*np.pi*(2300 if k else 1850)*t)*np.exp(-t/.006)+.6*np.sin(2*np.pi*4100*t)*np.exp(-t/.003)+.25*r.standard_normal(n)*np.exp(-t/.002))
def pen(d):
    n=int(d*SR); s=np.zeros(n); t=.02
    while t<d-.12: m=int(r.uniform(.05,.13)*SR); w=np.hanning(m)*bp(r.standard_normal(m),2200,7500)*r.uniform(.5,1); i=int(t*SR); s[i:i+m]+=w[:n-i]; t+=m/SR+r.uniform(.01,.07)
    return s
def leather(d,f0=95):
    n=int(d*SR); t=np.arange(n)/SR; rate=np.interp(t,[0,d*.4,d],[18,46,14]); ph=np.cumsum(rate)/SR; im=np.diff(np.floor(ph),prepend=0)*r.uniform(.4,1,n); x=sum(sg.fftconvolve(im,np.exp(-np.arange(900)/SR/.004)*np.sin(2*np.pi*f*np.arange(900)/SR))[:n]*g for f,g in((f0*4,1),(f0*7.3,.6),(f0*13,.3))); return (x+.4*bp(r.standard_normal(n),300,1400)*.25)*np.hanning(n)
def sip(): 
    n=int(.42*SR); t=np.arange(n)/SR; f=np.interp(t,[0,.3,.42],[900,2100,2600]); x=r.standard_normal(n); out=np.zeros(n); z=0; y1=y2=0
    w=2*np.pi*f/SR; q=.965
    for i in range(n): y=x[i]+2*q*np.cos(w[i])*y1-q*q*y2; y2=y1; y1=y; out[i]=y
    am=.55+.45*np.sin(2*np.pi*31*t+3*np.sin(2*np.pi*7*t)); return out/np.abs(out).max()*am*np.hanning(n)**.6
def gulp(): n=int(.16*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*np.cumsum(np.interp(t,[0,.06,.16],[210,120,260]))/SR)*np.hanning(n)
def ting(f=3150,d=.35): n=int(d*SR); t=np.arange(n)/SR; return sum(g*np.sin(2*np.pi*f*k*t)*np.exp(-t/(d/6/k**.5)) for k,g in((1,1),(1.58,.6),(2.41,.45),(3.3,.25)))
def cloth(d): n=int(d*SR); return bp(r.standard_normal(n),500,3500)*np.hanning(n)
def thud(): n=int(.12*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*140*t)*np.exp(-t/.02)+.5*bp(r.standard_normal(n),700,3000)*np.exp(-t/.008)
F=Track(); B=Track()
bg=lp(r.standard_normal((N+SR*4,2)),260)*.8+.10*bp(r.standard_normal((N+SR*4,2)),300,2200); B.x+=bg/np.abs(bg).max()*.020
tt=np.arange(N+SR*4)/SR; city=bp(r.standard_normal(N+SR*4),70,650)*(.55+.45*np.sin(2*np.pi*.11*tt+1)*np.sin(2*np.pi*.047*tt)); B.add(city/np.abs(city).max(),0,.030,.25)
for t0,f0 in((7.7,415),(19.3,370)): d=.45; t=np.arange(int(d*SR))/SR; h=lp((sg.sawtooth(2*np.pi*f0*t)+sg.sawtooth(2*np.pi*f0*1.26*t))*np.hanning(len(t))**.3,900); B.add(h,t0,.006,.4)   # uzaktan korna
for k in range(int(END)+1): F.add(tick(k%2),k+.12,.020,.3)
F.add(cloth(.35),.02,.05,.1); F.add(thud(),.16,.05,.1)                       # defter açılır
for a,b in((2.42,4.72),(10.45,13.95)): F.add(pen(b-a),a,.055,.15)            # yazma
F.add(cloth(.3),5.0,.035,.1); F.add(ting(2600,.10),5.36,.010,.1)              # gözlük
H=C['H']
for a,g in((4.02,1),(H+3.17,1.0)): F.add(cloth(.35),a-.5,.03,-.1); F.add(sip(),a,.075*g,-.1); F.add(gulp(),a+.52,.09*g,-.1); F.add(ting(3300,.2),a+.95,.012,-.1)
F.add(leather(.95),C['F']+.12,.085,-.15); F.add(cloth(.6),C['F']+.2,.04,-.1); F.add(leather(.5,120),C['D']+.12,.03,-.15); F.add(leather(.6,110),C['I']+.35,.035,.15)
F.add(thud(),C['I']+1.93,.10,.1); F.add(ting(1900,.08),C['I']+1.95,.03,.1); F.add(pen(.16),C['I']+1.98,.03,.1)      # kalem deftere düşer
fx=rev(F.x,room,.22)
# --- özgün piyano: la minör, ağır ve eski Türk dizisi hüznünde
def note(m,d,vel):
    f=440*2**((m-69)/12); n=int((d+1.6)*SR); t=np.arange(n)/SR; y=np.zeros(n); inh=.00035
    for k in range(1,15):
        fk=f*k*np.sqrt(1+inh*k*k)
        if fk>9000: break
        a=np.exp(-.42*(k-1)*(1.35-.6*vel))/(1+.05*k); dec=(2.6*(220/f)**.45)/(1+.33*(k-1))
        for det in(-.35,.35): y+=a*.5*np.sin(2*np.pi*(fk+det*.6)*t+k*det)*(.75*np.exp(-t/dec)+.25*np.exp(-t/(dec*2.4)))
    h=bp(r.standard_normal(n),250,1800)*np.exp(-t/.012)*.10; y=(y+h)*np.minimum(t/.004,1); rl=int(d*SR); y[rl:]*=np.exp(-(np.arange(n-rl))/SR/.28); return y*vel
M=Track(); P=lambda m,t,d,v_: M.add(note(m,d,v_),t,.105,(m-64)/60)
def strs(ms,t,d,g):
    n=int(d*SR); q=np.arange(n)/SR; y=np.zeros((n,2))
    for m in ms:
        f=440*2**((m-69)/12)
        for j,dt in enumerate((-5,0,6)): vb=1+.0022*np.sin(2*np.pi*5.1*q+j); w=sg.sawtooth(2*np.pi*np.cumsum(f*2**(dt/1200)*vb)/SR); y[:,j%2]+=w; y[:,1-j%2]+=.5*w
    M.add(lp(y,1300)*np.minimum(1,q/1.0)[:,None]*np.minimum(1,(d-q)/.12)[:,None],t,g)
T=C['F']+.75; q_=.62
for i,(bass,chord,mel) in enumerate(((45,(57,60,64),((0,76),(2,74),(3,72))),(41,(57,60,65),((0,72),(2,71),(3,69))),(38,(57,62,65),((0,74),(2,72),(3,69))))):
    b0=T+i*4*q_*.82; s_=q_*.82
    if b0>C['G']-.2: break
    P(bass,b0,4*s_,.50); P(bass+12,b0+.01,3*s_,.26)
    for j,c in enumerate((chord[0],chord[1],chord[2],chord[1])): P(c,b0+j*s_+.012*(j%2),1.3*s_,.24)
    for j,m in mel:
        if b0+j*s_<C['G']-.15: P(m,b0+j*s_+.015,1.7*s_,.46)
strs((57,64),T+2.0,C['G']-T-2.0,.0045); cutm=int(C['G']*SR); k=int(.05*SR); wet=rev(M.x,hall,.30); wet[cutm-k:cutm]*=np.linspace(1,0,k)[:,None]; wet[cutm:]=0      # "Ne zaman söyledi bunu?" -> müzik kesilir
M=Track(); T=24.78
for m,v_ in((33,.9),(45,.8),(57,.55),(60,.5),(64,.55),(69,.6),(76,.62)): P(m,T+.004*(m%5),3.4,v_)                    # yakınlaşmayla dramatik vuruş
for j,(m,v_) in enumerate(((74,.46),(72,.44),(71,.42),(69,.5))): P(m,T+1.3+j*.52,1.2,v_)
for m,v_ in((29,.7),(41,.6),(57,.4),(60,.4),(65,.42)): P(m,T+2.55,2.4,v_)
for j,(m,v_) in enumerate(((72,.40),(76,.44))): P(m,T+3.4+j*.5,1.0,v_)
strs((45,57,60,64),T+.1,2.5,.0075); strs((41,53,57,60),T+2.55,END-T-2.5,.0075); w2=rev(M.x,hall,.32)
# konuşma sırasında müzik kısılır
duck=np.convolve(np.abs(v).mean(1),np.ones(4800)/4800,'same'); duck=1-.42*np.clip(duck/.03,0,1); duck=np.convolve(duck,np.ones(9600)/9600,'same')
mus=(wet*1.35+w2)*duck[:,None]*1.15; tr={'ses':v,'efekt':fx,'ortam':B.x,'muzik':mus}; mix=sum(tr.values())[:N]; k=int(.004*SR); mix[-k:]*=np.linspace(1,0,k)[:,None]; mix=np.tanh(mix*1.75)/1.0; mix*=.89/np.abs(mix).max()
nm=os.path.basename(sys.argv[1])[:-5]; sf.write(f'{AU}/mix/{nm}.wav',mix,SR,'PCM_16')
for n,x in tr.items(): sf.write(f'{AU}/mix/{nm}_{n}.wav',np.clip(x[:N],-1,1),SR,'PCM_16')
for n,x in(('saat',tick(0)),('kalem',pen(1.2)),('deri',leather(.9)),('yudum',sip()),('cam',ting())): sf.write(f'{AU}/sfx/{n}.wav',x/np.abs(x).max()*.5,SR,'PCM_16')
rms=lambda x,a,b:round(20*np.log10(np.sqrt((x[int(a*SR):int(b*SR)]**2).mean())+1e-9),1)
print('SES hazır',END,'sn'); [print(f'{n:6} konuşma {rms(x,16,17.5)} dB | final {rms(x,24.8,26.8)} dB | sessiz {rms(x,2.45,2.7)} dB') for n,x in tr.items()]
