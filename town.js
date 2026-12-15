const canvas=document.createElement('canvas'),loadingNotice=document.getElementById('wait')
const options={alpha:false,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'}
const gl=canvas.getContext('webgl2',options)
if(!gl){
 loadingNotice.textContent='星川需要 WebGL 2。请用启用硬件加速的浏览器打开下载的 HTML 文件。'
 throw new Error('WebGL 2 is required for the real-time scene.')
}
const T=THREE,S=new T.Scene,C=new T.PerspectiveCamera(66,1,.035,350),R=new T.WebGLRenderer({canvas,context:gl,...options}),V=(...v)=>new T.Vector3(...v),pi=Math.PI
let contextLost=false,magnification=1
document.body.append(R.domElement)
function setLens(factor){
 const normalAngle=Math.min(82,66+22*Math.max(0,1-C.aspect))
 magnification=T.MathUtils.clamp(factor,.79,2.65)
 C.fov=2*Math.atan(Math.tan(normalAngle*pi/360)/magnification)*180/pi
 C.updateProjectionMatrix()
}
onresize=()=>{
 C.aspect=innerWidth/innerHeight;setLens(magnification)
 R.setPixelRatio(devicePixelRatio||1);R.setSize(innerWidth,innerHeight)
}
onresize()
canvas.addEventListener('webglcontextlost',e=>{
 e.preventDefault();contextLost=true
 document.body.classList.add('loading')
 loadingNotice.textContent='正在恢复图形上下文，请稍候。若长时间没有恢复，请重新打开文件。'
})
canvas.addEventListener('webglcontextrestored',()=>{
 contextLost=false;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false
 onresize()
})
let seed=794,r=()=> (seed=seed*16807%2147483647)/2147483647,pick=a=>a[Math.floor(r()*a.length)]
const add=(g,m,x=0,y=0,z=0)=>{let o=new T.Mesh(g,m);o.position.set(x,y,z);S.add(o);return o}
S.fog=new T.FogExp2(0xb6829b,.0108)
S.add(new T.HemisphereLight(0xffdeff,0x9da5cf,.93))
let sun=new T.DirectionalLight(0xffaf94,1.06);sun.position.set(-6,5,-6);S.add(sun)
// Sky is evaluated from the camera ray, in linear space after the display palette.
const skyClock={value:0}
const sky=add(new T.SphereGeometry(265,96,64),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{skyTime:skyClock},
 vertexShader:`varying vec3 ray;void main(){
 ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 }`,
 fragmentShader:`
 varying vec3 ray;uniform float skyTime;
 float hash3(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
 }
 float field(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec3 e=vec3(1.,0.,0.);
 return 3.4641*(mix(
 mix(mix(hash3(i),hash3(i+e.xyy),f.x),mix(hash3(i+e.yxy),hash3(i+e.xxy),f.x),f.y),
 mix(mix(hash3(i+e.yyx),hash3(i+e.xyx),f.x),mix(hash3(i+e.yxx),hash3(i+e.xxx),f.x),f.y),f.z)-.5);
 }
 float fractal(vec3 p,float falloff){
  float gain=1.,v=0.;
  for(int j=0;j<8;j++){
   v+=gain*field(p);
   p=mat3(.8,-.6,0.,.48,.64,-.6,.36,.48,.8)*p*2.047+vec3(6.24,.36,11.1);gain*=falloff;
  }
  return v;
 }
 float stars(vec2 p,float chance,float size){
 vec2 cell=floor(p);
 float probability=hash3(vec3(cell,6.));
 vec2 centre=vec2(hash3(vec3(cell,2.)),hash3(vec3(cell,3.)))*.62+.19;
 vec2 local=fract(p)-centre;
 float v=dot(local,local);
 float s=length(fwidth(p));
 float radius=max(size,s*.457);
 float twinkle=.81+.19*sin(5.68*probability*17.+skyTime*(.75+probability));
 return step(1.-chance,probability)*twinkle*min(1.,size/radius*1.9)*(exp(-v/(radius*radius))+.094*exp(-v/(size*size*9.)));
 }
 void main(){
  vec3 d=normalize(ray);
  float u=max(d.y,0.);
  float h=asin(clamp(d.y,0.,1.));
  vec3 base=mix(vec3(255.,165.,140.),vec3(252.,142.,153.),clamp(h/.09,0.,1.));
  base=mix(base,vec3(209.,124.,163.),clamp((h-.09)/.13,0.,1.));
  base=mix(base,vec3(106.,94.,163.),clamp((h-.22)/.2,0.,1.));
  base=mix(base,vec3(45.,61.,120.),clamp((h-.42)/.23,0.,1.));
  base=mix(base,vec3(17.,26.,68.),clamp((h-.65)/.26,0.,1.));
  base=mix(base,vec3(6.,10.,38.),clamp((h-.91)/.51,0.,1.));
  float gas=fractal(d*5.+vec3(.17,.24,.41),.78);
  float lane=(u-.766-.335*d.x+.046*gas)/.179;
  float band=exp(-lane*lane);
  vec2 st=d.xz/(u+.45);
  float dust=hash3(floor(d*1924.))-.5;
  float mist=gas*5.+band*max(0.,14.+gas*9.+dust*23.);
  base+=mist*vec3(.88,1.,1.32)*min(1.,2.*u);
  // Back-scattered sunset, thin horizontal cirrus and the warm lower
  // edges of the faster foreground cloud bank.
  vec3 west=normalize(vec3(-.613,.086,-.892));
  float sunset=pow(max(.0,dot(d,west)),4.7);
  float low=exp(-pow(abs((u-.188)/.162),2.));
  vec3 sunlit=vec3(48.,21.,3.)*sunset*low;
  base+=sunlit;
  vec3 filaments=d*vec3(9.,43.,8.)+vec3(6.1+skyTime*.0021,.83,2.2);
  filaments.y+=.54*field(d*4.1+vec3(.0,.27,.76));
  float thin=field(filaments)+.54*field(filaments*1.82)+.23*field(filaments*3.76);
  float streak=smoothstep(.24,1.07,thin)*(1.-smoothstep(.32,.649,u));
  base+=streak*vec3(18.,12.,19.)*(.36+.77*sunset);
  vec3 p=d*(6.6/(.32+u))+vec3(.23+skyTime*.0033,13.,1.1+skyTime*.0013);
  float c=fractal(p,.615)+.218*gas+.087*thin;
  float mask=smoothstep(-.26,.346,c)*clamp(1.52-u*1.63,0.,1.);
  float lightRay=field(p+vec3(.07,-.175,0.))-field(p);
  float lit=clamp(.317+.67*lightRay+.218*gas,.0,1.);
  float rim=exp(-abs(c-.096)*3.6)*max(.0,lightRay+.237)*low;
  float topGlow=exp(-pow(abs((u-.255)/.244),2.));
  vec3 shade=base*vec3(.538,.533,.713)+vec3(119.,59.,42.)*lit*topGlow;
  shade+=vec3(31.,14.,3.)*sunset*low;
  vec3 col=mix(base,shade,mask)+rim*vec3(85.,56.,23.)*(.48+sunset);
  float star=stars(st*116.,.082,.066)*207.+stars(st*243.+74.,.079,.058)*116.+stars(st*57.7,.063,.053)*239.;
  vec2 loc=st*15.05;
  vec2 offset=floor(loc);
  vec2 pin=fract(loc)-.23-.53*vec2(hash3(vec3(offset,45.)),hash3(vec3(offset,34.)));
  float cell=hash3(vec3(offset,92.));
  float rad=max(.00386,.385*length(fwidth(loc)));
  float blueStar=(.78+.17*sin(skyTime*.878+cell*79.))*step(.936,cell);
  float core=exp(-dot(pin,pin)/(rad*rad));
  float glow=exp(-length(pin)*42.);
  float spikes=exp(-min(abs(pin.x),abs(pin.y))/(rad*.32))*exp(-length(pin)*18.);
  vec3 glint=mix(vec3(.701,.882,1.),vec3(1.,.852,.693),hash3(vec3(offset,11.)));
  col+=(vec3(.856,.923,1.)*star+glint*blueStar*(268.*core+36.*glow+92.*spikes))*smoothstep(.284,.772,u)*(1.-mask*.954);
  gl_FragColor=vec4(pow(clamp(col/255.,0.,1.),vec3(2.2)),1.);
  #include <colorspace_fragment>
 }`
}))

sky.renderOrder=80;sky.frustumCulled=false
let groups=[[],[],[],[]],dummy=new T.Object3D()
function box(x,y,z,w,h,d,col,l=0,rot=0){dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,rot,0);dummy.updateMatrix();groups[l].push([dummy.matrix.clone(),new T.Color(col)])}
function line(x,y,z,a,b,c,t,col,l=2){if(l===1)l=litRods;else if(l===5)l=2;let dir=V(a-x,b-y,c-z);dummy.position.set((a+x)/2,(b+y)/2,(c+z)/2);dummy.scale.set(t,dir.length(),t);dummy.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());dummy.updateMatrix();groups[l].push([dummy.matrix.clone(),new T.Color(col)])}
// Noto Sans JP outlines are tessellated into raised geometric letters.
const letterCache=new Map()
// The CJK font can put a counter before or after its surrounding contour.
// In a character such as 園 a small counter also sits inside the outer box.
// Attach each counter to the tightest containing stroke, regardless of order.
function glyphShapes(path){
 const loops=path.subPaths.map(p=>{
  const points=p.getPoints(12)
  return {path:p,points,area:T.ShapeUtils.area(points)}
 })
 const winding=Math.sign(loops.reduce((a,b)=>a+b.area,0))
 const solids=loops.filter(p=>p.area*winding>0)
 for(const s of solids){
  s.shape=new T.Shape()
  s.shape.curves=s.path.curves
 }
 function contains(points,q){
  let inside=false
  for(let i=0,j=points.length-1;i<points.length;j=i++){
   const a=points[j],b=points[i]
   if((a.y>q.y)!==(b.y>q.y)&&q.x<a.x+(q.y-a.y)*(b.x-a.x)/(b.y-a.y))inside=!inside
  }
  return inside
 }
 for(const h of loops){
  if(h.area*winding>=0)continue
  let owner=null
  for(const s of solids){
   if(Math.abs(s.area)<=Math.abs(h.area)||owner&&Math.abs(s.area)>=Math.abs(owner.area))continue
   if(contains(s.points,h.points[0]))owner=s
  }
  if(!owner)throw new Error('Uncontained glyph counter')
  owner.shape.holes.push(h.path)
 }
 return solids.map(s=>s.shape)
}
function outlines(text){
 if(letterCache.has(text))return letterCache.get(text)
 let shapes=[],origin=0
 for(let key of text){
  let [advance,records]=contours[key]||contours[' '],path=new T.ShapePath()
  for(let [op,x,y,b,c,e,f] of records){
   if(op===0)path.moveTo(origin+x,y)
   if(op===1)path.lineTo(origin+x,y)
   if(op===2)path.bezierCurveTo(origin+x,y,origin+b,c,origin+e,f)
   if(op===3)path.currentPath.closePath()
  }
  shapes.push(...glyphShapes(path));origin+=advance+25
 }
 const g=new T.ExtrudeGeometry(shapes,{depth:25,bevelEnabled:false,curveSegments:4,steps:1})
 g.computeBoundingBox();let size=g.boundingBox.getSize(V());g.center();g.scale(1/size.x,1/size.y,1/size.z)
 const pair=[g,size.x/size.y,shapes];letterCache.set(text,pair);return pair
}
function lettering(parent,x,y,z,w,h,str,col,rot=-pi/2,depth=.007){
 let [g,ratio]=outlines(str),width=Math.min(w,h*ratio)
 let o=new T.Mesh(g,new T.MeshBasicMaterial({color:col}))
 o.position.set(x,y,z);o.rotation.y=rot;o.scale.set(width,width/ratio,depth);parent.add(o)
 return o
}
function plaque(parent,x,y,z,w,h,str,bg,fg,rot=-pi/2){
 let g=new T.Group();g.position.set(x,y,z);g.rotation.y=rot;parent.add(g)
 let backing=new T.Mesh(new T.BoxGeometry(w,h,.016),new T.MeshBasicMaterial({color:bg}))
 g.add(backing);lettering(g,0,0,.014,w*.91,h*.692,str,fg,0,.009)
 return g
}
function sign(...args){return plaque(S,...args)}
function aura(color,o){
 const mat=new T.SpriteMaterial({color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:o})
 mat.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec2 corner;\n'+shader.vertexShader.replace('void main() {','void main() { corner=uv-.5;')
 shader.fragmentShader='varying vec2 corner;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
 float sq=dot(corner,corner);
 diffuseColor.a*=.68*exp(-sq*392.)+.226*exp(-sq*57.)+.094*exp(-sq*16.);
 `)
 }
 return new T.Sprite(mat)
}
const halos=[]
function glow(...args){halos.push(args)}

let breeze={value:0}
const windSample=`
 vec3 worldBase=(instanceMatrix*vec4(position,1.)).xyz;
 vec2 wavePhase=vec2(worldBase.x*4.26+gust*3.12,worldBase.z*.81+gust*1.52);
 float wind=sin(wavePhase.y)+.39*sin(wavePhase.x);
 float crown=(worldBase.y-.3)*.32, reach=clamp(crown,0.,1.);
 const vec3 bendAxis=vec3(.051,.018,.076);
`
const bend=`transformed+=bendAxis*wind*reach;`
function withWind(material){
 material.onBeforeCompile=shader=>{
  shader.uniforms.gust=breeze
  if(material.isMeshLambertMaterial){
   // Transform a leaf's normal with the inverse transpose of the actual
   // bending deformation. The wind field is measured in world coordinates.
   shader.vertexShader='varying vec3 treePos;\n'+shader.vertexShader.replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    ${windSample}
    vec3 slope=vec3(1.6614*cos(wavePhase.x)*reach,(crown>0.&&crown<1.)?.32*wind:0.,.81*cos(wavePhase.y)*reach);
    vec3 gradient=transpose(mat3(instanceMatrix))*slope;
    objectNormal=normalize(objectNormal-gradient*(dot(bendAxis,objectNormal)/(1.+dot(gradient,bendAxis))));
   `)
   shader.fragmentShader='varying vec3 treePos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 l=vec3(-2.64,4.82,2.+14.*floor((treePos.z-2.)/14.+.5))-treePos;
    float att=1./(.77+dot(l,l)*.101);
    vec3 ambient=mix(vec3(.119,.18,.28),vec3(.19,.24,.42),smoothstep(3.,6.,treePos.y));
    vec3 rim=vec3(.823,.475,.25)*pow(1.-abs(dot(normalize(vViewPosition),normal)),3.)*att;
    outgoingLight=outgoingLight*.852+diffuseColor.rgb*(ambient+vec3(2.04,1.61,.7)*att+rim);
    #include <opaque_fragment>`)
  }
  const deformed=material.isMeshLambertMaterial?bend+'treePos=(instanceMatrix*vec4(transformed,1.)).xyz;':windSample+bend
  shader.vertexShader='uniform float gust;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+deformed)
 }
 return material
}
// Height derivatives in world space alter the shading normal. No UV samples.
const grainShader=`
 float rnd3(vec3 p){
  vec3 v=fract(p*.1031);v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
 }
 float timber(vec3 p){
  float a=p.x*15.+p.y*18.+.3*sin(p.z*1.7+p.y*3.);
  return sin(6.28*a+.44*sin(a*2.+p.z*2.3))*.58+.27*sin(17.*a)+.15*sin(3.*a);
 }
`
const areaSpecular=`
  // Analytic area highlights on poles, handrails, frames and enamel. The
  // roughness broadens the apparent light, Fresnel weights the viewing angle.
  vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
  vec3 eWorld=normalize(cameraPosition-wpos);
  vec3 ray=reflect(-eWorld,nWorld);
  float rim=pow(1.-clamp(dot(nWorld,eWorld),0.,1.),4.);
  float spread=.029+roughnessFactor*roughnessFactor;
  vec3 skyGlow=mix(vec3(.114,.064,.122),vec3(.017,.032,.091),smoothstep(.0,.62,ray.y));
  vec3 shopIncident=mix(vec3(.022,.021,.041),skyGlow,smoothstep(-.15,.14,ray.y));
  if(ray.x>.048&&wpos.x<5.93&&wpos.y<7.){
   float planeDist=(5.95-wpos.x)/ray.x;
   vec2 hit=wpos.zy+ray.zy*planeDist;
   float blur=.042+spread*planeDist;
   vec2 wall=max(abs(hit-vec2(-10.,1.844))-vec2(5.9,1.73),.0);
   vec2 fascia=max(abs(hit-vec2(-10.,3.61))-vec2(6.14,.462),.0);
   vec2 shoji=max(abs(vec2(abs(hit.x+9.5)-10.5,hit.y-1.614))-vec2(3.44,1.12),.0);
   vec3 lamps=vec3(.308,.296,.25)*exp(-dot(wall,wall)/(blur*blur));
   lamps+=vec3(.5,.82,1.03)*exp(-dot(fascia,fascia)/(blur*blur))/(1.+blur);
   lamps+=vec3(.573,.193,.062)*exp(-dot(shoji,shoji)/(blur*blur));
   shopIncident+=lamps/(1.+blur*.43);
  }
  float specWeight=.029+metalnessFactor*.396;
  outgoingLight+=shopIncident*(.31+.69*sqrt(max(.0,metalnessFactor)))*mix(specWeight,.656,rim);
`
function material(type,roughness,metalness,strength){
 let mat=new T.MeshStandardMaterial({roughness,metalness})
 mat.customProgramCacheKey=()=>type+strength
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 wpos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
  #include <project_vertex>
  vec4 pp=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    pp=instanceMatrix*pp;
  #endif
  wpos=(modelMatrix*pp).xyz;`)
  shader.fragmentShader='varying vec3 wpos;\n'+grainShader+shader.fragmentShader.replace('#include <opaque_fragment>',`
  ${type==='steel'?areaSpecular:''}
  if(wpos.x>5.82&&wpos.z>-16.3&&wpos.z< -3.7&&wpos.y<3.3){
   outgoingLight=outgoingLight/(1.+.62*outgoingLight)+.091*diffuseColor.rgb;
  }
  #include <opaque_fragment>`).replace('#include <normal_fragment_maps>',`
  vec3 uvw=wpos;
  float f=length(fwidth(uvw));
  float randomGrain=rnd3(floor(uvw*117.))-.5;
  float bumpHeight=${type==='wood'?'timber(uvw)*.00176+randomGrain*.001':type==='bark'?'(.0024*sin(uvw.x*113.+uvw.z*75.+sin(uvw.y*9.2))+.0023*randomGrain)':type==='steel'?'(.00006*sin(uvw.y*864.)+.00018*randomGrain)':'randomGrain*.00216+.0008*sin(uvw.x*65.+uvw.z*57.)'};
  bumpHeight*=1.-smoothstep(.014,.076,f);
  vec3 ds=-dFdx(vViewPosition),dt=-dFdy(vViewPosition);
  vec3 r1=cross(dt,normal),r2=cross(normal,ds);
  float determinant=dot(ds,r1);
  vec3 grad=sign(determinant)*(dFdx(bumpHeight)*r1+dFdy(bumpHeight)*r2);
  normal=normalize(max(abs(determinant),.000000001)*normal-grad*${strength.toFixed(3)});
  diffuseColor.rgb*=1.+${type==='wood'?'.125*timber(uvw)':'.054*randomGrain'}*(1.-smoothstep(.008,.05,f));
  `)
 }
 return mat
}

const wood=material('wood',.6,.04,.63),chrome=material('steel',.29,.62,.43),
paint=material('steel',.47,.19,.58),stoneMat=material('stone',.78,.015,.6)
groups.push([],[],[],[],[])
const litRods=groups.push([])-1

const iron=0x27263c,stone=0x777285,cream=0xffdd9a,white=0xfff7dc

box(-6.915,-.502,0,.15,1.15,154,stone);box(-3.06,-.032,0,.12,.212,154,stone)
box(3.56,-.032,0,.12,.212,154,stone)
for(let x of [-2.98,3.46])box(x,.001,0,.1,.01,154,0xeee1cd)
for(let z=-75;z<76;z+=3){
 box(-6.8,.65,z,.09,1.17,.09,iron)
 for(let y of [.27,.54,.81,1.15])box(-6.8,y,z,.055,.05,3.1,iron)
}
let houseSeed=380;const buildingRnd=()=>((houseSeed=houseSeed*16807%2147483647)/2147483647)
// wooded ridge line
for(let j=0;j<3;j++){
 let pos=[],tri=[],h=Array.from({length:1024},(_,i)=>{let a=i*pi/512;return 15+j*6+4*Math.sin(a*9+j*3)+2*Math.sin(a*23)+.96*Math.sin(a*63+j)+r()*.86})
 for(let i=0;i<=1024;i++){let a=i*pi/512
 for(let y of [-20,h[i%1024]])pos.push((85+27*j)*Math.cos(a),y,(85+27*j)*Math.sin(a))
 if(i){let k=i*2;tri.push(k-2,k-1,k,k-1,k+1,k)}
 }
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(tri)
 add(geo,new T.MeshBasicMaterial({side:T.DoubleSide,color:[0x624560,0x885773,0xab6982][j],fog:false}))
}
// The roof has a solid gable, sloping tile courses, ridge caps and a
// suspended rain gutter. All mouldings are independent of the window glass.
function tilted(x,y,z,w,h,d,rx,ry,rz,c,g=0){
 dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ')
 dummy.updateMatrix();groups[g].push([dummy.matrix.clone(),new T.Color(c)])
}
function gable(x,h,z,wall,side,id){
 const up=1.813+(Math.abs(id)%3)*.236,pitch=Math.atan(up/5.455),run=Math.hypot(up,5.455)
 const roofColor=[0x463749,0x2b3547,0x343548][Math.abs(id)%3]
 const shape=new T.Shape()
 shape.moveTo(-5,0);shape.lineTo(5,0);shape.lineTo(0,up);shape.closePath()
 let g=new T.ExtrudeGeometry(shape,{depth:9,bevelEnabled:false})
 let face=add(g,new T.MeshStandardMaterial({color:wall,roughness:.87}),x-4.5,h,z)
 face.rotation.y=pi/2;face.castShadow=face.receiveShadow=true
 for(let k of [-1,1]){
  let edge=z+5.455*k
  tilted(x,h+.052+up*.5,z+2.7275*k,10.2,.145,run,k*pitch,0,0,roofColor)
  for(let end of [-1,1]){
   let xx=x+end*5.07
   tilted(xx,h+up*.5-.024,z+2.7275*k,.111,.233,run+.136,k*pitch,0,0,0x493d42,4)
   tilted(xx+end*.067,h+up*.5-.065,z+2.7275*k,.039,.036,run+.16,k*pitch,0,0,0xb09884)
  }
  for(let i=1;i<=15;i++){
   let t=i/15
   tilted(x,h+up*(1-t)+.143,z+5.455*t*k,10.226,.036,.117,k*pitch,0,0,i%3?0x44445a:0x4d4a5a)
  }
  for(let i=-12;i<=12;i++){
   let xx=x+i*.406
   line(xx,h+up+.131,z,xx,h+.13,edge,.076,roofColor)
  }
  line(x-5.19,h-.068,edge,x+5.19,h-.068,edge,.118,iron)
  for(let j=-4;j<=4;j+=2)box(x+j,h-.044,edge,.051,.129,.177,0x736779)
  line(x+side*4.626,h-.077,edge,x+side*4.626,h-.519,z+k*4.863,.099,roofColor)
  for(let u=-4;u<5;u++)box(x+u,h-.076,z+k*5.213,.138,.164,.526,0x604a44)
 }
 line(x-5.24,h+up+.212,z,x+5.24,h+up+.212,z,.245,roofColor)
 for(let j of [-1,1]){
  line(x+j*5.21,h+up+.212,z,x+j*5.27,h+up+.212,z,.316,0x5d5262)
 }
 let X=x+side*4.553
 box(X,h+.796,z,.087,.542,.773,iron)
 for(let j=-2;j<=2;j++)box(X+side*.054,h+.796+.095*j,z,.094,.036,.737,0x867877)
 box(X,h+.182,z,.108,.125,9.691,0x57494a)
 line(x+1,h+up-.3,z,x+1,h+up+2.52,z,.047,iron)
 line(x+1,h+up+2.22,z-.89,x+1,h+up+2.22,z+.89,.035,iron)
 for(let i=-3;i<=3;i++)box(x+1,h+up+2.253,z+i*.248,.98-i*.089,.026,.026,iron)
}
const houseGlass=groups.push([])-1
const housing=new T.MeshBasicMaterial()
housing.onBeforeCompile=shader=>{
 shader.uniforms.uTime=breeze
 shader.vertexShader='varying vec3 pWindow,positionWorld,glazingNormal;\n'+shader.vertexShader.replace('#include <project_vertex>',`
  #include <project_vertex>
  pWindow=position;positionWorld=(instanceMatrix*vec4(position,1.)).xyz;
  glazingNormal=normalize(mat3(instanceMatrix)*normal);
 `)
 shader.fragmentShader='varying vec3 pWindow,positionWorld,glazingNormal;uniform float uTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  vec3 v=normalize(positionWorld-cameraPosition);
  vec3 r=reflect(v,normalize(glazingNormal));
  float f=.074+.688*pow(1.-abs(dot(normalize(glazingNormal),v)),3.);
  vec3 evening=mix(vec3(.263,.096,.187),vec3(.019,.031,.102),smoothstep(-.03,.63,r.y));
  float lateral=abs(glazingNormal.x)>.5?pWindow.z:pWindow.x;
  float border=min(.5-abs(lateral),.5-abs(pWindow.y));
  float ao=mix(.62,1.,smoothstep(-.021,.115,border));
  bool lit=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))>.478;
  if(lit){
    float tv=step(diffuseColor.r,diffuseColor.b)*sin(3.*uTime+positionWorld.z)*.039;
    float light=.85+.184*pWindow.y+.038*sin(3.*lateral)+tv;
    diffuseColor.rgb*=light*ao;
    diffuseColor.b*=.74+.286*(pWindow.y+.5);
    diffuseColor.rgb=mix(diffuseColor.rgb,evening,f*.46);
  }else diffuseColor.rgb=mix(diffuseColor.rgb*.62,evening,f+.118)*ao;
 `)
}
function domesticDetails(x,f,y,z,storey,side,balcony,id){
 const wallFace=f+side*.36
 const colour=[0x625363,0x9c8885,0x726378,0x88737a][Math.abs(id)%4]
 for(let k of [-1,0,1]){
  let tz=z+3.28*k,v=Math.abs(97*storey+47*k+id*61+19)
  // Upper slatted blind, runners, curtain rail and latch.
  if(v%4===1||v%5===2){
   for(let a=0;a<3+v%5;a++){
    box(f+side*.17,y+(balcony?.926:.655)-a*.068,tz,.038,.037,2.184,colour)
   }
  }
  for(let s of [-1,1]){
   box(f+side*.187,y,tz+s*1.105,.057,balcony?2.014:1.526,.042,0x615363)
   box(f+side*.208,y-.145,tz+s*.062,.056,.177,.022,0x857573)
  }
  if(v%4===2){
   const rack=f+(balcony?.871:.413)*side,H=y-(balcony?.96:.675)
   box(rack,H,tz-.304,.289,.218,1.336,0x875b4b)
   box(rack,H+.11,tz-.304,.322,.053,1.377,0xab7c64)
   for(let q=0;q<8;q++){
    let h=.155+.062*Math.sin(q*8)
    box(rack,H+.095+h*.5,tz-.854+.164*q,.197,h,.177,0x415c3b)
    if(q%3===1)box(rack+.063*side,H+.101+h,tz-.854+.164*q,.105,.092,.089,0xdc98a2)
   }
  }
  if(balcony){
   for(let dx of [-1.18,1.18]){
    line(f+.423*side,y+1.27,tz+dx,f+1.017*side,y+.887,tz+dx,.033,0x8e8192)
    line(f+.419*side,y+.876,tz+dx,f+1.019*side,y+.876,tz+dx,.033,0x8e8192)
   }
   line(f+.94*side,y+.919,tz-1.371,f+.94*side,y+.919,tz+1.369,.031,0xb3a6ad)
   if(v%6===0){
    for(let q=-2;q<=2;q++){
     let u=tz+q*.459
     line(f+.94*side,y+.919,u,f+.94*side,y+.813,u,.013,iron)
     for(let s of [-1,1])line(f+.94*side,y+.813,u,f+.94*side,y+.687,u+.218*s,.013,iron)
     box(f+.94*side,y+.29,u,.048,.784,.371,[0xceb8b4,0x647a91,0x9d9895,0x9b6b69,0xeee0c2][q+2])
    }
   }
  }
 }
 for(let v of [-1,1]){
  const zz=z+v*4.78
  for(let off of [-1.173,.376,1.283])line(f+side*.112,y+off,zz,f+side*.112,y+off+.052,zz,.153,0x746777)
  box(f+side*.21,y-1.273,zz,.392,.149,.374,colour)
 }
 if(!balcony){
  for(let j=0;j<=3;j++)box(wallFace,y-.544,z+(j*3.28-4.92),.435,1.609,.146,colour)
  box(f+.192*side,y-1.31,z,.492,.049,10.039,0xafa3a7)
 }
 if(side===1&&storey===0){
  for(let j=-4;j<=4;j++)box(f+side*.659,.253,z+j,.293,.359,.961,0x514953)
  box(f+side*.659,.457,z,.317,.072,9.08,0xafa0a0)
 }
}

