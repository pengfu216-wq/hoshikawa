// Street-scale objects on the east bank. Units are metres. All lettering has
// real contours, including the bus departures and the small postal notices.
function addRiversideDetails(){
 const nickel=0x9d9793,bronze=0x775039,teal=0x205656,blue=0x243c50,paper=0xffebc7
 function part(g,x,y,z,color,metalness=.26,roughness=.39){
  const m=new T.MeshStandardMaterial({color,metalness,roughness})
  const o=add(g,m,x,y,z);o.castShadow=o.receiveShadow=true
  return o
 }
 function disc(x,y,z,r,w,c,emission=false){
  let g=new T.CylinderGeometry(r,r,w,64)
  const o=emission?add(g,new T.MeshBasicMaterial({color:c}),x,y,z):part(g,x,y,z,c)
  o.rotation.z=pi/2
  return o
 }
 function trimRing(x,y,z,r,width,c){
  const o=part(new T.TorusGeometry(r,width,8,56),x,y,z,c,.59,.23)
  o.rotation.y=-pi/2
  return o
 }
 function bulb(x,y,z,color,lumens,distance){
  const p=new T.PointLight(color,lumens,distance,1.93)
  p.position.set(x,y,z);S.add(p);return p
 }
 function smallPlaque(x,y,z,w,h,text,bg,fg){
  box(x,y,z,.018,h,w,bg,1)
  stamp(x-.0102,y,z,w*.911,h*.656,text,fg)
 }
 function vapor(x,y,z,phase){
  // Integrate drifting water vapour inside a small volume over each cup.
  // The density follows a world-space centreline, even in the reflections.
  const mat=new T.ShaderMaterial({
   uniforms:{t:breeze,base:{value:V(x,y,z)},phase:{value:phase}},
   transparent:true,depthWrite:false,side:T.BackSide,
   vertexShader:`
    varying vec3 q;
    void main(){
     q=(modelMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
    }`,
   fragmentShader:`
    varying vec3 q;uniform vec3 base;uniform float t,phase;
    void main(){
     vec3 r=normalize(q-cameraPosition);
     vec3 p=cameraPosition-base;
     float d=dot(vec3(0.,.127,0.)-p,r);
     p+=r*(d-.156);
     float density=0.;
     for(int j=0;j<26;j++){
      p+=r*.012;
      float s=p.y*3.88;
      if(s<=0.||s>=1.)continue;
      float a=phase+7.3*s-t*2.69;
      float b=phase*2.61+13.4*s-t*3.65;
      vec2 core=vec2(.018*sin(a)+.009*cos(b)-.048*s,.028*cos(a+.642)+.011*sin(b))*s;
      vec2 off=p.xz-core;
      float w=.0138+.017*s;
      float k=exp(-dot(off,off)/(w*w));
      density+=k*smoothstep(0.,.095,s)*(1.-smoothstep(.14,1.,s))*(1.12+.47*sin(b));
     }
     gl_FragColor=vec4(.943,.785,.641,1.-exp(-density*.043));
     #include <colorspace_fragment>
    }`
  })
  const plume=add(new T.BoxGeometry(.248,.267,.158),mat,x-.017,y+.1335,z)
  plume.renderOrder=1
 }
 function station(){
  const pole=4.353,z=7.31,y=2.345,blueInk=0x193b52
  // Cast base, heel plate and raised collars. The head is a double-sided
  // painted metal disc with an inset opal panel and a rolled lip.
  line(pole,.089,z,pole,.199,z,.551,0x60616d)
  line(pole,.199,z,pole,.27,z,.349,0x383f47)
  line(pole,.211,z,pole,2.268,z,.084,0x285556)
  for(let h of [.265,.334,.554,1.876,1.921])line(pole,h,z,pole,h+.035,z,.113,0xb5a991)
  for(let i=0;i<6;i++){
   let a=i*pi/3,X=pole+.204*Math.sin(a),Z=z+.204*Math.cos(a)
   line(X,.195,Z,X,.212,Z,.036,nickel)
  }
  disc(pole,y,z,.423,.113,0x1e4247)
  for(let s of [-1,1]){
   disc(pole+s*.06,y,z,.395,.021,0x187775,true)
   trimRing(pole+s*.069,y,z,.402,.013,0x839993)
   disc(pole+s*.071,y,z,.331,.013,0xffedcb,true)
   const x=pole+s*.083,rot=s*pi/2
   lettering(S,x,y+.198,z,.437,.064,'市営バス',0x196260,rot,.004)
   lettering(S,x,y+.024,z,.588,.142,'星川橋',blueInk,rot,.004)
   lettering(S,x,y-.119,z,.407,.049,'ほしかわばし',blueInk,rot,.004)
   lettering(S,x,y-.218,z,.354,.049,'HOSHIKAWABASHI',0x875039,rot,.004)
   for(let k of [-1,1])box(x,y-.17,z+.176*k,.005,.009,.111,0xc45f3d,1)
  }
  const F=pole-.068
  box(F,1.215,z,.098,1.219,.722,0x285459,5)
  box(F-.053,1.209,z,.024,1.162,.668,0x97918d,5)
  box(F-.07,1.209,z,.014,1.126,.644,0xf6e7be,1)
  smallPlaque(F-.088,1.708,z,.633,.124,'星02　星川駅 北口 行き',0x155757,0xfff2d5)
  smallPlaque(F-.089,1.586,z-.163,.283,.078,'平　日',blueInk,0xf6e7be)
  smallPlaque(F-.089,1.586,z+.154,.282,.078,'土・日・祝',0xc3512f,0xffebcc)
  for(let i=0;i<=17;i++){
   const Y=1.526-.0431*i
   box(F-.081,Y,z,.006,.002,.61,0x857e73,1)
   if(i===17)continue
   for(let j=0;j<2;j++){
    const hour=i+6,zz=z-.278+j*.316
    stamp(F-.0847,Y-.021,zz,.045,.028,''+hour,j?0xb53e24:blueInk)
    const row=j?(hour>=20?'12    42':hour===6?'20    50':'00  20  40'):
            (hour===7||hour===8||hour===17||hour===18?'02  17  32  47':hour>=21?'10    40':'05  25  45')
    stamp(F-.0847,Y-.021,zz+.143,.211,.0255,row,blueInk)
   }
  }
  for(let i of [-.25,.0,.067])box(F-.082,1.159,z+i,.006,.743,.0027,0x6b736e,1)
  stamp(F-.088,.722,z,.55,.03,'星川市交通局　時刻表',0x473f3e)
  for(let s of [-1,1])for(let k of [-1,1])
   line(F-.073,1.207+k*.536,z+.307*s,F-.088,1.207+k*.536,z+.307*s,.018,0x585963)
  // Cantilever roof, curved braces, a linear downlight and a gutter at the back.
  const zc=9.732
  for(let s of [-1,1]){
   const zz=zc+s*1.647
   line(5.449,.08,zz,5.449,2.568,zz,.097,teal)
   for(let h of [.125,.31,2.045,2.392])line(5.449,h,zz,5.449,h+.059,zz,.128,nickel)
   box(5.449,.116,zz,.321,.071,.366,0x3b4949,5)
   for(let x of [5.351,5.547])for(let k of [-1,1])
    line(x,.131,zz+k*.13,x,.164,zz+k*.13,.037,nickel)
   tube([[5.45,1.855,zz],[5.41,2.208,zz],[5.18,2.439,zz],[4.808,2.555,zz],[4.234,2.647,zz]],.032,teal)
   line(5.564,2.482,zz,3.983,2.687,zz,.074,teal)
   if(s<0)line(5.451,.522,zz,5.451,.522,zz+3.295,.048,0x536057)
  }
  tilted(4.795,2.657,zc,1.739,.083,3.891,0,0,-.132,0x45676c)
  tilted(4.794,2.612,zc,1.657,.021,3.772,0,0,-.132,0x586263,6)
  for(let i=-5;i<=5;i++)tilted(4.795,2.717,zc+.366*i,1.757,.049,.033,0,0,-.132,0x819392,5)
  box(3.958,2.759,zc,.138,.174,3.958,0x204247,5)
  box(3.882,2.723,zc,.021,.024,3.936,0xcd9654)
  box(5.639,2.533,zc,.149,.152,3.948,0x343449,5)
  for(let zz of [zc-1.562,zc+1.562]){
   line(5.639,.123,zz,5.639,2.58,zz,.051,0x405254)
   for(let h of [.545,1.348,2.316])box(5.571,h,zz,.202,.047,.067,0x535f63,5)
  }
  box(4.608,2.579,zc,.246,.105,2.857,0x494753,5)
  box(4.608,2.519,zc,.178,.039,2.809,0xffeabd,1)
  for(let zz of [8.767,10.721]){
   glow(4.565,2.463,zz,2.8,1.67,0xffddab,.34)
  }
  bulb(4.599,2.304,zc,0xffdcac,2.743,5.12)
  // Back rail, slatted seats and a line diagram with named stops.
  for(let h of [.343,.706,1.106,1.881])box(5.441,h,zc,.051,.058,3.273,teal,5)
  for(let i=-1;i<=1;i++){
   let zz=zc+i*.713
   for(let k=0;k<5;k++)box(4.898+.098*k,.502,zz,.089,.068,.661,0xae7047,4)
   for(let k=0;k<4;k++)tilted(5.342+k*.016,.67+k*.101,zz,.063,.089,.669,0,0,-.137,0xb16d44,4)
   for(let s of [-1,1]){
    let a=zz+s*.246
    tube([[5.355,.11,a],[5.269,.289,a],[5.298,.457,a],[4.916,.457,a],[4.990,.11,a]],.025,teal)
    tube([[5.288,.477,a],[5.357,.557,a],[5.425,.951,a]],.019,teal)
    for(let v of [4.898,5.286])line(v,.527,a,v,.541,a,.015,nickel)
   }
  }
  for(let s of [-1,1]){
   let zz=zc+s*1.053
   tube([[4.973,.434,zz],[4.927,.657,zz],[5.007,.716,zz],[5.277,.716,zz],[5.351,.483,zz]],.023,0x6f675f)
  }
  box(5.386,1.539,zc,.072,.782,2.856,teal,5)
  box(5.343,1.541,zc,.032,.711,2.785,0xffecd1,1)
  smallPlaque(5.311,1.798,zc,2.753,.153,'星02　星川駅 北口 方面　　　HOSHIKAWA STA.',0x215c5b,0xffedc4)
  box(5.313,1.533,zc,.015,.045,2.321,0x20887f,1)
  const row=['青葉町','南二丁目','星川橋','水辺公園','星川駅北口']
  row.forEach((title,i)=>{
   let zz=zc+(i-2)*.575
   disc(5.3,1.534,zz,.072,.022,i===2?0xdb502d:0x14554d,true)
   disc(5.281,1.534,zz,.036,.023,0xffebc9,true)
   stamp(5.316,1.352,zz,.495,.082,title,i===2?0xc03925:0x203e47)
   stamp(5.314,1.643,zz,.472,.041,i===2?'現在地':'0'+(i+1),i===2?0xc74421:0x36454c)
  })
  for(let k of [-1,1])for(let zz of [zc-1.37,zc+1.37])line(5.335,1.54+.318*k,zz,5.308,1.54+.318*k,zz,.018,nickel)
 }
 function post(){
  const x=4.927,z=5.306,red=0xc82920,deep=0x821c1d
  // Cast post, cast-iron base and a twin-slot drop box.
  box(x,.157,z,.57,.151,.652,0x8e8580,6)
  for(let h of [.262,.58])line(x,h-.03,z,x,h+.046,z,.366,0x514753)
  line(x,.274,z,x,.631,z,.236,0x564547)
  box(x,.618,z,.439,.102,.698,deep,5)
  box(x,1.038,z,.608,.827,.868,red,5)
  box(x,1.449,z,.634,.082,.903,0xd73422,5)
  box(x-.008,1.392,z,.636,.036,.898,deep)
  box(x-.306,.966,z,.031,.71,.807,deep,5)
  box(x-.329,.963,z,.024,.677,.786,0xcc2d22,5)
  for(let s of [-1,1]){
   let zz=z+s*.197
   box(x-.358,1.238,zz,.046,.123,.338,0x5b342e,5)
   box(x-.379,1.24,zz,.029,.074,.308,0x201622)
   tilted(x-.399,1.297,zz,.172,.023,.363,0,0,.098,red,5)
   box(x-.382,1.195,zz,.048,.011,.329,0xa6937a,5)
   for(let k of [-1,1])box(x-.401,1.248,zz+k*.168,.161,.089,.018,red,5)
   smallPlaque(x-.351,1.137,zz,.336,.071,s<0?'手紙・はがき':'その他郵便物',0xffe6bd,0x64231e)
   for(let y of [.726,.993]){
    line(x-.344,y,z+s*.385,x-.344,y+.073,z+s*.385,.038,0x992418)
    line(x-.342,y+.071,z+s*.385,x-.342,y+.083,z+s*.385,.031,nickel)
   }
   lettering(S,x,1.142,z+s*.441,.316,.215,'〒',0xffedcc,s===1?0:pi,.006)
   lettering(S,x,.933,z+s*.441,.429,.105,'POST',0xffedcc,s===1?0:pi,.006)
  }
  lettering(S,x-.352,.963,z-.187,.224,.127,'〒',0xffebcd,-pi/2,.008)
  stamp(x-.349,.828,z-.175,.267,.063,'郵　便',0xffedd2)
  stamp(x-.349,.751,z-.175,.229,.042,'POST',0xffedd2)
  smallPlaque(x-.356,1.018,z+.148,.294,.056,'取集時刻',0x33415a,0xfff3d4)
  box(x-.351,.879,z+.148,.027,.217,.292,0xe6cda1,1)
  for(let [i,v] of ['平日　10:20','　　　16:45','休日　11:30'].entries())stamp(x-.367,.936-i*.056,z+.149,.239,.029,v,0x453a3c)
  disc(x-.359,.681,z+.292,.034,.035,nickel)
  box(x-.378,.681,z+.292,.007,.02,.006,0x271d27)
  // The narrow path behind the post box leads to a gated residential entrance.
  box(8.21,.089,z,4.385,.059,1.527,0x827569,6)
  for(let s of [-1,1])box(6.261,.912,z+s*.613,.428,1.731,.162,0x736365,6)
  for(let i=0;i<10;i++)box(6.383,.854,z+(i-4.5)*.108,.077,1.514,.061,0x35303c,5)
  for(let h of [.198,1.521])box(6.366,h,z,.107,.095,1.171,0x473b3b,5)
  box(6.233,1.867,z+.6,.341,.144,.191,0xffdda1,1)
  box(6.231,1.96,z+.6,.392,.052,.218,0x332c34,5)
  glow(6.023,1.864,z+.601,1.86,1.371,0xffc179,.574)
  smallPlaque(6.028,1.448,z-.61,.139,.314,'南',blue,0xffe8b0)
  bulb(5.777,1.914,z+.549,0xffbe86,2.32,3.64)
 }
 function coffeeStand(){
  // Mizuoto, a take-away kissaten at the crossing. The counter is open to
  // the street so the instruments and back wall can be seen in reflection.
  const c=-25.864,moss=0x153e3a,oak=0x995739,dark=0x3b2526,kaki=0xd49140
  function round(x,y,z,r,h,color,metal=.125){
   return part(new T.CylinderGeometry(r,r,h,32),x,y,z,color,metal,.37)
  }
  function lathe(x,y,z,profile,color,metal=.12,rough=.313){
   const g=turnProfile(profile,32)
   return part(g,x,y,z,color,metal,rough)
  }
  const shade=0x166459,linen=0xf0d3a3
  box(8.555,.089,c,5.35,.105,4.081,0x6f594c,6)
  box(8.971,2.076,c,1.227,4.08,4.073,0x4c3231)
  box(7.21,3.651,c,2.917,1.137,4.078,0x855246,4)
  box(7.6,4.221,c,4.171,.139,4.211,moss,5)
  for(let h of [3.096,4.127])box(5.768,h,c,.216,.118,4.116,0x483633,4)
  for(let i=-8;i<=8;i++)box(5.746,3.601,c+i*.235,.053,.987,.036,0x532e27,4)
  // Back bar with glazed ceramic bricks in staggered courses.
  for(let i=0;i<12;i++)for(let j=-8;j<=8;j++){
   const hue=[0xad9272,0xc9a67b,0xa58768,0xc7a889,0xb59777][(j+10+i*7+2*j*j)%5]
   box(8.345,1.284+.131*i,c+.238*j+(i%2?.095:0),.057,.124,.231,hue)
  }
  for(let s of [-1,1]){
   const z=c+1.967*s
   box(7.627,1.596,z,3.379,3.085,.154,dark,4)
   box(5.879,1.617,z,.291,2.942,.159,oak,4)
   box(5.831,1.613,z+s*.027,.319,2.952,.053,0x653726,4)
   box(5.875,.431,z,.313,.618,.181,moss,5)
   for(let y of [.694,.774,2.335])box(5.879,y,z,.313,.041,.169,bronze,5)
   for(let k=0;k<6;k++)box(6.242+k*.353,1.755,z-s*.08,.076,2.497,.066,0x765042,4)
   line(5.661,2.868,z,5.661,4.292,z,.094,0x565454)
  }
  box(7.293,3.042,c,2.718,.089,3.917,0x6b4232,4)
  for(let i=0;i<6;i++)box(6.062+i*.399,2.938,c,.096,.158,3.904,0x4e302b,4)
  // Striped canvas canopy. Each strip has its own scalloped, rolled hem.
  const stripes=15,stride=4.034/stripes
  for(let i=0;i<stripes;i++){
   const z=c+(i-7)*stride,color=i%2?linen:shade
   tilted(5.333,2.813,z,1.341,.052,stride,0,0,.35,color)
   const half=stride*.5
   const shape=new T.Shape()
   shape.moveTo(-half,0);shape.lineTo(half,0);shape.lineTo(half,-.13)
   shape.bezierCurveTo(half,-.265,-half,-.265,-half,-.13);shape.closePath()
   const drop=part(new T.ExtrudeGeometry(shape,{depth:.031,bevelEnabled:false,curveSegments:12}),4.721,2.606,z,color,.045,.771)
   drop.rotation.y=-pi/2
   line(4.711,2.607,z-half,5.971,3.068,z-half,.013,i%2?0xe7bf91:0x287267)
  }
  line(4.752,2.567,c-2.03,4.752,2.567,c+2.03,.054,moss)
  for(let s of [-1,1]){
   line(4.752,2.567,c+1.924*s,5.831,2.175,c+1.924*s,.039,moss)
   line(4.752,2.567,c+1.924*s,5.825,2.852,c+1.924*s,.042,moss)
  }
  // Illuminated enamel sign, including its brass fasteners.
  box(5.645,3.605,c,.21,.817,3.41,0x353330,5)
  box(5.532,3.605,c,.039,.737,3.274,0xd99846,5)
  box(5.484,3.605,c,.063,.694,3.231,0x123c37,1)
  lettering(S,5.441,3.683,c,2.667,.337,'喫 茶　水 音',0xffd591,-pi/2,.021)
  lettering(S,5.434,3.407,c,2.019,.091,'M I Z U O T O    C O F F E E',0xffebc8,-pi/2,.01)
  for(let s of [-1,1]){
   for(let k of [-1,1])disc(5.443,3.609+.284*k,c+1.551*s,.024,.025,0xcf9854)
   tube([[5.765,4.079,c+1.034*s],[5.331,4.215,c+1.034*s],[5.029,4.094,c+1.034*s],[5.029,3.989,c+1.034*s]],.024,0x403930)
   lathe(5.029,3.831,c+1.034*s,[[.181,0],[.163,.041],[.051,.109],[.038,.147],[0,.149]],moss,.54)
   line(5.029,3.816,c+1.034*s,5.029,3.838,c+1.034*s,.277,0xffe3a1,1)
   glow(5.017,3.798,c+1.034*s,1.75,1.145,0xffc578,.59)
  }
  // Oak counter with a copper foot rail and a recessed green panel.
  box(6.193,.579,c,.744,.961,3.863,0x643f32,4)
  for(let i=-16;i<=16;i++){
   box(5.803,.607,c+.113*i,.063,.876,.102,i%2?0x265148:0x24453d,4)
  }
  box(5.856,1.041,c,.336,.11,3.853,0x3f3226,4)
  box(6.024,1.132,c,1.358,.117,3.917,oak,4)
  box(5.345,1.091,c,.029,.039,3.873,0xb67a4e,5)
  line(5.421,.352,c-1.803,5.421,.352,c+1.803,.044,0xad7845)
  for(let i=-2;i<=2;i++)line(5.421,.352,c+i*.842,5.814,.352,c+i*.842,.04,0xa9703c)
  box(8.032,.615,c,.546,1.021,3.733,0x56342b,4)
  box(7.956,1.139,c,.684,.114,3.833,0x865333,4)
  // Shelves of tins and coffee beans, turned rims and raised labels.
  for(let s of [-1,1])for(let j=0;j<3;j++){
   let z=c+1.424*s,h=1.396+.448*j
   box(8.104,h,z,.351,.053,.901,0xad683f,4)
   for(let i=-1;i<=1;i++){
    const zz=z+i*.253
    const can=[0x98452a,0xbc9247,0x527463,0x493127][(i+j+2+(s>0?1:0))%4]
    lathe(8.061,h+.027,zz,[[0,0],[.088,0],[.096,.027],[.096,.242],[.086,.264],[.079,.273],[0,.273]],can)
    round(8.061,h+.321,zz,.092,.043,0xc5a173,.49)
    smallPlaque(7.969,h+.173,zz,.139,.086,'珈琲',0xdab37a,0x48352b)
   }
  }
  box(8.081,2.009,c,.123,1.276,1.831,0xae7548,4)
  box(8.002,2.009,c,.041,1.177,1.739,0x162d2e)
  lettering(S,7.968,2.431,c,1.453,.116,'自家焙煎　水音',0xffdb9a)
  box(7.972,2.297,c,.016,.012,1.418,0xcb8a56,1)
  for(let [i,row] of ['本日の珈琲      450円','カフェラテ      500円','厚切りトースト  380円','自家製プリン    420円'].entries())
   stamp(7.972,2.179-i*.177,c,1.452,.089,row,paper)
  // Grinder, espresso machine, spring lever, dial and steam wand.
  let m=c-1.379
  box(6.038,1.463,m,.519,.531,.681,0x233534,5)
  box(5.996,1.601,m,.647,.208,.726,0xad8160,5)
  box(5.647,1.619,m,.069,.166,.694,0x444947,5)
  for(let s of [-1,1]){
   line(5.731,1.434,m+s*.143,5.731,1.556,m+s*.143,.135,nickel)
   line(5.654,1.498,m+s*.143,5.743,1.498,m+s*.143,.08,0x77694f)
   line(5.504,1.508,m+s*.143,5.671,1.498,m+s*.143,.052,dark)
   disc(5.595,1.617,m+s*.211,.045,.065,0x201b1d)
   disc(5.585,1.617,m+s*.125,.017,.023,0xf7af44,true)
  }
  box(5.826,1.233,m,.472,.052,.679,nickel,5)
  for(let j=-7;j<=7;j++)box(5.713,1.265,m+j*.04,.226,.009,.017,iron)
  disc(5.605,1.618,m,.063,.041,nickel)
  disc(5.58,1.618,m,.05,.012,paper,true)
  line(5.566,1.608,m,5.566,1.647,m-.024,.009,0x351d16)
  tube([[5.683,1.552,m+.316],[5.619,1.517,m+.392],[5.676,1.442,m+.457],[5.634,1.308,m+.456]],.012,nickel)
  const g=c-.735
  lathe(6.128,1.194,g,[[0,0],[.127,0],[.127,.031],[.075,.078],[.071,.249],[.051,.308],[0,.308]],0x3c4545,.61)
  lathe(6.128,1.502,g,[[0,0],[.041,0],[.137,.162],[.137,.229],[.084,.266],[0,.267]],0x723925,.47)
  round(6.128,1.781,g,.136,.027,0xb78042,.64)
  round(6.128,1.817,g,.033,.044,0x3d2d28)
  tube([[6.126,1.521,g],[5.984,1.473,g],[5.944,1.415,g]],.022,bronze)
  function cup(x,y,z,tone,s){
   round(x,y+.009,z,.088,.016,tone)
   lathe(x,y+.012,z,[[0,0],[.029,.003],[.041,.013],[.053,.043],[.056,.081],[.05,.083],[.048,.054],[.041,.024],[0,.012]],tone)
   round(x,y+.082,z,.049,.002,0x4c2417)
   // Crema on the coffee and a little milk heart.
   const rim=part(new T.TorusGeometry(.042,.0024,7,36),x,y+.083,z,0xdeb27c,.03,.65)
   rim.rotation.x=pi/2
   const leaf=new T.Shape()
   leaf.moveTo(0,-.023)
   leaf.bezierCurveTo(-.055,.012,-.012,.032,0,.012)
   leaf.bezierCurveTo(.012,.032,.055,.012,0,-.023)
   const foam=part(new T.ShapeGeometry(leaf,14),x,y+.084,z,0xffe7b8,.04,.62)
   foam.rotation.x=-pi/2;foam.rotation.z=s*1.343
   vapor(x,y+.086,z,s*1.019)
   tube([[x,y+.078,z+s*.052],[x,y+.082,z+s*.077],[x,y+.063,z+s*.092],[x,y+.041,z+s*.082],[x,y+.034,z+s*.044]],.006,tone)
  }
  cup(5.621,1.193,c+.126,0xf4e0bb,1)
  cup(5.693,1.193,c-.158,0x53958a,-1)
  // Copper gooseneck pot and beech serving board.
  const p=c+.533
  lathe(5.932,1.196,p,[[0,0],[.085,0],[.111,.024],[.117,.088],[.064,.179],[.061,.203],[0,.204]],0xb77543,.76,.224)
  round(5.932,1.406,p,.075,.017,0xd28f51,.71)
  round(5.932,1.427,p,.022,.025,0x252225)
  tube([[5.921,1.237,p-.085],[5.926,1.27,p-.154],[5.923,1.372,p-.218],[5.934,1.394,p-.283]],.012,0xab7955)
  tube([[5.926,1.255,p+.093],[5.925,1.281,p+.174],[5.925,1.371,p+.152],[5.925,1.381,p+.075]],.017,0x412727)
  box(5.782,1.217,c+1.386,.463,.046,.704,0xa87951,4)
  // Three individual caramel puddings with eggshell porcelain saucers.
  for(let j=0;j<3;j++){
   let z=c+1.159+j*.223
   const x=5.741
   lathe(x,1.241,z,[[0,0],[.053,0],[.097,.016],[.097,.021],[.074,.014],[0,.012]],0xffdbb6)
   round(x,1.255,z,.078,.004,0x8c3516)
   lathe(x,1.256,z,[[0,0],[.069,0],[.067,.012],[.052,.09],[.046,.093],[0,.093]],0xffcd71,.025,.4)
   lathe(x,1.335,z,[[.053,0],[.054,.007],[.049,.016],[.038,.017],[0,.017]],0x973519,.04,.216)
   const cream=turnProfile([[0,0],[.023,.002],[.029,.011],[.026,.019],[.018,.032],[.008,.04],[0,.042]],48)
   const points=cream.attributes.position
   for(let k=0;k<points.count;k++){
    const x0=points.getX(k),z0=points.getZ(k),v=points.getY(k)/.042
    const swirl=1+.158*Math.cos(6*Math.atan2(x0,z0)+v*6.6)
    points.setXYZ(k,x0*swirl-.007*v*v,points.getY(k),z0*swirl)
   }
   cream.computeVertexNormals()
   part(cream,x,1.352,z,0xffecd1,.019,.57)
   const cherry=part(new T.SphereGeometry(.0167,18,12),x-.011,1.396,z+.007,0xc51c14,.024,.275)
   cherry.scale.y=.862
   tube([[x-.011,1.404,z+.007],[x-.017,1.424,z-.005],[x-.013,1.439,z-.022]],.0018,0x4f6135)
  }
  smallPlaque(5.522,1.275,c+1.393,.264,.109,'プリン 420円',0xefe3bb,0x572e20)
  for(let s of [-1,1])box(5.529,1.206,c+1.393+s*.093,.061,.042,.012,0x593429,4)
  for(let s of [-1,1]){
   // Three-legged stool with steel foot ring.
   const X=4.782,Z=c+s*.823
   round(X,.853,Z,.227,.073,0x9f5e35)
   round(X,.802,Z,.191,.042,0x373230)
   for(let i=0;i<3;i++){
    let a=i*2*pi/3+.4,dx=Math.sin(a),dz=Math.cos(a)
    line(X+.214*dx,.085,Z+.214*dz,X+.131*dx,.809,Z+.131*dz,.038,0x44332b)
   }
   const ring=part(new T.TorusGeometry(.189,.014,9,40),X,.338,Z,0xaa7b4e,.61,.252)
   ring.rotation.x=pi/2
  }
  for(let i=-1;i<=1;i++){
   let z=c+i*1.222,y=i===0?2.40:2.299
   line(6.276,y+.174,z,6.276,3.041,z,.017,0x271b20)
   lathe(6.276,y,z,[[.206,0],[.198,.033],[.071,.134],[.047,.168],[.033,.195],[0,.195]],0x7b442b,.41)
   line(6.276,y-.014,z,6.276,y+.006,z,.366,0xffd484,1)
   line(6.276,y-.064,z,6.276,y-.009,z,.119,0xfff0aa,1)
   glow(6.217,y-.038,z,1.821,1.245,0xff9c40,.69)
  }
  bulb(6.738,2.159,c,0xffbd76,5.16,4.91)
  bulb(5.413,2.122,c+.461,0xffc987,1.791,4.417)
 }
 station()
 post()
 coffeeStand()
}
