# For each answer-key address: who holds it now (registration record) and what its front page says today. One plain visit each.
import json,re,time,html,sys,random,urllib.request,urllib.parse as U,concurrent.futures as F,threading,collections as C
RD=json.load(open('data/rdap.json'));W=json.load(open('data/wiki.json'));random.seed(5)
pos=[o for o in W if o['label']=='usurped'];neg=random.sample([o for o in W if o['label']=='live'],1100);T=pos+neg;random.shuffle(T)
lock=C.defaultdict(threading.Lock)
def rdap(d):
    b=RD.get(d.split('.')[-1]);
    if not b: return {'s':'none'}
    for k in range(3):
        with lock[b+str(hash(d)%3)]:
            time.sleep(.2)
            try:
                j=json.loads(urllib.request.urlopen(urllib.request.Request(b.rstrip('/')+'/domain/'+d,headers={'User-Agent':'link-age-study/0.1 (research; public records)'}),timeout=20).read());e={x.get('eventAction'):x.get('eventDate','')[:10] for x in j.get('events',[])}
                return {'s':'ok','reg':e.get('registration'),'ns':[n.get('ldhName','').lower() for n in j.get('nameservers',[])][:3]}
            except Exception as x:
                if getattr(x,'code',0)==404: return {'s':'free'}
        time.sleep(2*(k+1))
    return {'s':'?'}
def visit(u):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0 (compatible; link-age-study/0.1)','Accept-Language':'en'}),timeout=12);h=r.read(250000).decode('utf8','replace')
        t=re.search(r'<title[^>]*>(.*?)</title>',h,re.S|re.I);b=re.sub(r'<(script|style)\b.*?</\1>|<[^>]+>',' ',h,flags=re.S|re.I);l=re.search(r'<html[^>]*\blang=["\']?([a-zA-Z-]+)',h)
        return {'code':r.status,'to':r.geturl()[:150],'title':html.unescape(t[1]).strip()[:160] if t else '','lang':l[1] if l else '','text':re.sub(r'\s+',' ',html.unescape(b))[:3000]}
    except Exception as e: return {'code':getattr(e,'code',None) or type(e).__name__}
def do(o):
    q=urllib.parse.quote(o['cites'][0]['url'],safe=':/?&=%#+,;@!~*()[]\'$') ;return {**o,'rdap':rdap(o['domain']),'home':visit('http://'+o['domain']+'/'),'link':visit(q)}
t=time.time();O=[]
with F.ThreadPoolExecutor(40) as X:
    for i,x in enumerate(X.map(do,T)):
        O.append(x)
        if i%300==299: print(i+1,round(time.time()-t),'s',flush=True)
json.dump(O,open('data/feat.json','w'),ensure_ascii=False);print('DONE',len(O),C.Counter((o['label'],o['rdap']['s']) for o in O))