function apartment(x,z,n,side){
 const id=Math.round(z/11)
 if(z<=-44)z-=5.37
 if(z>=44)z+=4.673
 const hasGable=(x===-36&&[-6,-3,-1,2,4,7].includes(id))||(x===11.5&&[1,3,-5].includes(id))

 let h=n*2.9,wall=pick([0x736076,0x80727f,0x514b64,0x968281]),f=x+side*4.5,a=side*pi/2
 box(x,h/2,z,9,h,10,wall);box(x,h,z,9.25,.15,10.3,iron)
 if(hasGable)gable(x,h,z,wall,side,id)
 else{
  box(x,h+.74,z-2,4,1.45,3,stone);box(x,h+1.52,z-2,4.15,.12,3.27,iron)
  for(let y of [.176,.713])box(f+side*.012,h+y,z,.039,.044,9.666,iron)
  for(let k=-4.78;k<5;k+=.883)line(f,h+.026,z+k,f,h+.74,z+k,.042,iron)
  for(let i=-3;i<=3;i++)box(x+side*2.03,h+.716+i*.138,z-2,.098,.061,2.43,0x3c3b54)
 }
 let kind=r()>.45?.5:0
 for(let j=0;j<n;j++){
 let y=1.45+j*2.9;r()
 if(Math.abs(x)<40&&Math.abs(z)<51)domesticDetails(x,f,y,z,j,side,kind===0,id)
 // Glazing behind a projecting sill. Recesses are modeled individually.
 for(let k=-1;k<=1;k++){
  let tz=z+k*3.28,facing=f+side*.063
  let lit=buildingRnd()>.48
  let gl=lit?[0xffc580,0xffdfa8,0xa9c6e5,0xffe8c5][buildingRnd()*4|0]:[0x282a40,0x414063,0x464157,0x2b3547][buildingRnd()*4|0]
  let ht=kind===0?1.91:1.39
  box(facing,y,tz,.095,ht+.204,2.436,iron)
  for(let h of [-1,1]){
   box(facing+side*.058,y,tz+h*.55,.032,ht,1.047,gl,houseGlass)
   if(lit&&buildingRnd()>.28){
    const c=buildingRnd()*.686+.163
    box(facing+side*.087,y,tz+h*(1.073-c*.5),.01,ht,c,0xb37762,1)
    for(let q=0;q<3;q++)box(facing+side*.095,y,tz+h*(1.056-c*.3*q),.008,ht,.035,0xeaa876,1)
   }
   box(facing+side*.168,y+h*(ht/2+.061),tz,.31,.091,2.42,wall)
  }
  box(facing+side*.104,y+.35,tz,.048,.046,2.32,iron)
  if(kind!==0){
   box(facing+side*.351,y-.184,tz,.04,.065,2.404,iron)
   for(let p=0;p<9;p++)box(facing+side*.351,y-.478,tz-1.15+p*.29,.029,.585,.031,iron)
  }
  for(let s of [-1,1]){
   let tz2=z+s*5.065,xx=x+k*2.9
   box(xx,y,tz2,1.992,1.473,.11,iron)
   for(let j of [-1,1])box(xx+j*.436,y,tz2+s*.064,.793,1.265,.025,buildingRnd()<.32?0xffcb96:0x363650,houseGlass)
   box(xx,y-.682,tz2+s*.1,2.021,.116,.21,wall)
  }
  if(Math.abs(x)<40&&Math.abs(z)<39&&k===1){
   box(facing+side*.397,y-1.016,tz+.961,.47,.506,.828,0x8b7e89)
   for(let j=0;j<5;j++)box(facing+side*.642,y-1.152+.077*j,tz+.96,.021,.024,.657,iron)
  }
 }

 box(f+.18*side,y-1.39,z,.5,.115,10.1,wall)
 if(kind===0){
 box(f+side*.64,y-1.39,z,1.28,.112,10.15,wall)
 box(f+side*1.24,y-.47,z,.062,.062,10,iron)
 for(let q=-4.9;q<5;q+=.34)box(f+side*1.24,y-.91,z+q,.027,.87,.027,0x464255)
 for(let q of [-4.94,-1.67,1.67,4.94])box(f+.63*side,y,z+q,1.24,2.9,.094,wall)
 }
 }
 for(let k of [-4.78,4.78])line(f+.13*side,.1,z+k,f+.13*side,h,z+k,.108,stone)
 if(hasGable)return
 line(x,h,z,x,h+3.5,z,.034,iron)
 for(let j=0;j<5;j++)box(x,h+2.8,z+.19*j,1,.025,.03,iron)
 for(let j=0;j<3;j++){
 box(x+2,h+.48,z+j,.9,.82,.9,stone)
 for(let i=0;i<4;i++)box(x+2+side*.46,h+.25+i*.12,z+j,.02,.03,.75,iron)
 }
}
box(-40,-1,0,20,2,180,iron)
for(let i=-7;i<=7;i++){
 apartment(-36,i*11,1+Math.floor(3*r()),1)
 apartment(-49,i*11,2+Math.floor(5*r()),1)
 apartment(24,i*11,3+Math.floor(4*r()),-1)
 if(i!= -1&&i!=-2&&i!=0)apartment(11.5,i*11,2+Math.floor(r()*3),-1)
}
// A recessed retail interior with real gaps, back wall, lit aisle ceiling and front display stands.
box(9.28,4.012,-10,6.65,.28,12.55,iron)
box(12.48,1.65,-10,.15,3.34,12.52,0x645e69)
box(9.25,3.147,-10,6.49,.09,12.59,0xb9b9ac)
box(9.03,3.54,-10,6.15,.8,12.51,0x564c63)
let goodsSeed=4358
function goodsRand(){return (goodsSeed=goodsSeed*16807%2147483647)/2147483647}
const palette=[[0xf16b28,0x9f271b,0xf0c741,0xa6b843,0xfbf0c0,0xda423b],[0x4f943f,0x8dbacb,0xe0a239,0xa43a21,0x335ca2,0x84bd81],[0xe03528,0xfad55f,0x3e4b69,0xfff3e1,0x2b7634,0xeb7f19],[0xf3e9cd,0xdf9936,0x2f4433,0xb34942,0xf1be63,0xe7e0be]]
const shelfIvory=0xf0e2c7
// Revolved profiles give each container a shoulder, seal, lip and base.
const items=new Map()
function itemGeometry(g){
 const id=groups.length;groups.push([]);items.set(id,g);return id
}
// Index a surface of revolution with a single seam and one vertex per
// axial pole. Only a sharp rim needs separate shading on its two sides.
function turnProfile(profile,segments){
 const points=[],normals=[],faces=[]
 const slope=profile.slice(1).map(([r,y],i)=>{
  const [R,Y]=profile[i]
  return new T.Vector2(y-Y,R-r).normalize()
 })
 const rings=new Map()
 function ring(i,edge){
  const [r,y]=profile[i]
  let v=slope[edge],key=i
  if(i>0&&i+1<profile.length){
   if(slope[i-1].dot(slope[i])>.585)v=slope[i-1].clone().add(slope[i]).normalize()
   else if(edge===i)key=-i
  }
  if(rings.has(key))return rings.get(key)
  const row=[]
  const start=points.length/3
  if(r===0){
   points.push(0,y,0);normals.push(0,Math.sign(v.y)||1,0)
   for(let j=0;j<segments;j++)row.push(start)
  }else for(let j=0;j<segments;j++){
   const phi=2*pi*j/segments,u=Math.sin(phi),w=Math.cos(phi)
   row.push(start+j);points.push(u*r,y,w*r);normals.push(u*v.x,v.y,w*v.x)
  }
  rings.set(key,row)
  return row
 }
 for(let i=0;i<profile.length-1;i++){
  const a=ring(i,i),b=ring(i+1,i)
  for(let j=0;j<segments;j++){
   const k=(j+1)%segments
   if(a[j]!==a[k])faces.push(a[j],a[k],b[j])
   if(b[j]!==b[k])faces.push(a[k],b[k],b[j])
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 g.setIndex(faces);g.userData.profile=true
 return g
}
// At the sharpest twig forks a shared vertex cannot represent both sides
// of a crease. Separate only the affected corners and retain their pigment.
function splitCreases(g){
 const p=g.attributes.position,n=g.attributes.normal,ix=g.index.array
 const a=V(),b=V(),c=V(),v=V(),redirect=[]
 for(let f=0;f<ix.length;f+=3){
  a.fromBufferAttribute(p,ix[f])
  b.fromBufferAttribute(p,ix[f+1]).sub(a)
  c.fromBufferAttribute(p,ix[f+2]).sub(a)
  b.cross(c).normalize()
  for(let k=0;k<3;k++){
   const j=ix[f+k]
   if(v.fromBufferAttribute(n,j).dot(b)<.066)redirect.push([f+k,j,b.clone().addScaledVector(v,.245).normalize()])
  }
 }
 if(!redirect.length)return
 for(let [key,attribute] of Object.entries(g.attributes)){
  const count=attribute.itemSize,data=new Float32Array((attribute.count+redirect.length)*count)
  data.set(attribute.array)
  redirect.forEach(([corner,i,normal],k)=>{
   const target=attribute.count+k
   if(key==='normal')normal.toArray(data,target*count)
   else for(let j=0;j<count;j++)data[target*count+j]=attribute.array[i*count+j]
   ix[corner]=target
  })
  g.setAttribute(key,new T.BufferAttribute(data,count))
 }
}
function latheItem(rows){
 return itemGeometry(turnProfile(rows.map(([r,y])=>[r,y-.5]),20))
}
const petBottle=latheItem([[0,.009],[.364,0],[.48,.035],[.495,.074],[.481,.113],[.485,.65],[.497,.68],[.48,.711],[.481,.76],[.405,.823],[.26,.871],[.208,.896],[.208,.927],[0,.927]])
const ramenCup=latheItem([[0,0],[.359,0],[.389,.023],[.389,.098],[.382,.116],[.446,.807],[.46,.886],[.491,.903],[.491,.939],[0,.939]])
const tinCan=latheItem([[0,.006],[.414,0],[.451,.028],[.451,.069],[.492,.134],[.492,.852],[.453,.933],[.45,.952],[.463,.961],[.463,.986],[.421,1.],[.397,.976],[0,.974]])
function triangularItem(){
 const s=new T.Shape()
 s.moveTo(-.42,-.48);s.lineTo(.42,-.48);s.quadraticCurveTo(.5,-.48,.471,-.405)
 s.lineTo(.057,.435);s.quadraticCurveTo(.0,.552,-.057,.435);s.lineTo(-.471,-.405)
 s.quadraticCurveTo(-.5,-.48,-.42,-.48)
 const g=new T.ExtrudeGeometry(s,{depth:.91,bevelThickness:.025,bevelSize:.032,bevelSegments:2,curveSegments:4})
 g.center();return itemGeometry(g)
}
const triangular=triangularItem()
const labelBatch=new Map(),inkFaces=new Map()
// Some Bezier glyphs contain consecutive almost-collinear samples. Improve
// the smaller angle by swapping an interior diagonal in a convex pair.
// The outline, counters and vertex positions are left exactly in place.
function refineGlyph(g){
 const p=g.attributes.position.array,idx=g.index.array,N=p.length/3,edge=new Map()
 const key=(a,b)=>a*N+b
 function account(i,add){
  for(let k=0;k<3;k++){
   const e=key(idx[i+k],idx[i+(k+1)%3])
   if(add)edge.set(e,i);else edge.delete(e)
  }
 }
 function quality(a,b,c){
  const x=p[3*b]-p[3*a],y=p[3*b+1]-p[3*a+1],u=p[3*c]-p[3*a],v=p[3*c+1]-p[3*a+1]
  return (x*v-u*y)/Math.max(x*x+y*y,u*u+v*v,(x-u)**2+(y-v)**2,1.e-20)
 }
 for(let i=0;i<idx.length;i+=3)account(i,true)
 for(let j=0;j<3;j++)for(let i=0;i<idx.length;i+=3){
  const q=quality(idx[i],idx[i+1],idx[i+2])
  if(q>.014)continue
  for(let k=0;k<3;k++){
   const a=idx[i+k],b=idx[i+(k+1)%3],c=idx[i+(k+2)%3],other=edge.get(key(b,a))
   if(other===undefined||other===i)continue
   let u=0
   while(u<3&&idx[other+u]!==b)u++
   if(u===3)continue
   const d=idx[other+(u+2)%3]
   if(c===d||edge.has(key(c,d))||edge.has(key(d,c)))continue
   const better=Math.min(quality(c,a,d),quality(c,d,b))
   if(better<=Math.max(q,.0003)+.0001)continue
   account(i,false);account(other,false)
   idx.set([c,a,d],i);idx.set([c,d,b],other)
   account(i,true);account(other,true);break
  }
 }
}
function stamp(x,y,z,w,h,text,col,angle=-pi/2,depth=.00095){
 let [,ratio,shapes]=outlines(text),ww=Math.min(w,h*ratio)
 if(!inkFaces.has(text)){
  const g=new T.ShapeGeometry(shapes,5);refineGlyph(g);g.computeBoundingBox();const dims=g.boundingBox.getSize(V())
  g.center();g.scale(1/dims.x,1/dims.y,1);inkFaces.set(text,g)
 }
 let g=inkFaces.get(text)
 dummy.position.set(x,y,z);dummy.scale.set(ww,ww/ratio,depth)
 dummy.rotation.set(0,angle,0);dummy.updateMatrix()
 if(!labelBatch.has(g))labelBatch.set(g,[])
 labelBatch.get(g).push([dummy.matrix.clone(),new T.Color(col)])
}
function goods(x,y,z,w,h,kind,angle,variant,signage=false){
 const count=Math.max(1,Math.floor(w/[.174,.105,.157,.182][kind])),slot=w/count
 const sx=Math.sin(angle),sz=Math.cos(angle)
 const toFront=(u,v,d)=>[x+u*sz+d*sx,y+v,z-u*sx+d*sz]
 const blk=(u,v,d,W,H,D,c,g=8)=>box(...toFront(u,v,d),W,H,D,c,g,angle)
 const cyl=(u,v,d,H,W,c)=>blk(u,v,d,W,H,W,c,7)
 const print=(u,v,d,W,H,label,c)=>stamp(...toFront(u,v,d),W,H,label,c,angle)
 const aisle=Math.abs(z+10)<1.89||x<7.3||x>11.65&&Math.abs(z+10)<1.92
 const show=signage||aisle
 for(let j=0;j<count;j++){
  let u=-w/2+slot*(j+.5),k=(variant*3+Math.floor(j/2)+(Math.floor(x*2)+23)%6)%6
  let col=palette[kind][k],paper=0xfff4da,ink=0x593128
  let tall=h*(.75+.128*goodsRand()),width=slot*(.779+.155*goodsRand()),d=.038+goodsRand()*.022
  let bottom=-h*.427
  if(kind===1){
   let rad=Math.min(.087,width)
   let tint=[0x929034,0xc0e4e8,0xe8831b,0x612f18,0xadbddb,0xb56328][k]
   let metal=k===3||k===4
   if(metal)tall*=.76
   let rim=metal?0xafadaa:variant%2?0xffedca:col
   blk(u,bottom+tall*.5,d,rad,tall,rad,metal?col:tint,metal?tinCan:petBottle)
   if(metal){
    cyl(u,bottom+tall*.979,d,.007,rad*.923,rim)
    cyl(u,bottom+tall*.041,d,.007,rad*.937,rim)
    blk(u,bottom+tall*1.012,d,.012,.005,.026,0x605557)
   }else{
    cyl(u,bottom+tall*.955,d,tall*.095,rad*.497,rim)
    cyl(u,bottom+tall*.904,d,tall*.027,rad*.547,0xe2d3b1)
    cyl(u,bottom+tall*.397,d,tall*.496,rad*.997,col)
   }
   let brand=['緑茶','天然水','みかん','珈琲','珈琲','紅茶'][k]
   cyl(u,bottom+tall*.59,d,tall*.046,rad*1.027,paper)
   cyl(u,bottom+tall*.255,d,tall*.013,rad*1.033,paper)
   let background=k===1?0x234789:paper
   blk(u,bottom+tall*.417,d+.484*rad,.057,tall*.254,.004,background)
   if(show)print(u,bottom+tall*.417,d+.484*rad+.003,.052,.024,brand,k===1?paper:col)
   else blk(u,bottom+tall*.428,d+.514*rad,.039,.008,.006,col)
  }else if(kind===2){
   let H=tall*.782
   blk(u,bottom+.5*H,d,width,H,width,k%3?col:0xd04329,ramenCup)
   cyl(u,bottom+.867*H,d,.013,width*.926,paper)
   cyl(u,bottom+.196*H,d,.009,width*.815,paper)
   cyl(u,bottom+.952*H,d,.007,width*.996,paper)
   cyl(u,bottom+.978*H,d,.004,width*.858,col)
   blk(u,bottom+H*.514,d+width*.415,width*.695,H*.363,.01,paper)
   if(show)print(u,bottom+H*.514,d+width*.415+.006,width*.623,.029,['うどん','塩そば','そば','焼そば','天ぷら','味噌'][k],ink)
   else blk(u,bottom+H*.52,d+width*.455,width*.49,.017,.006,ink)
  }else if(kind===3&&variant%2){
   let c=bottom+tall*.12
   blk(u,c,d,width,tall*.213,.175,0x332a2a)
   blk(u,c+.025,d,width*.97,.022,.167,col)
   for(let i=-1;i<=1;i++)blk(u+width*.272*i,c+.054,d,width*.235,.044,.142,i===0?0xe98243:paper)
   blk(u,c+.046,d,width*.172,.097,.182,0xa63327)
   blk(u,c+.027,d+.089,width*.533,.036,.01,0xf7eddd)
   if(show)print(u,c+.027,d+.095,width*.448,.023,'お弁当',ink)
  }else if(kind===3){
   let H=tall*.721
   blk(u,bottom+H*.5,d,width,H,.073,0xf1e8c9,triangular)
   blk(u,bottom+H*.279,d,width*.416,H*.56,.079,k===1?0x5d6033:0x20272a)
   blk(u,bottom+H*.484,d+.043,width*.428,H*.313,.004,paper)
   blk(u,bottom+H*.633,d+.046,width*.442,.009,.004,[0xb22629,0x3a7a37,0xe18833][k%3])
   if(show)print(u,bottom+H*.48,d+.046,width*.373,.023,['梅','昆布','鮭'][k%3],0x6f231e)
   else blk(u,bottom+H*.476,d+.046,width*.208,.013,.005,ink)
  }else{
   const accent=[0x963f15,0xfad05f,0x563325,0x406525,0x2f6d95,0xffedc3][k]
   blk(u,bottom+tall*.497,d,width,tall*.931,.093,col)
   for(let yy of [.057,.957])blk(u,bottom+tall*yy,d,width*1.032,.016,.088,accent)
   blk(u,bottom+tall*.58,d+.049,width*.816,tall*.325,.005,paper)
   if(show)print(u,bottom+tall*.584,d+.0525,width*.741,.029,['ポテト','いちご','チーズ','抹茶','雪の星','チョコ'][k],ink)
   else blk(u,bottom+tall*.562,d+.053,width*.579,.013,.004,ink)
   blk(u+.023,bottom+tall*.213,d+.05,width*.41,.029,.005,accent)
   blk(u-.036,bottom+tall*.219,d+.05,.032,.05,.005,0xffd363)
  }
  if(j%3===1){
   blk(u,-h*.487,.131,.108,.034,.008,0xfffaea)
   blk(u-.042,-h*.487,.136,.018,.022,.004,0xb93625)
   if(show)print(u+.01,-h*.487,.137,.069,.019,['¥128','¥168','¥98','¥158','¥138'][variant%5],0x33272a)
   else blk(u+.014,-h*.475,.136,.039,.009,.004,0x684937)
  }
 }
}

function bay(x,z,w,angle,kind,n,variation,h=.264){
 const dx=Math.sin(angle),dz=Math.cos(angle)
 box(x-.156*dx,.18+n*h/2,z-.156*dz,w,n*h+.18,.296,0x746e66,0,angle)
 for(let j=0;j<n;j++){
  const y=.219+(j+.5)*h,k=(variation+n-j-1)%5
  goods(x+.109*dx,y,z+.109*dz,w-.043,h,kind,angle,k)
  box(x+.043*dx,y-h/2,z+.043*dz,w,.033,.369,0xbab8ae,0,angle)
  box(x+.23*dx,y-h/2,z+.23*dz,w,.019,.006,0xf1d99d,1,angle)
 }
 for(let side of [-1,1]){
 let xx=x+side*(w-.024)*dz/2,zz=z-side*(w-.024)*dx/2
 box(xx,.185+n*h/2,zz,.029,n*h+.145,.109,0x999391,5,angle)
 }
 box(x,.235+n*h,z,w,.062,.172,0xd6c7b0,5,angle)
 box(x+.07*dx,.216+n*h,z+.07*dz,w-.033,.026,.049,0xfff8da,1,angle)
}
for(let i=0;i<8;i++){
 let z=-15.31+i*1.52
 bay(12.189,z,1.527,-pi/2,[0,0,1,1,1,3,2,3][i],7,i,.287)
 box(12.073,1.283,z-.735,.055,2.141,.036,0xfaf4c5,1)
 box(12.15,2.465,z,.316,.38,1.524,[0xe4c680,0x5fb8b3,0x8391a2][i%3],0)
 for(let a=0;a<4;a++)box(11.984,2.361+.061*a,z,.018,.016,1.372,iron)
}
for(let side of [-1,1]){
 for(let j=0;j<4;j++)bay(6.84+j*1.58,-10+side*5.906,1.59,side<0?0:pi,1,8,j)
}
for(let i=0;i<6;i++){
 let x=6.48+i*1.034
 box(x,3.083,-10,.025,.022,12.3,0x817977)
 for(let j=0;j<4;j++){
 let z=-14.5+j*3
 box(x,3.054,z,.26,.071,2.63,0xa49e99)
 box(x,3.008,z,.19,.028,2.52,0xe1dbc4,1)
 }
}
function grocery(x,z,k){
 let w=1.412,n=k===1?4:3
 for(let i=0;i<=n;i++){
 let y=.275+.287*i
 box(x,y,z,.439,.036,w,0xb3ada4)
 box(x-.223,y,z,.019,.052,w+.003,0xeec480,1)
 if(i===n)continue
 goods(x-.069,y+.143,z,w,.281,k,-pi/2,(k+i)%5,true)
 }
 for(let s of [-1,1])box(x,.263+n*.144,z+s*.698,.402,.288*n,.026,0xe6d5c4)
}

for(let side of [-1,1]){
 for(let i=0;i<3;i++){
 let z=-10+side*(2.085+i*1.452)
 grocery(6.819,z,(i+(side>0?1:0))%4)
 bay(9.286,z,1.453,-pi/2,(3-i)%4,5,i)
 }
 for(let i=side===-1?1:0;i<4;i++)bay(7.387+i*1.33,-10+side*1.41,1.33,side===1?pi:0,side===1?[3,1,3,0][i]:[0,2,0,2][i],5,i,.271)
}
for(let z of [-15.89,-14.36,-12.62,-11.435,-8.565,-7.38,-5.64,-4.11]){
 box(6.01,1.63,z,.109,3.08,.056,0x504d54,5)
 box(5.951,1.64,z,.009,3.03,.011,0xa1a0a8,1)
}
for(let s of [-1,1]){
 let z=-10+3.65*s
 for(let [y,h,c] of [[.177,.144,iron],[1.18,.057,0x22ce9b],[1.257,.045,0x22549a],[2.86,.079,iron],[3.058,.062,iron]])
 box(6.003,y,z,.071,h,4.399,c,y>1&&y<2?1:5)
}
// Print the shop cards with high resolution lettering. All strokes have thickness.
function promo(z,y,w,h,heading,sub,footer,col){
 box(5.958,y,z,.016,h,w,0xe7e3cb,8)
 sign(5.978,y+.028,z,w*.874,h*.226,'★ ホシマート','#eee6ca','#305690',pi/2)
 sign(5.978,y-.253,z,w*.775,h*.131,'24時間営業','#306d76','#ecf2d2',pi/2)
 sign(5.935,y+h*.366,z,w*.96,h*.218,heading,col,'#fffce3')
 sign(5.935,y-h*.202,z,w*.936,h*.14,sub,'#fff2cc',col)
 sign(5.935,y-h*.373,z,w*.96,h*.168,footer,col,'#fffce3')
 lettering(S,5.93,y+h*.089,z,w*.772,h*.26,heading==='おにぎり'?'米':heading==='冷たいお茶'?'茶':'★ 24',col)
}

promo(-14.879,2.035,.77,.997,'おにぎり','一個 128円から','毎朝入荷','#c52e25')
promo(-13.71,2.148,.707,.948,'冷たいお茶','2本で 220円','夏のキャンペーン','#147565')
promo(-6.425,1.98,.912,1.182,'今週のお得','対象商品 10%引','ホシマート 限定','#ee5135')
for(let z of [-12.029,-7.979]){
 for(let [j,t] of ['銀行 ATM','たばこ','電子マネー','宅配便'].entries())sign(5.942,2.231-j*.225,z,.6,.214,t,j%2?'#f5ebe2':'#218575',j%2?'#392639':'#fcfbf5')
}
box(5.937,2.944,-10,.17,.297,3.13,0x49434c,5)
box(5.839,2.939,-10,.052,.081,.31,0x151929,5)
box(5.809,2.939,-10,.015,.019,.041,0x56f8cb,1)
for(let z of [-11.43,-8.57])box(5.928,1.466,z,.167,2.75,.07,0x494752,5)
const doors=[]
for(let s of [-1,1]){
 let g=new T.Group();S.add(g);doors.push(g)
 const part=(y,z,w,h,d,color)=>{
 let m=add(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.31,metalness:.56}),0,y,z)
 m.castShadow=true;g.add(m)
 }
 for(let j of [-.695,.695])part(1.432,j,.058,2.646,.047,0x605865)
 for(let y of [.18,2.716])part(y,0,.084,.109,1.42,0x625961)
 plaque(g,-.054,1.49,0,1.38,.256,'★ ホシマート','#eefff2','#195198')
 plaque(g,-.055,1.179,0,.417,.158,s>0?'自動 →':'← 自動','#17469a','#faffef')
 g.position.set(5.924,0,-10+s*.713)
}
for(let s of [-1,1]){
 sign(8.17,2.394,-10+s*2.85,1.992,.456,s>0?'お弁当・おにぎり':'飲料・アイス','#e96338','#fffce3',pi/2)
 sign(8.134,2.394,-10+s*2.85,1.992,.456,s>0?'お弁当・おにぎり':'飲料・アイス','#e96338','#fffce3')
 for(let dz of [-.77,.77])line(8.147,2.51,-10+s*2.85+dz,8.147,3.1,-10+s*2.85+dz,.011,iron)
}

