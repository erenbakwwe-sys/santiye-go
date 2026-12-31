"""ElevenLabs ile replik üretir. python tools/make_voices_elevenlabs.py scenes/bolum01.json [kimlik ...] [--deneme 3]
Her deneme Türkçe konuşma tanımayla okunur, metne en yakın olan seçilir -> assets/audio/voice/<id>.wav + <id>.json (harf zamanları = dudak senkronu)
Anahtar: ELEVENLABS_API_KEY ortam değişkeni (ağ geçidi anahtarı kendisi ekliyorsa gerekmez). Dosyaya anahtar yazma."""
import sys,os,json,subprocess,base64,glob,difflib,re,numpy as np,soundfile as sf
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); DL=os.environ.get('STUDIO_DL','/home/user/studio'); a=sys.argv[1:]; K=int(a.pop(a.index('--deneme')+1)) if '--deneme' in a else 3; a=[x for x in a if x!='--deneme']; ep=json.load(open(a[0])); ids=a[1:]; SR=44100; OUT=R+'/assets/audio/voice'
IPA=dict(zip('abcçdefghıijklmnoöprsştuüvyz','a b ʒ ʃ d e f g h ɯ i ʒ k l m n o ø p r s ʃ t u y v j z'.split()))
def tts(l,v,seed):
    b={'text':l.get('eleven',l['say']),'model_id':'eleven_v3','language_code':'tr','seed':seed,'voice_settings':{'stability':v.get('stability',.5),'similarity_boost':.8,'speed':l.get('speed',v.get('speed',1.0))}}
    h=['-H','content-type: application/json']; k=os.environ.get('ELEVENLABS_API_KEY'); h+=['-H','xi-api-key: '+k] if k else []
    r=subprocess.run(['curl','-sS','-m','60','-X','POST',f"https://api.elevenlabs.io/v1/text-to-speech/{v['id']}/with-timestamps?output_format=mp3_44100_128",*h,'-d',json.dumps(b)],capture_output=True,text=True).stdout; d=json.loads(r)
    if 'audio_base64' not in d: raise SystemExit('ElevenLabs: '+r[:300])
    x=subprocess.run(['ffmpeg','-v','error','-i','-','-f','f32le','-ac','1','-ar',str(SR),'-'],input=base64.b64decode(d['audio_base64']),capture_output=True).stdout; return np.frombuffer(x,'f4').astype('d'),d['alignment']
import sherpa_onnx; g=glob.glob(DL+'/dl/sherpa-onnx-whisper-small/*'); f=lambda k:[x for x in g if k in x][0]; ASR=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=f('encoder.int8'),decoder=f('decoder.int8'),tokens=f('tokens'),language='tr',num_threads=4)
from scipy.signal import resample_poly
def hear(x): s=ASR.create_stream(); s.accept_waveform(16000,np.pad(resample_poly(x,160,441),(4000,8000)).astype('f4')); ASR.decode_stream(s); return s.result.text.strip()
nz=lambda s:re.sub(r'[^a-zçğıöşü0-9]','',s.replace('I','ı').replace('İ','i').lower().replace('ikibinyirmiüç','2023').replace('iki bin yirmi üç','2023'))
# Bir karakterin bütün replikleri tek istekte söyletilir (kısa replikler tek başına bozuluyor), sonra harf zamanlarından kesilir.
for who,v in ep['elevenlabs'].items():
    if 'id' not in v: continue
    L=[l for l in ep['lines'] if l['who']==who]; best={}
    for k in range(K):
        T='';sp={}
        for l in L: t=l.get('eleven',l['say']); sp[l['id']]=(len(T),len(T)+len(t)); T+=t+' ... '
        X,al=tts({'say':T.strip()},v,200+k); S,Q=al['character_start_times_seconds'],al['character_end_times_seconds']; nx=[sp[l['id']][0] for l in L[1:]]+[None]
        for l,n in zip(L,nx):
            if ids and l['id'] not in ids: continue
            a_,b_=sp[l['id']]; t0=max(0,S[a_]-.12); t1=min(Q[b_-1]+.30,(S[n]-.02) if n is not None else len(X)/SR); x=X[int(t0*SR):int(t1*SR)]; e=np.convolve(np.abs(x),np.ones(441)/441,'same'); i=np.where(e>.03*e.max())[0]; o=max(0,i[0]/SR-.03); w=min(len(x)/SR,i[-1]/SR+.08); y=x[int(o*SR):int(w*SR)]; h=hear(y); sc=difflib.SequenceMatcher(None,nz(l.get('eleven',l['say'])),nz(h)).ratio()
            print(l['id'],k,round(len(y)/SR,2),'sn',round(sc,2),h,flush=True)
            if l['id'] not in best or sc>best[l['id']][0]+.02: best[l['id']]=(sc,y,t0+o,al,a_,b_,h)
    for id_,(sc,y,t0,al,a_,b_,h) in best.items():
        ph=[]; cur=0; D=len(y)/SR
        for c,s,q in list(zip(al['characters'],al['character_start_times_seconds'],al['character_end_times_seconds']))[a_:b_]:
            s=min(max(s-t0,cur),D); q=min(max(q-t0,s),D); c=c.replace('I','ı').replace('İ','i').lower()
            if s>cur: ph.append(['_',s-cur])
            ph.append([ph[-1][0] if c=='ğ' and ph else IPA.get(c,'_'),q-s]); cur=q
        f_=int(.008*SR); y=y.copy(); y[:f_]*=np.linspace(0,1,f_); y[-f_:]*=np.linspace(1,0,f_); sf.write(f"{OUT}/{id_}.wav",y/np.abs(y).max()*.8,SR); json.dump({'dur':D,'phonemes':ph,'heard':h,'score':sc},open(f"{OUT}/{id_}.json",'w'),ensure_ascii=False)
