"""Train the MSpectrum digit model (JAX, CPU) and write it as ONNX. Classes 0-9, X, and "not a digit"."""
import os,sys,time,numpy as np,jax,jax.numpy as jnp,optax,onnx
from onnx import helper as h,TensorProto as T,numpy_helper as nh
SEED=20261227; EPOCHS=int(sys.argv[1]) if len(sys.argv)>1 else 8; OUT=sys.argv[2] if len(sys.argv)>2 else 'digits_v2.onnx'
rng=np.random.default_rng(SEED)
def L(f): z=np.load(f); return z['X'],z['Y'].astype(np.int32)
man,dr,au,te=L('tr_manual.npz'),L('tr_drawn.npz'),L('tr_auto.npz'),L('test_writers.npz')
CH=[(1,24,1),(24,24,2),(24,48,1),(48,48,2),(48,64,2)]   # in, out, stride
def init(k):
    P=[]
    for i,o,s in CH: k,a=jax.random.split(k); P+=[jax.random.normal(a,(o,i,3,3))*np.sqrt(2/(i*9)),jnp.zeros(o)]
    k,a,b=jax.random.split(k,3); return P+[jax.random.normal(a,(1024,96))*np.sqrt(2/1024),jnp.zeros(96),jax.random.normal(b,(96,12))*.05,jnp.zeros(12)]
def net(P,x,key=None):
    x=x[...,None]
    for n,(i,o,s) in enumerate(CH):
        x=jax.nn.relu(jax.lax.conv_general_dilated(x,P[2*n],(s,s),[(1,1),(1,1)],dimension_numbers=('NHWC','OIHW','NHWC'))+P[2*n+1])
    x=x.transpose(0,3,1,2).reshape(len(x),-1); 
    if key is not None: a,key=jax.random.split(key); x=x*jax.random.bernoulli(a,.7,x.shape)/.7
    x=jax.nn.relu(x@P[10]+P[11])
    if key is not None: x=x*jax.random.bernoulli(key,.7,x.shape)/.7
    return x@P[12]+P[13]
nz=lambda a:(jnp.asarray(a,jnp.float32)/255-.1307)/.3081
def fit(X,Y,epochs,P,lr=2e-3,B=256,tag=''):
    n=len(X)//B; tot=n*epochs; sch=optax.warmup_cosine_decay_schedule(lr/10,lr,min(500,tot//10),tot,lr/200)
    opt=optax.chain(optax.clip_by_global_norm(1.),optax.adamw(sch,weight_decay=1e-3)); S=opt.init(P)
    @jax.jit
    def step(P,S,x,y,k):
        f=lambda P:optax.softmax_cross_entropy(net(P,nz(x),k),optax.smooth_labels(jax.nn.one_hot(y,12),.05)).mean()
        l,g=jax.value_and_grad(f)(P); u,S=opt.update(g,S,P); return optax.apply_updates(P,u),S,l
    key=jax.random.PRNGKey(SEED); t=time.time()
    for e in range(epochs):
        o=rng.permutation(len(X)); s=0
        for i in range(n):
            j=o[i*B:(i+1)*B]; key,k=jax.random.split(key); P,S,l=step(P,S,X[j],Y[j],k); s+=float(l) if i%50==0 else 0
        print(tag,e,'loss',round(s/(n/50),4),'held-out writers',acc(P,*te),round(time.time()-t),'s',flush=True)
        np.savez(f'ckpt_{tag}.npz',*[np.asarray(p) for p in P])
    return P
pj=jax.jit(lambda P,x:net(P,nz(x)))
def pred(P,X): return np.concatenate([np.asarray(pj(P,X[i:i+2000])) for i in range(0,len(X),2000)])
def acc(P,X,Y): return round(float((pred(P,X)[:,:12].argmax(1)==Y).mean()),4)
cat=lambda *a:(np.concatenate([x for x,_ in a]),np.concatenate([y for _,y in a]))
# 1. a first model from the checked labels, 2. use it to drop wrong labels in the automatic set, 3. the final model on both
load=lambda f:[jnp.asarray(z[k]) for z in [np.load(f)] for k in z.files]
P0=load('ckpt_first.npz') if os.path.exists('ckpt_first.npz') and '--resume' in sys.argv else fit(*cat(man,dr),2,init(jax.random.PRNGKey(1)),tag='first')
q=jax.nn.softmax(pred(P0,au[0])); q=np.asarray(q); keep=(q[np.arange(len(q)),au[1]]>.05); print('automatic set kept',keep.sum(),'of',len(keep),np.bincount(au[1][~keep]))
P=fit(*cat(man,dr,(au[0][keep],au[1][keep])),EPOCHS,init(jax.random.PRNGKey(2)),tag='final')
# ---- ONNX, same interface as the earlier model: input [1,1,28,28], output [1,12]
I=[nh.from_array(np.asarray(p,np.float32),f'p{i}') for i,p in enumerate(P)]; N=[];x='input'
for n,(i,o,s) in enumerate(CH): N+=[h.make_node('Conv',[x,f'p{2*n}',f'p{2*n+1}'],[f'c{n}'],strides=[s,s],pads=[1,1,1,1],kernel_shape=[3,3]),h.make_node('Relu',[f'c{n}'],[f'r{n}'])];x=f'r{n}'
N+=[h.make_node('Flatten',[x],['f']),h.make_node('Gemm',['f','p10','p11'],['g'],transB=0),h.make_node('Relu',['g'],['gr']),h.make_node('Gemm',['gr','p12','p13'],['output'],transB=0)]
g=h.make_graph(N,'mspectrum_digits_v2',[h.make_tensor_value_info('input',T.FLOAT,[1,1,28,28])],[h.make_tensor_value_info('output',T.FLOAT,[1,12])],I)
m=h.make_model(g,opset_imports=[h.make_opsetid('',13)],producer_name='MSpectrum train_digit_model.py'); m.ir_version=7
m.doc_string='Classes 0-9, X, not-a-digit. Trained 2026-12-27 on CC0 data (github.com/kensanata/numbers) and drawn strokes.'
onnx.checker.check_model(m); onnx.save(m,OUT); print('saved',OUT,len(m.SerializeToString()),'bytes','held-out',acc(P,*te))