box(5.665,3.65,-10,1.02,1.01,12.68,iron)
function storeMark(x,z,w,angle){
 const dx=Math.sin(angle),dz=Math.cos(angle)
 const slat=(y,d,W,H,c)=>box(x+d*dx,y,z+d*dz,W,H,.018,c,1,angle)
 slat(3.67,0,w,.969,0xdaece8)
 slat(3.424,.016,w,.145,0x12b8b7)
 slat(3.291,.016,w,.057,0x1666c0)
 slat(4.057,.016,w,.049,0x1b978d)
 let width=Math.min(w*.78,4.04)
 slat(3.65,.041,width,.858,0xddebe9)
 lettering(S,x+.071*dx,3.67,z+.071*dz,width*.907,.538,'★ ホシマート',0x1551a3,angle,.033)
}
storeMark(5.14,-10,12.64,-pi/2)

for(let s of [-1,1]){
 let z=-10+s*6.344,rot=s==1?0:pi
 box(8.6,3.65,z,6.9,1.01,.06,iron)
 storeMark(8.6,z+s*.04,6.82,rot)
 box(9.,1.63,z,.03+5.8,3.06,.118,0x394454)
 for(let j=0;j<7;j++){
  box(6.575+j*.807,1.668,z+s*.077,.761,2.6,.023,0xc8b080,1)
  for(let h of [.441,1.122,2.36])box(6.575+j*.807,h,z+s*.111,.796,.067,.061,iron)
 }
 for(let j=0;j<4;j++)box(6.14+1.54*j,1.62,z+s*.095,.08,3.08,.12,iron)
}
for(let z of [-15.62,-4.38]){
 box(5.815,1.62,z,.21,3.1,.21,stone)
 const red=z>-10,redPaint=red?0xbc2632:0xdbd7c8,dark=red?0x871329:0x807f84
 // Enamel shell, edge flanges, coin return and cashless reader.
 box(5.19,1.016,z,.74,1.87,.946,redPaint,5)
 box(4.812,1.013,z,.042,1.832,.894,redPaint)
 box(4.769,1.422,z,.095,.851,.898,dark,5)
 box(4.714,1.427,z,.032,.761,.83,0xcbd5d9,1)
 for(let s of [-1,1]){
  box(4.653,1.427,z+.429*s,.178,.813,.043,dark,5)
  box(4.66,1.427,z+.397*s,.162,.785,.012,0xc9cacc,5)
  box(4.696,1.438,z+.389*s,.016,.716,.008,0xf7ffff,1)
 }
 for(let a=0;a<3;a++){
  let y=1.592-.22*a
  box(4.643,y-.093,z,.192,.055,.824,0x19304a)
  box(4.542,y-.107,z,.016,.009,.817,0xa0a6ae,5)
  box(4.584,y+.105,z,.065,.008,.83,0xdff9ff,1)
  for(let b=0;b<7;b++){
   let k=(b+a*3)%6,c=palette[1][k],zz=z-.327+b*.109
   const canned=a===2||k===3||k===4
   box(4.63,y+.012,zz,.078,.152,.078,c,canned?tinCan:petBottle)
   line(4.63,y-.029,zz,4.63,y+.041,zz,.079,0xfff3ca,7)
   if(!canned)line(4.63,y+.075,zz,4.63,y+.092,zz,.04,0xeff3f2,7)
   else for(let h of [-.062,.087])line(4.63,y+h,zz,4.63,y+h+.007,zz,.079,0xacafb6,7)
   box(4.59,y+.002,zz,.006,.062,.06,0xffedbd,8)
   stamp(4.585,y+.007,zz,.052,.026,['緑茶','水','みかん','珈琲','珈琲','紅茶'][k],k===1?0x143e77:0x662730)
   box(4.583,y-.013,zz,.005,.006,.035,c,8)
   box(4.566,y-.053,zz,.027,.023,.096,0xd8dbd6,1)
   stamp(4.55,y-.053,zz,.064,.018,a===2?'¥120':'¥150',0x112437)
   line(4.548,y-.088,zz,4.523,y-.088,zz,.042,0x171c32)
   line(4.521,y-.088,zz,4.516,y-.088,zz,.032,0xc3d6d7)
   line(4.516,y-.088,zz,4.511,y-.088,zz,.021,a===2?0xff6835:0x61e6ef,1)
  }
 }
 box(4.652,1.824,z,.225,.074,.887,dark,5)
 box(4.586,1.781,z,.066,.014,.829,0xf8fff2,1)
 lettering(S,4.777,.763,z-.11,.562,.135,'HOSHI 24',red?0xffefe3:0x1e5498)
 stamp(4.771,.667,z-.11,.394,.038,'いつでもつめたい',red?0xffdfb7:0x193d7a)
 for(let i=0;i<5;i++)box(4.784,.21+.017*i,z,.009,.008,.601,dark)
 box(4.751,.782,z+.293,.091,.373,.227,0x303442,5)
 box(4.698,.901,z+.291,.026,.094,.201,0x161524,5)
 stamp(4.681,.908,z+.291,.146,.039,'¥ 0',0x76e990)
 box(4.681,.849,z+.288,.025,.022,.179,0x050b17)
 box(4.663,.845,z+.287,.011,.008,.145,0x56fd9c,1)
 line(4.704,.741,z+.252,4.67,.741,z+.252,.086,0x9699a2)
 box(4.664,.743,z+.25,.012,.049,.008,0x121628)
 line(4.7,.753,z+.337,4.673,.753,z+.337,.049,0xe67b3a,1)
 box(4.693,.653,z+.295,.045,.067,.166,0x384e63,5)
 stamp(4.669,.652,z+.293,.149,.03,'IC カード',0xeef8ff)
 for(let h of [.586,.976,1.918])box(4.78,h,z,.021,.014,.833,dark,5)
 glow(4.536,1.598,z,1.364,1.16,0xabeaff,.108)
 let binZ=z+(red?-.84:.84)
 box(5.27,.38,binZ,.487,.594,.476,0x889197,5)
 box(5.27,.708,binZ,.543,.106,.506,0x32384a,5)
 for(let k of [-1,1]){
  line(5.27,.749,binZ+.113*k,5.27,.773,binZ+.113*k,.173,0xacafb7)
  line(5.27,.771,binZ+.113*k,5.27,.781,binZ+.113*k,.132,0x151425)
 }
 sign(5.012,.468,binZ,.376,.159,'空き缶','#e4e6d6','#22464c')
}
for(let z=-15;z<-4;z+=2){
 glow(5.012,3.63,z,4.6,2.4,0xb2efff,.166)
 glow(5.87,2.4,z,3,4.3,cream,.067)
 box(5.65,3.123,z,.29,.023,.88,white,1)
}
box(5.84,.102,-10,.65,.041,3,0x213543)
box(4.55,2.78,-3,.13,5.5,.13,stone);box(4.55,5.26,-3,1.56,1.51,.26,iron)
for(let a of [0,pi]){let z=-3+.135*Math.cos(a);sign(4.55,5.47,z,1.49,.99,'★24','#faffdf','#069c93',a);sign(4.55,4.77,z,1.49,.39,'酒　たばこ','#1769ad','#ffffff',a)}
glow(4.55,5.3,-2.8,3.6,3.6,0xb5fbff,.42)
// The short curtains, piping and raised characters share a deformation in
// local coordinates. The shadow pass uses exactly the same vertex function.
function curtain(x,z,idx,text,indigo){
 const cloth=new T.Group();cloth.position.set(x,2.159,z);cloth.rotation.y=-pi*.5;S.add(cloth)
 const deform=`
 float drop=clamp((.429-position.y)*1.174,0.,1.),v=position.x;
 float wave=sin(v*13.117+phase+drop*1.216+gust*2.06);
 float flutter=sin(gust*1.85+phase+drop*2.18)+.49*sin(gust*3.24+drop*5.4+v*4.43);
 transformed.x+=.021*drop*wave;
 transformed.y+=.012*drop*drop*sin(phase+gust*2.21+v*5.68);
 transformed.z+=.014*sin(v*28.3+phase*.5)+.028*drop*wave+.082*drop*drop*flutter;
 `
 function fabric(m){
  m.userData.norenPhase=idx*2.379+.975*z
  m.onBeforeCompile=shader=>{
   shader.uniforms.gust=breeze;shader.uniforms.phase={value:m.userData.norenPhase}
   shader.vertexShader='uniform float gust,phase;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+deform)
   if(m.isMeshStandardMaterial){
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     normal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
    `)
   }
  }
  return m
 }
 const pigment=indigo?0x23355b:0x92232a
 let drapery=new T.Mesh(new T.PlaneGeometry(.831,.866,42,28),fabric(new T.MeshStandardMaterial({
  color:pigment,roughness:.92,side:T.DoubleSide,emissive:new T.Color(pigment).multiplyScalar(.125)
 })))
 cloth.add(drapery);drapery.castShadow=drapery.receiveShadow=true
 drapery.customDepthMaterial=fabric(new T.MeshDepthMaterial({side:T.DoubleSide,depthPacking:T.RGBADepthPacking}))
 let [glyph,ratio]=outlines(text),g=glyph.clone()
 const width=Math.min(.56,.509*ratio)
 g.scale(width,width/ratio,.01);g.translate(0,.027,.014)
 // Subdivide long triangles before draping the lettering over the folds.
 const positions=g.attributes.position,points=[]
 function divide(a,b,c,level){
  let x=a.distanceToSquared(b),y=b.distanceToSquared(c),z=c.distanceToSquared(a),m=Math.max(x,y,z)
  if(m<.00133||level>=7){points.push(...a.toArray(),...b.toArray(),...c.toArray());return}
  if(m===y){let t=a;a=b;b=c;c=t}
  else if(m===z){let t=c;c=b;b=a;a=t}
  let mid=a.clone().lerp(b,.5)
  divide(a,mid,c,level+1);divide(mid,b,c,level+1)
 }
 for(let i=0;i<positions.count;i+=3)divide(...[i,i+1,i+2].map(j=>V().fromBufferAttribute(positions,j)),0)
 let ink=new T.BufferGeometry()
 ink.setAttribute('position',new T.Float32BufferAttribute(points,3))
 cloth.add(new T.Mesh(ink,fabric(new T.MeshBasicMaterial({color:0xffebc8}))))
 for(let y of [-.387,-.35,.381]){
  let strip=new T.PlaneGeometry(.819,.013,42,1)
  strip.translate(0,y,.004)
  cloth.add(new T.Mesh(strip,fabric(new T.MeshBasicMaterial({color:0xdebd8b,side:T.DoubleSide}))))
 }
 for(let q=-1;q<=1;q++){
  box(x,2.597,z+q*.303,.062,.147,.092,pigment)
  line(x,2.647,z+q*.303-.054,x,2.647,z+q*.303+.054,.064,pigment)
 }
}
function chouchin(z,label){
 const x=5.45,y=2.133,h=.424
 const profile=t=>.131+.114*Math.pow(Math.max(0.,1.-t*t),.851)
 const rows=[],colors=[]
 for(let j=0;j<=178;j++){
  let t=2*j/178-1,rib=Math.pow(.5+.5*Math.cos(t*25*pi),2.41)
  rows.push(new T.Vector2(profile(t)-rib*.009,t*h))
  colors.push(new T.Color(0xff5928).multiplyScalar((1.-.496*rib)*(.94-.34*t*t)))
 }
 let shade=new T.LatheGeometry(rows,64)
 const tint=[]
 for(let j=0;j<=64;j++){
  const K=.812+.16*Math.cos(2*pi*j/64+1.3)
  for(const c of colors)tint.push(c.r*K,c.g*K,c.b*K)
 }
 shade.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 const paper=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 add(shade,paper,x,y,z)
 for(let k of [-1,1]){
  line(x,y+k*h,z,x,y+k*(h+.068),z,.299,0x30202a)
  line(x,y+k*(h+.025),z,x,y+k*(h+.041),z,.311,0xa97a47)
 }
 for(let i=0;i<2;i++){
  let [base,ratio]=outlines(label[i]),g=base.clone()
  let w=Math.min(.276,.218*ratio)
  g.scale(w,w/ratio,.006)
  const p=g.attributes.position
  for(let j=0;j<p.count;j++){
   let height=p.getY(j)+(i===0?.132:-.131)
   let a=p.getX(j)/.235,r=profile(height/h)+.009+p.getZ(j)
   p.setXYZ(j,-Math.cos(a)*r,height,Math.sin(a)*r)
  }
  g.computeVertexNormals()
  add(g,new T.MeshBasicMaterial({color:0x441923,side:T.DoubleSide}),x,y,z)
 }
 line(x,2.581,z,x,2.849,z,.029,iron)
 for(let j=-4;j<=4;j++)line(x,1.659,z+j*.006,x-.023,1.504,z+j*.014,.011,0xa32e23)
 glow(x-.29,y,z,1.972,2.57,0xff521b,.766)
}
function chalkBoard(z,indigo){
 const x=4.952
 for(let d of [-1,1]){
  for(let k of [-1,1])line(x-.132+d*.23,.091,z+.278*k,x-.132,1.173,z+.278*k,.048,0x905432)
  box(x-.243,.596+d*.414,z,.063,.071,.698,0x864822,4)
 }
 box(x-.258,.594,z,.072,.783,.601,0x173337)
 for(let k of [-1,1])box(x-.259,.602,z+k*.319,.081,.786,.055,0xb37144,4)
 box(x-.185,1.045,z,.216,.07,.48,0x4d3036)
 box(x-.292,1.024,z,.177,.034,.421,0xfdd881,1)
 const list=indigo?['本日のおすすめ','天ぷらそば  ¥980','かけそば    ¥550','天　丼     ¥900','営業中']:['本日限定','ねぎま    ¥180','もも      ¥160','つくね    ¥200','営業中']
 for(let j=0;j<list.length;j++){
  lettering(S,x-.305,.879-j*.135,z,.521,j===4?.108:.079,list[j],j===0?0xf7d688:0xf0e7cb)
 }
 for(let y of [.811,.426])box(x-.303,y,z,.007,.009,.515,0xd5ac6e,1)
}

for(let z of [1,-20]){
 box(9.05,3.11,z,6,6.2,7.15,0x40343c)
 let soba=z===1,frame=0x452426
 box(5.965,1.459,z,.132,2.694,6.96,0x281928)
 for(let j=-3;j<=3;j++){
  let zz=z+j*.957
  let shade=[0xffac4d,0xffd28a,0xe78a49,0xf5bc69][(j+3)%4]
  box(5.878,1.555,zz,.044,2.145,.887,shade,houseGlass)
  box(5.833,.419,zz,.055,.729,.953,frame,4)
  for(let h of [.854,1.462,2.125,2.419])box(5.827,h,zz,.051,.051,.953,frame,4)
  for(let i=-2;i<=2;i++)box(5.844,1.661,zz+i*.187,.041,1.823,.022,0x693334,4)
  for(let k=-2;k<3;k++)box(5.786,.434,zz+k*.174,.038,.712,.015,0x652e2a,4)
  box(5.86,3.384,zz,.19,.897,.958,0x623b32,4)
  for(let y of [3.029,3.747])box(5.73,y,zz,.098,.066,.973,0x462328,4)
 }
 for(let zz of [-3.44,-1.45,1.45,3.44])box(5.744,1.429,z+zz,.211,2.76,.137,frame,4)
 for(let j=-1;j<=1;j++){
  let zz=z+j*.869
  curtain(5.625,zz,j,(soba?'蕎麦処':'焼鳥屋')[j+1],soba)
 }
 line(5.614,2.631,z-1.559,5.614,2.631,z+1.556,.048,0xba805b)
 for(let half of [-1,1]){
  let zz=z+half*1.739
  box(5.962,5.043,zz,.146,2.298,3.56,0x493038)
  box(5.848,5.087,zz,.065,1.275,3.136,half===1?0xf4a05f:0x735872,houseGlass)
  for(let j=-5;j<=5;j++)box(5.779,5.101,zz+j*.296,.067,1.358,.038,frame,4)
  for(let h of [4.41,4.891,5.337,5.743])box(5.788,h,zz,.068,.058,3.221,frame,4)
  box(5.642,5.816,zz,.788,.094,3.371,0x342532,4)
  for(let j=0;j<6;j++){
   let xx=6.59+j*.963
   box(xx,3.16,z+half*3.593,.937,6.051,.078,frame,4)
   box(xx,4.898,z+half*3.662,.748,1.392,.06,0x916156,1)
   for(let h of [4.235,4.951,5.588])box(xx,h,z+half*3.709,.81,.054,.045,iron)
  }
 }
 // Entrance lanterns are turned ribbed shades with raised lettering
 let menuZ=z+(soba?2.39:-2.39)
 box(5.633,1.462,menuZ,.096,1.285,.73,0x5c3427,4)
 for(let j=0;j<4;j++)sign(5.566,1.912-.29*j,menuZ,.66,.247,(soba?['お品書き','天ぷら','ざるそば','うどん']:['本日限定','ねぎま','つくね','炭火焼'])[j],'#ffdb94','#512528')

 for(let y of [2.88,6.26]){
 box(8.79,y,z,6.98,.135,7.51,iron)
 for(let j=-3.63;j<3.72;j+=.142)line(5.25,y,z+j,6.07,y+.207,z+j,.104,0x393449)
 line(5.23,y-.06,z-3.75,5.23,y-.06,z+3.75,.083,0x211e29)
 }
 sign(5.681,3.403,z,3.76,.652,soba?'手打ちそば　松葉':'炭火　焼き鳥','#ffcc7b','#4c211b')
 for(let k of [-3.48,3.48]){box(5.924,1.47,z+k,.165,2.82,.14,0x48343a);line(5.2,.09,z+k,5.2,6.29,z+k,.069,iron)}
 chouchin(z+(soba?2.85:-2.94),soba?'そば':'焼鳥')
 chalkBoard(z+(soba?-2.41:2.527),soba)
 glow(5.707,3.44,z,4,1.7,0xffab4e,.46)
}
// The trees are branching tubes with tapered collars and flared roots.
// Keep a separate deterministic stream for the silhouette of each tree.
const bark=material('bark',.896,.004,.54)
bark.vertexColors=true
function zelkova(x,z,apices){
 let state=851581+Math.floor(z*133)
 const variation=()=>((state=16807*state%2147483647)/2147483647)
 const turn=variation()*pi*2
 const vertex=[],faces=[],tint=[]
 function branch(rows,n=9,woodTone=0x6e5243){
  let first=vertex.length/3,prev=V(1,0,0),previousTangent=null
  const base=new T.Color(woodTone)
  for(let j=0;j<rows.length;j++){
   const point=rows[j][0],w=rows[j][1]
   const before=point.clone().sub(rows[Math.max(j-1,0)][0])
   const after=rows[Math.min(j+1,rows.length-1)][0].clone().sub(point)
   const length=Math.min(before.length()||Infinity,after.length()||Infinity)
   before.normalize();after.normalize()
   const tangent=before.clone().add(after).normalize()
   const bend=before.dot(after)
   const radLimit=length*.465*Math.sqrt((1+bend)/Math.max(1.e-6,1-bend))
   if(previousTangent)prev.applyQuaternion(new T.Quaternion().setFromUnitVectors(previousTangent,tangent))
   else if(Math.abs(prev.dot(tangent))>.811)prev.set(0,0,1)
   const side=prev.clone().cross(tangent).normalize()
   prev=tangent.clone().cross(side).normalize()
   previousTangent=tangent
   for(let i=0;i<n;i++){
    let a=2*pi*i/n
    let rad=Math.min(w,radLimit)*(1+.078*Math.cos(5*a+.456*j)+.045*Math.sin(a*13.+1.137*j))
    let node=point.clone().addScaledVector(prev,rad*Math.cos(a)).addScaledVector(side,rad*Math.sin(a))
    vertex.push(node.x,node.y,node.z)
    let lum=.742+.283*variation()+.151*Math.sin(3*a+.534*j)
    tint.push(base.r*lum,base.g*lum,base.b*lum)
    if(j){
     let b=first+(j-1)*n+i,c=first+(j-1)*n+(i+1)%n
     faces.push(b,b+n,c,c,b+n,c+n)
    }
   }
  }
  // Give both end caps their own plane normals.
  for(const row of [0,rows.length-1]){
   const center=vertex.length/3,start=first+row*n
   vertex.push(...rows[row][0].toArray());tint.push(base.r,base.g,base.b)
   for(let i=0;i<n;i++){
    const offset=(start+i)*3
    for(let c=0;c<3;c++){vertex.push(vertex[offset+c]);tint.push(tint[offset+c])}
    const a=center+i+1,b=center+(i+1)%n+1
    if(row===0)faces.push(center,a,b)
    else faces.push(center,b,a)
   }
  }
 }
 const t0=V(x,.47,z),t1=V(x+.052*Math.sin(turn),1.49,z+.084*Math.cos(turn))
 const t2=t1.clone().add(V(.088*Math.cos(turn),.593,.083*Math.sin(turn)))
 const t3=V(x+.108,2.768,z-.077),t4=V(x-.073,3.338,z+.148)
 branch([[t0,.282],[t0.clone().add(V(.023,.19,.021)),.224],[t1,.167],[t2,.176],[t3,.142],[t4,.107],[V(x+.268,4.673,z+.058),.041],[V(x+.294,5.147,z+.237),.013]],15)
 for(let j=0;j<7;j++){
  let a=turn+j*.8972,foot=t0.clone().add(V(.503*Math.sin(a),.019,.418*Math.cos(a)))
  branch([[foot,.028],[foot.clone().lerp(t0,.52).add(V(0,.124,0)),.093],[t0.clone().lerp(t1,.437),.076]])
 }
 for(let [j,tip] of apices.entries()){
  const base=j%3===2?t2.clone().lerp(t3,variation()):j%3===1?t1.clone().lerp(t2,.57+.414*variation()):t3.clone().lerp(t4,variation())
  const dir=tip.clone().sub(base).normalize(),across=dir.clone().cross(V(0,1,0)).normalize()
  const A=base.clone().lerp(tip,.284).addScaledVector(across,.22*variation()-.097)
  const B=base.clone().lerp(tip,.557).addScaledVector(across,.47*variation()-.27)
  const D=base.clone().lerp(tip,.816).addScaledVector(across,.46*variation()-.246)
  A.y-=.14;B.y-=.031;D.y-=.096
  let w=.063+.043*variation()
  branch([[base,w*1.25],[A,w*.81],[B,w*.597],[D,w*.343],[tip,.017]],10)
  for(let j of [-1,1]){
   let Q=D.clone().lerp(tip,.176).addScaledVector(across,.59*j);Q.y+=.02*variation()
   let H=Q.clone().addScaledVector(dir,.24).add(V(0,.21,.037))
   branch([[B,.039],[B.clone().lerp(Q,.54).add(V(0,-.039,0)),.028],[Q,.017],[H,.006]],7)
   branch([[Q,.014],[Q.clone().lerp(tip,.428).add(V(0,.18,0)),.008],[H.clone().addScaledVector(across,-.189*j),.004]],6)
  }
 }
 let g=new T.BufferGeometry();g.setIndex(faces)
 g.setAttribute('position',new T.Float32BufferAttribute(vertex,3))
 g.setAttribute('color',new T.Float32BufferAttribute(tint,3));g.computeVertexNormals()
 splitCreases(g)
 const tree=add(g,bark);tree.castShadow=tree.receiveShadow=true
}
// Hydrangea florets and rounded bracts planted along the river.
const petals=[],centres=[]
function bloomCluster(x,y,z,seed){
 let rr=191124+Math.round(seed*445+z*134)
 const rrnd=()=>((rr=16807*rr%2147483647)/2147483647)
 let cluster=new T.Color([0x869fcd,0x9685bf,0xb291be,0x6a88bd,0xb8b4d9][seed%5])
 line(x,.57,z,x+.024,y,z+.019,.008,0x66824d)
 for(let k=0;k<13;k++){
  let a=k*2.39997,q=1.-(k+.27)/13,sz=Math.sqrt(1.-q*q)
  let n=V(Math.cos(a)*sz,q,Math.sin(a)*sz)
  let u=n.clone().cross(V(0,1,0)).normalize(),v=u.clone().cross(n).normalize()
  let centre=V(x,y,z).addScaledVector(n,.073)
  dummy.position.copy(centre);dummy.scale.setScalar(.0052);dummy.rotation.set(0,0,0);dummy.updateMatrix()
  centres.push([dummy.matrix.clone(),new T.Color(0xe2d3b5)])
  for(let i=0;i<4;i++){
   let angle=i*pi*.5+.11*rrnd()+a
   let dir=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle))
   let ring=n.clone().cross(dir).normalize()
   let transform=new T.Matrix4().makeBasis(dir.multiplyScalar(.021),ring.multiplyScalar(.016),n.clone().multiplyScalar(.005))
   transform.setPosition(centre.clone().addScaledVector(dir,.78))
   petals.push([transform,cluster.clone().multiplyScalar(.57+.639*rrnd())])
  }
 }
}

// The north crossing steps back from the coffee counter. Each cable span
// ends at the next pole, including the two unequal spans at the crossing.
function polePosition(k){return k===-26?-28.36:k}
for(let k=-68;k<70;k+=14){
 let z=polePosition(k),span=polePosition(k+14)-z
 line(3.79,0,z,3.79,9.8,z,.186,0x494359)
 for(let i=0;i<7;i++)line(3.79,.25+i*.18,z,3.79,.34+i*.18,z,.2,i%2?iron:0xffbd32)
 for(let h of [7.8,9.24]){
 box(3.79,h,z,2.36,.11,.13,iron)
 for(let i of [-1,-.54,.54,1]){
 let x=3.79+i
 box(x,h+.15,z,.094,.26,.09,iron)
 for(let j=0;j<10;j++){let f=t=>h+.24-.024*t*(10-t)*span/14;line(x,f(j),z+j*span/10,x,f(j+1),z+(j+1)*span/10,.022,iron)}
 }}
 line(3.8,6,z,3.8,6.98,z,.47,stone)
 z=k
 line(-3.48,0,z,-3.48,4.77,z,.099,iron);line(-3.48,4.72,z,-3.19,5,z,.097,iron)
 box(-2.78,5,z,.9,.08,.22,iron);box(-2.64,4.924,z,.59,.08,.19,white,1)
 glow(-2.62,4.83,z,5.87,5.84,0xffc28c,.84);glow(-2.62,4.88,z,2.14,1.18,white,1.29)
 if(z>-40&&z<25){let lamp=new T.PointLight(0xffd5a1,9,8,1.92);lamp.position.set(-2.6,4.63,z);S.add(lamp)}
 let x=-4.23,b=z-5
 box(x,.29,b,1.35,.51,2.35,stone,6);box(x,.56,b,1.22,.04,2.25,iron)
 let twigs=[]
 for(let j=0;j<14;j++){
 let a=r()*6.28,u=x+Math.cos(a)*1.87,v=b+Math.sin(a)*1.77,h=3.58+r()*2.68
 twigs.push(V(u,h,v))
 for(let k=0;k<25;k++)box(u+r()*1.9-.95,h+r()*1.87-.7,v+r()*1.86-.93,.38+r()*.61,.42+r()*.4,.46+r()*.58,pick([0x223437,0x273638,0x334541,0x344833,0x263134]),3)
 }
 zelkova(x,b,twigs)
 if(Math.abs(b)<48){
  for(let i=0;i<15;i++){
   let a=i*2.39996
   bloomCluster(x+.455*Math.sin(a),.915+.125*Math.cos(a*3.15),b+1.045*Math.cos(a),i)
  }
 }
 for(let j=0;j<48;j++)box(x+r()-.5,.69+r()*.28,b+r()*2-1,.29,.29,.32,0x3c5a3c,3)
 for(let j=0;j<5;j++)box(-5.49+.1*j,.58,z+3,.087,.086,2.31,0xb77d57,4)
 for(let j=0;j<3;j++)box(-5.05,.76+.14*j,z+3,.07,.115,2.31,0xb77d57,4)
 for(let j of [2.15,3.85]){box(-5.07,.6,z+j,.06,.98,.077,iron);box(-5.5,.32,z+j,.07,.52,.07,iron)}
}
// A pair of separate crossings. The lane continues under the steel span.
const trackRise=1.23
for(let z of [-42,40]){
 const north=z<0,s=north?1:-1,a=north?0:pi
 const steel=north?0x435059:0x595165
 const deck=4.111
 box(-9.42,3.688,z,67.4,.832,3.84,steel)
 for(let x of [-37.3,-30.35,-22.58,-14.81,-7.045,5.896,14.5]){
  const width=x>=-7.05?1.222:1.09
  box(x,.644,z,width,5.305,3.282,0x6a6370,6)
  for(let y of [-.647,-.084,.479,1.042,1.605,2.168,2.731]){
   box(x,y,z+s*1.636,width*.979,.544,.093,0x76677b,6)
   for(let k of [-1,1])box(x+k*width*.35,y+.073,z+s*1.684,.033,.033,.023,iron)
  }
  box(x,2.971,z,width+.368,.335,3.575,0x625d6a,6)
  box(x,3.198,z,width+.537,.128,3.725,iron)
  box(x,.02,z,width+.186,.116,3.368,0x443f4f)
  for(let k of [-1,1])box(x+k*width*.446,1.011,z+s*1.724,.066,3.742,.052,iron)
  if(x> -7.05&&x<10){
   for(let i=0;i<6;i++)tilted(x,.552+i*.336,z+s*1.769,width*.564,.152,.034,0,0,.321,0xf1b637)
   box(x,1.391,z+s*1.802,.182,.724,.049,0xd64228,1)
   box(x,1.397,z+s*1.833,.154,.157,.027,0xdfedc5,1)
  }
 }
 for(let x=-40;x<=12;x++){
  box(x,3.716,z+s*1.954,.977,.691,.073,0x3f445b)
  tilted(x,3.719,z+s*2.022,1.131,.088,.061,0,0,(x%2?.602:-.602),steel)
  for(let y of [3.386,4.024])box(x+.389,y,z+s*2.069,.056,.052,.031,0x94909e,1)
  box(x+.477,3.695,z+s*2.02,.061,.748,.114,0x42384b)
  box(x,3.232,z,.158,.082,3.852,0x2e2438)
  if(x%4===0){
   line(x,3.936,z+s*2.053,x,.16+deck,z+s*2.053,.067,iron)
   line(x,4.22,z+s*2.065,x,5.034,z+s*2.065,.046,iron)
  }
 }
 for(let y of [3.338,4.093,4.287,4.697,5.045])box(-13.964,y,z+s*2.041,53.08,.055,.106,0x323142)
 for(let j of [-1,1]){
  box(.122,3.164,z+1.087*j,12.96,.104,.192,iron)
  line(-6,3.039,z+1.184*j,5.18,3.039,z+1.184*j,.088,0x665c59)
  for(let i=-5;i<=5;i++)box(i,3.081,z+1.182*j,.064,.207,.185,0x433b4b)
 }
 for(let x=-5.5;x<5;x+=2.42){
  for(let k of [-1,1]){
   box(x,3.114,z+k*1.769,1.272,.143,.242,iron)
   box(x,3.052,z+k*1.768,1.174,.052,.184,0xfff7dc,1)
  }
  glow(x,3.031,z+s*1.89,2.695,1.434,0xffdcae,.58)
 }
 // Clearance plate and a real opening between the retaining wings.
 sign(.001,3.754,z+s*2.135,2.83,.501,'制限高  3.0 m','#f0ddb3','#9d3b2d',a)
 sign(-5.42,3.758,z+s*2.196,2.042,.432,north?'星川ガード':'南　橋','#284657','#f0eddf',a)
 for(let i of [-6.328,5.228]){
  box(i,1.436,z,.309,3.021,3.939,0x564e57,6)
  for(let k=0;k<15;k++)box(i,1.358,z+s*(1.826-k*.258),.325,.045,.278,0xdeba7f,1)
 }
 for(let v of [-1,1]){
  for(let i=0;i<13;i++){
   let q=1.681*v+i*v*.208
   tilted(q,3.721,z+s*2.147,.117,.563,.049,0,0,-.36,0xe3ad41)
  }
 }
 for(let i=-17;i<0;i+=3){
  let x=.8*i-7.4
  box(x,3.177,z+s*1.964,.404,.087,.166,0xffe9b0,1)
  glow(x,3.116,z+s*2.113,1.673,1.325,0xffb573,.524)
 }
 // Retaining wall beyond the lane, distant apartments and lamps in perspective.
 box(.45,3.,s*-76,13.36,7.389,1.754,0x665473)
 for(let j=0;j<2;j++)for(let i=-2;i<=2;i++){
  box(i*2.32,1.716+j*2.62,s*-74.988,1.732,1.406,.194,iron)
  for(let k of [-1,1])box(i*2.32+k*.4,1.716+j*2.62,s*-74.879,.748,1.285,.034,(i+j)%3===0?0x423849:0xffd181,houseGlass)
 }
 for(let i=0;i<4;i++){
  let q=z-s*(6.97+7*i)
  box(3.517,1.676,q,.072,3.439,.072,iron)
  box(3.28,3.434,q,.563,.07,.132,0xf4d187,1)
  glow(3.281,3.319,q,2.419,1.815,0xffb65e,.617)
 }
 if(north){
  for(let k of [-1,1]){
   box(-10.46,deck+.083,z+k*.754,61.97,.112,.094,0x433949)
   box(-10.46,deck+.145,z+k*.754,61.97,.043,.117,0x9d9098)
  }
  for(let x=-40;x<=19;x+=.571)box(x,deck+.024,z,.159,.045,2.44,iron)
  for(let x=-39;x<=13;x+=6.5){
   line(x,3.853,z-1.84,x,9.054,z-1.84,.148,iron)
   line(x,8.961,z-1.84,x,8.961,z+1.52,.084,iron)
   line(x,8.113,z-1.84,x,8.923,z-.652,.068,iron)
   for(let j=0;j<4;j++)line(x,8.9-j*.065,z,x,8.94-j*.065,z,.135,0x92929a)
   for(let j=0;j<5;j++){
    let sag=i=>8.751-.028*i*(5-i)
    line(x+1.3*j,sag(j),z+.011,x+1.3*(j+1),sag(j+1),z+.011,.02,iron)
    line(x+j*1.3,8.341,z,x+1.3*j,sag(j),z,.012,iron)
   }
   line(x,8.343,z,x+6.5,8.343,z,.025,iron)
  }
 }else{
  for(let i=-16;i<8;i+=3){
   line(i,4.083,z-1.336,i,5.931,z-1.336,.064,iron)
   box(i+.205,5.931,z-1.336,.475,.09,.226,0xffdb8e,1)
  }
 }
}
for(let j=0;j<5;j++){
 for(let i=-60;i<=60;i++){
  let z=i*1.04+j%2*.52
  box(-29.951,.558-j*.354,z,.115,.341,1.008,[0x615464,0x544955,0x776273,0x62596c][(i+60+j*3)%4])
 }
}


for(let z=-75;z<79;z+=6){
 box(-30,.65,z,.32,.08,6,iron)
 for(let j=-3;j<3;j+=1.5)box(-30,.43,z+j,.073,.54,.074,iron)
 if(z%3==0){box(-29.93,.572,z,.11,.124,.24,cream,1);glow(-29.72,.56,z,2.77,2.42,cream,.83)}
}
for(let k of [-1,1]){
 // A distant crossing with lit windows closes the view beyond the near bridge.
 box(-18.4,.16,77.37*k,23.3,3.047,1.4,0x3d445b)
 box(-18.4,1.69,77.29*k,23.3,.193,1.602,0x222237)
 for(let x=-29;x<-7;x+=2.679){
  box(x,2.227,76.89*k,.104,1.219,.093,iron)
  box(x,2.936,76.89*k,.209,.317,.214,0xffd699,1)
  glow(x,2.961,k*76.65,1.51,1.92,0xffb779,.461)
 }
 for(let j=0;j<3;j++){
  const x=-27+j*7.5,h=5+3*((j+2)%3)
  box(x,h/2,81*k,7.11,h,5.113,0x584b60)
  for(let i=0;i<h/3;i++)for(let a=-1;a<=1;a++){
   box(x+a*2.174,i*2.86+1.036,k*78.304,1.613,1.314,.124,(a+j+i)%3?0xecbd85:0x453c56,houseGlass)
   box(x+a*2.174,i*2.86+1.036,k*78.216,.061,1.318,.121,iron)
  }
 }
}
const train=new T.Group(),coaches=[];S.add(train)
for(let i=0;i<4;i++){
 let x=12.3*i
 function car(u,y,z,w,h,d,c){coaches.push([x+u,y,z,w,h,d,c])}
 car(0,4.81,0,12.1,2.52,2.51,0x878799)
 // A steel car assembled from raised window frames, sliding doors and rooftop gear
 for(let s of [-1,1]){
  const strip=(u,y,d,w,h,b,c)=>car(u,y,s*d,w,h,b,c)
  strip(0,4.17,1.272,12.08,.212,.037,0x16a9ac)
  strip(0,4.01,1.273,12.08,.078,.037,0x294873)
  strip(0,5.969,1.266,12.08,.124,.042,0x51465a)
  for(let j=0;j<5;j++)strip(0,3.641+j*.066,1.27,12.076,.02,.028,0x56485a)
  for(let j=0;j<4;j++){
   let tx=j*3.024-4.53
   strip(tx-.799,4.779,1.289,1.298,2.331,.049,0x514758)
   for(let k of [-1,1]){
    let d=tx-.799+k*.306
    strip(d,4.768,1.318,.569,2.237,.023,0x99939f)
    strip(d,5.131,1.34,.437,.928,.029,iron)
    strip(d,5.131,1.362,.358,.843,.02,0xffdc96)
    strip(d,4.16,1.342,.562,.196,.026,0x1da8a6)
   }
   strip(tx+.654,5.11,1.296,1.521,1.143,.069,iron)
   strip(tx+.654,5.11,1.34,1.416,1.037,.03,0xffdf9e)
   strip(tx+.654,5.579,1.362,1.421,.061,.018,0xfffbe4)
   strip(tx+.654,4.746,1.371,1.418,.312,.03,0xb27260)
   strip(tx+.655,5.107,1.381,.047,1.072,.031,iron)
   for(let k=-2;k<=2;k++)strip(tx+.653+k*.284,5.439,1.364,.019,.239,.018,0x6a5559)
   strip(tx+.65,5.853,1.306,.651,.186,.027,iron)
   strip(tx+.65,5.853,1.325,.412,.068,.015,0xff9238)
  }
 }

 for(let j of [-4,4]){
 car(j,6.148,0,2.11,.26,1.64,0x52455e);car(j,3.418,0,1.96,.281,1.529,iron)
 }
 if(!i){
 car(-6.11,5.08,0,.053,1.24,2.41,0x242238)
 car(-6.15,4.23,0,.055,.245,2.52,0x209da7)
 for(let s of [-1,1]){
 car(-6.19,4.53,.86*s,.083,.183,.33,white)
 let sprite=aura(0xffdda7,1)
 sprite.position.set(-6.38,4.53,.89*s);sprite.scale.set(2.9,2.9,1);train.add(sprite)
 }
 }
}
// The wheel flanges, undercarriage, insulators and two contact strips move
// in coach-local coordinates. The wire is at y=8.343 in world coordinates.
const rolling=[]
function trainRod(x,y,z,a,b,c,r,col){
 const axis=V(a-x,b-y,c-z)
 dummy.position.set((a+x)/2,(b+y)/2,(c+z)/2)
 dummy.scale.set(r,axis.length(),r)
 dummy.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize());dummy.updateMatrix()
 rolling.push([dummy.matrix.clone(),new T.Color(col)])
}
for(let i=0;i<4;i++){
 let x=12.3*i
 for(let axle of [-4.656,-3.353,3.353,4.656]){
  for(let s of [-1,1]){
   trainRod(x+axle,3.312,.643*s,x+axle,3.312,.82*s,.537,0x302d3b)
   trainRod(x+axle,3.312,.819*s,x+axle,3.312,.898*s,.287,0x807b82)
  }
 }
 for(let s of [-1,1]){
  for(let j of [-4,4]){
   for(let k=-5;k<6;k++)coaches.push([x+j+k*.159,6.267,s*.364,.061,.057,.499,0x696571])
   coaches.push([x+j,3.29,s*.954,1.83,.143,.103,0x3d3747])
  }
  for(let q=0;q<4;q++){
   let X=x+q*3.024-4.53
   for(let k of [-1,1]){
    trainRod(X-.802+.042*k,4.521,1.349*s,X-.802+.042*k,4.646,1.349*s,.027,0x312838)
   }
  }
  plaque(train,x+.067,5.853,1.363*s,1.29,.191,'各停　星川','#221f2c','#ffc166',s>0?0:pi)
  for(let j of [-5.158,5.211])coaches.push([x+j,6.041,s*.964,.044,.129,.13,0xa59599])
 }
 if(i===0||i===2){
  const X=x+.42
  coaches.push([X,6.134,0,1.88,.097,1.28,0x393544])
  for(let j of [-1,1]){
   for(let a of [-1,1])for(let n=0;n<3;n++){
    trainRod(X+.654*a,6.163+.067*n,.415*j,X+.654*a,6.211+.067*n,.415*j,.133,0x9a98a3)
   }
   trainRod(X-.65,6.343,.411*j,X+.71,6.643,.327*j,.061,iron)
   trainRod(X+.71,6.643,.327*j,X-.036,7.077,.454*j,.045,iron)
   trainRod(X+.552,6.343,.405*j,X-.24,6.629,.345*j,.031,iron)
   trainRod(X-.24,6.629,.345*j,X-.126,7.06,.451*j,.03,iron)
   trainRod(X-.03,7.092,.808*j,X-.03,7.004,.934*j,.039,iron)
  }
  for(let d of [-.12,0])trainRod(X+d,7.086,-.813,X+d,7.086,.813,.043,0x3d3e49)
 }
 for(let j of [-1,1]){
  coaches.push([x+.875*j,3.363,0,1.668,.326,1.413,0x675f68])
  for(let v of [-1,1])for(let q=0;q<3;q++)coaches.push([x+.875*j,3.282+.063*q,.727*v,1.418,.033,.046,iron])
 }
 if(i!==3){
  coaches.push([x+6.145,4.756,0,.227,2.253,1.839,0x2d2934])
  for(let j of [-1,1])coaches.push([x+6.149,4.778,.975*j,.12,2.26,.119,0x574d5e])
 }
}
plaque(train,-6.118,5.846,0,1.719,.315,'普通　星川行き','#16192c','#ffd399')
for(let j of [-1,1]){
 coaches.push([-6.161,5.119,j*.577,.061,.822,1.018,0x373f52])
 coaches.push([-6.225,4.233,j*.745,.106,.134,.326,0x5f6d78])
 trainRod(-6.213,4.726,j*.968,-6.214,5.033,j*.546,.039,0x101523)
 trainRod(-6.218,5.033,j*.63,-6.219,5.033,j*.19,.053,0x151324)
 trainRod(-6.173,4.551,j*.866,-6.261,4.551,j*.866,.21,0xfff6cd)
 coaches.push([43.035,4.647,j*.816,.106,.124,.244,0xdd3c28])
}
coaches.push([-6.133,3.677,0,.181,.21,2.345,0x4f515f])
coaches.push([-6.276,3.58,0,.429,.151,.282,0x342e3d])
{
 const metal=new T.MeshStandardMaterial({metalness:.39,roughness:.32})
 metal.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 N=inverseTransformDirection(normal,viewMatrix);
   float edge=pow(1.-max(.0,dot(normal,normalize(vViewPosition))),3.);
   outgoingLight+=diffuseColor.rgb*(vec3(.51,.545,.67)+edge*vec3(.057,.193,.264));
   outgoingLight+=vec3(.032,.024,.041)*max(0.,N.y);
   #include <opaque_fragment>`)
 }
 const emissive=new Set([0xffdc96,0xffdf9e,0xfffbe4,0xff9238,0xdd3c28,0xb27260,0xfff7dc])
 for(let lit of [false,true]){
  let entries=coaches.filter(v=>emissive.has(v[6])===lit)
  const cars=new T.InstancedMesh(new T.BoxGeometry(),lit?new T.MeshBasicMaterial():metal,entries.length)
  dummy.rotation.set(0,0,0)
  entries.forEach(([x,y,z,w,h,d,c],i)=>{
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix()
   cars.setMatrixAt(i,dummy.matrix);cars.setColorAt(i,new T.Color(c))
  })
  cars.computeBoundingSphere();train.add(cars)
 }
 let rods=new T.InstancedMesh(new T.CylinderGeometry(.5,.5,1,24),metal,rolling.length)
 rolling.forEach(([m,c],i)=>{rods.setMatrixAt(i,m);rods.setColorAt(i,c)})
 rods.computeBoundingSphere();train.add(rods)
}
// Steel transmission tower
function tower(cx,cz,h){
 let w=i=>.56+Math.pow(1-i/9,2)*3.18
 for(let i=0;i<9;i++){
 let y=i*h/9,t=(i+1)*h/9
 for(let s of [-1,1]){
 for(let k of [-1,1]){
 line(cx+s*w(i),y,cz+k*w(i),cx+s*w(i+1),t,cz+k*w(i+1),.131,iron)
 line(cx+s*w(i),y,cz+k*w(i),cx-s*w(i+1),t,cz+k*w(i+1),.058,iron)
 line(cx+s*w(i),y,cz+k*w(i),cx+s*w(i+1),t,cz-k*w(i+1),.068,iron)
 }
 box(cx,y,cz+s*w(i),2*w(i),.093,.084,iron)
 if(i>=6){
 line(cx,y,cz,cx+s*4,y,cz,.09,iron)
 line(cx+s*4,y,cz,cx+s*w(i+1),t,cz,.085,iron)
 line(cx+s*3.82,y,cz,cx+s*3.82,y-.88,cz,.121,stone)
 for(let k=0;k<16;k++)line(cx+s*3.82,y-.88-.036*k*(16-k),cz+4*k,cx+s*3.82,y-.88-.036*(k+1)*(15-k),cz+4*k+4,.042,iron)
 }
 }
 }
 box(cx,h,cz,.21,.22,.21,0xff392e,1);glow(cx,h+.1,cz,1.9,1.9,0xff1606,.99)
}
tower(-38,-49,27)
tower(-38,15,27)
// Bundled service drops from ceramic insulators to individual buildings.
for(let [k,Z,H] of [[-26,-30.89,4.744],[-12,-18.941,6.284],[2,.09,6.284],[16,12.1,4.64]]){
 let z=polePosition(k),X=H>6?6.419:6.858
 line(X,H-.51,Z,X,H+.781,Z,.047,0x4d4350)
 for(let h of [H-.357,H+.027])box(X+.093,h,Z,.273,.058,.057,iron)
 for(let i=0;i<3;i++){
  const base=5.863+i*.197,peak=H+.275*i
  line(3.826,base,z,4.041,base,z,.079,iron)
  line(3.939,base,z,4.015,base,z,.093,0x928d87)
  line(X-.071,peak,Z,X+.037,peak,Z,.11,0x888682)
  const sag=t=>base+t*(peak-base)-1.219*t*(1-t)
  for(let j=0;j<9;j++){
   const a=j/9,b=(j+1)/9
   line(4.01+a*(X-4.01),sag(a),z+a*(Z-z),4.01+b*(X-4.01),sag(b),z+b*(Z-z),.021,iron)
  }
 }
}
for(let z of [-21,-.4]){
 let s=z< -10?-1:1
 let o=add(new T.CircleGeometry(.36,40),new T.MeshBasicMaterial({color:0xd85537,side:T.DoubleSide}),3.685,2.97,z)
 line(3.685,.12,z,3.685,2.73,z,.069,0xdc6031)
 for(let k of [-1,1]){
 let mirror=add(new T.CircleGeometry(.295,40),new T.MeshBasicMaterial({color:0x18459d,side:T.DoubleSide}),3.685,2.97,z+.011*k)
 line(3.46,3.197,z+.027*k,3.91,2.743,z+.027*k,.073,0xe94c36,1)
 sign(3.685,2.449,z+.04*k,.57,.18,'7 − 19','#eeeeeb','#253355',k===1?0:pi)
 }
}
for(let z of [-15.62,-4.38]){
 let s=z<-10?-1:1
 for(let h of [.63,1.76])box(5.19,h,z+s*.478,.72,.041,.034,0x3f404c)
 sign(5.19,1.16,z+s*.5,.665,.346,'DRINK','#eae6da','#b62539',s===1?0:pi)
}
for(let x=-2.4;x<3.4;x+=.84)box(x,.003,-25,.48,.01,3,0xe1d9cf)
for(let z of [-12,3,-33,17]){
line(1.59,-.02,z,1.59,.004,z,.66,iron)
for(let k=-2;k<=2;k++)box(1.59,.008,z+k*.093,.444,.005,.018,stone)
}
for(let z of [-13.1,-8.5,-6.7]){
let lamp=new T.PointLight(0xffeee4,7.84,6,1.88);lamp.position.set(5.53,2.55,z);S.add(lamp)
}
for(let i=0;i<44;i++){
let z=-22+r()*28,x=-6.55+r()*3.43
box(x,.096,z,.044,.01,.11,0xc6895b,0,r()*6)
}
// street furniture, signal heads, labels, cable hardware and potted shrubs
for(let k=-68;k<70;k+=14){
 let z=polePosition(k),span=polePosition(k+14)-z
 for(let h of [.17,.32,1.4,3.3,4.22,5.76,6.34,7.3,8.65]){
 line(3.79,h,z,3.79,h+.056,z,.242,iron)
 }
 for(let i=0;i<3;i++){
 line(3.19+i*.61,6.65,z,3.19+i*.61,7.61,z,.331,0x555362)
 for(let j=0;j<4;j++)line(3.19+i*.61,7.66+j*.058,z,3.19+i*.61,7.68+j*.058,z,.132,iron)
 }
 box(3.77,6.65,z,1.76,.103,.39,iron)
 for(let j=0;j<14;j++){
 let u=6.213-.014*j*(14-j)*span/14,v=6.213-.014*(j+1)*(13-j)*span/14
 let a=z+j*span/14,b=z+(j+1)*span/14
 line(3.51,u,a,3.51,v,b,.043,iron)
 line(3.48,u+.149,a,3.48,v+.149,b,.019,iron)
 }
 box(3.65,2.03,z,.14,.496,.23,iron)
 for(let signY of [0,1])sign(3.569,2.135-.191*signY,z,.196,.19,'星川'[signY],'#335672','#eef7ff')
 z=k
 for(let h of [.125,.21,.59,1.05,3.76,4.66])line(-3.48,h,z,-3.48,h+.06,z,.157,0x454458)
 line(-3.48,.1,z,-3.48,.63,z,.196,0x383846)
 for(let s of [-1,1])line(-3.48,.11,z+s*.13,-3.48,.39,z,.053,iron)
 // light fixtures along railing
 for(let j=0;j<2;j++){
 let p=z-3.3+7*j
 box(-6.67,.39,p,.17,.63,.22,iron)
 box(-6.67,.66,p,.18,.2,.227,white,1)
 box(-6.67,.795,p,.2,.065,.245,iron)
 glow(-6.539,.65,p,1.45,1.45,0xffcb96,.89)
 }
}
// Self-checkout, receipt slot, scanner, display and a fresh coffee machine.
{
 const x=7.403,z=-11.616
 box(x,.578,z,1.342,.954,.903,0xb9aea0,6)
 box(x,1.073,z,1.371,.077,.944,0xd6c4a0,4)
 box(x,.976,z+.457,1.332,.083,.037,0x1da788)
 box(x,.918,z+.458,1.332,.021,.039,0x225388)
 box(x,.186,z+.456,1.331,.13,.041,0x394047)
 for(let s of [-1,1]){
  box(x+s*.657,.579,z+.459,.036,.928,.05,0x5a5862,5)
  box(x+s*.341,.539,z+.459,.611,.521,.017,0xc4b9ac,6)
 }
 sign(x,.632,z+.483,1.078,.19,'★ ホシマート','#f0fff7','#165295',0)
 sign(x,.415,z+.483,1.076,.164,'レジ袋 1枚 3円','#157a76','#f0fff7',0)
 box(x+.026,1.248,z,.21,.31,.171,iron,5)
 box(x+.029,1.596,z,.601,.438,.136,0x323545,5)
 box(x+.029,1.596,z+.075,.561,.4,.025,0x0b0e1b,5)
 box(x+.029,1.586,z+.091,.516,.359,.011,0xe9f6e6,1)
 sign(x+.029,1.721,z+.103,.502,.068,'セルフレジ','#256da5','#fffbd8',0)
 sign(x+.029,1.617,z+.103,.495,.104,'お会計   ¥ 268','#e5f4da','#223755',0)
 sign(x-.092,1.48,z+.103,.229,.082,'現 金','#208969','#fffbdd',0)
 sign(x+.148,1.48,z+.103,.229,.082,'カード','#d66726','#fffbdd',0)
 box(x+.03,1.133,z+.259,.556,.052,.297,0x445264,5)
 for(let i=0;i<6;i++)for(let j=0;j<4;j++)
 box(x-.121+i*.061,1.164,z+.176+j*.053,.055,.018,.047,i===5?0xe59745:0xe7e7e2,5)
 box(x+.469,1.243,z+.126,.182,.247,.233,0x424955,5)
 box(x+.469,1.338,z+.224,.141,.027,.113,0x171929,5)
 box(x+.469,1.344,z+.263,.106,.009,.141,0xe9e5d6,8)
 box(x+.469,1.257,z+.25,.113,.021,.013,0x67eea2,1)
 box(x+.471,1.192,z+.25,.134,.032,.013,0x1b1929)
 box(x-.473,1.402,z-.162,.319,.583,.373,0x655c5b,5)
 box(x-.473,1.377,z+.042,.316,.453,.055,0x252231)
 sign(x-.473,1.627,z+.082,.31,.129,'COFFEE','#362338','#f7d08b',0)
 box(x-.471,1.239,z+.126,.267,.017,.221,0x535565,5)
 for(let k=0;k<10;k++)box(x-.572+k*.023,1.252,z+.133,.013,.01,.204,iron,5)
 for(let k of [-1,1])line(x-.47+k*.062,1.48,z+.141,x-.47+k*.062,1.55,z+.141,.043,0xb4af9f)
 box(x-.47,1.527,z+.116,.26,.076,.171,0x9a9692,5)
 line(x-.493,1.25,z+.135,x-.493,1.388,z+.135,.097,0xede4d6,7)
 line(x-.493,1.388,z+.135,x-.493,1.4,z+.135,.112,0x342937,7)
 box(x,2.445,z+.1,1.332,.303,.112,0x183643,5)
 for(let i of [-1,1])line(x+i*.537,2.5,z+.1,x+i*.537,3.114,z+.1,.016,iron)
 sign(x,2.445,z+.176,1.285,.265,'レジ  01  会計','#158573','#e9fbde',0)
 for(let s of [-1,1])sign(x+s*.669,2.445,z+.1,.105,.27,'1','#158573','#ffffff',s*pi/2)
}
for(let j=0;j<8;j++){
 let z=-15.31+1.52*j
 box(11.896,1.28,z-.746,.113,2.329,.061,0x717680,5)
 box(11.821,1.206,z-.739,.039,2.077,.014,0xd8e8fb,1)
 if(j===2||j===3||j===4){
  sign(11.974,2.475,z,1.289,.244,['お酒','冷たいお茶','ドリンク'][j-2],j===2?'#353247':'#186974','#fbf2d4')
  for(let k of [-1,1]){
   line(11.765,.927,z+.095*k,11.765,1.541,z+.095*k,.036,0xa4a0a3)
   for(let h of [.947,1.521])line(11.759,h,z+.095*k,11.867,h,z+.095*k,.047,0x696776)
  }
  box(11.897,1.252,z,.037,2.218,.025,0x7d7f85,5)
 }
}
// Air inlets, sprinkler heads and two-sided wayfinding lettering.
for(let j of [7.047,9.105,11.185]){
 box(j,3.066,-10,.558,.056,.72,0x867d78)
 for(let k=-5;k<=5;k++)box(j+k*.045,3.022,-10,.021,.051,.661,0xbfb7aa,5)
 for(let s of [-1,1]){
  line(j,2.985,-10+s*2.046,j,3.085,-10+s*2.046,.107,0xebdeba)
  line(j,2.97,-10+s*2.046,j,3.017,-10+s*2.046,.077,0xbb513a)
 }
}
for(let z of [-16.9,-3.05,3.86,-22.3,-19.25]){
 for(let i=0;i<2;i++){
 let x=5.27,q=z+i*.46
 line(x,.081,q,x,.43,q,.385,0x985742)
 line(x,.39,q,x,.46,q,.427,0xac674f)
 for(let i=0;i<21;i++)box(x+r()*.48-.24,.57+r()*.47,q+r()*.41-.2,.24,.26,.195,0x4d7e3a,3)
 }
}
for(let z of [-16.48,-3.56]){
 for(let x of [4.13,4.65]){
 line(x,.09,z,x,.619,z,.111,0xcb4b33);line(x,.51,z,x,.591,z,.113,0xe7e2da)
 box(x,.13,z,.26,.07,.26,iron)
 }}
for(let z=-62;z<63;z+=2.48){
 box(3.22,.007,z,.242,.015,.52,iron)
 for(let j=-4;j<=4;j++)box(3.22,.018,z+.05*j,.217,.006,.018,stone)
}
const signals=[]
for(let z of [-27.837,13]){
 line(3.42,.08,z,3.42,4.84,z,.106,0x655e68)
 line(3.42,4.72,z,.18,4.72,z,.086,0x655e68)
 box(.92,4.33,z,1.54,.535,.294,iron)
 for(let s of [1,-1]){
 for(let i=0;i<3;i++){
 let x=.44+i*.48
 line(x,4.33,z,x,4.33,z+s*.223,.389,0x181926)
 let bulb=add(new T.CircleGeometry(.154,28),new T.MeshBasicMaterial({color:0x252537}),x,4.33,z+s*.237)
 bulb.rotation.y=s===1?0:pi
 let cap=add(new T.CylinderGeometry(.189,.182,.153,20,1,true,pi*.5,pi),paint,x,4.33,z+s*.278)
 cap.rotation.x=-pi/2
 let lampGlow=aura(0xffdda7,.82)
 lampGlow.scale.set(2,1.92,1);lampGlow.position.set(x,4.33,z+s*.41);S.add(lampGlow)
 signals.push([bulb,lampGlow,i,z])
 }

 sign(2.42,4.3,z+s*.15,1.02,.337,'星川橋','#e9f5fa','#253e56',s==1?0:pi)
 }
 box(2.42,4.3,z,1.08,.39,.22,iron)
 for(let x of [.53,1.31,2.34])line(x,4.3,z,x,4.72,z,.036,iron)
}
// Non-planar leaves on little sprays; all leaf silhouettes are actual triangles.
const spray=new T.BufferGeometry(),leafPos=[],leafIndices=[],leafTint=[]
let sproutSeed=16
const sprout=()=>((sproutSeed=16807*sproutSeed%2147483647)/2147483647)
for(let j=0;j<54;j++){
 let angle=2.39996*j,dist=.16+.465*sprout()
 let ax=dist*Math.cos(angle),az=dist*Math.sin(angle),ay=sprout()*.97-.38
 let w=.038+.046*sprout(),len=.129+.119*sprout()
 let h=(sprout()-.62)*.23,side=V(-Math.sin(angle)*w,.045*(sprout()-.5),Math.cos(angle)*w)
 let v=V(ax,ay,az),dir=V(Math.cos(angle)*len,h,Math.sin(angle)*len)
 let mid=v.clone().addScaledVector(dir,.43),shoulder=v.clone().addScaledVector(dir,.718)
 let b=leafPos.length/3
 for(let a of [v,mid.clone().add(side),mid.clone().add(V(0,.022,0)),mid.clone().sub(side),shoulder.clone().addScaledVector(side,.74),shoulder.clone().addScaledVector(side,-.74),v.clone().add(dir)]){
  leafPos.push(...a.toArray())
  let value=.51+sprout()*.29+ay*.44
  leafTint.push(value*.9,value,value*.87)
 }
 leafIndices.push(b,b+1,b+2,b,b+2,b+3,b+1,b+4,b+2,b+2,b+5,b+3,b+2,b+4,b+6,b+2,b+6,b+5)
}
spray.setIndex(leafIndices);spray.setAttribute('position',new T.Float32BufferAttribute(leafPos,3))
spray.setAttribute('color',new T.Float32BufferAttribute(leafTint,3));spray.computeVertexNormals()
let canopies=new T.InstancedMesh(spray,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),groups[3].length)
groups[3].forEach(([m,c],i)=>{
 m.decompose(dummy.position,dummy.quaternion,dummy.scale);dummy.scale.multiplyScalar(1.55)
 dummy.rotation.set(sprout()*.66-.33,sprout()*6.28,sprout()*.8-.4);dummy.updateMatrix()
 canopies.setMatrixAt(i,dummy.matrix)
 canopies.setColorAt(i,new T.Color([0x3c5038,0x5b703b,0x5a6f38,0x375238,0x46725a,0x4f6838][i%6]))
})

