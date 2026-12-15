"""Numerical directional colour attributes for a subdivided celestial sphere.
The geometry has no UVs. Stars are separate, individually positioned polygons.
"""
from pathlib import Path
import numpy as np
from math import pi
output = Path('scratch') / 'sky-mesh.npz'
output.parent.mkdir(exist_ok=True)
F = np.float32
def hash3(x,y,z):
    x,y,z=(p*F(.1031)-np.floor(p*F(.1031)) for p in (x,y,z))
    a=x*(y+F(33.33))+y*(z+F(33.33))+z*(x+F(33.33))
    n=((x+a)+(y+a))*(z+a)
    return n-np.floor(n)

def field(p):
    x,y,z=p
    a,b,c=np.floor(x),np.floor(y),np.floor(z)
    u,v,w=x-a,y-b,z-c
    u,v,w=(f*f*(3-2*f) for f in (u,v,w))
    A=(hash3(a,b,c)*(1-u)+hash3(a+1,b,c)*u)*(1-v)+(hash3(a,b+1,c)*(1-u)+hash3(a+1,b+1,c)*u)*v
    B=(hash3(a,b,c+1)*(1-u)+hash3(a+1,b,c+1)*u)*(1-v)+(hash3(a,b+1,c+1)*(1-u)+hash3(a+1,b+1,c+1)*u)*v
    return (A*(1-w)+B*w-.5)*F(3.4641)
def fractal(p,k):
    x,y,z=p
    r=np.zeros_like(x)
    for j in range(8):
        r+=field((x,y,z))*F(k**j)
        x,y,z=((.8*x+.48*y+.36*z)*F(2.047)+F(6.24),
               (-.6*x+.64*y+.48*z)*F(2.047)+F(.36),
               (-.6*y+.8*z)*F(2.047)+F(11.1))
    return r
def smooth(a,b,x):
    f=np.clip((x-a)/(b-a),0,1)
    return f*f*(3-2*f)
def compute(d):
    x,y,z=d.T
    u=np.maximum(y,0);h=np.arcsin(np.clip(y,0,1))
    palette=np.asarray([[255,165,140],[252,142,153],[209,124,163],[106,94,163],[45,61,120],[17,26,68],[6,10,38]],dtype='f')
    base=np.stack([np.interp(h,[0,.09,.22,.42,.65,.91,1.42],c) for c in palette.T],1).astype('f')
    gas=fractal((x*5+.17,y*5+.24,z*5+.41),.78)
    band=np.exp(-((u-.766-.335*x+.046*gas)/.179)**2)
    dust=hash3(*np.floor(d.T*1924.))-.5
    mist=gas*5+band*np.maximum(0,14+gas*9+dust*19)
    base+=np.asarray([.88,1,1.32])*np.minimum(1,2*u)[:,None]*mist[:,None]
    sunset=np.maximum(0,(-.613*x+.086*y-.892*z)/1.08578)**4.7
    low=np.exp(-((u-.188)/.162)**2)
    base+=np.asarray([48,21,3])*(sunset*low)[:,None]
    q=np.stack((x*9+6.1,y*43+.83+.54*field((x*4,y*4+.27,z*4+.76)),z*8+2.2))
    thin=field(q)+.54*field(q*1.82)+.23*field(q*3.76)
    streak=smooth(.24,1.07,thin)*(1-smooth(.32,.649,u))
    base+=np.asarray([18,12,19])*(streak*(.36+.77*sunset))[:,None]
    p=d.T*(6.6/(.32+u))+np.array([[.24],[13.],[1.103]],dtype='f')
    c=fractal(p,.615)+.218*gas+.087*thin
    mask=smooth(-.26,.346,c)*np.clip(1.52-u*1.63,0,1)
    light=field(p+np.array([[.07],[-.175],[0]],dtype='f'))-field(p)
    lit=np.clip(.317+.67*light+.218*gas,0,1)
    rim=np.exp(-np.abs(c-.096)*3.6)*np.maximum(0,light+.237)*low
    shade=base*np.asarray([.538,.533,.713])+np.asarray([119,59,42])*(lit*np.exp(-((u-.255)/.244)**2))[:,None]
    shade+=np.asarray([31.,14.,3.])*(sunset*low)[:,None]
    color=base*(1-mask[:,None])+shade*mask[:,None]+np.asarray([85.,56.,23.])*(rim*(.48+sunset))[:,None]
    return (np.clip(color/255.,0,1)**2.2).astype('f'),mask
def index(w,h):
    a=np.arange(w*h,dtype='i');b=a//w*w+(a+1)%w
    return np.stack([a,a+w,b,b,a+w,b+w],1).reshape(-1,3)
# Polar winding, to be seen from the inside.
W,H=2048,562
f=np.arange(W,dtype='f')*F(2*pi/W);alt=np.linspace(-.15,pi/2-.0002,H+1,dtype='f')[:,None]
v=np.stack([np.sin(f)*np.cos(alt),np.broadcast_to(np.sin(alt),(H+1,W)),-np.cos(f)*np.cos(alt)],2).reshape(-1,3)
color=[];mask=[]
for sub in np.array_split(v,32):
    c,m=compute(sub);color.append(c);mask.append(m)
color=np.concatenate(color);mask=np.concatenate(mask).reshape(H+1,W)
rng=np.random.default_rng(30819)
N=29754
a=rng.uniform(-pi,pi,N);y=rng.uniform(.31,.9999,N);j=(a/(2*pi)*W).astype(int)%W
k=((np.arcsin(y)+.15)/1.7206*H).astype(int)
m=mask[k,j]
lum=(1-m*.96)*smooth(.32,.75,y)*(.22+rng.random(N)**4*2.)
key=lum>.068
a,y,lum=a[key],y[key],lum[key]
d=np.stack([np.sin(a)*np.sqrt(1-y*y),y,-np.cos(a)*np.sqrt(1-y*y)],1)
r=rng.uniform(.05,.144,len(a))
r[::37]*=1.77
e1=np.stack([np.cos(a),np.zeros_like(a),np.sin(a)],1)
e2=np.cross(e1,d)
star=(d[:,None,:]*251.+(e1[:,None,:]*np.array([1.,0.,-1.,0])[None,:,None]+e2[:,None,:]*np.array([0.,1.,0.,-1.])[None,:,None])*r[:,None,None]).reshape(-1,3)
tint=np.repeat((lum[:,None]*np.array([.79,.884,1.12])[None,:]),4,axis=0)
idx=(np.arange(len(a))[:,None]*4+np.array([0,1,2,0,2,3])).reshape(-1,3)
np.savez(output,v=v*254.,c=color,i=index(W,H),star=star.astype('f'),tint=tint.astype('f'),idx=idx.astype('i'))
print(len(v),'sky vertices',len(a),'geometric stars')
