import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io.wavfile import write
np.random.seed(93)
F=44100
N=33*F
t=np.arange(N)/F
def band(x,a,b):
 return sosfilt(butter(2,[a,b],fs=F,btype='bandpass',output='sos'),x)
def noise(n,a,b):
 y=band(np.random.randn(n),a,b)
 return y/np.std(y)
def osc(f,t):
 return np.sin(2*np.pi*f*t)
def put(track,x,start,pan=0):
 i=round(start*F)
 j=min(N-i,len(x))
 track[i:i+j]+=x[:j,None]*np.sqrt([.5-pan*.5,.5+pan*.5])
piano=np.zeros((N,2))
fx=piano.copy()
def note(n,time,vol=.22,sus=1):
 f=440*2**((n-69)/12)
 y=np.arange(round(5.8*F))/F
 a=1-np.exp(-y*155)
 wav=np.zeros_like(y)
 for k,w in enumerate([1,.38,.19,.105,.037,.018,.014,.011],1):
  freq=f*k*(1+.000114*k*k)
  tail=np.exp(-y*(.65+.47*(k-1)+f/1250)/sus)
  wav+=w*(osc(freq,y)+.39*osc(freq*1.00143,y)+.15*osc(freq*.9985,y))*tail
 wav+=noise(len(y),550,3100)*.07*np.exp(-y*67)
 put(piano,wav*a*vol,time,(n-61)*.014)
chords=[[38,45,52,54,61,69],[37,45,52,56,59,64],[35,42,50,57,61,66],[33,40,49,52,56,64],[31,38,47,54,57,62],[30,37,45,52,57,61],[35,42,50,54,57,61],[33,40,47,52,54,64],[38,45,52,54,61,69]]
for i,ch in enumerate(chords):
 start=.21+i*3.6
 for j in range(5):
  note(ch[j],start+[0,.45,.905,1.34,2.72][j]+np.random.uniform(-.018,.018),[.14,.102,.093,.084,.084][j],1.18)
 for j,n in enumerate(ch[2:5]):
  z=np.arange(int(5.7*F))/F;f=440*2**((n-69)/12)
  put(piano,(osc(f*.998,z)+osc(f*1.002,z))*.022*np.sin(np.pi*z/5.7)**2,start,(-.67+.6*j))
for beat,n,v in [(1,76,1),(2.5,73,.88),(3,71,.77),(4,69,.93),(6,68,.73),(7.5,64,.64),(8,66,.89),(9.5,69,.64),(10,73,.7),(11,76,.8),(12,78,1),(14,76,.8),(15,73,.59),(16,71,.88),(17.5,69,.75),(18,74,.86),(19,78,.67),(20,76,.77),(22,73,.77),(24,71,.73),(26,66,.66),(27,69,.62),(28,71,.81),(29,73,.67),(30.5,76,.64),(31,73,.6),(32,69,.84),(32.5,73,.61),(33,76,.61),(34,81,.56)]:
 note(n,.21+beat*.9,.19*v,1.18)
for c in range(2):
 u=np.arange(F*4)/F
 ir=noise(len(u),155,4400)*np.exp(-u*2.42)*(1-np.exp(-u*45))
 ir[:int(F*.027)]=0
 ir/=np.linalg.norm(ir)
 piano[:,c]+=.39*fftconvolve(piano[:,c],ir)[:N]
 fx[:,c]=.0036*noise(N,240,4300)+.013*noise(N,105,340)+.005*noise(N,900,5500)*(.67+.33*osc(.28,t))
for i in range(127):
 start=np.random.uniform(.1,32.9)
 u=np.arange(int(.124*F))/F
 f=np.random.uniform(900,2750)
 put(fx,osc(f*(1+u*1.65),u)*np.exp(-u*57)*.012,start,np.random.uniform(-.88,.88))
for i in [1.7,2,2.4,2.6,14.46,14.68,15,26.4,26.88,27.08]:
 u=np.arange(int(.35*F))/F
 f=np.random.uniform(2380,3400)
 put(fx,osc(f*u+55*osc(2,u),np.ones_like(u))*np.sin(np.pi*u/.35)**3*.012,i,.6 if i<10 else -.54)
# bridge rumble and wheel pairs
en=np.exp(-((t-21)/3.4)**2)
train=noise(N,45,126)*.053+noise(N,330,1500)*.009+osc(322*t-8*np.sqrt(1+(t-21)**2),np.ones_like(t))*.013
for i in np.arange(16,27,.74):
 for j in [0,.116]:
  u=np.arange(int(.36*F))/F
  k=round((i+j)*F)
  train[k:k+len(u)]+=np.exp(-u*19)*(.091*noise(len(u),96,471)+.033*noise(len(u),1200,2900))
for i in [0,1]:fx[:,i]+=train*en*(1+(.52-i)*np.tanh(21-t))
out=(piano+fx)*np.minimum(np.minimum(1,t*2.6),np.minimum(1,(33-t)*.67))[:,None]
out=np.tanh(out*1.76)*.91
write('audio/ambience.wav',F,(out*32767).astype('int16'))