// Deep-set shoji lattice, the eaves' copper gutter, individual fence rails.
for(let z of [1,-20]){
 let timber=0x473035
 for(let j of [-1,1]){
  for(let k=0;k<8;k++){
   let zz=z+j*(1.356+.258*k)
   box(5.932,1.307,zz,.054,2.303,.019,timber,4)
  }
  for(let h of [.532,1.877,2.42])box(5.931,h,z+j*2.38,.083,.038,2.128,timber,4)
  for(let k=0;k<5;k++)box(5.82,2.63,z+j*(.451+k*.677),.374,.256,.079,timber,4)
  for(let h of [4.268,5.746])box(5.931,h,z+j*1.774,.101,.085,3.461,timber,4)
  for(let k=0;k<5;k++)box(5.941,5.02,z+j*(.123+k*.847),.048,1.438,.042,timber,4)
  box(5.716,4.138,z+j*1.766,.49,.087,3.387,0x403339,4)
  box(5.503,4.628,z+j*1.766,.028,.048,3.387,iron)
  for(let k=0;k<=12;k++)box(5.503,4.385,z+j*(.094+k*.278),.026,.519,.026,iron)
 }
 for(let k of [-6,-5,5,6])box(5.912,1.367,z+k*.196,.062,2.5,.028,0x442e32,4)
 for(let k=-3;k<=3;k++)box(5.955,5.991,z+k,.147,.376,.105,timber,4)
 for(let h of [2.824,6.226]){
  for(let x of [5.24,5.35])line(x,h,z-3.677,x,h,z+3.677,.089,0x684944)
  for(let k=-3;k<=3;k++)box(5.289,h-.032,z+k,.214,.075,.031,iron)
 }
}
// Apartment sill caps, utility conduits, individual facade fins
for(let i=-3;i<=3;i++)if(i!==-2&&i!==-1&&i!==0){
 let z=i*11
 for(let j=0;j<2;j++)for(let k=-1;k<=1;k++){
  let y=j*2.9+1.45
  box(6.794,y+.952,z+3.33*k,.411,.084,2.62,0x65545b)
  box(6.86,y-.843,z+3.33*k,.221,.073,2.62,0x958780)
  for(let h of [-.94,.94])box(6.91,y,z+3.33*k+h,.075,1.68,.039,iron)
 }
 for(let k of [-1,1]){
  line(6.773,.145,z+4.694*k,6.773,5.831,z+4.694*k,.094,0x5f5966)
  for(let h=.48;h<5.81;h+=1.31)line(6.773,h,z+4.694*k,6.773,h+.033,z+4.694*k,.139,iron)
 }
}

