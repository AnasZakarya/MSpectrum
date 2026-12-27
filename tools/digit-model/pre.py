"""Python twin of cellInk + cleanInk + inkToVec in index.html (same constants, same order)."""
import numpy as np, numba as nb
CONTRAST_MIN=0.08
@nb.njit(cache=True)
def cell_ink(lum):
    h,w=lum.shape; tot=w*h; hist=np.zeros(256,np.int64); mn=255.;mx=0.
    for y in range(h):
        for x in range(w):
            l=lum[y,x]; mn=min(mn,l); mx=max(mx,l); hist[int(np.floor(l+.5))]+=1
    paper=255;dark=0;c=0
    for t in range(256):
        c+=hist[t]
        if c>=tot*.015: dark=t;break
    c=0
    for t in range(256):
        c+=hist[t]
        if c>=tot*.5: paper=t;break
    ink=np.zeros((h,w),np.uint8)
    if (paper-dark)/max(1,paper)<CONTRAST_MIN: return ink
    s=0.
    for t in range(256): s+=t*hist[t]
    sB=0.;wB=0;mv=-1.;thr=128.
    for t in range(256):
        wB+=hist[t]
        if wB==0: continue
        wF=tot-wB
        if wF==0: break
        sB+=t*hist[t]; v=wB*wF*(sB/wB-(s-sB)/wF)**2
        if v>mv: mv=v;thr=t
    thr=min(thr,mn+(mx-mn)*.55)
    for y in range(h):
        for x in range(w): ink[y,x]=1 if lum[y,x]<thr else 0
    return ink
@nb.njit(cache=True)
def clean(ink0):
    ink=ink0.copy(); h,w=ink.shape
    for y in range(h):                                  # frame line inside the crop: an edge row or column that is mostly ink
        if y<max(3.,h*.09) or y>=h-max(3.,h*.09):
            if ink0[y].sum()>=.7*w: ink[y]=0
    for x in range(w):
        if x<max(3.,w*.07) or x>=w-max(3.,w*.07):
            if ink0[:,x].sum()>=.85*h: ink[:,x]=0
    lab=np.zeros((h,w),np.int32); st=np.zeros(h*w,np.int64); C=np.zeros((h*w//2+2,5),np.int64); nc=0
    for i in range(h*w):
        if not ink[i//w,i%w] or lab[i//w,i%w]: continue
        nc+=1; n=0;x0=w;y0=h;x1=-1;y1=-1; lab[i//w,i%w]=nc; sp=1; st[0]=i
        while sp:
            sp-=1; k=st[sp]; x=k%w;y=k//w; n+=1; x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y)
            for dy in range(-1,2):
                for dx in range(-1,2):
                    X=x+dx;Y=y+dy
                    if X<0 or Y<0 or X>=w or Y>=h: continue
                    if ink[Y,X] and not lab[Y,X]: lab[Y,X]=nc; st[sp]=Y*w+X; sp+=1
        C[nc-1,0]=n;C[nc-1,1]=x0;C[nc-1,2]=y0;C[nc-1,3]=x1;C[nc-1,4]=y1
    if nc<2: return ink
    keep=np.zeros(nc,np.uint8); line=np.zeros(nc,np.uint8); mi=-1
    for i in range(nc):
        n,x0,y0,x1,y1=C[i]; bw=x1-x0+1;bh=y1-y0+1
        line[i]=((x0==0 or x1==w-1) and bw<=max(3.,w*.07)) or ((y0==0 or y1==h-1) and bh<=max(3.,h*.09))
        if not line[i] and (mi<0 or n>C[mi,0]): mi=i
    if mi<0: return ink
    for i in range(nc): keep[i]= i==mi or (not line[i] and C[i,0]>=C[mi,0]*.10)
    out=np.zeros((h,w),np.uint8)
    for y in range(h):
        for x in range(w):
            if lab[y,x] and keep[lab[y,x]-1]: out[y,x]=1
    return out
@nb.njit(cache=True)
def to_vec(ink):
    """returns (state, 28x28); state 0 empty by the page rules, 1 digit"""
    h,w=ink.shape; v=np.zeros((28,28),np.float32); m=0;mx=0.;my=0.;x0=w;y0=h;x1=-1;y1=-1
    for y in range(h):
        for x in range(w):
            if ink[y,x]: m+=1;mx+=x;my+=y;x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y)
    if m==0 or m/(w*h)<.009 or (y1-y0+1)<h*.30: return 0,v
    xc=mx/m;yc=my/m;a=0.;b=0.
    for y in range(h):
        for x in range(w):
            if ink[y,x]: a+=(x-xc)*(y-yc);b+=(y-yc)**2
    sh=max(-.6,min(.6,a/b if b>1 else 0.)); u0=1e9;u1=-1e9
    for y in range(h):
        for x in range(w):
            if ink[y,x]: u=x-sh*(y-yc);u0=min(u0,u);u1=max(u1,u)
    sc=20/max(u1-u0+1,y1-y0+1)
    for ty in range(28):
        for tx in range(28):
            s=0
            for j in range(3):
                for i in range(3):
                    y=yc+(ty-14+(j+.5)/3)/sc; x=xc+(tx-14+(i+.5)/3)/sc+sh*(y-yc)
                    X=int(np.floor(x+.5));Y=int(np.floor(y+.5))
                    if X>=x0 and Y>=y0 and X<=x1 and Y<=y1: s+=ink[Y,X]
            v[ty,tx]=s/9
    return 1,v
def run(lum):
    return to_vec(clean(cell_ink(lum.astype(np.float64))))
TEMP=1.4
def _r(x): return np.floor(x+.5).astype(int)
_yy,_xx=np.mgrid[0:28,0:28]
def tta(v,mobile=False):
    out=[v]
    for deg in ([] if mobile else [-8,8]):
        r=deg*np.pi/180;c,s=np.cos(r),np.sin(r);dx,dy=_xx-14,_yy-14
        sx,sy=_r(14+c*dx+s*dy),_r(14-s*dx+c*dy);ok=(sx>=0)&(sx<28)&(sy>=0)&(sy<28)
        o=np.zeros((28,28),np.float32);o[ok]=v[sy[ok],sx[ok]];out.append(o)
    for ox,oy in ([(1,0),(0,1)] if mobile else [(1,0),(-1,0),(0,1)]):
        o=np.zeros((28,28),np.float32);o[max(0,oy):28+min(0,oy),max(0,ox):28+min(0,ox)]=v[max(0,-oy):28-max(0,oy),max(0,-ox):28-max(0,ox)];out.append(o)
    return np.stack(out)
CLS='0123456789X/'
def read(sess,v,wl,mobile=False):
    x=(tta(v,mobile)[:,None]-.1307)/.3081
    p=np.zeros(12)
    for i in range(len(x)):
        z=sess.run(None,{sess.get_inputs()[0].name:x[i:i+1].astype(np.float32)})[0][0]/TEMP;e=np.exp(z-z.max());p+=e/e.sum()
    p/=len(x);ix=[CLS.index(c) for c in wl];q=p[ix];o=np.argsort(-q);s=q.sum()
    return CLS[ix[o[0]]],q[o[0]]/s,(q[o[0]]-q[o[1]])/s,s,p
