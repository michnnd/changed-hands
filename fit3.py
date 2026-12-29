# Final model: three stages, trained on the tuning half only. Cut-offs come from out-of-fold scores, also tuning half only.
import json,numpy as np,random
from sklearn.ensemble import GradientBoostingClassifier as G
from sklearn.model_selection import StratifiedKFold
R=json.load(open('data/rows.json'));T=[r for r in R if not r['te']];y=np.array([r['y'] for r in T]);can=np.array([r['code'] in(200,403) for r in T]);KS=['a','ab','abc']
def X(rows,ks,blind=False):
    out=[]
    for r in rows:
        a=list(r['a'])
        if blind: a[0]=-99;a[2]=0
        out.append(sum(([a if c=='a' else r[c]][0] for c in ks),[]))
    return np.array(out,float)
def mk(s=0): return G(n_estimators=170,max_depth=3,learning_rate=.055,subsample=.7,min_samples_leaf=8,random_state=s)
# every row is also shown once without its reading date, because ordinary pages have none
def fit(rows,yy,ks): return mk(3).fit(np.vstack([X(rows,ks),X(rows,ks,True)]),np.r_[yy,yy],sample_weight=np.r_[np.ones(len(yy)),np.full(len(yy),.35)])
oof={k:np.zeros(len(T)) for k in KS}
for tr,va in StratifiedKFold(5,shuffle=True,random_state=4).split(T,y):
    for k in KS: oof[k][va]=fit([T[i] for i in tr],y[tr],k).predict_proba(X([T[i] for i in va],k))[:,1]
def sim(p,cut,m=None):
    v=[]
    for i in range(len(T)):
        if p['a'][i]<cut[0][0]: v.append(('fine',1));continue
        if not can[i]: v.append(('dead',2));continue
        q=p['ab'][i]
        if q<cut[1][0]: v.append(('fine',2));continue
        if q>=cut[1][1]: v.append(('taken',2));continue
        q=p['abc'][i];v.append(('fine' if q<cut[2][0] else 'taken' if q>=cut[2][1] else 'ask',3))
    return v
def rep(v,y,can,name):
    for n,m in(('all',np.ones(len(y),bool)),('loads or refuses',can)):
        c=lambda a,l:sum(v[i][0]==a for i in range(len(y)) if m[i] and y[i]==l);P=sum(m&(y==1));N=sum(m&(y==0))
        print(f"{name} {n}: {P} taken: caught {c('taken',1)/P:.1%}, asked {c('ask',1)/P:.1%}, missed {c('fine',1)/P:.1%} | {N} good: wrong alarm {c('taken',0)/N:.1%}, asked {c('ask',0)/N:.1%} | looks {np.mean([v[i][1] for i in range(len(y)) if m[i]]):.2f}")
best=None
P1=oof['a'][can&(y==1)];
for m1 in(.02,.03,.04,.06):
  l1=float(np.quantile(P1,m1))
  for m2 in(.05,.08,.11):
    l2=float(np.quantile(oof['ab'][can&(y==1)],m2))
    for f in(.004,.007,.01):
        h2=float(np.quantile(oof['ab'][can&(y==0)],1-f));h3=float(np.quantile(oof['abc'][can&(y==0)],1-f*1.3));l3=float(np.quantile(oof['abc'][can&(y==1)],m2));cut=[(l1,1),(l2,h2),(min(l3,h3),h3)];v=sim(oof,cut)
        g=lambda a,l:sum(v[i][0]==a for i in range(len(y)) if can[i] and y[i]==l)/sum(can&(y==l));sc=g('taken',1)+.5*g('ask',1)-20*max(0,g('taken',0)-.010)-.9*g('ask',0)
        if best is None or sc>best[0]: best=(sc,cut,v)
sc,cut,v=best;print('cuts',cut);rep(v,y,can,'TUNE')
def dump(m):
    base=float(np.log(y.mean()/(1-y.mean())));tr=[];Xs=None
    return m
stages=[]
for k in KS:
    m=fit(T,y,k);t=[];prior=m.init_.class_prior_[1]
    for e in m.estimators_[:,0]:
        q=e.tree_;t.append({'f':[int(a) for a in q.feature],'t':[round(float(a),5) for a in q.threshold],'l':q.children_left.tolist(),'r':q.children_right.tolist(),'v':[round(float(a[0][0])*m.learning_rate,5) for a in q.value]})
    stages.append({'base':float(np.log(prior/(1-prior))),'trees':t})
json.dump({'trained':'tuning half only','cut':[{'lo':a,'hi':b} for a,b in cut],'stages':stages},open('site/data/model.json','w'),separators=(',',':'))
json.dump([float(a) for a in fit(T,y,'abc').predict_proba(X(T[:50],'abc'))[:,1]],open('data/check50.json','w'))