// Tubular steel, a step-through bicycle, fenders, rear carrier and woven basket.
function tube(points,radius,color,closed=false){
 const curve=new T.CatmullRomCurve3(points.map(a=>V(...a)),closed)
 const pipe=new T.TubeGeometry(curve,Math.max(12,points.length*3),radius,7,closed)
 splitCreases(pipe)
 let o=add(pipe,new T.MeshStandardMaterial({color,metalness:.48,roughness:.32}))
 o.castShadow=o.receiveShadow=true;return o
}
for(let z of [-18.8,.5]){
 const x=4.66,body=z>0?0xb74632:0x2f7681,alloy=0xb9ac9e
 for(let k of [-.58,.58]){
  for(let [rad,th,c] of [[.332,.026,0x1f1c25],[.304,.011,alloy],[.317,.003,0xbda889]]){
   let o=add(new T.TorusGeometry(rad,th,8,48),new T.MeshStandardMaterial({color:c,metalness:rad<.31?.65:.1,roughness:.44}),x,.44,z+k);o.rotation.y=pi/2;o.castShadow=true
  }
  for(let i=0;i<28;i++){
   let a=i*pi/14
   line(x+(i%2?1:-1)*.022,.44,z+k,x,.44+.305*Math.cos(a),z+k+.305*Math.sin(a),.0028,alloy)
  }
  line(x-.078,.44,z+k,x+.078,.44,z+k,.048,alloy)
  tube(Array.from({length:12},(_,i)=>[x,.44+.373*Math.cos((i-5.5)*.236),z+k+.373*Math.sin((i-5.5)*.236)]),.021,alloy)
 }
 for(let j of [-1,1]){
  let a=x+.048*j
  tube([[a,.44,z-.58],[a,.582,z-.507],[a,.805,z-.461],[x,.88,z-.437]],.014,body)
  line(a,.44,z+.58,a,.388,z+.021,.021,body)
  line(a,.44,z+.58,x,.903,z+.214,.018,body)
  line(a,.44,z+.58,x+j*.089,.864,z+.71,.011,alloy)
  line(a,.44,z+.58,x+j*.089,.864,z+.403,.011,alloy)
  line(x+j*.089,.864,z+.396,x+j*.089,.864,z+.828,.016,alloy)
  line(x+.024*j,.43,z-.58,x+.129*j,.976,z-.639,.012,alloy)
 }
 for(let i=0;i<5;i++)line(x-.089,.864,z+.4+i*.102,x+.089,.864,z+.4+i*.102,.011,alloy)
 line(x,.376,z+.02,x,.938,z+.231,.043,body)
 line(x,.81,z+.18,x,1.045,z+.257,.026,alloy)
 line(x,.803,z-.454,x,1.194,z-.356,.04,body)
 tube([[x,.39,z+.014],[x,.472,z-.176],[x,.85,z-.438]],.028,body)
 tube([[x,.675,z+.136],[x,.65,z-.111],[x,.945,z-.423]],.021,body)
 tube([[x-.293,1.25,z-.153],[x-.235,1.245,z-.324],[x,1.186,z-.362],[x+.235,1.245,z-.324],[x+.293,1.25,z-.153]],.014,alloy)
 for(let j of [-1,1]){
  line(x+.26*j,1.25,z-.241,x+.308*j,1.25,z-.107,.039,iron)
  tube([[x+.252*j,1.235,z-.32],[x+.226*j,1.131,z-.446],[x,1.008,z-.528],[x,.77,z-.484]],.004,iron)
  line(x+j*.071,.388,z+.02,x+j*.071,.388+.141*j,z+.12*j,.02,alloy)
  box(x+j*.121,.388+.141*j,z+.12*j,.11,.031,.086,iron,5)
 }
 let seat=add(new T.SphereGeometry(1,24,12),new T.MeshStandardMaterial({color:0x482f29}),x,1.063,z+.25);seat.scale.set(.132,.046,.157);seat.castShadow=true
 line(x-.041,.388,z+.018,x+.041,.388,z+.018,.187,iron)
 tube([[x-.051,.474,z+.018],[x-.051,.489,z-.032],[x-.05,.324,z-.011],[x-.05,.319,z+.142],[x-.05,.396,z+.58],[x-.05,.481,z+.58]],.017,alloy,true)
 for(let i=0;i<6;i++){
  let a=.131+i*.009,b=.112+i*.009,h=.974+.051*i
  for(let j of [-1,1]){
   line(x-a,h,z-.658+j*b,x+a,h,z-.658+j*b,.006,iron)
   line(x+j*a,h,z-.658-b,x+j*a,h,z-.658+b,.006,iron)
  }
 }
 for(let j of [-1,1])for(let i=-1;i<1;i+=.2){
  line(x+.131*j,.974,z-.658+.112*i,x+.176*j,1.229,z-.658+.157*i,.005,iron)
  line(x+.131*i,.974,z-.658+.112*j,x+.176*i,1.229,z-.658+.157*j,.005,iron)
 }
 line(x,.866,z-.538,x,.867,z-.676,.096,alloy)
 line(x,.866,z-.676,x,.866,z-.688,.082,0xffedbb,1)
 line(x,.797,z+.924,x,.797,z+.946,.053,0xc82f32,1)
 line(x-.043,.412,z+.494,x-.212,.089,z+.46,.019,alloy)
}
// Raised guidance tiles. Keep a clear path past the utility poles and use
// dots, not directional ribs, at the approach to a crossing.
function guideX(z){
 const support=polePosition(2+14*Math.round((z-2)/14))
 const distance=Math.min(Math.abs(z-support),Math.abs(z+.4),Math.abs(z+21))
 return 3.789+.368*(1-T.MathUtils.smoothstep(distance,.498,1.846))
}
for(let z=-62;z<63;z+=.3){
 const x=guideX(z),angle=Math.atan2(guideX(z+.15)-guideX(z-.15),.3)
 const width=.294/Math.cos(angle)
 box(x,.092,z,.296,.016,width,0xc18f48,6,angle)
 if(Math.abs(z+25)<.59||Math.abs(z+10)<.367){
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   const X=x+i*.057,Z=z+j*.057
   line(X,.098,Z,X,.116,Z,.032,0xe9aa4a)
  }
 }else{
  for(let i=-1;i<=1;i++)box(x+i*.085*Math.cos(angle),.106,z-i*.085*Math.sin(angle),.032,.016,width-.032,0xe9aa4a,6,angle)
 }
}
for(let z of [-12,3,-33,17]){
 for(let rad of [.312,.286,.11]){
 let o=add(new T.TorusGeometry(rad,.005,5,48),new T.MeshStandardMaterial({color:0x796f78,roughness:.34,metalness:.54}),1.59,.015,z);o.rotation.x=pi/2
 }
 for(let i=0;i<27;i++){
 let a=i*2*pi/27
 box(1.59+.219*Math.cos(a),.014,z+.219*Math.sin(a),.08,.008,.013,0x696774,5,-a)
 }
}
for(let z=-62;z<63;z+=1.25){
 box(-3.101,.086,z,.179,.036,1.235,0x898690,6)
 for(let x of [-5.41,-5.28])box(x,.087,z,.014,.009,1.251,0x797c82,5)
}
for(let z=-40;z<=35;z+=14){
 for(let j=0;j<5;j++)for(let k of [-1,1]){
 line(-5.49+.1*j,.621,z+3+k*.847,-5.49+.1*j,.631,z+3+k*.847,.021,0xb8b1b2)
 }
 for(let h of [.41,.53,.637])line(-3.48,h,z,-3.48,h+.024,z,.209,0x696472)
 for(let j of [-1,1]){
 let k=z+3+j*.866
 tube([[-5.54,.36,k],[-5.54,.721,k],[-5.476,.774,k],[-5.09,.774,k]],.018,0x423745)
 box(-5.31,.51,k,.573,.054,.062,iron,5)
 }
}
// Cables coiled at the utility transformer, insulated cable ties.
for(let k=-40;k<=35;k+=14){
 const z=polePosition(k)
 for(let i=0;i<3;i++){
 let ring=add(new T.TorusGeometry(.262+.019*i,.011,6,28),new T.MeshStandardMaterial({color:iron,roughness:.56}),3.629,5.42,z+.264);ring.rotation.y=pi/2
 }
 tube([[3.643,5.53,z],[3.53,5.33,z-.36],[3.44,6.27,z-.432],[3.418,6.62,z]],.021,iron)
 box(3.721,3.816,z+.191,.254,.495,.222,0x86808a,5)
 for(let j=0;j<6;j++)box(3.589,3.925-.036*j,z+.191,.022,.012,.171,iron,5)
}
// Vending doors, lit buttons and recessed dispensing trays
for(let z of [-15.62,-4.38]){
 for(let k of [-1,1]){
 box(4.783,1.02,z+.449*k,.059,1.847,.024,0x57515e,5)
 box(4.89,.12,z+.355*k,.182,.08,.142,iron,5)
 }
 box(4.778,.404,z,.053,.233,.743,iron,5)
 box(4.747,.427,z,.029,.161,.664,0x3e3d4b,5)
 box(4.728,.497,z,.025,.019,.674,0x777984,5)
 for(let s of [-1,1])line(4.746,.155,z+s*.37,4.746,.221,z+s*.37,.021,0x787881)
}
// The glazed rims turn inwards around real soil. Individual petals and
// stalks remain visible even when the camera looks down from above.
const garden=[]
function flowerShape(x,y,z,w,h,d,rx,ry,rz,colour){
 dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
 garden.push([dummy.matrix.clone(),new T.Color(colour)])
}
for(let z of [-17.28,-21.8,3.38,-2.16]){
 let x=4.91
 const form=[[0,.086],[.152,.086],[.165,.103],[.166,.11],[.181,.156],[.235,.381],[.241,.412],[.258,.415],[.262,.428],[.262,.459],[.256,.466],[.236,.466],[.228,.43],[.216,.369]]
 let pot=add(turnProfile(form,42),new T.MeshStandardMaterial({color:0xaa6449,roughness:.51}),x,0,z)
 pot.castShadow=pot.receiveShadow=true
 let earth=add(new T.CylinderGeometry(.229,.221,.064,32),new T.MeshLambertMaterial({color:0x39221f}),x,.395,z)
 earth.receiveShadow=true
 for(let k=0;k<27;k++){
  let a=k*2.399,d=.065+.13*((k*17)%19)/19
  flowerShape(x+Math.sin(a)*d,.433+.007*Math.sin(a),z+Math.cos(a)*d,.023,.019,.027,.48,a,.03,0x644331)
 }
 for(let j=0;j<13;j++){
  let a=j*2.39,h=.581+goodsRand()*.248,d=.201-.141*(j%4)/5
  let X=x+d*Math.sin(a),Z=z+d*Math.cos(a)
  line(x,.414,z,X,h,Z,.007,0x488b41)
  for(let n of [-1,1]){
   let t=.52+.154*n,b=a+.73*n
   let Y=.423+(h-.421)*t,A=x+(X-x)*t,B=z+(Z-z)*t
   flowerShape(A+.066*Math.sin(b),Y+.027,B+.066*Math.cos(b),.04,.009,.074,-.336,b,.232*n,n>0?0x61994d:0x49843d)
  }
  const petal=[0xba92ef,0xffeff4,0xe673a3,0x7e80d4,0xd5bfea][j%5]
  for(let i=0;i<6;i++){
   let t=a+pi/3*i
   flowerShape(X+.034*Math.sin(t),h+.009,Z+.034*Math.cos(t),.018,.007,.03,-.26,t,.068,petal)
  }
  flowerShape(X,h+.008,Z,.019,.013,.019,0,0,0,0xfcdc61)
 }
}
for(let z of [-4.8,-15.1]){
 for(let j of [-.43,.43])line(4.14,.09,z+j,4.14,.75,z+j,.054,stone)
 line(4.14,.75,z-.43,4.14,.75,z+.43,.054,stone)
}

