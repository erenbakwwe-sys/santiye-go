"""Seslendirme üretir: piper (Türkçe) -> çok sayıda kayıt -> konuşma tanıma ile en anlaşılır olanı seç
-> WORLD ile ton/yaş karakteri -> assets/audio/voice/<id>.wav + <id>.json (ses-ses zaman bilgisi).
Gerçek oyuncu / ElevenLabs kaydı kullanmak için: assets/audio/voice_override/<id>.wav koyun (README)."""
import json,sys,os,re,warnings,difflib,numpy as np,soundfile as sf; warnings.filterwarnings('ignore')
import pyworld as pw, sherpa_onnx
from piper_tts import PiperVoice, SynthesisConfig
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); DL=os.environ.get('STUDIO_DL','/home/user/studio')
ep=json.load(open(sys.argv[1])); only=set(sys.argv[2:]); OUT=f'{ROOT}/assets/audio/voice'; os.makedirs(OUT,exist_ok=True)
d=f'{DL}/dl/sherpa-onnx-whisper-small/small'
asr=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=d+'-encoder.int8.onnx',decoder=d+'-decoder.int8.onnx',tokens=d+'-tokens.txt',language='tr',num_threads=2)
def hear(a,sr):
    z=np.zeros(sr//2,'float32'); s=asr.create_stream(); s.accept_waveform(sr,np.concatenate([z,a.astype('float32'),z])); asr.decode_stream(s); return s.result.text
nrm=lambda s:re.sub(r'[^a-zçğıöşü0-9]','',s.replace('İ','i').replace('I','ı').lower().replace('â','a').replace('ikibinyirmiüçte','2023te'))
def score(t,h):
    t=nrm(t).replace('ikibinyirmiüçte','2023te'); return difflib.SequenceMatcher(None,t,nrm(h)).ratio()
V={}; VOW=set('aeɛæɪiɯoɔuʊyøœ')
def shape(a,sr,al,vc,ln):
    f,t=pw.harvest(a.astype(float),sr,f0_floor=60,f0_ceil=400); f=pw.stonemask(a.astype(float),f,t,sr); sp=pw.cheaptrick(a.astype(float),f,t,sr); ap=pw.d4c(a.astype(float),f,t,sr)
    v=f>0; m=np.exp(np.log(f[v]).mean()); g=f.copy(); g[v]=vc['f0']*np.exp(np.log(f[v]/m)*vc['range'])
    n=sp.shape[1]; ix=np.arange(n)/vc['formant']; ix=np.clip(ix,0,n-1); lo=ix.astype(int); fr=ix-lo; hi=np.minimum(lo+1,n-1)
    W=lambda x:x[:,lo]*(1-fr)+x[:,hi]*fr
    sp,ap=W(sp),W(ap)
    # zaman haritası: genel tempo + istenirse son ünlüyü uzat
    dur=np.array([x[1] for x in al]); k=np.full(len(dur),vc['tempo']*ln.get('tempo',1)); 
    if ln.get('stretch_vowel'):
        i=[j for j,(p,_) in enumerate(al) if set(p)&VOW]; 
        for j in i: k[j]*=ln['stretch_vowel']
    nd=dur*k; src=np.concatenate([[0],np.cumsum(dur)]); dst=np.concatenate([[0],np.cumsum(nd)])
    T=np.arange(0,dst[-1],.005); s=np.interp(T,dst,src)/.005; i0=np.clip(np.round(s).astype(int),0,len(g)-1)
    y=pw.synthesize(np.ascontiguousarray(g[i0]),np.ascontiguousarray(sp[i0]),np.ascontiguousarray(ap[i0]),sr,5.0)
    return y,[[p,float(x)] for (p,_),x in zip(al,nd)]
for ln in ep['lines']:
    if only and ln['id'] not in only: continue
    vc=ep['voices'][ln['who']]; v=V.setdefault(vc['model'],PiperVoice.load(f"{DL}/voices/tr_TR-{vc['model']}-medium.onnx",include_alignments=True))
    best=None
    for n in range(int(os.environ.get('TAKES',8))):
        ch=list(v.synthesize(ln['say'],SynthesisConfig(length_scale=1+.05*(n%3),noise_scale=.45+.08*(n%4),noise_w_scale=.6),include_alignments=True))
        a=np.concatenate([c.audio_float_array for c in ch]); sr=ch[0].sample_rate
        al=[(p.phoneme,p.num_samples/sr) for c in ch for p in (c.phoneme_alignments or [])]
        y,al2=shape(a,sr,al,vc,ln); h=hear(y,sr); s=score(ln['say'],h)
        if best is None or s>best[0]+.001: best=(s,h,y,al2)
        if s>.995 and n>=2: break
    s,h,y,al=best; y=y/np.abs(y).max()*.8
    sf.write(f"{OUT}/{ln['id']}.wav",y,sr); json.dump({'dur':len(y)/sr,'phonemes':al,'heard':h,'score':round(s,3)},open(f"{OUT}/{ln['id']}.json",'w'),ensure_ascii=False)
    print(ln['id'],ln['who'],f'{len(y)/sr:.2f}s',f'{s:.2f}',h,flush=True)
