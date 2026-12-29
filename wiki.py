# Builds the answer key: citations in English Wikipedia that editors marked "usurped" (taken over) or "live", with the date somebody last read them.
import json,re,time,sys,urllib.request,urllib.parse as U,collections as C,hashlib,datetime as D
UA={'User-Agent':'link-age-study/0.1 (research on taken-over links)'};A='https://en.wikipedia.org/w/api.php?'
def api(**k):
    k.update(format='json',maxlag='5')
    for i in range(5):
        try:
            j=json.loads(urllib.request.urlopen(urllib.request.Request(A+U.urlencode(k),headers=UA),timeout=60).read())
            if 'error' not in j: return j
        except Exception: pass
        time.sleep(3*(i+1))
    return {}
titles={}
for tag,q in [('uae','insource:"url-status usurped" insource:"United Arab Emirates"'),('any','insource:"url-status usurped"'),('live','insource:"url-status live" insource:"access-date"')]:
    for r in range(int(sys.argv[1])):
        j=api(action='query',list='search',srsearch=q,srlimit=100,srsort='random',srprop='',srnamespace=0)
        for x in j.get('query',{}).get('search',[]): titles.setdefault(x['pageid'],tag)
        time.sleep(.5)
print('articles',C.Counter(titles.values()),flush=True)
def date(s):
    s=re.sub(r'<!--.*?-->|\{\{.*?\}\}','',s).strip()
    for f in('%d %B %Y','%B %d, %Y','%Y-%m-%d','%d %b %Y','%b %d, %Y','%B %Y','%Y'):
        try: return D.datetime.strptime(s,f).strftime('%Y-%m-%d')
        except ValueError: pass
TWO={'co','com','org','net','ac','gov','edu','or','ne','go'}
def dom(u):
    try: h=(U.urlsplit(u).hostname or '').lower().strip('.')
    except ValueError: return
    p=h.split('.')
    if len(p)<2 or not re.fullmatch(r'[a-z0-9.\-]+',h): return
    return '.'.join(p[-3:] if len(p)>2 and len(p[-1])==2 and p[-2] in TWO else p[-2:])
R={}
ids=list(titles)
for i in range(0,len(ids),50):
    j=api(action='query',prop='revisions',rvprop='content',rvslots='main',pageids='|'.join(map(str,ids[i:i+50])))
    for p in j.get('query',{}).get('pages',{}).values():
        try: w=p['revisions'][0]['slots']['main']['*']
        except (KeyError,IndexError): continue
        for m in re.finditer(r'\{\{\s*cit[ea][^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*\}\}',w,re.I):
            f={k.strip().lower():v.strip() for k,v in(x.split('=',1) for x in re.split(r'\|(?![^\[\]]*\]\])',m[0][2:-2])[1:] if '=' in x)}
            s=f.get('url-status','').lower();u=f.get('url','');d=dom(u)
            if s not in('usurped','live','dead','unfit') or not d or d.endswith(('archive.org','google.com')): continue
            seen=date(f.get('access-date') or f.get('accessdate') or '') ;pub=date(f.get('date') or f.get('year') or '');a=re.search(r'/(\d{8})\d*',f.get('archive-url','') or '');ar=a[1] if a else None
            R.setdefault((d,s),[]).append({'page':p['title'],'url':u[:300],'seen':seen,'pub':pub,'arch':ar,'title':re.sub(r"\[\[|\]\]|''+",'',f.get('title',''))[:160],'tag':titles[p['pageid']]})
    time.sleep(.4)
out=[]
S=C.defaultdict(dict)
for (d,s),L in R.items(): S[d][s]=L
for d,x in S.items():
    k='usurped' if 'usurped' in x else 'live' if set(x)=={'live'} else None
    if k: out.append({'domain':d,'label':k,'test':int(hashlib.sha1(d.encode()).hexdigest(),16)%2,'mixed':len(x)>1,'cites':x[k][:6]})
json.dump(out,open('data/wiki.json','w'),ensure_ascii=False,indent=0)
print('domains',C.Counter((o['label'],o['test']) for o in out),'| with a date',C.Counter(o['label'] for o in out if any(c['seen'] or c['arch'] or c['pub'] for c in o['cites'])))