// Ribbed terrace planters, capped rail posts and translucent leaves.
for(let z=-40;z<=36;z+=14){
 let b=z-5
 for(let s of [-1,1]){
 box(-4.23+s*.653,.561,b,.093,.067,2.408,0x9d9199,6)
 box(-4.23,.561,b+s*1.167,1.36,.067,.092,0x9d9199,6)
 box(-4.23+s*.671,.159,b,.033,.023,2.35,0x504959,6)
 for(let i=-3;i<=3;i++)box(-4.23+s*.676,.323,b+i*.329,.009,.403,.009,0x4f4c56)
 }
 for(let j=0;j<2;j++){
 let p=z-3.3+7*j
 for(let k of [-.07,.07])for(let h of [-.096,.096])box(-6.67+k,.669,p+h,.017,.237,.017,iron,5)
 for(let h of [.572,.676,.758])box(-6.67,.001+h,p,.186,.022,.239,iron,5)
 box(-6.67,.108,p,.284,.068,.332,iron,5)
 }
}
for(let z=-39;z<=36;z+=3){
 line(-6.8,.092,z,-6.8,.209,z,.164,0x3b3b4a)
 box(-6.8,1.231,z,.124,.043,.124,0x544e57,5)
 for(let y of [.267,.542,.81,1.15])box(-6.8,y,z,.106,.082,.159,0x433c48,5)
}
// The lamp hood casts a pool of light rather than a luminous square.
for(let z=-40;z<=36;z+=14){
 for(let k of [-1,1]){
 box(-2.742,4.951,z+.122*k,.872,.083,.031,0x393644,5)
 line(-3.18,4.945,z+.112*k,-2.297,4.945,z+.112*k,.024,0x565465)
 }
 for(let k=0;k<11;k++)box(-3.056+.061*k,5.048,z,.021,.044,.192,0x4d4a57)
 box(-3.355,.953,z,.096,.363,.122,0x52505a,5)
}

addRiversideDetails()

// Moving signs and machine fans. Each strip shares the wind phase of the tree canopy.
let banners=[],fans=[]
for(let [z,text,col] of [[-5.68,'新発売','#d64a37'],[-14.25,'コーヒー','#403462']]){
 let x=4.69
 line(x,.1,z,x,2.61,z,.031,0xd2cfd2)
 line(x,2.584,z,x,2.584,z-.571,.027,0xede3c5)
 box(x,.16,z,.331,.15,.346,stone,6)
 let g=new T.PlaneGeometry(.514,1.672,14,32)
 let obj=add(g,new T.MeshStandardMaterial({color:col,roughness:.9,side:T.DoubleSide,emissive:new T.Color(col).multiplyScalar(.32)}),x,1.736,z-.28)
 obj.rotation.y=-pi/2;obj.castShadow=obj.receiveShadow=true
 let parts=[]
 function printFlag(label,y,w,h){
 let [base,ratio]=outlines(label),geo=base.clone(),ww=Math.min(w,h*ratio)
 geo.scale(ww,ww/ratio,.0025);geo.translate(0,y,.006)
 let o=new T.Mesh(geo,new T.MeshBasicMaterial({color:0xfff7d2,side:T.DoubleSide}))
 obj.add(o);parts.push([geo,geo.attributes.position.array.slice()])
 }
 printFlag('★ 24',.697,.39,.119)
 for(let j=0;j<text.length;j++)printFlag(text[j]==='ー'?'丨':text[j],.412-.316*j,.316,.279)
 banners.push([[g,g.attributes.position.array.slice()],...parts])

 for(let k=0;k<6;k++)box(x,2.506-.303*k,z-.015,.046,.027,.078,0xd9d8c1)
}
for(let z of [-21.13,2.035]){
 box(5.728,4.245,z,.46,.649,.93,0x9d9ba2,5)
 box(5.717,3.886,z,.576,.068,1.147,iron)
 line(5.505,4.244,z+.12,5.48,4.244,z+.12,.533,iron)
 let fan=new T.Group();S.add(fan);fan.position.set(5.46,4.244,z+.12);fans.push(fan)
 for(let k=0;k<5;k++){
 let a=k*1.257
 const vane=new T.SphereGeometry(1,36,16)
 vane.scale(.01,.056,.113)
 splitCreases(vane)
 let blade=add(vane,new T.MeshStandardMaterial({color:0x777987}),0,.129*Math.sin(a),.129*Math.cos(a))
 blade.rotation.x=-a+.33;fan.add(blade)
 }
 for(let j=1;j<6;j++){
 let o=add(new T.TorusGeometry(.05*j,.005,4,28),chrome,5.433,4.244,z+.12);o.rotation.y=pi/2
 }
 for(let j=-1;j<=1;j++)line(5.438,4.018,z+.12+j*.11,5.438,4.47,z+.12+j*.11,.008,0xcccac3)
 tube([[5.76,4.22,z-.43],[5.67,4.066,z-.662],[5.777,3.844,z-.882],[5.908,3.32,z-.884]],.034,0xe6dace)
}

// Cylinders and folded packaging are lit as individual objects. The glossy
// stripe moves with the observer and follows the nearest ceiling fixture.
function shelfMaterial(){
 const m=new T.MeshLambertMaterial()
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 itemPoint;\n'+shader.vertexShader.replace('#include <project_vertex>', `
   #include <project_vertex>
   itemPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
  `)
  shader.fragmentShader='varying vec3 itemPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 nn=inverseTransformDirection(normal,viewMatrix);
   vec3 view=normalize(cameraPosition-itemPoint);
   vec3 reflected=reflect(-view,nn);
   vec3 L=vec3(clamp(itemPoint.x,6.5,11.65),3.012,clamp(itemPoint.z,-14.88,-5.12))-itemPoint;
   float cap=pow(max(0.,dot(reflected,normalize(L))),14.);
   float lineSpec=pow(max(.0,reflected.y),18.);
   float fresnel=pow(1.-max(.0,dot(view,nn)),3.);
   float shade=.71+.21*max(0.,dot(nn,normalize(vec3(-.43,.84,.44))));
   vec3 diff=diffuseColor.rgb;
   vec3 illumination=outgoingLight/max(diff,vec3(.0001));
   vec3 local=diff*shade*(.49+.64*illumination/(1.22+illumination));
   outgoingLight=local+vec3(.155,.149,.139)*(cap+.34*lineSpec)+vec3(.104)*fresnel;
   #include <opaque_fragment>
  `)
 }
 return m
}

const solidBatches=[]
function splitInstances(geo,mat,instances,step){
 let cells=new Map()
 for(let [m,c] of instances){
  const x=m.elements[12],z=m.elements[14],isPack=mat===packaged
  let k=Math.floor(x/18)+'/'+Math.floor(z/step)
  if(isPack)k=x<6?'vendor'+(z< -10?'a':'b'):''+(x<8.25?'a':x<10.61?'b':'c')+Math.floor((z+16.3)/4.23)
  else if(mat===printMat)k=z>4.62?'stop':z< -23.7?'coffee':x<6?'v':'s'
  else if(mat===canopies.material)k=(x<0?'tree':'pot')+Math.floor((z+10)/14)
  if(!cells.has(k))cells.set(k,[])
  cells.get(k).push([m,c])
 }
 for(let batch of cells.values()){
  let mesh=new T.InstancedMesh(geo,mat,batch.length)
  batch.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
  mesh.computeBoundingSphere();mesh.computeBoundingBox()
  const windRoom=mat===canopies.material?.17:.011
  mesh.boundingSphere.radius+=windRoom;mesh.boundingBox.expandByScalar(windRoom)
  solidBatches.push([mesh,mesh.boundingBox,mat===packaged||(mat===printMat&&mesh.boundingBox.min.z> -16.4&&mesh.boundingBox.max.z< -3.6)])
  mesh.castShadow=!mat.isMeshBasicMaterial && mat!==packaged;mesh.receiveShadow=!mat.isMeshBasicMaterial
  if(mat===canopies.material)mesh.customDepthMaterial=withWind(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}))
  S.add(mesh)
 }
}
const packaged=shelfMaterial(),printMat=new T.MeshBasicMaterial()
const flowerMat=new T.MeshLambertMaterial({emissive:0x141028})
splitInstances(new T.IcosahedronGeometry(1,0),flowerMat,petals,14)
splitInstances(new T.IcosahedronGeometry(1,0),flowerMat,centres,14)
splitInstances(new T.SphereGeometry(1,10,6),new T.MeshLambertMaterial({emissive:0x11101b}),garden,22)
garden.length=0
let crowns=[]
for(let i=0;i<canopies.count;i++){
 let m=new T.Matrix4(),c=new T.Color()
 canopies.getMatrixAt(i,m);canopies.getColorAt(i,c);crowns.push([m,c])
}
withWind(canopies.material);S.remove(canopies);splitInstances(canopies.geometry,canopies.material,crowns,12)

for(let [i,g] of groups.entries()){
 if(i===3||!g.length)continue
 let geo=items.get(i)||((i===2||i===7||i===litRods)?new T.CylinderGeometry(.5,.5,1,16):new T.BoxGeometry())
 if(i===4||i===5){
  geo=new T.BoxGeometry(1,1,1,3,3,3)
  const {position:a,normal:n}=geo.attributes
  for(let j=0;j<a.count;j++){
   const p=V().fromBufferAttribute(a,j),m=V()
   for(let k of ['x','y','z']){m[k]=Math.sign(p[k])*.462;p[k]=Math.abs(p[k])>.4?Math.sign(p[k]):0}
   p.normalize();n.setXYZ(j,p.x,p.y,p.z);m.addScaledVector(p,.038);a.setXYZ(j,m.x,m.y,m.z)
  }
 }
 let mat=i===litRods?new T.MeshBasicMaterial():i===houseGlass?housing:[paint,new T.MeshBasicMaterial(),chrome,null,wood,chrome,stoneMat][i]||packaged
 splitInstances(geo,mat,g,22)
}
for(let [g,batch] of labelBatch)splitInstances(g,printMat,batch,40)
let target=new T.WebGLRenderTarget(1,1),mirror=C.clone()
target.texture.colorSpace=T.SRGBColorSpace
const riverTarget=new T.WebGLRenderTarget(1,1)
riverTarget.texture.colorSpace=T.SRGBColorSpace
// Direct light is evaluated per fragment. Occlusion is estimated from the local geometry.
const floorVS=`varying vec3 wp;varying vec4 sc;
void main(){
 wp=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=sc=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
const waves=`
 float h2(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
 }
 // Radial displacement gradient from the last few drops falling off roofs.
 vec2 rings(vec2 p,float tick){
  vec2 cell=floor(p);
  float s=h2(cell+43.7),phase=fract(.158*tick+s);
  if(phase>.298)return vec2(0.);
  vec2 v=fract(p)-.268-.464*vec2(h2(cell+3.),h2(cell-17.38));
  float r=length(v);
  float shift=r-phase;
  float amplitude=exp(-abs(shift+.035)*25.)*(1.-smoothstep(.01,.298,phase));
  return v/max(.001,r)*amplitude*sin(shift*123.)*smoothstep(.0,.043,phase);
 }
 vec2 slope2(vec2 p){
  vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
  vec2 x=vec2(1.,0.);
  float a=h2(i),b=h2(i+x),c=h2(i+x.yx),d=h2(i+1.);
  return 6.*f*(1.-f)*vec2(mix(b-a,d-c,u.y),mix(c-a,d-b,u.x));
 }
`

// Secondary surfaces use analytical incident light. A mirror never samples
// a capture from a previous frame, nor the buffer it is writing to.
const insideCapture={value:false}
let water=add(new T.PlaneGeometry(23,156),new T.ShaderMaterial({
 uniforms:{insideCapture,tex:{value:riverTarget.texture},time:breeze,trainX:{value:0}},
 vertexShader:floorVS,fragmentShader:`
