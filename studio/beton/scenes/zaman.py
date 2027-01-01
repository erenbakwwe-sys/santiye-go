"""Zaman çizelgesi (saniye) ve anlatıcıdan kelime zamanları"""
import json,os,re
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); FPS=30; KAY=-.05   # anlatıcının kaydırması
HIZ=1.035   # bütün çizelge bu kadar hızlı oynar: 25,875 sn'lik çizelge -> 25,0 sn video
S1,S2,S3,S4,S5,S6,SON=0,3.9,8.9,13.1,18.9,23.80,25.875; N=round(SON/HIZ*FPS)
def cz(f): return f/FPS*HIZ   # video karesi -> çizelge saniyesi
VURGU={'BETON','BETONUN','SERTLEŞTİKÇE','ÇİVİLEYEN','MİLYONLUK','BOŞTA','ÜCRETSİZ','ŞANTİYEGO','ŞANTİYEGO\'YA'}
def buyuk(s): return s.replace('i','İ').replace('ı','I').upper()
def kelimeler():
    d=json.load(open(R+'/assets/ses/anlatici.json')); a=d['al']; T=d['T']; s=a['character_start_times_seconds']; e=a['character_end_times_seconds']; gizli=[False]*len(T)
    for m in re.finditer(r'\[[^\]]*\]',T): gizli[m.start():m.end()]=[True]*(m.end()-m.start())
    o=[]
    for m in re.finditer(r'\S+',T):
        if gizli[m.start()]: continue
        o.append([m.group(),s[m.start()]+KAY,e[m.end()-1]+KAY])
    w=[]
    for k in o:
        if w and w[-1][0]=='Şantiye': w[-1]=["ŞantiyeGO'ya",w[-1][1],k[2]]
        else: w.append(k)
    return w
BOL=[2,3,3,2,3,3,4,4,2,3,2,2,3,1,3,2,4]   # her altyazıdaki kelime sayısı
def parcalar():
    w=kelimeler(); assert sum(BOL)==len(w),(sum(BOL),len(w)); o=[]; i=0
    for b in BOL: o.append(w[i:i+b]); i+=b
    return o
if __name__=='__main__':
    for p in parcalar(): print(round(p[0][1],2),round(p[-1][2],2),buyuk(' '.join(q[0] for q in p)))
