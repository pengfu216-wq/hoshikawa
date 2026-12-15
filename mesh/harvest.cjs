// Read vertices directly from the procedural scene; no screen captures or baking.
const {chromium}=require('playwright-core'),fs=require('node:fs')
// Compare the visible faces with the signed areas of the original font
// contours. This checks both stroke islands and counters, even when nested.
function checkLetters(){
 function frontArea(g,raised){
  const p=g.attributes.position,idx=g.index
  const size=idx?idx.count:p.count
  let sum=0
  for(let i=0;i<size;i+=3){
   const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2
   if(raised&&Math.min(p.getZ(a),p.getZ(b),p.getZ(c))<0)continue
   const u=p.getX(b)-p.getX(a),v=p.getY(b)-p.getY(a)
   const w=p.getX(c)-p.getX(a),z=p.getY(c)-p.getY(a)
   const area=.5*(u*z-w*v)
   if(area<0)throw new Error('Inverted letter face')
   sum+=area
  }
  return sum
 }
 let count=0
 for(const [key,[,commands]] of Object.entries(contours)){
  if(!commands.length)continue
  const path=new T.ShapePath()
  for(const [op,x,y,a,b,c,d] of commands){
   if(op===0)path.moveTo(x,y)
   if(op===1)path.lineTo(x,y)
   if(op===2)path.bezierCurveTo(x,y,a,b,c,d)
   if(op===3)path.currentPath.closePath()
  }
  const [raised,,shapes]=outlines(key)
  const card=new T.ShapeGeometry(shapes,5)
  refineGlyph(card)
  for(const steps of [4,5]){
   const loops=path.subPaths.map(r=>r.getPoints(steps))
   const expected=Math.abs(loops.reduce((s,v)=>s+T.ShapeUtils.area(v),0))
   const box=new T.Box2().setFromPoints(loops.flat()).getSize(new T.Vector2())
   const actual=steps===4?frontArea(raised,true)*box.x*box.y:frontArea(card,false)
   if(!(expected>0&&Math.abs(actual-expected)<expected*.000002)){
    throw new Error('Glyph '+key+' ('+steps+'): '+actual+' / '+expected)
   }
  }
  card.dispose()
  count++
 }
 return count
}
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium'})
 const p=await b.newPage()
 let failure
 p.on('pageerror',e=>failure=e)
 await p.context().setOffline(true)
 await p.evaluate(()=>{window.requestAnimationFrame=()=>{}})
 await p.setContent(fs.readFileSync('Hoshikawa.html','utf8'))
 if(failure)throw failure
 console.log('Checked raised and printed geometry for',await p.evaluate(checkLetters),'glyphs')
 if(process.argv.includes('--letters-only')){await b.close();return}
 const parts=await p.evaluate(()=>{
  R.render=R.setRenderTarget=()=>{}
  visit(5)
  draw(18.336)
  S.updateMatrixWorld(true)
  let data={geo:{},objects:[],lights:[],views:views}
  function encode(a){
    if(!a)return null
    let bytes=new Uint8Array(a.buffer,a.byteOffset,a.byteLength)
    if(bytes.toBase64)return bytes.toBase64()
    let ret=''
    for(let i=0;i<bytes.length;i+=12288)ret+=btoa(String.fromCharCode(...bytes.subarray(i,i+12288)))
    return ret
  }
  let tmp=new T.Matrix4(),wm=new T.Matrix4()
  S.traverse(o=>{
   if(o.isPointLight){
    data.lights.push([o.getWorldPosition(V()).toArray(),o.color.toArray(),o.intensity,o.distance]);return
   }
   if(!o.isMesh||o===sky||(o.material.transparent&&o.material!==paneMat))return
   let g=o.geometry,m=o.material,id=g.id
   let family='standard',hierarchy=''
   for(let n=o;n!==null;n=n.parent){
    if(n===train)hierarchy='electric'
    if(doors.includes(n))hierarchy='door'+doors.indexOf(n)
    if(fans.includes(n))hierarchy='fan'+fans.indexOf(n)
    if(n===doorGlass)hierarchy='door'+doorGlass.children.indexOf(o)
   }
   if(m===paneMat)family='glass'
   else if(o===water)family='river'
   else if(m===linoleum)family='linoleum'
   else if(m===groundMat)family=o.position.y>0?'tile':'asphalt'
   else if(m===wood)family='wood'
   else if(m===chrome)family='metal'
   else if(m===stoneMat)family='stone'
   else if(m===housing)family='windows'
   else if(m===paint)family='paint'
   else if(m===bark)family='bark'
   else if(m===packaged)family='food'
   else if(m===printMat)family='ink'
   else if(m===flowerMat)family='flowers'
   else if(g===spray||o===leaves)family='leaves'
   else if(m.isMeshBasicMaterial)family=(m.fog===false?'ridge':'luminous')
   if(!data.geo[id]){
    let a=g.attributes
    const pos=new Float32Array(a.position.array)
    let normals=a.normal?.array
    if(Number.isFinite(m.userData.norenPhase)){
     const phase=m.userData.norenPhase
     for(let i=0;i<pos.length;i+=3){
      let t=18.336,v=pos[i],drop=T.MathUtils.clamp((.429-pos[i+1])*1.174,0,1)
      let wave=Math.sin(v*13.117+phase+drop*1.216+t*2.06)
      let pulse=Math.sin(t*1.85+phase+drop*2.18)+.49*Math.sin(t*3.24+drop*5.4+v*4.43)
      pos[i]+=.021*drop*wave;pos[i+1]+=.012*drop*drop*Math.sin(phase+t*2.21+v*5.68)
      pos[i+2]+=.014*Math.sin(v*28.3+phase*.5)+.028*drop*wave+.082*drop*drop*pulse
     }
     const folded=g.clone()
     folded.setAttribute('position',new T.BufferAttribute(pos,3))
     folded.computeVertexNormals()
     normals=folded.attributes.normal.array
    }
    data.geo[id]={name:g.userData.profile?'LatheGeometry':g.type,v:encode(pos),c:encode(a.color?.array),n:encode(normals),i:g.index?encode(new Uint32Array(g.index.array)):null}
   }
   let n=o.isInstancedMesh?o.count:1
   let inst=new Float32Array(n*19)
   for(let j=0;j<n;j++){
    if(o.isInstancedMesh){o.getMatrixAt(j,tmp);wm.multiplyMatrices(o.matrixWorld,tmp)}else wm.copy(o.matrixWorld)
    inst.set(wm.elements,j*19)
    let color=m.color?.clone()||new T.Color(0xffffff)
    if(o.instanceColor)color.multiply(new T.Color().fromBufferAttribute(o.instanceColor,j))
    inst.set(color.toArray(),j*19+16)
   }
   data.objects.push({family,hierarchy,id,mat:m.id,rough:m.roughness??.613,metal:m.metalness??0,emission:m.emissive?.toArray(),matrix:encode(inst),count:n})
  })
  return data
 })
 fs.mkdirSync('scratch',{recursive:true})
 fs.writeFileSync('scratch/mesh-data.json',JSON.stringify(parts))
 console.log(Object.keys(parts.geo).length,parts.objects.length,parts.objects.reduce((n,x)=>n+x.count,0),parts.lights.length)
 await b.close()
})().catch(e=>{console.error(e);process.exit(1)})