${waves}
uniform bool insideCapture;uniform sampler2D tex;uniform float time,trainX;varying vec3 wp;varying vec4 sc;
void main(){
 vec2 uv=sc.xy/sc.w*.5+.5;uv.y=1.-uv.y;
 vec2 p=wp.xz;
 vec2 m=.17*slope2(p*vec2(1.42,.58)+time*vec2(.28,.45));
 m+=.097*slope2(p.yx*vec2(2.46,4.3)+time*vec2(-.51,.325)).yx;
 m+=.058*slope2(p*vec2(7.69,2.77)+time*vec2(.313,-.47));
 m+=.025*slope2(p*vec2(16.3,8.9)+time*vec2(-.77,.64));
 m+=.062*rings(p*.57,time);
 m+=vec2(.014,.018)*sin(p.y*3.4+p.x*.779-time*1.08+sin(p.x*.78+time*.34));
 vec3 n=normalize(vec3(m.x*.48,1.,m.y*.39));
 vec3 viewDir=normalize(cameraPosition-wp),refl=reflect(-viewDir,n);
 float fres=.055+.945*pow(1.-max(.0,dot(n,viewDir)),4.5);
 vec3 gradient=mat3(viewMatrix)*vec3(m.x,0.,m.y);
 uv+=vec2(gradient.x*.039,gradient.z*.085)+vec2(.0011,.0033)*sin(p.x*37.+p.y*6.+time*2.+sin(p.y*14.));
 vec3 c=insideCapture?mix(vec3(.158,.057,.103),vec3(.026,.057,.182),clamp(refl.y,0.,1.)):texture2D(tex,uv).rgb;
 float sparkle=pow(max(0.,dot(refl,normalize(vec3(-.671,.215,-.927)))),48.);
 vec3 col=c*vec3(.915,.993,1.)*(.371+.662*fres)+vec3(.009,.021,.05)*(1.-fres);
 col+=vec3(.113,.035,.021)*sparkle;
 for(int i=0;i<3;i++){
 float z=floor((wp.z+6.)/6.)*6.-3.+6.*(float(i)-1.);
 vec3 l=vec3(-29.8,.61,z)-wp;
 col+=vec3(1.,.62,.29)*pow(max(dot(normalize(l),refl),.0),285.)*6./(dot(l,l)+2.);
 }
 vec3 beam=vec3(trainX-6.,5.78,-41.)-wp;
 col+=vec3(1.,.74,.48)*pow(max(dot(normalize(beam),refl),.0),380.)*86./(dot(beam,beam)+10.);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`}),-18.5,-.96,0)
water.rotation.x=-pi/2
let pavement=new T.Group();S.add(pavement)
// A foundation under the gap between buildings, entirely below the storefront floor.
{
 let m=new T.Mesh(new T.BoxGeometry(60,.286,154),new T.MeshLambertMaterial({color:0x494154}))
 m.position.set(36,-.069,0);m.receiveShadow=true;pavement.add(m)
}
const lampUniforms={
 insideCapture,tex:{value:target.texture},
 depthA:{value:null},depthB:{value:null},depthK:{value:null},depthS:{value:null},depthC:{value:null},
 projA:{value:new T.Matrix4()},projB:{value:new T.Matrix4()},projK:{value:new T.Matrix4()},
 projS:{value:new T.Matrix4()},projC:{value:new T.Matrix4()},
 poleZ:{value:2},clockTime:breeze,gate:{value:0},shopLevel:{value:1}
}
const groundMat=new T.ShaderMaterial({uniforms:lampUniforms,vertexShader:floorVS,fragmentShader:`
#include <packing>
${waves}
uniform bool insideCapture;uniform sampler2D tex,depthA,depthB,depthK,depthS,depthC;
uniform mat4 projA,projB,projK,projS,projC;
uniform float poleZ,clockTime,gate,shopLevel;
varying vec3 wp;varying vec4 sc;
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float shadowTerm(sampler2D depthMap,mat4 transform){
 vec4 lightClip=transform*vec4(wp+vec3(0.,.019,0.),1.);
 vec3 coord=lightClip.xyz/lightClip.w;
 if(lightClip.w<=0.||coord.z>=1.||min(coord.x,coord.y)<.004||max(coord.x,coord.y)>.996)return 1.;
 float lit=0.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
  vec2 offset=vec2(float(x),float(y))*.000762;
  lit+=step(coord.z-.00039,unpackRGBAToDepth(texture2D(depthMap,coord.xy+offset)));
 }
 return .115+.885*lit/9.;
}
vec3 normalW,eye;
float rough,albedo,ao;
vec3 lamp(vec3 pos,vec3 power,float radius,float spot){
 vec3 l=pos-wp;
 float dsq=dot(l,l),att=max(0.,1.-dsq/(radius*radius));
 if(att<=0.)return vec3(0.);
 l*=inversesqrt(dsq);
 float nol=max(0.,dot(l,normalW));
 vec3 h=normalize(l+eye);
 float noh=clamp(dot(h,normalW),0.,1.),voh=max(0.,dot(eye,h)),nov=max(.04,dot(eye,normalW));
 float a2=rough*rough*rough*rough;
 float D=a2/(3.14159*pow(noh*noh*(a2-1.)+1.,2.));
 float k=(rough+1.)*(rough+1.)*.125;
 float visibility=.25/((nov*(1.-k)+k)*(nol*(1.-k)+k));
 float F=.029+.971*pow(max(0.,1.-voh),5.);
 return power*(att*att*spot*nol/(dsq+.14))*(albedo*mix(.29,1.,ao)+min(.94,F*D*visibility)*(.52+.48*ao));
}
void main(){
 vec2 p=wp.xz;float dist=length(cameraPosition-wp);
 eye=normalize(cameraPosition-wp);
 vec2 uv=sc.xy/sc.w*.5+.5;uv.y=1.-uv.y;
 float n=noise(p*1.31)*.49+noise(p*4.)*.24+noise(p*13.)*.17+noise(p*39.)*.1;
 float trough=exp(-abs(p.x-3.26)*3.)+exp(-abs(p.x+2.766)*3.);
 float wet=smoothstep(.479,.675,n+.137*trough);
 bool walk=wp.y>.04;
 // Analytic local occlusion: curb and planter recesses, no light atlas.
 float q=mod(p.y+10.,14.)-7.;
 vec2 gap=max(abs(vec2(p.x+4.23,q))-vec2(.64,1.16),0.);
 ao=mix(.31,1.,smoothstep(.0,.68,length(gap)));
 ao*=mix(.52,1.,smoothstep(.0,.27,abs(p.x+6.782)));
 ao*=mix(.59,1.,smoothstep(.0,.49,abs(p.x-6.)));
 // Geometric contact terms under the slatted benches, signs and wheels.
 if(walk){
  float pole=mod(p.y+5.,14.)-7.;
  if(p.x< -2.9){
   float seat=mod(p.y+2.,14.)-7.;
   vec2 bench=max(abs(vec2(p.x+5.277,seat))-vec2(.22,1.08),0.);
   ao*=mix(.62,1.,smoothstep(.02,.387,length(bench)));
   vec2 feet=vec2(min(abs(p.x+5.50),abs(p.x+5.07)),abs(seat)-.863);
   ao*=mix(.179,1.,smoothstep(.011,.194,length(feet)));
   ao*=mix(.29,1.,smoothstep(.051,.363,length(vec2(p.x+3.48,pole))));
   ao*=mix(.52,1.,smoothstep(.008,.161,length(vec2(p.x+6.8,mod(p.y+1.5,3.)-1.5))));
  }else{
   float wheelZ=min(abs(p.y-.5),abs(p.y+18.8));
   vec2 wheel=vec2(p.x-4.66,wheelZ-.58);
   ao*=mix(.113,1.,smoothstep(.0,.25,length(wheel*vec2(1.18,.763))));
   ao*=mix(.68,1.,smoothstep(.0,.435,length(vec2(wheel.x,max(0.,wheelZ-.699)))));
   vec2 vending=max(abs(vec2(p.x-5.19,abs(p.y+10.)-5.62))-vec2(.367,.448),0.);
   ao*=mix(.186,1.,smoothstep(.015,.392,length(vending)));
   float eastPole=abs(p.y+26.)<4.?p.y+28.36:pole;
   ao*=mix(.25,1.,smoothstep(.066,.411,length(vec2(p.x-3.79,eastPole))));
   vec2 board=max(abs(vec2(p.x-4.811,min(abs(p.y+1.41),abs(p.y+17.473))))-vec2(.159,.281),.0);
   ao*=mix(.486,1.,smoothstep(.0,.29,length(board)));
   float distanceToPot=min(min(abs(p.y+17.28),abs(p.y+21.8)),min(abs(p.y-3.38),abs(p.y+2.16)));
   ao*=mix(.19,1.,smoothstep(.124,.341,length(vec2(p.x-4.91,distanceToPot))));
  }
 }
 float f=max(length(fwidth(p)),.001);
 vec2 slope=slope2(p*19.)*.208*(1.-smoothstep(.023,.12,f))+slope2(p*74.)*.27*(1.-smoothstep(.007,.038,f));
 if(walk)slope=slope*.39+slope2(p*5.)*.014;
 float density=noise(p*17.8);
 float grain=(noise(p*112.)-.5)*(1.-smoothstep(.006,.031,f));
 albedo=.102+.047*n+.072*grain;
 if(walk){
  vec2 grid=vec2(p.x/.5,p.y/.72);grid.y+=mod(floor(grid.x),2.)*.5;
  vec2 edge=.5-abs(fract(grid)-.5);float seam=min(edge.x,edge.y);
  albedo=(.185+.05*n+.064*grain+.046*hash(floor(grid)))*mix(.35,1.,smoothstep(-f*.51+.003,f*.42+.016,seam));
  slope+=sign(.5-fract(grid))*(1.-smoothstep(vec2(.002),vec2(.026),edge))*.186;
  wet*=.72;uv.y+=.117/dist;
 }
 rough=clamp((walk?.58:.49)+density*.25-.37*wet,.17,.85);
 vec2 drop=vec2(0.);
 if(wet>.263)drop=rings(p*.781,clockTime)*wet*smoothstep(.36,3.11,abs(p.x));
 slope+=.539*drop;
 normalW=normalize(vec3(slope.x*(.43-.36*wet),1.,slope.y*(.43-.36*wet)));
 albedo*=1.-wet*.35;
 vec3 col=vec3(.187,.176,.304)*ao*albedo;
 float z=2.+floor((p.y-2.)/14.)*14.;
 for(int i=0;i<2;i++){
  float centre=z+14.*float(i);
  vec3 lp=vec3(-2.64,4.805,centre);
  float sh=1.;
  if(distance(wp,lp)<10.75){
   if(abs(centre-poleZ)<.5)sh=shadowTerm(depthA,projA);
   if(abs(centre-poleZ-14.)<.5)sh=shadowTerm(depthB,projB);
   sh=mix(sh,1.,smoothstep(10.6,14.,abs(centre-cameraPosition.z)));
   col+=lamp(lp,vec3(37.,27.,18.5),10.75,sh);
  }
 }
 if(abs(p.y)>31.){
  float viaduct=p.y<0.?-42.:40.;
  float X=clamp(-5.5+2.42*floor((wp.x+5.5)/2.42+.5),-5.5,4.18);
  col+=lamp(vec3(X,3.058,viaduct-sign(viaduct)*1.77),vec3(13.,10.,8.),8.4,1.);
  col+=lamp(vec3(X,3.058,viaduct+sign(viaduct)*1.77),vec3(7.,6.,4.57),8.4,1.);
 }
 float signalZ=p.y< -6.?-27.837:13.;
 float phase=mod(clockTime+(signalZ>0.?13.:0.),33.);
 vec3 signalColor=phase<14.?vec3(.08,1.,.67):phase<17.?vec3(1.,.5,.03):vec3(1.,.07,.03);
 col+=lamp(vec3(.44+(phase<14.?0.:phase<17.?.48:.96),4.33,signalZ),signalColor*3.8,8.,1.);
 if(p.x<.2){
  float zz=floor((p.y+1.3)/7.+.5)*7.-1.3;
  col+=lamp(vec3(-6.52,.67,zz),vec3(.68,.46,.288),3.54,1.);
 }
 if(p.x> -2.5){
  if(abs(p.y-9.732)<6.1){
   vec2 bench=max(abs(vec2(p.x-5.156,p.y-9.732))-vec2(.211,1.05),0.);
   ao*=mix(.56,1.,smoothstep(.02,.47,length(bench)));
   ao*=mix(.26,1.,smoothstep(.178,.447,length(p-vec2(4.353,7.31))));
   ao*=mix(.19,1.,smoothstep(.22,.664,length(p-vec2(4.927,5.306))));
   col+=lamp(vec3(4.608,2.461,9.732),vec3(4.33,3.11,1.931),5.12,.18+.82*shadowTerm(depthS,projS));
   col+=lamp(vec3(5.777,1.914,5.855),vec3(1.67,.88,.43),3.64,1.);
  }
  if(abs(p.y+25.864)<5.){
   vec2 stool=vec2(p.x-4.782,abs(p.y+25.864)-.823);
   ao*=mix(.396,1.,smoothstep(.04,.423,length(stool)));
   col+=lamp(vec3(6.276,2.283,-25.864),vec3(5.07,3.193,1.46),5.2,.316+.684*shadowTerm(depthC,projC));
   col+=lamp(vec3(5.029,3.826,-26.898),vec3(1.82,.971,.404),6.44,1.);
  }
  if(abs(p.y+10.)<13.){
   float obsc=shadowTerm(depthK,projK);
   float centre=clamp(p.y,-15.2,-4.8);
   for(int i=-1;i<=1;i++){
    float j=clamp(centre+float(i)*2.,-15.,-5.);
    col+=lamp(vec3(5.76,1.96,j),vec3(2.07,1.79,1.39),7.6,obsc*shopLevel);
    col+=lamp(vec3(5.09,3.57,j),vec3(1.01,1.68,2.18),7.87,obsc);
   }
   col+=lamp(vec3(5.96,1.41,-10.),vec3(2.4,1.92,1.44),4.,gate*obsc);
   col+=lamp(vec3(4.71,1.45,p.y< -10.?-15.62:-4.38),vec3(.86,1.37,1.83),4.,1.);
  }
  float shopZ=p.y< -10.?-20.:1.;
  col+=lamp(vec3(5.76,1.75,shopZ+clamp(p.y-shopZ,-2.,2.)),vec3(4.26,2.37,.85),6.32,1.);
  col+=lamp(vec3(5.42,2.18,shopZ+(p.y<shopZ?-2.94:2.85)),vec3(2.37,.68,.21),5.21,1.);
 }
 vec3 sview=mat3(viewMatrix)*vec3(slope.x,0.,slope.y);
 vec2 smear=vec2(sview.x*.72,sview.z+grain*.59);
 uv+=smear*mix(.083,.008,wet)*clamp(9./dist,.16,1.);
 vec3 light=mix(vec3(.166,.061,.138),vec3(.053,.086,.207),max(.0,reflect(-eye,normalW).y));
 if(!insideCapture){
  light=texture2D(tex,uv).rgb*.35;
  for(int i=-2;i<=2;i++)light+=texture2D(tex,uv+vec2(float(i)*.004,float(i)*.018)*rough).rgb*.13;
 }
 float fres=pow(1.-clamp(dot(normalW,eye),0.,1.),3.);
 col+=light*(.118+.523*fres)*(.195+wet*1.08+grain*.16)*(walk?.54:1.)*(.35+.65*ao);
 col=mix(col,vec3(.438,.193,.30),1.-exp(-.00018*dist*dist));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`})
for(let [x,w,y] of [[.25,6.5,-.002],[-5,4,.084],[4.76,2.52,.084]]){
 let mesh=new T.Mesh(new T.PlaneGeometry(w,154),groundMat);mesh.position.set(x,y,0);mesh.rotation.x=-pi/2;pavement.add(mesh)
}

const linoleum=new T.ShaderMaterial({uniforms:{insideCapture,floorMirror:{value:target.texture}},vertexShader:floorVS,fragmentShader:`
${waves}
uniform bool insideCapture;uniform sampler2D floorMirror;
varying vec3 wp;varying vec4 sc;
void main(){
 vec2 p=wp.xz;
 vec2 tiles=(p-vec2(6.01,-10.42))/.84;
 vec2 seam=.5-abs(fract(tiles)-.5);
 vec2 fw=fwidth(tiles);
 vec2 edges=smoothstep(-fw*.44,vec2(.004)+fw*.6,seam);
 vec2 bend=(1.-smoothstep(vec2(0.),vec2(.02),seam))*sign(.5-fract(tiles));
 float edge=min(edges.x,edges.y);
 vec3 view=normalize(cameraPosition-wp);
 float distanceToEye=distance(cameraPosition,wp);
 vec2 normalSlope=slope2(p*47.)*.016+slope2(p*3.4)*.014;
 vec3 n=normalize(vec3(normalSlope.x+.029*bend.x,1.,normalSlope.y+.029*bend.y));
 vec2 uv=sc.xy/sc.w*.5+.5;uv.y=1.-uv.y+.112/distanceToEye;
 uv+=normalSlope*.17+bend*.004;
 vec3 src=vec3(.255,.239,.186);
 if(!insideCapture){
  src=texture2D(floorMirror,uv).rgb*.2;
  for(int i=-2;i<=2;i++)src+=texture2D(floorMirror,uv+vec2(.002,.008)*float(i)).rgb*.16;
 }
 vec3 refl=reflect(-view,n);
 float path=abs(p.y+10.);
 float occlusion=smoothstep(.0,.55,min(12.09-p.x,1.343-path));
 vec3 col=vec3(.42,.385,.346)*(.42+.58*occlusion);
 float specular=0.;
 for(int j=0;j<6;j++){
  vec3 L=normalize(vec3(6.48+float(j)*1.034,3.,-10.+clamp(p.y+10.,-4.6,4.6))-wp);
  specular+=pow(max(0.,dot(refl,L)),135.);
 }
 col+=vec3(.19,.173,.14)*specular;
 col=mix(col,src*(.7+.3*occlusion),.118+.374*pow(1.-max(dot(view,n),0.),3.));
 gl_FragColor=vec4(col*(.74+.26*edge),1.);
 #include <colorspace_fragment>
}`})
let shopFloor=new T.Mesh(new T.PlaneGeometry(6.41,12.49),linoleum)
shopFloor.rotation.x=-pi/2;shopFloor.position.set(9.216,.096,-10);pavement.add(shopFloor)

// Curved leaves with a tapered tip and folded midrib.
const bladeGeo=new T.BufferGeometry()
{
 const vertices=[-.052,.00288,0],faces=[0,2,1,0,3,2]
 for(let i=1;i<8;i++){
  const f=i/8,x=(f-.5)*.104,w=.047*Math.pow(Math.sin(f*pi),.83)*(1.18-.36*f),y=.018*(f-.4)**2
  vertices.push(x,y+.134*w,-w,x,y,0,x,y+.134*w,w)
  if(i>1)for(let k=0;k<2;k++){
   const b=(i-2)*3+1+k;faces.push(b,b+1,b+3,b+1,b+4,b+3)
  }
 }
 const end=vertices.length/3
 vertices.push(.052,.00648,0)
 faces.push(end-3,end-2,end,end-2,end-1,end)
 bladeGeo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));bladeGeo.setIndex(faces);bladeGeo.computeVertexNormals()
}
let leaves=new T.InstancedMesh(bladeGeo,new T.MeshLambertMaterial({emissive:0x432611,side:T.DoubleSide}),115)
for(let j=0;j<115;j++)leaves.setColorAt(j,new T.Color([0xefac59,0xabb84a,0xed8843,0xeebe7d][j%4]))
leaves.castShadow=leaves.receiveShadow=true;leaves.frustumCulled=false;S.add(leaves)
let particles=Array.from({length:115},()=>[r()*10-6,r()*8,r()*62-42,r()*4])
// Combine fixed objects without changing their triangles, vertex normals or
// material parameters. Articulated parts keep their own object transforms.
function combineFixedParts(){
 const moving=new Set([train,...doors,...fans,leaves,...signals.map(row=>row[0])])
 S.updateMatrixWorld(true)
 const bins=new Map()
 S.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh||!o.geometry.attributes.normal)return
  let m=o.material
  if(!m||m.transparent||m.vertexColors||(!m.isMeshStandardMaterial&&!m.isMeshBasicMaterial))return
  if(m.onBeforeCompile!==T.Material.prototype.onBeforeCompile)return
  for(let p=o;p!==null;p=p.parent)if(moving.has(p))return
  if(banners.some(([strip])=>strip[0]===o.geometry||o.parent?.geometry===strip[0]))return
  let world=o.matrixWorld.elements
  let region=Math.floor(world[12]/19)+'/'+Math.floor((world[14]+4)/20)
  // Keep lettering and metalwork from each small structure together when
  // merging draws. Their locations remain separately selectable in Blender.
  if(world[12]>3.78&&world[12]<10&&world[13]<4.36){
   if(world[14]>6.82&&world[14]<11.84)region='bus'
   if(world[14]>4.76&&world[14]<6.02)region='post'
   if(world[14]<-23.743&&world[14]>-27.986)region='cafe'
  }
  let key=[region,m.type,m.side,m.roughness,m.metalness,m.emissive?.getHex(),o.castShadow,o.receiveShadow].join('/')
  if(!bins.has(key))bins.set(key,[])
  bins.get(key).push(o)
 })
 const p=V(),normalMatrix=new T.Matrix3()
 for(let objects of bins.values()){
  if(objects.length<2)continue
  const vertices=[],normals=[],colors=[],index=[]
  let proto=objects[0]
  for(let o of objects){
   let start=vertices.length/3,geo=o.geometry,pos=geo.attributes.position,norm=geo.attributes.normal,c=o.material.color
   normalMatrix.getNormalMatrix(o.matrixWorld)
   for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);vertices.push(p.x,p.y,p.z)
    p.fromBufferAttribute(norm,i).applyNormalMatrix(normalMatrix);normals.push(p.x,p.y,p.z)
    colors.push(c.r,c.g,c.b)
   }
   if(geo.index)for(let i=0;i<geo.index.count;i++)index.push(start+geo.index.getX(i))
   else for(let i=0;i<pos.count;i++)index.push(start+i)
   o.removeFromParent()
  }
  let g=new T.BufferGeometry();g.setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeBoundingBox();g.computeBoundingSphere()
  let m=proto.material.clone();m.color.set(0xffffff);m.vertexColors=true
  let mesh=add(g,m);mesh.castShadow=proto.castShadow;mesh.receiveShadow=proto.receiveShadow
  solidBatches.push([mesh,g.boundingBox,false])
 }
}
combineFixedParts()
// All lamp halos are analytical, depth-tested light lobes in a single draw.
{
 const glows=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 glows.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 quad;varying float strength;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   vec4 mvPosition=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
   vec2 scale=vec2(instanceMatrix[0].x,instanceMatrix[1].y);
   mvPosition.xy+=position.xy*scale;
   strength=instanceMatrix[2].z;quad=position.xy;
   gl_Position=projectionMatrix*mvPosition;
  `)
  shader.fragmentShader='varying vec2 quad;varying float strength;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   float sq=dot(quad,quad);
   diffuseColor.a*=strength*(.68*exp(-sq*392.)+.226*exp(-sq*57.)+.094*exp(-sq*16.));
  `)
 }
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),glows,halos.length)
 dummy.rotation.set(0,0,0)
 halos.forEach(([x,y,z,w,h,col,intensity],i)=>{
  dummy.position.set(x,y,z);dummy.scale.set(w,h,intensity);dummy.updateMatrix()
  mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new T.Color(col))
 })
 mesh.frustumCulled=false;S.add(mesh)
}
groups.length=0;labelBatch.clear();crowns.length=0;petals.length=0;centres.length=0

const film=new T.WebGLRenderTarget(1,1,{samples:R.capabilities.maxSamples,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
film.texture.colorSpace=T.SRGBColorSpace
film.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
const lensScale={value:new T.Vector2()}
const screen=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms:{frame:{value:film.texture},depthFrame:{value:film.depthTexture},lensScale,nearFar:{value:new T.Vector2(C.near,C.far)}},depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 point;void main(){point=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 // Reconstruct the first visible surface from this frame's resolved depth.
 uniform sampler2D depthFrame;
 uniform vec2 lensScale,nearFar;
 varying vec2 point;
 uniform sampler2D frame;
 vec3 posAt(vec2 uv){
  float depth=texture2D(depthFrame,uv).x;
  float z=nearFar.x*nearFar.y/(nearFar.y-depth*(nearFar.y-nearFar.x));
  return vec3((uv*2.-1.)*lensScale,-1.)*z;
 }
 float visibility(vec2 uv,vec2 px){
  vec3 p=posAt(uv);
  if(-p.z>54.)return 1.;
  vec3 l=p-posAt(uv-vec2(px.x,0.));
  vec3 r=posAt(uv+vec2(px.x,0.))-p;
  vec3 b=p-posAt(uv-vec2(0.,px.y));
  vec3 t=posAt(uv+vec2(0.,px.y))-p;
  vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
  float pv=max(.0001,-2.*p.z*px.y*lensScale.y);
  float rad=mix(.19,.48,smoothstep(1.,11.,-p.z));
  float reach=min(111.,rad*.74/pv);
  float ao=0.,sum=0.;
  vec2 ray=vec2(.92388,.38268);
  for(int i=0;i<20;i++){
   float u=(float(i)+.48)/20.;
   vec2 nearUV=uv+px*round(ray*(1.+u*u*reach));
   vec3 v=posAt(clamp(nearUV,px,1.-px))-p;
   float dist2=max(dot(v,v),.00000001);
   float cosTheta=max(0.,(dot(n,v)-pv*.31-.00155)*inversesqrt(dist2)-.057);
   float fade=max(0.,1.-dist2/(rad*rad));
   ao+=cosTheta*fade;
   sum+=1.;
   ray=mat2(-.737369,.67549,-.67549,-.737369)*ray;
  }
  return 1.-clamp(2.71*ao/sum,0.,.66)*(1.-smoothstep(25.,54.,-p.z));
 }
 void main(){
 vec2 size=vec2(textureSize(frame,0));
 vec3 c=texture2D(frame,point).rgb;
 float ao=visibility(point,1./size);
 c*=mix(vec3(1.),vec3(.84,.88,1.)*ao,(1.-ao)*.28+.695-smoothstep(.54,.96,dot(c,vec3(.22,.68,.1)))*.33);
 float mip=clamp(log2(size.y/785.),-.65,2.1);
 vec3 mist=max(textureLod(frame,point,mip+2.74).rgb-.475,0.)*.168;
 mist+=max(textureLod(frame,point,mip+4.61).rgb-.256,0.)*.21;
 mist+=max(textureLod(frame,point,mip+6.25).rgb-.162,0.)*.166;
 float gray=dot(c,vec3(.24,.65,.11));
 c=mix(vec3(gray),c,1.06);
 vec2 v=point-.5;
 c=c*(1.068-.443*dot(v,v))+mist*vec3(1.,.942,.916);
 c=clamp(c,vec3(.0018),vec3(1.));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }
`
})))

