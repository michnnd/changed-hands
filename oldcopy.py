# The old front page of each answer-key address, from one 2019 and one 2016 crawl. Index file is local, so each look costs two small requests. Two at a time.
import json,re,time,html,gzip,sys,bisect,urllib.request,concurrent.futures as F,threading,os
CR=sys.argv[1];B='https://data.commoncrawl.org/';I=f'cc-index/collections/{CR}/indexes/';UA={'User-Agent':'link-age-study/0.1 (research; two readers)'}
K=[];
for l in open(f'data/cc/{CR}.idx',encoding='utf8',errors='replace'):
    p=l.split('\t');K.append((p[0],p[1],int(p[2]),int(p[3])))
keys=[k[0] for k in K];bad=[0];stop=threading.Event();lk=threading.Lock();t0=time.time()
def rng(p,a,n):
    for k in range(2):
        if stop.is_set(): return b''
        try: r=urllib.request.urlopen(urllib.request.Request(B+p,headers={**UA,'Range':f'bytes={a}-{a+n-1}'}),timeout=40).read();bad[0]=0;return r
        except Exception as e:
            if getattr(e,'code',0) in(403,429,503):
                bad[0]+=1
                if bad[0]>4: stop.set();print('asked to slow down: stopping',flush=True)
            time.sleep(5)
    return b''
def do(o):
    d=o['domain'];s=','.join(reversed(d.split('.')))
    i=max(0,bisect.bisect_right(keys,s+')/')-1);best=None
    for j in(i,):
        k=K[j]
        try: L=gzip.decompress(rng(I+k[1],k[2],k[3])).decode('utf8','replace').splitlines()
        except Exception: return d,None
        for l in L:
            u,ts,js=l.split(' ',2)
            if u.startswith(s+')/'):
                r=json.loads(js)
                if r.get('status')=='200' and 'html' in r.get('mime',''):
                    if u==s+')/' or best is None: best=(ts,r)
                    if u==s+')/': break
    if not best: return d,{'none':1}
    ts,r=best
    try: h=gzip.decompress(rng(r['filename'],int(r['offset']),int(r['length']))).decode('utf8','replace');h=h[h.index('\r\n\r\n',h.index('\r\n\r\n')+4):]
    except Exception: return d,None
    t=re.search(r'<title[^>]*>(.*?)</title>',h,re.S|re.I);b=re.sub(r'<(script|style)\b.*?</\1>|<[^>]+>',' ',h[:250000],flags=re.S|re.I);l=re.search(r'<html[^>]*\blang=["\']?([a-zA-Z-]+)',h)
    return d,{'when':ts[:8],'url':r['url'][:150],'title':html.unescape(t[1]).strip()[:160] if t else '','lang':l[1] if l else '','text':re.sub(r'\s+',' ',html.unescape(b))[:3000]}
O=[o for o in json.load(open('data/feat.json')) if o['home']['code'] in(200,403)];R={}
with F.ThreadPoolExecutor(2) as X:
    for n,(d,x) in enumerate(X.map(do,O),1):
        if x: R[d]=x
        if n%100==0: json.dump(R,open(f'data/old-{CR}.json','w'),ensure_ascii=False);print(n,'of',len(O),'copies',sum('title' in x for x in R.values()),round(time.time()-t0),'s',flush=True)
json.dump(R,open(f'data/old-{CR}.json','w'),ensure_ascii=False);print('DONE',len(R),'copies',sum('title' in x for x in R.values()),flush=True)
