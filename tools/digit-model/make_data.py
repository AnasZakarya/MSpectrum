"""Build training data for the MSpectrum digit model from CC0 handwriting (kensanata/numbers) and drawn strokes.
Every image goes through the same steps as a box on a scanned sheet: ink, paper, blur, then the page's own
cellInk / cleanInk / inkToVec code (pre.py). MNIST and the sample EDSS sheets are never used for training."""
import sys,os,glob,json,numpy as np,cv2,pre
from multiprocessing import Pool
SRC=sys.argv[1]; HOLD=['0002','0008','0011','0019','0023','0027']   # writers kept for testing only
cv2.setNumThreads(1)
def load_manual():
    tr,te=[],[]
    for d in sorted(glob.glob(SRC+'/[0-9]*_*')):
        for f in sorted(glob.glob(d+'/[0-9]/*.png')):
            a=cv2.imread(f,0)
            if a is None or min(a.shape)<12: continue
            (te if os.path.basename(d)[:4] in HOLD else tr).append((a,int(f.split('/')[-2])))
    return tr,te
def load_auto(n,seed=7):
    r=np.random.default_rng(seed); out=[]
    for c in range(10):
        g=sorted(glob.glob(f'{SRC}/UNCATEGORIZED/{c}/*')); 
        for i in r.choice(len(g),n,replace=False):
            a=cv2.imread(g[i],0)
            if a is not None and min(a.shape)>=16: out.append((a,c))
    return out
def ink_of(a):
    """grey scan -> ink strength 0..1, cropped to the ink"""
    a=a.astype(np.float32); p=np.percentile(a,60); d=np.percentile(a,1); 
    if p-d<25: return None
    k=np.clip((p-a)/(p-d),0,1); k[k<.25]=0
    ys,xs=np.where(k>.5)
    if len(ys)<8: return None
    return k[ys.min():ys.max()+1,xs.min():xs.max()+1]
def curve(r,pts,n=40):
    pts=np.array(pts,float); t=np.linspace(0,1,n)[:,None]
    if len(pts)==2: return pts[0]*(1-t)+pts[1]*t
    if len(pts)==3: return pts[0]*(1-t)**2+2*pts[1]*t*(1-t)+pts[2]*t*t
    return pts[0]*(1-t)**3+3*pts[1]*t*(1-t)**2+3*pts[2]*t*t*(1-t)+pts[3]*t**3
def draw(strokes,th,S=64,m=8):
    im=np.zeros((S+2*m,S+2*m),np.uint8)
    for s in strokes: cv2.polylines(im,[np.round((s*S+m)*16).astype(np.int32)],False,255,th,cv2.LINE_AA,4)
    return im.astype(np.float32)/255
def j(r,x,y,s=.06): return (x+r.normal(0,s),y+r.normal(0,s))
def synth_X(r):
    a=[j(r,.1,.05),j(r,.5,.5,.08),j(r,.9,.95)]; b=[j(r,.9,.05),j(r,.5,.5,.08),j(r,.1,.95)]
    return draw([curve(r,a),curve(r,b)],r.integers(3,8))
def synth_5(r):
    """quick clinical 5: short or missing top bar, stem and hook in one stroke"""
    top=r.uniform(.0,.75); w=r.uniform(.15,.8); L=.2+r.normal(0,.05); lean=r.uniform(-.05,.2); mid=r.uniform(.35,.55)
    st=[]
    if top>.08: st.append(curve(r,[(L+lean+top*w,r.uniform(-.02,.12)),(L+lean+top*w*.5,r.uniform(-.02,.1)),(L+lean,.06)]))
    st.append(curve(r,[(L+lean,.05),(L+lean*.5-r.uniform(0,.06),mid*.5),(L,mid)]))
    st.append(curve(r,[(L,mid),(L+w*r.uniform(.6,1.3),mid-r.uniform(-.05,.12)),(L+w*r.uniform(.6,1.2),1.02),(L-r.uniform(0,.3),r.uniform(.86,1.02))]))
    return draw(st,r.integers(3,8))
def synth_1(r):
    s=[curve(r,[j(r,.5,.02,.04),j(r,.5,.5,.05),j(r,.5,.98,.04)])]
    if r.random()<.35: s.append(curve(r,[(.5,.03),(r.uniform(.2,.42),r.uniform(.15,.35))]))
    return draw(s,r.integers(3,8))
def synth_not(r):
    k=r.integers(0,8); th=int(r.integers(2,8))
    if k==0: return draw([curve(r,[j(r,.05,.5),j(r,.5,.5,.1),j(r,.95,.5)])],th)          # dash
    if k==1: return draw([curve(r,[tuple(r.random(2)) for _ in range(4)]) for _ in range(r.integers(3,7))],th)   # scribble
    if k==2:                                                                              # arrow
        d=r.uniform(.2,.35); s=1 if r.random()<.5 else -1; y=.5+r.normal(0,.1); x0,x1=(.05,.95)[::s]
        return draw([curve(r,[(x0,y),(x1,y)]),curve(r,[(x1,y),(x1-s*d,y-d)]),curve(r,[(x1,y),(x1-s*d,y+d)])],th)
    if k==3: return draw([curve(r,[(.1,.35+r.normal(0,.05)),(.9,.35+r.normal(0,.05))]),curve(r,[(.1,.65),(.9,.65)])],th)  # equals
    if k==4:                                                                              # tick
        return draw([curve(r,[j(r,.1,.55),j(r,.35,.95)]),curve(r,[j(r,.35,.95,.02),j(r,.6,.4),j(r,.95,.05)])],th)
    if k in(5,6):                                                                         # printed letters or a cut word
        im=np.zeros((90,150),np.uint8); t=''.join(r.choice(list('ABDEFGHKMNPRTUWYabdeghkmnprtuwy'),r.integers(1,4) if k==5 else 3))
        cv2.putText(im,t,(8,62),int(r.choice([0,2,3,4,6,7])),r.uniform(1.2,2),255,int(r.integers(2,5)),cv2.LINE_AA)
        im=im.astype(np.float32)/255
        if k==6: x=r.integers(0,60); im=im[:,x:x+int(r.integers(40,80))]
        return im
    a=np.zeros((60,60),np.float32); x=int(r.integers(5,40)); a[:,x:x+th]=1; y=int(r.integers(5,50)); a[y:y+th,:]=1; return a   # frame corner