// Five lights own shadow cameras. Update once for each new simulation
// frame, reusing the same light-space depths for all three mirrors.
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap
R.shadowMap.autoUpdate=false
function spotlight(x,y,z,tx,ty,tz,color,power,radius,angle,size){
 let lamp=new T.SpotLight(color,power,radius,angle,.62,2)
 lamp.position.set(x,y,z);lamp.target.position.set(tx,ty,tz)
 lamp.castShadow=true;lamp.shadow.mapSize.set(size,size)
 lamp.shadow.camera.near=.18;lamp.shadow.camera.far=radius
 lamp.shadow.normalBias=.026;lamp.shadow.bias=-.00034
 S.add(lamp,lamp.target);return lamp
}
const liveLights=[0,14].map(z=>spotlight(-2.64,4.805,z,-2.64,.01,z,0xffd6a6,54,11,1.15,2048))
const awning=spotlight(5.16,3.027,-10,3.22,.04,-10,0xffefd2,18,9.9,1.242,2048)
const stationLight=spotlight(4.608,2.461,9.732,4.852,.348,9.732,0xffe2ba,5.15,5.7,1.235,2048)
const counterLight=spotlight(6.276,2.283,-25.864,5.761,1.071,-25.864,0xffc875,4.68,5.6,1.216,2048)
stationLight.shadow.normalBias=.0065
counterLight.shadow.normalBias=.0026
counterLight.shadow.bias=-.00014
const shadowPairs=[['A',liveLights[0]],['B',liveLights[1]],['K',awning],['S',stationLight],['C',counterLight]]
for(let z of [-13.9,-10,-6.1]){
 let l=new T.PointLight(0xfff8ef,7.35,5,1.845);l.position.set(8.29,2.81,z);S.add(l)
}
const trainLamp=new T.PointLight(0xffdda6,34,8.1,1.88);trainLamp.position.set(-6.41,4.34,1.5);train.add(trainLamp)
let doorOpen=0,stepPhase=0,lastMotion=-1,trainBias=0
function updateStreet(t){
 let dt=lastMotion<0?0:Math.min(.09,Math.max(0,t-lastMotion));lastMotion=t
 breeze.value=t
 for(let [bulb,light,i,z] of signals){
  let phase=(t+(z>0?13:0))%33
  let active=(phase<14?0:phase<17?1:2)===i
  bulb.material.color.set(active?[0x4dffd4,0xffc143,0xff4f32][i]:0x292331)
  light.visible=active;light.material.color.copy(bulb.material.color);light.material.opacity=.69
 }
 const near=Math.abs(C.position.z+10)<1.83&&Math.abs(C.position.x-5.925)<2.22
 doorOpen=T.MathUtils.clamp(doorOpen+(near?1.83:-1.24)*dt,0,1)
 let slide=doorOpen*doorOpen*(3.-2.*doorOpen)
 doors.forEach((g,i)=>g.position.z=-10+(i?1:-1)*(.713+1.395*slide))
 lampUniforms.gate.value=slide
 for(let j=0;j<banners.length;j++){
  for(let [g,base] of banners[j]){let pos=g.attributes.position
  for(let i=0;i<pos.count;i++){
   let x=base[i*3],y=base[i*3+1],u=.5-x/.514,f=(.84-y)/1.68
   let ripple=Math.sin(u*6.3+f*4.76-3.34*t+j)+.42*Math.sin(12.*u-6.7*t+f*9.)
   pos.setXYZ(i,x+.038*u*f*ripple,y+.012*u*f*ripple,base[i*3+2]+u*f*(.126*ripple+.114*Math.cos(t*1.69+j)))
  }
  pos.needsUpdate=true;g.computeVertexNormals()}
 }
 fans.forEach((o,i)=>o.rotation.x=4.8*t+1.4*i)
 let z=2+14*Math.floor((C.position.z-2)/14)
 liveLights.forEach((l,i)=>{
  l.position.z=l.target.position.z=z+i*14
  l.intensity=54*(1-T.MathUtils.smoothstep(Math.abs(l.position.z-C.position.z),10.6,14))
 })
 lampUniforms.poleZ.value=z
 R.shadowMap.needsUpdate=true
}
function bindShadows(){
 for(let [key,l] of shadowPairs){
  if(!l.shadow.map){lampUniforms['depth'+key].value=null;continue}
  lampUniforms['depth'+key].value=l.shadow.map.texture
  lampUniforms['proj'+key].value.copy(l.shadow.matrix)
 }
 water.material.uniforms.trainX.value=train.position.x
}
const paneTarget=new T.WebGLRenderTarget(1,1),paneCamera=C.clone(),panes=new T.Group()
paneTarget.texture.colorSpace=T.SRGBColorSpace;S.add(panes)
const paneMat=new T.ShaderMaterial({
 transparent:true,side:T.DoubleSide,depthWrite:false,
 uniforms:{insideCapture,reflection:{value:paneTarget.texture}},
 vertexShader:floorVS,fragmentShader:`
 ${waves}
uniform sampler2D reflection; uniform bool insideCapture;varying vec3 wp;varying vec4 sc;
 void main(){
 vec3 e=normalize(cameraPosition-wp);
 vec2 coord=sc.xy/sc.w*.5+.5;coord.x=1.-coord.x;
 vec2 st=wp.zy*vec2(.71,.26);
 vec2 slope=slope2(st*3.1)*.054+slope2(st*24.)*.009;
 vec3 n=normalize(vec3(1.,slope.y*.092,slope.x*.092));
 float f=.057+.72*pow(1.-abs(dot(e,n)),4.);
 vec3 c=insideCapture?mix(vec3(.197,.106,.173),vec3(.035,.067,.16),abs(e.y)):texture2D(reflection,coord+slope*.046).rgb;
 float sheen=smoothstep(.06,.64,max(c.r,max(c.g,c.b)));
 c=c*vec3(1.06,1.13,1.16);
 vec3 tint=vec3(.036,.084,.118);
 float l=dot(c,vec3(.26,.63,.11));
 gl_FragColor=vec4(c*1.4+tint*.15,min(.81,.153+f+.21*sheen+l*.09));
 #include <colorspace_fragment>
 }`
})
function panel(parent,x,y,z,w,h){
 let m=new T.Mesh(new T.PlaneGeometry(w,h),paneMat);m.rotation.y=-pi/2;m.position.set(x,y,z);m.renderOrder=3;parent.add(m)
}
for(let k of [-1,1])panel(panes,5.983,1.545,-10+3.66*k,4.402,2.804)
let doorGlass=new T.Group();panes.add(doorGlass)
for(let k of [-1,1])panel(doorGlass,5.912,1.446,0,1.337,2.449)
function reflectShops(){
 let side=C.position.x<5.974?-1:1
 beginFootprint('glass')
 panes.visible=seesPlane('glass',5.968,.11,-16.04,5.968,3.23,-3.96)
 if(!panes.visible)return
 if(Math.abs(C.position.x-5.974)<.033){panes.visible=false;return}
 // Mirror the eye across x=5.974. Clip exactly at the glass using an oblique near plane.
 const cam=paneCamera
 cam.copy(C);cam.position.x=11.948-C.position.x;cam.rotation.y=-C.rotation.y;cam.updateMatrixWorld(true)
 let plane=new T.Plane(V(side,0,0),-5.974*side).applyMatrix4(cam.matrixWorldInverse)
 let p=new T.Vector4(...plane.normal.toArray(),plane.constant)
 let q=new T.Vector4(Math.sign(p.x),Math.sign(p.y),1,1).applyMatrix4(cam.projectionMatrixInverse)
 if(p.dot(q)<=.0002){panes.visible=false;return}
 p.multiplyScalar(2/p.dot(q))
 let e=cam.projectionMatrix.elements;e[2]=p.x;e[6]=p.y;e[10]=p.z+1;e[14]=p.w
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
 panes.visible=false
 bindShadows()
 scenePass(cam,paneTarget,'glass');R.setRenderTarget(null);panes.visible=true
}

const surfaceFrustum=new T.Frustum(),clipNow=new T.Matrix4()
// Clip a finite reflector against all six view planes. An intersecting
// bounding sphere alone would schedule three full renders while looking up.
// Find the exact projected rectangle for each reflection. The padding
// covers the maximum wave normal, roughness spread and film displacement.
const footprints=new Map()
function beginFootprint(label){
 footprints.set(label,[1,1,0,0])
}
function projectEdge(label,p){
 const region=footprints.get(label),x=p.x*.5+.5,y=p.y*.5+.5
 region[0]=Math.min(region[0],x);region[1]=Math.min(region[1],y)
 region[2]=Math.max(region[2],x);region[3]=Math.max(region[3],y)
}
const crop=new T.Matrix4()
function aperture(camera,buffer,pass){
 passClip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 if(pass!=='main'){
  let [u,v,U,V]=footprints.get(pass),w=buffer.width,h=buffer.height
  if(pass==='glass'){[u,U]=[1-U,1-u]} else{[v,V]=[1-V,1-v]}
  const marginX=pass==='glass'?.024:pass==='road'?.092:.054
  const marginY=pass==='glass'?.024:pass==='road'?.211:.088
  const l=Math.max(0,Math.floor((u-marginX)*w)),r=Math.min(w,Math.ceil((U+marginX)*w))
  const b=Math.max(0,Math.floor((v-marginY)*h)),t=Math.min(h,Math.ceil((V+marginY)*h))
  buffer.scissor.set(l,b,r-l,t-b);buffer.scissorTest=true
  crop.set(w/(r-l),0,0,(w-r-l)/(r-l),0,h/(t-b),0,(h-t-b)/(t-b),0,0,1,0,0,0,0,1)
  passClip.premultiply(crop)
 }
 passFrustum.setFromProjectionMatrix(passClip)
}

function seesPlane(label,x0,y0,z0,x1,y1,z1){
 let v=x0===x1?[V(x0,y0,z0),V(x0,y0,z1),V(x0,y1,z1),V(x0,y1,z0)]
                  :[V(x0,y0,z0),V(x0,y0,z1),V(x1,y0,z1),V(x1,y0,z0)]
 for(const p of surfaceFrustum.planes){
  let out=[],a=v[v.length-1],da=p.distanceToPoint(a)+.045
  for(const b of v){
   let db=p.distanceToPoint(b)+.045
   if((da>=0)!==(db>=0))out.push(a.clone().lerp(b,da/(da-db)))
   if(db>=0)out.push(b)
   da=db;a=b
  }
  v=out
  if(!v.length)return false
 }
 for(let item of v)projectEdge(label,item.applyMatrix4(clipNow))
 return true
}
const passFrustum=new T.Frustum(),passClip=new T.Matrix4()
function visibleThroughWindow(b,c){
 if(c.x>=5.9||b.min.x<6.13)return true
 const t1=(5.966-c.x)/(b.min.x-c.x),t2=(5.966-c.x)/(b.max.x-c.x)
 const low=(x0,x)=>x0+Math.min((x-x0)*t1,(x-x0)*t2)
 const high=(x0,x)=>x0+Math.max((x-x0)*t1,(x-x0)*t2)
 return low(c.y,b.min.y)<3.171 && high(c.y,b.max.y)>.092 &&
        low(c.z,b.min.z)<-3.814 && high(c.z,b.max.z)>-16.197
}
// Only groups guaranteed to be outside this pass or behind an opaque wall
// are excluded. Both sides of the river and the store use the same geometry.
function scenePass(camera,buffer,pass){
 camera.updateMatrixWorld()
 insideCapture.value=pass!=='main'
 aperture(camera,buffer,pass)
 const forShadows=R.shadowMap.needsUpdate
 const leftOfShop=C.position.x<5.974
 for(const [mesh,b,goods] of solidBatches){
  if(forShadows&&mesh.castShadow){mesh.visible=true;continue}
  let visible=passFrustum.intersectsBox(b)
  if(visible&&pass==='river'&&b.min.x>-6.88)visible=false
  if(visible&&pass==='glass'&&(leftOfShop?b.min.x>5.994:b.max.x<5.941))visible=false
  if(visible&&goods&&pass!=='glass'&&!visibleThroughWindow(b,camera.position))visible=false
  mesh.visible=visible
 }
 R.setRenderTarget(buffer);R.render(S,camera)
}
// Conservative world bounds also remove batches outside every shadow cone.
const occluders=solidBatches.filter(([mesh])=>mesh.castShadow)
const shadowLamps=shadowPairs.map(pair=>pair[1])
function pruneOccluders(){
 for(let lamp of shadowLamps)lamp.shadow.updateMatrices(lamp)
 for(let [mesh,bounds] of occluders)mesh.castShadow=shadowLamps.some(lamp=>lamp.shadow.getFrustum().intersectsBox(bounds))
}
S.matrixWorldAutoUpdate=false
groundMat.onBeforeRender=bindShadows
function draw(t){
 // Keep all planar captures at native drawing-buffer resolution.
 const width=R.domElement.width,height=R.domElement.height
 for(let rt of [target,riverTarget,paneTarget,film])rt.setSize(width,height)
 updateStreet(t)
 C.updateMatrixWorld()
 lensScale.value.set(1/C.projectionMatrix.elements[0],1/C.projectionMatrix.elements[5])
 surfaceFrustum.setFromProjectionMatrix(clipNow.multiplyMatrices(C.projectionMatrix,C.matrixWorldInverse))
 particles.forEach(([x,y,z,a],i)=>{dummy.position.set(x+Math.sin(t+a)*.6,(y+8-(t*.55)%8)%8,z+Math.cos(t+a));dummy.rotation.set(t*3+a,a+t,t+a);dummy.scale.set(1,1,.53);dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix)});leaves.instanceMatrix.needsUpdate=true
 train.position.set(59-4.45*(((t+trainBias)%33+33)%33),trackRise,-42)
 skyClock.value=t;sky.position.copy(C.position);water.material.uniforms.time.value=t
 doorGlass.children.forEach((m,i)=>m.position.z=doors[i].position.z)
 S.updateMatrixWorld(true)
 pruneOccluders()
 reflectShops()
 mirror.copy(C);mirror.position.y=-C.position.y;mirror.rotation.x=-C.rotation.x
 pavement.visible=water.visible=false
 beginFootprint('road')
 const roadVisible=seesPlane('road',-3,-.002,-77,3.5,-.002,77)
 const westPathVisible=seesPlane('road',-7,.084,-77,-3,.084,77)
 const eastPathVisible=seesPlane('road',3.5,.084,-77,6.06,.084,77)
 const shopVisible=seesPlane('road',6.01,.096,-16.245,12.422,.096,-3.755)
 if(roadVisible||westPathVisible||eastPathVisible||shopVisible){
  scenePass(mirror,target,'road')
 }
 beginFootprint('river')
 if(seesPlane('river',-30,-.96,-78,-7,-.96,78)){
  mirror.position.y=-1.92-C.position.y;scenePass(mirror,riverTarget,'river')
 }
 pavement.visible=water.visible=true;bindShadows()
 scenePass(C,film,'main');R.setRenderTarget(null);R.render(screen,lens)
}
// A closed walk, timed to four cycles of the train. Coordinates are metres.
// The yaw is unwrapped across the seam, so no fade or teleport is needed.
const keys=[
 [0,0,4,-.165,.29],[4,-.7,-.6,-.345,.2],[7,-1.25,-3.4,-.912,.209],
 [11,-.8,-6,-.58,.91],[14,-.6,-8,.1,1.02],[18,-1.2,-11.55,1.43,.285],
 [21,-4.67,-14.49,.84,.105],[25,-5.94,-16,.27,.178],[29,-4.6,-14.96,-.58,.65],
 [33,-1.24,-12.3,-1.43,.27],[36,.184,-14.44,-1.199,.172],[40,1.73,-18.47,-1.323,.077],
 [44,2.45,-22.22,-.971,.07],[47,2.96,-24.389,-1.003,.17],[50,3.821,-24.859,-1.132,.008],
 [53,3.846,-25.44,-1.375,-.078],[56,3.11,-24.682,-2.372,.133],[59,1.703,-22.591,-2.93,.24],
 [63,.29,-18.831,-3.52,.26],[66,.074,-15.275,-3.249,.309],[70,1.015,-11.489,-2.135,.116],
 [73,3.396,-10.028,-1.579,.064],[76,5.654,-10,-1.574,.002],[79,8.491,-10,-1.261,-.008],
 [82,8.718,-9.935,-.165,-.174],[85,7.553,-9.855,.097,-.207],[89,7.753,-10.035,1.55,.01],
 [92,5.33,-10.02,1.522,.016],[96,1.611,-9.34,1.93,.16],[99,-.542,-8.23,2.754,.41],
 [103,-.81,-4,3.461,.237],[107,1.327,-.35,4.45,.131],[111,2.932,2.358,5.075,.104],
 [114,3.43,4.108,5.168,.18],[117,3.112,5.782,4.785,-.074],[120,2.301,8.268,4.276,.012],
 [123,2.119,10.637,5.117,.115],[126,.738,9.415,6.25,.543],[129,.36,7.32,6.438,.415],
 [132,0,4,2*pi-.165,.29]
]
const circuit=keys[keys.length-1][0]
function continuation(key,step){
 const p=key.slice();p[0]+=step*circuit;p[3]+=step*2*pi;return p
}
const prior=continuation(keys[keys.length-2],-1),after=continuation(keys[1],1)
C.rotation.order='YXZ'
function tour(t){
 t%=circuit
 const j=keys.findIndex(k=>k[0]>t),a=keys[j-2]||prior,b=keys[j-1],c=keys[j],d=keys[j+1]||after
 const span=c[0]-b[0],u=(t-b[0])/span,v=1-u
 // Limit the Hermite tangents at bends. The camera stays on the walking
 // surface even at the gate and when it rounds the post by the cafe.
 function tangent(k,A,B,D){
  const left=(B[k]-A[k])/(B[0]-A[0]),right=(D[k]-B[k])/(D[0]-B[0])
  return left*right<=0?0:2*left*right/(left+right)
 }
 function value(k){
  return b[k]*(1+2*u)*v*v+c[k]*(1+2*v)*u*u+
    span*u*v*(v*tangent(k,a,b,c)-u*tangent(k,b,c,d))
 }
 const x=value(1),up=T.MathUtils.smoothstep(Math.max(-x-3,x-3.5),-.245,.342)
 C.position.set(x,1.62+.084*up,value(2));C.rotation.set(value(4),value(3),0)
}
let play=true,time=0,path=0,last=performance.now(),drag,held={},btn=document.querySelector('#auto'),hint=document.querySelector('aside')
const music=document.querySelector('audio'),snd=document.querySelector('#sound'),walk=document.querySelector('#walk')
music.volume=.6
// Touch browsers can suppress the compatibility click immediately after a drag.
// Use pointer-up for a touch, leaving mouse clicks and keyboard activation intact.
function action(el,fn){
 let touchAt=-1000,active=-1
 el.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'){active=e.pointerId;el.setPointerCapture(active)}
 })
 el.addEventListener('pointercancel',()=>active=-1)
 el.addEventListener('pointerup',e=>{
  if(e.pointerType!=='touch'||active!==e.pointerId)return
  const bounds=el.getBoundingClientRect()
  active=-1;touchAt=performance.now()
  if(e.clientX>=bounds.left&&e.clientX<=bounds.right&&e.clientY>=bounds.top&&e.clientY<=bounds.bottom)fn()
 })
 el.addEventListener('click',e=>{
  if(e.detail===0||performance.now()-touchAt>900)fn()
 })
}
action(snd,async()=>{
 if(!music.paused){music.pause();snd.textContent='♫　配乐'}
 else{music.currentTime=time%33;try{await music.play();snd.textContent='♫　静音'}catch{snd.textContent='重试配乐'}}
})
action(document.querySelector('#photo'),()=>{
 let link=document.createElement('a');link.download='星川-'+Date.now()+'.png'
 link.href=R.domElement.toDataURL('image/png');link.click()
})
let hideAt=6,frozen=false
function showUI(){
 if(frozen)return
 document.body.classList.remove('quiet');hideAt=time+6
 
}
showUI()
addEventListener('pointerdown',showUI)
addEventListener('pointermove',showUI)
let startPose=null,blend=0,warp=false
function mode(v){
 if(v&&!play){
 setLens(1);trainBias=0;time=path;lastMotion=time
 if(!music.paused)music.currentTime=time%33
 startPose={pos:C.position.clone(),q:C.quaternion.clone()}
 tour(path)
 const crossGlass=(startPose.pos.x-5.94)*(C.position.x-5.94)<=0
 warp=startPose.pos.distanceTo(C.position)>3||crossGlass
 if(!warp){
  for(let k=1;k<10;k++){
   const p=startPose.pos.clone().lerp(C.position,k/10)
   if(blocked(p.x,p.z)){warp=true;break}
  }
 }
 blend=1
 }
 if(!v){blend=0;R.domElement.style.opacity=1}
 play=v;showUI();btn.innerText=v?'Ⅱ　暂停漫游':'▷　自动漫游';hint.style.opacity=0
}
action(btn,()=>mode(!play))
const views=[
 [3.65,1.702,-9.86,-1.56,-.044],
 [7.85,1.705,-10.02,1.57,.011],
 [-5.81,1.7,-15.37,.68,.197],
 [2.08,1.62,2.63,-.933,-.09],
 [-.25,1.62,-6.94,-.158,.783],
 [-.85,1.62,.76,-.233,.315],
 [3.344,1.68,-4.198,-1.46,-.308],
 [7.354,1.704,-9.77,-.117,-.225],
 [3.432,1.67,4.333,-1.127,.191],
 [.665,1.622,-26.72,.041,.151],
 [1.313,1.632,7.806,-1.868,-.026],
 [3.42,1.689,-24.683,-1.171,-.063]
]
let viewpoint=-1
function visit(i){
 mode(false);setLens(1);held={};drag=null;contacts.clear()
 viewpoint=(i+views.length)%views.length
 let [x,y,z,yaw,pitch]=views[viewpoint]
 C.position.set(x,y,z);C.rotation.set(pitch,yaw,0)
 doorOpen=(viewpoint===1||viewpoint===7)?1:0
 if(viewpoint===2||viewpoint===9)trainBias=(viewpoint===2?18.18:15.447)-time%33
 R.domElement.animate?.([{opacity:.18},{opacity:1}],{duration:310,easing:'ease-out'})
}
action(document.querySelector('#view'),()=>visit(viewpoint+1))

onkeydown=e=>{
 if(e.repeat)return
 if(e.code=='KeyV'){visit(viewpoint+1)}
 else if(e.code==='KeyB'){visit(10)}
 else if(e.code==='KeyC'){visit(11)}
 else if(/^Digit[0-9]$/.test(e.code)){visit((Number(e.code.slice(-1))+9)%10)}
 else if(e.code=='Space'){e.preventDefault();mode(!play)}
 else if(e.code=='KeyH'){frozen=!frozen;document.body.classList.toggle('quiet',frozen);if(!frozen)showUI()}
 else if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){held[e.code]=1;mode(false)}
}
const contacts=new Map()
let separation=0
function span(){
 let [a,b]=contacts.values()
 return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))
}
onkeyup=e=>held[e.code]=0;onblur=()=>{held={};drag=null;contacts.clear()}
canvas.onpointerdown=e=>{
 if(e.pointerType==='mouse'&&e.button!==0)return
 mode(false);contacts.set(e.pointerId,e);canvas.setPointerCapture(e.pointerId)
 if(contacts.size===1)drag=e
 if(contacts.size===2)separation=span()
}
onpointermove=e=>{
 if(!contacts.has(e.pointerId))return
 contacts.set(e.pointerId,e)
 if(contacts.size>1){
  let distance=span()
  setLens(magnification*distance/separation);separation=distance
 }else if(drag?.pointerId===e.pointerId){
  C.rotation.y+=(drag.clientX-e.clientX)*.004/magnification
  C.rotation.x=T.MathUtils.clamp(C.rotation.x+(drag.clientY-e.clientY)*.004/magnification,-1.4,1.55)
  drag=e
 }
}
onpointerup=onpointercancel=e=>{
 if(!contacts.delete(e.pointerId))return
 drag=contacts.values().next().value||null
 if(contacts.size>1)separation=span()
}
canvas.onwheel=e=>{
 if(e.ctrlKey||e.metaKey)return
 e.preventDefault();mode(false)
 const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)
 setLens(magnification*Math.exp(-delta*.00111))
}
canvas.ondblclick=()=>setLens(1)
walk.onpointerdown=e=>{mode(false);held.KeyW=1;walk.setPointerCapture(e.pointerId)}
walk.onlostpointercapture=walk.onpointercancel=walk.onpointerup=()=>held.KeyW=0
function blocked(x,z){
 if((Math.abs(z+42)<2.31||Math.abs(z-40)<2.31)&&(x< -5.908||x>4.92))return true
 if(x>5.56){
   let dz=Math.abs(z+10)
   if(x<6.42&&dz>.94)return true
   if(x>=6.42&&dz>1.01)return true
   if(x<6.31&&dz>doorOpen*doorOpen*(3-2*doorOpen)*1.36-.19)return true
 }
 if(x>3.4){
  if(x>4.13&&!(z< -4.86&&z> -15.14))return true
  if(x>4.23&&Math.abs(z+10)>3.77)return true
  for(let b of [-4.8,-15.1])if(Math.abs(x-4.14)<.24&&Math.abs(z-b)<.68)return true
  for(let b of [-5.68,-14.25])if(Math.abs(x-4.69)<.38&&Math.abs(z-b+.22)<.52)return true
  if(Math.hypot(x-4.55,z+3)<.345||Math.hypot(x-3.685,z+21)<.32||Math.hypot(x-3.685,z+.4)<.32)return true
 }
 if(Math.hypot(x-3.42,z+27.837)<.31||Math.hypot(x-3.42,z-13)<.31)return true
 for(let k=-68;k<70;k+=14){
 if(Math.hypot(x-3.79,z-polePosition(k))<.34||Math.hypot(x+3.48,z-k)<.32||Math.abs(x+4.23)<.89&&Math.abs(z-k+5)<1.37||Math.abs(x+5.29)<.49&&Math.abs(z-k-3)<1.35)return true
 }return false}
function tick(now){
 if(contextLost){last=now;requestAnimationFrame(tick);return}
 let dt=T.MathUtils.clamp((now-last)/1000,0,.1);last=now;time+=dt
 if(!music.paused){
  const offset=(music.currentTime-time%33+49.5)%33-16.5
  if(Math.abs(offset)>.5)time=Math.max(0,time+offset)
 }
 if(play){path+=dt;tour(path);
 if(blend>0){
 blend=Math.max(0,blend-dt*1.45)
 let f=blend*blend*(3-2*blend)
 if(warp&&blend>.5){
 C.position.copy(startPose.pos);C.quaternion.copy(startPose.q)
 }else if(warp&&Math.abs(C.position.x-5.925)<1.45&&Math.abs(C.position.z+10)<1.1){
 doorOpen=1
 }else if(!warp){
 C.position.lerp(startPose.pos,f);C.quaternion.slerp(startPose.q,f)
 }
 }
 R.domElement.style.opacity=warp?Math.abs(blend-.5)*2:1}
 else{
 let old=C.position.clone(),a=C.rotation.y,d=dt*3.1,u=(held.KeyW||held.ArrowUp||0)-(held.KeyS||held.ArrowDown||0),v=(held.KeyD||held.ArrowRight||0)-(held.KeyA||held.ArrowLeft||0)
 let speed=d/Math.max(1,Math.hypot(u,v))
 let nextX=T.MathUtils.clamp(C.position.x+speed*(v*Math.cos(a)-u*Math.sin(a)),-6.39,11.52)
 let nextZ=T.MathUtils.clamp(C.position.z-speed*(v*Math.sin(a)+u*Math.cos(a)),-57.46,56.47)
 if(!blocked(nextX,old.z))C.position.x=nextX
 if(!blocked(C.position.x,nextZ))C.position.z=nextZ
 let movement=Math.hypot(C.position.x-old.x,C.position.z-old.z)
 stepPhase+=movement*4.39
 let up=T.MathUtils.smoothstep(Math.max(-C.position.x-3,C.position.x-3.5),-.17,.17)
 C.position.y+=(1.62+.085*up+.022*Math.sin(stepPhase*2)*Math.min(1,movement*28)-C.position.y)*Math.min(1,12*dt)
 }

 if(time>5.5)hint.style.opacity=0
 if(play&&time>hideAt&&!frozen)document.body.classList.add('quiet')
 draw(time);document.body.classList.remove('loading');requestAnimationFrame(tick)}

tour(0)
last=performance.now()
requestAnimationFrame(tick)