def crop(a):
    ys,xs=np.where(a>.4)
    return None if len(ys)<6 else a[ys.min():ys.max()+1,xs.min():xs.max()+1]
def cell(r,k,lab):
    """one sheet box: 57 x 35 px inside the frame, digit at a random size, place, slant, pressure and scan quality"""
    H,W=int(r.integers(30,41)),int(r.integers(46,62)); h=r.uniform(.42,1.12)*H
    sc=h/k.shape[0]; asp=np.exp(r.normal(0,.14)); 
    if k.shape[1]*sc*asp>W*1.0: q=W*r.uniform(.7,.95)/(k.shape[1]*sc*asp); sc*=q
    th=np.deg2rad(r.normal(0,6)); sh=r.normal(-.05,.18); A=np.array([[np.cos(th),-np.sin(th)],[np.sin(th),np.cos(th)]])@np.array([[sc*asp,sh*sc],[0,sc]])
    m=(k.shape[1]/2,k.shape[0]/2); ex=max(0,(W-k.shape[1]*sc*asp)/2); ey=max(0,(H-k.shape[0]*sc)/2)
    c=(W/2+r.uniform(-1,1)*(ex+3),H/2+r.uniform(-1,1)*(ey+3)); M=np.c_[A,np.array(c)-A@np.array(m)]
    if sc<.6: k=cv2.GaussianBlur(k,(0,0),.45/sc)
    im=cv2.warpAffine(k,M,(W,H),flags=cv2.INTER_LINEAR)
    if r.random()<.35:                                   # small waves in the stroke
        n=lambda:cv2.GaussianBlur(r.normal(0,1,(H,W)).astype(np.float32),(0,0),6)*r.uniform(4,14)
        gy,gx=np.mgrid[0:H,0:W].astype(np.float32); im=cv2.remap(im,gx+n(),gy+n(),cv2.INTER_LINEAR)
    u=r.random()
    if u<.25: im=cv2.dilate(im,np.ones((2,2)))
    elif u<.32: im=cv2.erode(im,np.ones((2,1))); 
    if im.max()<.2: return None
    im=np.clip(im/im.max()*1.15,0,1)
    if r.random()<.12: cv2.circle(im,(int(r.integers(0,W)),int(r.integers(0,H))),int(r.integers(1,3)),1.,-1)   # pen dot
    if r.random()<.12:                                   # rest of the frame
        t=int(r.integers(1,3)); s=r.integers(0,4)
        if s==0: im[:t]=.8
        elif s==1: im[-t:]=.8
        elif s==2: im[:,:t]=.8
        else: im[:,-t:]=.8
    paper=r.uniform(110,250); con=r.uniform(.28,.85); g=np.linspace(0,1,W)[None]*r.normal(0,8)+np.linspace(0,1,H)[:,None]*r.normal(0,8)
    im=cv2.GaussianBlur(im,(0,0),r.uniform(.3,1.0)); l=paper*(1-con*im)+g+cv2.GaussianBlur(r.normal(0,1,(H,W)).astype(np.float32),(0,0),.7)*r.uniform(1,5)
    st,v=pre.run(np.clip(l,0,255)); return v if st else None
def job(a):
    seed,items,rep=a; r=np.random.default_rng(seed); X,Y=[],[]
    for k,y in items:
        for _ in range(rep):
            q=k if k is not None else crop({10:synth_X,11:synth_not,5:synth_5,1:synth_1}[y](r))
            if q is None: continue
            v=cell(r,q,y)
            if v is not None: X.append(np.round(v*255).astype(np.uint8)); Y.append(y)
    return np.array(X,np.uint8),np.array(Y,np.uint8)
def build(items,rep,seed,name):
    r=np.random.default_rng(seed); r.shuffle(items); ch=[(seed*1000+i,items[i:i+500],rep) for i in range(0,len(items),500)]
    with Pool(2) as p: R=p.map(job,ch)
    X=np.concatenate([a for a,b in R if len(a)]);Y=np.concatenate([b for a,b in R if len(b)]); np.savez(name,X=X,Y=Y); print(name,X.shape,np.bincount(Y),flush=True)
if __name__=='__main__':
    cv=lambda L:[(ink_of(a),y) for a,y in L]; ok=lambda L:[t for t in L if t[0] is not None]
    tr,te=load_manual(); tr,te=ok(cv(tr)),ok(cv(te)); print('manual',len(tr),'held-out writers',len(te),flush=True)
    build(te,1,1,'test_writers.npz')
    build(tr,8,2,'tr_manual.npz')
    build([(None,10)]*26000+[(None,11)]*30000+[(None,5)]*9000+[(None,1)]*6000,1,3,'tr_drawn.npz')
    build(ok(cv(load_auto(24000))),1,4,'tr_auto.npz')
