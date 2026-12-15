"""Assemble Blender-editable geometry directly from Three.js attributes and transforms."""
import math,json,base64,gc
from pathlib import Path
from collections import Counter
import bpy
from mathutils import Vector
import numpy as np
pi=math.pi
F=np.float32
OUT=Path.cwd()/'scratch'
def log(*msg):print('HOSHI',*msg,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='星川 · 雨あがり'
scene.unit_settings.system='METRIC'
scene.render.engine='BLENDER_EEVEE_NEXT'
scene.render.resolution_x=3200
scene.render.resolution_y=1800
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.film_transparent=False
scene.render.use_persistent_data=True
scene.view_settings.view_transform='Standard'
scene.view_settings.look='None'
scene.view_settings.exposure=0
scene.render.fps=30
scene.eevee.taa_render_samples=128
scene.eevee.taa_samples=64
scene.eevee.use_shadows=True
scene.eevee.shadow_ray_count=4
scene.eevee.shadow_step_count=12
scene.eevee.use_shadow_jitter_viewport=True
scene.eevee.use_raytracing=True
scene.eevee.ray_tracing_method='SCREEN'
rt=scene.eevee.ray_tracing_options
rt.resolution_scale='1';rt.screen_trace_quality=1.;rt.screen_trace_thickness=.14
rt.trace_max_roughness=.59;rt.use_denoise=True
scene.eevee.fast_gi_resolution='1'
scene.eevee.fast_gi_ray_count=4
scene.world=bpy.data.worlds.new('黄昏の環境光')
scene.world.use_nodes=True
sky=scene.world.node_tree.nodes.get('Background')
sky.inputs['Color'].default_value=(.228,.248,.44,1)
sky.inputs['Strength'].default_value=.55
collections={}
def layer(key,title,parent=None):
    c=bpy.data.collections.new(title)
    (scene.collection if parent is None else collections[parent]).children.link(c)
    collections[key]=c
    return c
for idx,(name,title) in enumerate([
('views','视角 · Cameras'),('lights','灯光 · Lights'),('store','便利店 · Hoshi Mart'),('goods','货架与商品 · Stock'),
('shops','蕎麦店与烧鸟店 · Restaurants'),('bridge','高架 · Viaducts'),('train','电车 · Train'),('street','道路与电线 · Street'),
('river','河岸 · Riverside'),('green','植被 · Foliage'),('homes','住宅 · Houses'),('sky','云与星空 · Sky')]):
    c=layer(name,f'{idx+1:02d}   {title}');c.color_tag='COLOR_%02d'%(idx%8+1)
layer('gate','自动门 · Glass doors','store')
layer('terminal','自助结账 · Register','store')
layer('vending','自动售货机 · Vending','store')
layer('tiles','人行道与地坪 · Paving','street')
layer('trees','行道树 · Street trees','green')
layer('flowers','花坛 · Planters','green')
layer('bike','自行车 · Bicycles','street')
layer('water','水面与护岸 · Water','river')
layer('north','星川高架 · Rail crossing','bridge')
layer('south','南桥 · South bridge','bridge')
layer('west','对岸 · West bank','homes')
layer('east','东岸 · East bank','homes')
layer('soba','松葉 · Soba','shops')
layer('grill','炭火 · Yakitori','shops')
layer('cafe','喫茶 水音 · Coffee stand','shops')
layer('bus','星川橋 · Bus stop','street')
layer('post','邮筒与巷门 · Post box','street')
layer('controls','可移动组件 · Controls')
def obj(name,data,kind,loc):
    o=bpy.data.objects.new(name,data)
    collections[kind].objects.link(o)
    o.location=loc
    return o
def empty(name,at,kind='controls'):
    e=obj(name,None,kind,at);e.empty_display_size=.33
    e.empty_display_type='PLAIN_AXES'
    return e
ctrl=empty('自动门 · Opening',(5.91,10,3.33))
ctrl['Opening']=0.
ctrl.id_properties_ui('Opening').update(min=0.,max=1.,description='0 = 关闭    1 = 完全打开')
anchors={'electric':empty('电车 · Move along X',(-22.5952,42,1.23),'train')}
for k in [0,1]:
    s=1-2*k
    e=empty(('北' if k==0 else '南')+'门扇',(5.924,10+s*.713,1.446),'gate')
    d=e.driver_add('location',1).driver
    var=d.variables.new();var.name='opening';var.type='SINGLE_PROP'
    var.targets[0].id=ctrl;var.targets[0].data_path='["Opening"]'
    d.expression=f'{10+s*.713}+({s*1.395})*opening'
    anchors['door'+str(k)]=e
    anchors['fan'+str(k)]=empty('室外机风扇 '+str(k+1),(5.46,-([-21.13,2.035][k]+.12),4.244),'shops')
labels={'standard':'配件','metal':'金属','stone':'石材','luminous':'招牌与灯饰','paint':'外壳与立面','wood':'木作','leaves':'枝叶','flowers':'花与叶','bark':'树干','windows':'玻璃窗','glass':'橱窗','food':'商品','ink':'立体字与标价','asphalt':'雨后路面','tile':'步道','linoleum':'店内地砖','river':'水面','ridge':'远山','glow':'街灯','cloud':'天空','star':'星点','path':'铺路砖','marble':'白瓷砖'}
materials={}
def mat(f,rough=.55,metal=0.,emission=None):
    if f in ('luminous','windows','ink','star','cloud','ridge'):rough=.45;metal=0.
    key=(f,round(rough,2),round(metal,2),tuple(emission or []))
    if key in materials:return materials[key]
    m=bpy.data.materials.new(labels[f]);materials[key]=m;m.use_nodes=True
    nt=m.node_tree;nodes=nt.nodes;nodes.clear()
    def node(t,x,y):
        n=nodes.new('ShaderNode'+t);n.location=(x,y);return n
    def feed(src,inp):
        if isinstance(src,(float,int)):inp.default_value=src
        else:nt.links.new(src,inp)
    def mathnode(op,a,b,x,y):
        n=node('Math',x,y);n.operation=op;feed(a,n.inputs[0])
        if b is not None:feed(b,n.inputs[1])
        return n.outputs[0]
    attr=node('VertexColor',-500,657);attr.layer_name='Pigment';attr.label='顶点颜色 · Pigment'
    tint=attr.outputs[0]
    output=node('OutputMaterial',1050,371)
    if f in ('luminous','windows','ink','cloud','star','ridge'):
        emit=node('Emission',302,551)
        feed(tint,emit.inputs[0])
        emit.inputs[1].default_value={'windows':1.04,'luminous':1.12,'ink':1.025,'star':1.68,'cloud':1.04,'ridge':.98}[f]
        surface=emit.outputs[0]
    elif f=='glass':
        transp=node('BsdfTransparent',97,675);transp.inputs[0].default_value=(.92,.986,.993,1)
        glossy=node('BsdfAnisotropic',95,369);glossy.inputs['Roughness'].default_value=.088
        glossy.inputs['Color'].default_value=(.872,.927,1.,1.)
        fresnel=node('Fresnel',-530,990);fresnel.inputs[0].default_value=1.491
        factor=mathnode('ADD',fresnel.outputs[0],.084,-214,933)
        mix=node('MixShader',454,626);feed(factor,mix.inputs[0]);feed(transp.outputs[0],mix.inputs[1]);feed(glossy.outputs[0],mix.inputs[2])
        surface=mix.outputs[0]
    else:
        bs=node('BsdfPrincipled',278,672)
        feed(tint,bs.inputs['Base Color'])
        bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
        if f in ('leaves','flowers','food','bark') or emission and max(emission)>.0001:
            feed(tint,bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value={'leaves':.18,'flowers':.21,'food':.262,'bark':.076}.get(f,.18)
        if f in ('river','asphalt','path','marble','wood','metal','paint','stone','bark'):
            P=node('NewGeometry',-2610,215).outputs[0]
            def harmonic(v,x,y):
                a=node('VectorMath',x,y);a.operation='DOT_PRODUCT';feed(P,a.inputs[0]);a.inputs[1].default_value=v
                return a.outputs['Value']
            v1,v2,v3=[(256,174,29),(234,-95,76),(1.7,4.3,13.1)]
            if f=='wood':v1,v2,v3=[(102,7,119),(309,11,52),(7,1.86,14)]
            if f=='river':v1,v2,v3=[(28,11.4,0),(17,-33.8,0),(1.893,2.21,0)]
            if f=='metal':v1,v2,v3=[(4,72,821),(56,612,18),(3,11,9)]
            if f=='bark':v1,v2,v3=[(172,127,7),(233,-65,11),(2,4,6)]
            a=harmonic(v1,-2380,289);b=harmonic(v2,-2380,-77);c=harmonic(v3,-2380,-394)
            warp=mathnode('SINE',c,None,-2130,-329)
            warp=mathnode('MULTIPLY',warp,2.783,-1911,-373)
            a=mathnode('SINE',mathnode('ADD',a,warp,-1650,270),None,-1437,270)
            b=mathnode('SINE',mathnode('ADD',b,warp,-1650,20),None,-1437,20)
            high=mathnode('ADD',a,b,-1200,215)
            bump=node('Bump',-237,125)
            bump.inputs['Strength'].default_value=.036 if f=='river' else .23
            bump.inputs['Distance'].default_value={'river':.0132,'asphalt':.0022,'wood':.0031,'metal':.00048,'bark':.0042,'stone':.0024}.get(f,.0011)
            feed(high,bump.inputs['Height']);feed(bump.outputs[0],bs.inputs['Normal'])
            if f in ('river','asphalt','marble','path'):
                bs.inputs['Coat Weight'].default_value={'river':.8,'asphalt':.52,'path':.12,'marble':.43}[f]
                bs.inputs['Coat Roughness'].default_value=.097 if f=='river' else .218
                feed(bump.outputs[0],bs.inputs['Coat Normal'])
            if f=='river':bs.inputs['IOR'].default_value=1.333
            if f=='asphalt':
                # Wetness lives on the editable road vertices. Water settles at a
                # common level while the exposed aggregate remains rough.
                film=node('Attribute',-1611,-594);film.attribute_name='Wetness'
                film.label='路面水膜厚度 · Wetness'
                def damp(lo,hi,x,y,socket):
                    ds=mathnode('MULTIPLY',film.outputs['Fac'],hi-lo,x,y)
                    feed(mathnode('ADD',ds,lo,x+247,y),socket)
                damp(.532,.104,-1158,-198,bs.inputs['Roughness'])
                damp(.161,.934,-1158,-418,bs.inputs['Coat Weight'])
                damp(.396,.064,-1158,-633,bs.inputs['Coat Roughness'])
                damp(.244,.041,-1158,-842,bump.inputs['Strength'])
                damp(.45,.84,-1158,-1048,bs.inputs['Specular IOR Level'])
                bs.inputs['Coat IOR'].default_value=1.333
            if f=='path':
                hp=harmonic((4.83,-2.84,0),-1480,-516)
                low=mathnode('SINE',mathnode('ADD',hp,warp,-1253,-529),None,-1046,-494)
                rough=mathnode('ADD',mathnode('MULTIPLY',low,.162,-825,-513),.512,-583,-533)
                feed(rough,bs.inputs['Roughness'])
        surface=bs.outputs[0]
    if f not in ('star','cloud','ridge','ink','glass'):
        dist=node('CameraData',-512,1374).outputs['View Distance']
        fade=mathnode('MULTIPLY',mathnode('MULTIPLY',dist,dist,-278,1336),-.00011664,-54,1336)
        fade=mathnode('EXPONENT',fade,None,135,1336)
        air=node('Emission',386,1018);air.inputs[0].default_value=(.451,.203,.34,1);air.inputs[1].default_value=.935
        mix=node('MixShader',721,711);feed(fade,mix.inputs[0]);feed(air.outputs[0],mix.inputs[1]);feed(surface,mix.inputs[2]);surface=mix.outputs[0]
    feed(surface,output.inputs['Surface'])
    return m
stats=Counter()
def coords(a):
    return np.ascontiguousarray(a[:,(0,2,1)]*np.array([1,-1,1],dtype='f'),dtype='f')
def point(t):
    return (t[0],-t[2],t[1])
def surface(name,key,family,verts,faces,tints,normals=None,parent='',rough=.6,metal=.032,emit=None,bevel=None):
    if not len(verts) or not len(faces):return
    if not np.isfinite(verts).all():raise ValueError(name)
    # Preserve small loops (in particular price-tag counters) by taking
    # the translation out in double precision before storing local floats.
    center=(verts.max(axis=0)+verts.min(axis=0))*.5
    verts=coords(verts-center)
    origin=Vector(point(center))
    faces=np.ascontiguousarray(faces,dtype='i')
    face_size=faces.shape[-1];faces=faces.reshape(-1,face_size)
    if family=='ink' and normals is not None:
        # Small strokes can contain almost collinear triangles. Check the
        # final float coordinates against the original printing direction.
        ns=coords(normals)
        expected=ns[faces[:,0]] if len(ns)==len(verts) else ns[::face_size]
        a=verts[faces[:,0]]
        w=np.cross(verts[faces[:,1]]-a,verts[faces[:,2]]-a)
        flip=np.sum(w*expected,axis=1)<0
        if flip.any():
            faces=faces.copy()
            faces[flip]=faces[flip,::-1]
        normals=None
    mesh=bpy.data.meshes.new(name)
    mesh.vertices.add(len(verts));mesh.vertices.foreach_set('co',verts.ravel())
    mesh.loops.add(faces.size);mesh.loops.foreach_set('vertex_index',faces.ravel())
    mesh.polygons.add(len(faces));mesh.polygons.foreach_set('loop_start',np.arange(0,faces.size,face_size,dtype='i'))
    mesh.update(calc_edges=True)
    if normals is not None:
        ns=coords(normals)
        ns/=np.maximum(np.linalg.norm(ns,axis=1,keepdims=True),1.e-12)
        if not np.isfinite(ns).all():raise ValueError('Invalid normal '+name)
        mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
        if len(ns)==len(verts):mesh.normals_split_custom_set_from_vertices(ns.tolist())
        else:
            assert len(ns)==faces.size
            mesh.normals_split_custom_set(ns.tolist())
    elif family in ('cloud','river','asphalt'):
        mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
    else:
        sharp=mesh.attributes.new(name='sharp_face',type='BOOLEAN',domain='FACE')
        sharp.data.foreach_set('value',np.ones(len(faces),dtype=bool))
        mesh.update()
    tint=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    rgba=np.ones((len(verts),4),dtype='f');rgba[:,:3]=tints
    tint.data.foreach_set('color',rgba.ravel())
    mesh.color_attributes.active_color=tint
    material=mat(family,rough,metal,emit)
    mesh.materials.append(material)
    o=obj(name,mesh,key,origin)
    if parent:
        o.parent=anchors[parent];o.location=Vector(origin)-o.parent.location
    if key=='sky':
        o.visible_shadow=False
        o.hide_select=True
        if family=='cloud':o.display_type='SOLID'
    if bevel is not None:
        mod=o.modifiers.new('圆角','BEVEL')
        mod.width=bevel;mod.segments=3;mod.limit_method='ANGLE'
    stats['meshes']+=1;stats['verts']+=len(verts);stats['faces']+=len(faces);stats['triangles']+=len(faces)*(face_size-2);stats[key]+=len(faces)
    return o
def bucket(x,y,z,kind,branch):
    if branch=='electric':return 'train'
    if branch.startswith('door'):return 'gate'
    if kind=='ridge':return 'sky'
    if kind in ('tile','linoleum'):return 'tiles'
    if kind=='asphalt':return 'street'
    if kind=='river':return 'water'
    if kind=='leaves':return 'trees' if y>2.4 else 'green'
    if kind=='flowers':return 'flowers'
    if kind=='bark':return 'trees'
    if 3.78<x<10.12:
        if 6.82<z<11.84 and y<2.956 and x<5.732:return 'bus'
        if 4.76<z<6.02 and y<2.144 and x>4.38:return 'post'
        if -27.986<z<-23.743 and y<4.36 and x>4.42:return 'cafe'
    if (-16.35<z<-3.65 and 5.77<x<13.1 and y<4.35):
        if kind in ('food','ink'):return 'goods'
        if (6.594<x<8.161 and -12.175<z<-11.101 and y<2.64):return 'terminal'
        return 'store'
    if x>4.388 and x<5.839 and min(abs(z+4.38),abs(z+15.62))<1.06 and y<2.004:return 'vending'
    if -16.445<z<-3.57 and 4.011<x<6.23:return 'store'
    if y<1.345 and 4.275<x<4.975 and min(abs(z-.5),abs(z+18.8))<1.04:return 'bike'
    if x>4.27 and x<14 and y<7:
        if -2.775<z<4.759:return 'soba'
        if -24.05<z<-16.414:return 'grill'
    if -44.6<z<-39.36 and -43<x<24:return 'north'
    if 37.396<z<42.68 and -43<x<24:return 'south'
    if x<-29.47 and y<1.154:return 'water'
    if x<-30:return 'west'
    if x>5.91:return 'east'
    if x<-3.08:return 'river'
    return 'street'
def unpack(s,d='f'):
    return np.frombuffer(base64.b64decode(s),dtype=d)
def add_original():
    data=json.load(open(OUT/'mesh-data.json'))
    source={}
    for i,g in data['geo'].items():
        p=unpack(g['v']).reshape(-1,3)
        col=unpack(g['c']).reshape(-1,3) if g['c'] else np.ones((len(p),3),dtype='f')
        nrm=unpack(g['n']).reshape(-1,3) if g['n'] else None
        ix=(unpack(g['i'],'i') if g['i'] else np.arange(len(p),dtype='i')).reshape(-1,3)
        if len(ix):
            winding=np.cross(p[ix[:,1]]-p[ix[:,0]],p[ix[:,2]]-p[ix[:,0]])
            ix=ix[np.sum(winding*winding,axis=1)>1.e-21]
        # Three.js normally splits a box into 24 vertices at the hard edges.
        # Reconnect coincident vertices with identical paint, then restore the
        # original split normals per corner. Every letter remains an editable shell.
        if g['name']=='BoxGeometry' and len(ix)%2==0:
            pair=ix.reshape(-1,6)
            if np.all(pair[:,1]==pair[:,3]) and np.all(pair[:,2]==pair[:,5]):
                ix=pair[:,(0,1,4,2)]
        original_n=len(p)
        uniq,first,remap=np.unique(np.concatenate((np.round(p,6),col),axis=1),axis=0,return_index=True,return_inverse=True)
        order=np.argsort(first)
        remap=np.argsort(order)[np.ravel(remap)]
        first=first[order]
        if len(first)!=original_n:
            con=remap[ix].astype('i')
            keep=(np.diff(np.sort(con,axis=1),axis=1)!=0).all(axis=1)
            if nrm is not None:
                if g['name']=='BoxGeometry' and original_n==24:nrm=None
                elif np.max(abs(nrm[first[remap]]-nrm))<1.e-5:nrm=nrm[first]
                else:nrm=nrm[ix[keep].ravel()]
            p=p[first];col=col[first];ix=con[keep]
        source[int(i)]=p,col,nrm,ix
    for ordinal,o in enumerate(data['objects']):
        if o['family'] in ('river','asphalt'):continue
        if ordinal%105==0:log('groups',ordinal,'triangles',stats['triangles'])
        p,col,nrm,ix=source[o['id']]
        if not len(ix):continue
        raw=unpack(o['matrix']).reshape(-1,19)
        matrices=raw[:,:16].reshape(-1,4,4).transpose(0,2,1)
        k=o['family'];branch=o['hierarchy']
        # Name and group spatially distinct parts without changing any transform.
        centres=matrices[:,:3,:3]@p.mean(axis=0)+matrices[:,:3,3]
        kinds={}
        for j,xyz in enumerate(centres):
            key=bucket(*xyz,k,branch)
            kinds.setdefault(key,[]).append(j)
        for key,rows in kinds.items():
            batches=max(1,137000//max(len(p),0 if nrm is None else len(nrm)))
            for low in range(0,len(rows),batches):
                r=rows[low:low+batches];M=matrices[r,:3,:3];translation=matrices[r,:3,3]
                pos=p@M.astype('d').transpose(0,2,1)+translation[:,None,:]
                colors=raw[r,None,16:19]*col[None,:,:]
                normals=None
                if nrm is not None:
                    try:inverse=np.linalg.inv(M)
                    except np.linalg.LinAlgError:inverse=np.linalg.pinv(M)
                    normals=(nrm@inverse).reshape(-1,3)
                if k in ('tile','linoleum'):
                    colors[:]=[.067,.056,.086]
                    pos[:,:,1]-=.01
                if k=='luminous':
                    # Photometric intensities for small bulbs, with separate
                    # exposure for coloured sign lettering and price labels.
                    x,y,z=translation.T
                    lamps=(abs(x+2.64)<.03)&(abs(y-4.924)<.014)
                    colors[lamps]*=[28.,21.,13.]
                    rail=(abs(x+6.67)<.12)&(abs(y-.67)<.19)
                    colors[rail]*=[3.6,3.15,2.64]
                    colors[(abs(x+29.93)<.05)&(abs(y-.572)<.1)]*=[4.51,3.87,3.44]
                    colors[(abs(y-3.052)<.01)&(abs(z)>37)]*=[5.49,4.54,3.89]
                    if branch=='electric':
                        front=(abs(x+28.77)<.43)&(y<5.97)
                        colors[front]*=[4.1,3.69,3.21]
                idx=ix[None,:,:]+np.arange(len(r),dtype='i')[:,None,None]*len(p)
                itemname=labels[k]
                if key=='goods' and k=='food':
                    itemname={'LatheGeometry':'瓶罐与杯面','CylinderGeometry':'瓶盖与封口','ExtrudeGeometry':'三角饭团','BoxGeometry':'点心与包装'}.get(data['geo'][str(o['id'])]['name'],'货物')
                rough,metal=o['rough'],o['metal']
                if k=='glass':rough=.088;metal=.1
                if k=='food':rough=.454
                if k=='leaves':rough=.62
                surface(itemname,key,k,pos.reshape(-1,3),idx.reshape(-1,ix.shape[-1]),colors.reshape(-1,3),normals,branch,rough,metal,o.get('emission'))
    return data['lights'],data['views']
light_data,views=add_original()
gc.collect();log('geometry',stats)
def paving():
    center=[];dims=[];colors=[]
    rng=np.random.default_rng(557)
    corners=np.asarray([[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]],dtype='f')*.5
    quad=np.asarray([[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]],dtype='i')
    for left,right,low,high,top,span,depth,shop in [(-7,-3,-77,77,.084,.5,.72,False),(3.5,6.02,-77,77,.084,.504,.72,False),(6.01,12.421,-16.245,-3.755,.096,.84,.84,True)]:
        center.clear();dims.clear();colors.clear()
        for i in range(math.ceil((right-left)/span-.00001)):
            x=left+i*span;w=min(span,right-x)
            start=low if shop or i%2==0 else low-.5*depth
            while start<high-.003:
                a=max(start,low);b=min(high,start+depth);start+=depth
                if b-a<.009:continue
                center.append([x+w*.5,top-.014,(a+b)/2])
                dims.append([w-.006,.028,b-a-.006])
                c=np.array([.561,.496,.413] if shop else [.247,.216,.243])
                colors.append(c*(.97+.049*rng.random() if shop else .856+.253*rng.random()))
        pts=np.array(center,dtype='f')[:,None,:]+np.array(dims,dtype='f')[:,None,:]*corners
        idx=quad[None]+8*np.arange(len(center))[:,None,None]
        surface('店内 · 陶瓷地板' if shop else '步道 · 错缝铺装','tiles','marble' if shop else 'path',pts.reshape(-1,3),idx,np.repeat(colors,8,axis=0),rough=.273 if shop else .52,metal=.034,bevel=.005)
paving()
def sheet(w,h):
    a=np.arange(w*(h-1),dtype='i');a=a[(a%w)<w-1]
    return np.stack((a,a+w,a+w+1,a+1),axis=1)
def h2(a,b):
    u=a*F(.1031);u-=np.floor(u)
    v=b*F(.1031);v-=np.floor(v)
    q=u*(v+F(33.33))+v*(u+F(33.33))+u*(u+F(33.33))
    t=(u+q+v+q)*(u+q)
    return t-np.floor(t)
def smooth(v):
    return v*v*(3.-2.*v)
def field(u,v):
    a,b=np.floor(u),np.floor(v);s,t=smooth(u-a),smooth(v-b)
    return ((1.-t)*((1.-s)*h2(a,b)+s*h2(a+1,b))+
            t*((1.-s)*h2(a,b+1)+s*h2(a+1,b+1)))
def roadway():
    # Quads follow the depressions in the pavement. Surface normals and
    # roughness both respond to shallow pools near the two kerbs.
    w,h=131,3081
    x,z=np.meshgrid(np.linspace(-3,3.5,w,dtype='f'),np.linspace(-77,77,h,dtype='f'))
    n=field(1.31*x,1.31*z)*.49+field(x*4,z*4)*.24+field(x*13,z*13)*.17+field(x*39,z*39)*.10
    trough=np.exp(-abs(x-3.26)*3.)+np.exp(-abs(x+2.766)*3.)
    wet=smooth(np.clip((n+.137*trough-.456)/.23,0.,1.))
    grit=field(x*73.,z*73.)-.5
    ypos=-.002+(1.-wet)*((.6-n)*.0039+.00059*grit)
    pts=np.stack((x,ypos,z),axis=2).reshape(-1,3)
    value=(.095+.046*n+.061*grit)*(1.-.52*wet)
    tint=value.reshape(-1,1)*np.asarray([.92,.913,1.02],dtype='f')
    o=surface('雨上がり · 车道与积水','street','asphalt',pts,sheet(w,h),tint,rough=.521,metal=.062)
    wetness=o.data.attributes.new(name='Wetness',type='FLOAT',domain='POINT')
    wetness.data.foreach_set('value',wet.ravel())
    o['水膜控制']='Wetness · 0 干燥  /  1 积水'
    return float(np.max(ypos))
road_top=roadway()
def river():
    w,h=268,1487
    x,z=np.meshgrid(np.linspace(-30,-7,w,dtype='f'),np.linspace(-78,78,h,dtype='f'))
    # Cross currents break up the reflected windows. Use the same field
    # and phase as the live street, with small variations in local wind.
    t=18.336
    a=field(x*1.42+.28*t,z*.58+.45*t)-.5
    b=field(z*2.46-.51*t,x*4.3+.325*t)-.5
    c=field(x*3.97+.313*t,z*2.77-.47*t)-.5
    d=np.sin(z*3.4+x*.779-t*1.08+np.sin(x*.78+t*.34))
    wv=np.sin(4.28*x-.37*z+.813*t+np.sin(1.44*z-.74*x)+a*3.45)
    gust=field(x*.371+7.348,z*.277-1.265)-.5
    ripple=(.041*a+.013*b+.004*c+.0036*wv)*(1+.75*gust)+.0029*d
    v=np.stack([x,ripple-.96,z],axis=2).reshape(-1,3)
    o=surface('星川 · 波面','water','river',v,sheet(w,h),[.019,.046,.084],rough=.104,metal=.456)
    o['平面高度']=-.96
    return float(np.max(v[:,1]))
water_top=river()
def heavens():
    with np.load(OUT/'sky-mesh.npz') as g:
        surface('天穹 · 银河和暮色云层','sky','cloud',g['v'],g['i'].reshape(-1,6)[:,[0,1,5,2]],g['c'])
        surface('星辰 · 独立几何星点','sky','star',g['star'],g['idx'].reshape(-1,6)[:,[0,1,2,5]],g['tint'])
heavens()
gc.collect()
log('total',stats)
def light(name,kind,pos,power,col=(1.,1.,1.),aim=None,spread=.28,cast=True):
    data=bpy.data.lights.new(name,kind);data.color=col;data.energy=power;data.use_shadow=cast
    if kind=='POINT':data.shadow_soft_size=spread
    elif kind=='AREA':
        data.shape='RECTANGLE';data.size=spread[0];data.size_y=spread[1]
    elif kind=='SUN':data.angle=.184
    o=obj(name,data,'lights',point(pos))
    if aim is not None:o.rotation_euler=(Vector(point(aim))-o.location).to_track_quat('-Z','Y').to_euler()
    return o
for (x,y,z),c,power,radius in light_data:
    moving=abs(z+40.5)<.01 and abs(y-5.57)<.01
    fac=1. if moving else 1.581 if x<0 else .915 if z>4.76 or z< -23.746 else .64 if x<5.75 else .84
    label='行车灯' if moving else '步道灯' if x<0 else '车站照明' if z>6.82 else '巷口门灯' if z>4.76 else '咖啡店照明' if z< -23.746 else '店内照明' if x>5.75 else '檐下照明'
    l=light(label,'POINT',(x,y,z),4*pi*power*fac,c,spread=.323)
    l.data.use_custom_distance=True;l.data.cutoff_distance=radius
    if moving:l.parent=anchors['electric'];l.location-=l.parent.location
light('薄暮的直射光','SUN',(-6,7,-6),1.216,(1.,.534,.436),(0,0,0))
light('天空漫射','SUN',(10,21,4),.576,(.544,.674,1.),(0,0,0),cast=False)
for z in range(-68,70,14):
    light('街道灯 · 乳白灯罩','AREA',(-2.605,4.838,z),181 if -40<z<25 else 226,(1.,.753,.459),(-2.614,0,z),(.697,.285),cast=-28<z<26)
for z in (-12.82,-7.18):
    light('招牌灯','AREA',(5.062,3.604,z),76,(.628,.874,1.),(2.87,.151,z),(5.46,.85))
    light('橱窗余光','AREA',(5.79,1.83,z),32,(1.,.847,.654),(4.,.149,z),(4.682,2.14))
for z in (1,-20):
    light('格子窗与和纸','AREA',(5.629,1.647,z),94,(1.,.416,.123),(4.073,.129,z),(6.52,2.077))
    light('提灯','POINT',(5.139,2.139,z+(2.85 if z==1 else -2.94)),21,(1.,.164,.04),spread=.24)
for z in (-15.62,-4.38):
    light('售货机灯带','AREA',(4.491,1.496,z),8.854,(.642,.82,1.),(4.11,.681,z),(.722,.681))
for z in range(-40,38,7):
    light('栏杆灯','POINT',(-6.45,.714,z-3.3),8.16,(1.,.733,.427),spread=.22,cast=False)
for z in (-42,40):
    light('桥下照明','AREA',(0.,2.935,z),160,(1.,.847,.654),(0.,.12,z),(11.2,2.219))
light('星川橋候车亭','AREA',(4.588,2.485,9.732),58,(1.,.741,.429),(4.979,.49,9.732),(.212,2.81))
light('水音 · 店招灯','AREA',(5.029,3.799,-25.864),32,(1.,.602,.294),(5.72,3.366,-25.864),(.18,2.175))
light('水音 · 吧台灯','AREA',(6.184,2.167,-25.864),52,(1.,.614,.291),(5.112,.814,-25.864),(.28,2.587))
def probe(name,location,scale,direction,distance):
    p=bpy.data.lightprobes.new(name,'PLANE');p.influence_distance=distance;p.clip_start=.0005
    e=obj(name,p,'lights',point(location));e.scale=scale
    if direction=='store':e.rotation_euler=(0,-pi/2,0)
    return e
# Leave the crests and the raised asphalt below the clip plane. Otherwise
# the mirror sees the back of its own mesh instead of the buildings above.
probe('水面反射',(-18.5,water_top+.0025,0),(11.53,78.04,1),'water',.264)
probe('湿路反射',(.25,road_top+.0025,0),(3.28,77.04,1),'wet',.173)
probe('橱窗反射',(5.976,1.573,-10),(1.509,6.044,1),'store',.236)
def camera(name,values):
    x,y,z,yaw,pitch,fov=values
    cam=bpy.data.cameras.new(name);o=obj(name,cam,'views',(x,-z,y))
    cam.sensor_fit='VERTICAL';cam.sensor_height=24
    cam.lens=12/math.tan(fov*pi/360)
    cam.clip_start=.035;cam.clip_end=447.;cam.passepartout_alpha=1.
    cam.display_size=.374
    o.rotation_euler=(pi/2+pitch,0,yaw)
    return o
scene.camera=camera('01   雨后的街口',[-.69,1.611,.79,-.232,.29,70])
camera('02   ホシマート',[-1.48,1.62,-4.34,-.971,.143,65])
camera('03   电车与河岸',[-5.59,1.703,-15.52,.689,.216,67])
camera('04   暖帘',[3.41,1.69,4.39,-1.125,.19,73])
camera('05   银河',[-.78,1.62,-6.781,-.432,.999,70])
camera('06   便利店里面',[9.09,1.697,-10,1.479,-.071,68])
camera('07   自助收银台',[7.55,1.704,-9.744,-.115,-.235,67])
camera('08   售货机',[3.41,1.698,-4.18,-1.464,-.249,68])
camera('09   星川橋候车亭',views[10]+[67])
camera('10   喫茶 水音',views[11]+[66])
camera('11   巷口邮筒',[2.772,1.602,5.958,-1.176,-.163,64])
camera('12   北口过街道',[.958,1.602,-23.632,-1.171,.11,66])
scene.use_nodes=True
ct=scene.node_tree;ct.nodes.clear()
render=ct.nodes.new('CompositorNodeRLayers');render.location=(-420,220)
bloom=ct.nodes.new('CompositorNodeGlare');bloom.glare_type='FOG_GLOW'
bloom.quality='HIGH';bloom.mix=-.295;bloom.threshold=.807;bloom.size=8;bloom.location=(-115,245)
out=ct.nodes.new('CompositorNodeComposite');out.location=(205,250)
ct.links.new(render.outputs['Image'],bloom.inputs['Image']);ct.links.new(bloom.outputs[0],out.inputs[0])
for sc in bpy.data.screens:
    for a in sc.areas:
        if a.type!='VIEW_3D':continue
        sp=a.spaces.active;sp.clip_start=.035;sp.clip_end=476
        sp.region_3d.view_perspective='CAMERA';sp.region_3d.view_camera_zoom=10
        sp.overlay.show_overlays=False
        sp.shading.color_type='VERTEX'
        # Blender resets RENDERED to flat SOLID when a saved file is opened.
        # Use the persistent EEVEE material view with this scene's own world
        # and lights, including the compositor in camera view.
        sp.shading.type='MATERIAL'
        sp.shading.use_scene_lights=True
        sp.shading.use_scene_world=True
        sp.shading.use_scene_lights_render=True
        sp.shading.use_scene_world_render=True
        sp.shading.use_compositor='CAMERA'
        sp.show_gizmo=False
        sp.camera=scene.camera
notes=bpy.data.texts.new('星川  ·  阅读说明')
notes.write('''星川 · 雨あがり

使用 Blender 4.3 制作。单位为米。集合按街区、商店、电车和场景组件划分。
相机 01 为街口，03 为电车和河面。小键盘 0 切换相机视角。Alt+Z 用于切换 X 光显示。
材质预览启用场景灯光和世界环境。在三维视图按 Z 选择「渲染」可查看 EEVEE 最终光影。
按 Shift+Alt+Z 可开关叠加层，或从大纲视图选择模型。
选中“自动门 · Opening”空物体，在自定义属性中调节 Opening，可联动两扇滑门。
“电车 · Move along X”控制整列电车，沿 X 轴移动即可调整位置。

所有表面使用几何体、顶点色与着色节点。网格的颜色属性称作 Pigment。
「雨上がり · 车道与积水」网格的 Wetness 属性控制水膜、粗糙度与微表面法线。
无外部图像依赖。天空为带顶点颜色的几何天穹，星点是单独的几何面。
EEVEE 启用实时光线追踪，设有水面、路面、玻璃反射探针。相机视图使用光晕合成。
该文件保留可直接编辑的静态造型和灯光，交互漫游与动态着色逻辑在配套 HTML 中运行。
''')
scene['Mesh faces']=int(stats['faces'])
scene['Triangles']=int(stats['triangles'])
scene['Scene units']='m'
scene['Original assets']='Hoshikawa'
for filename in ('NOTO-LICENSE.txt','THREE-LICENSE.txt'):
    t=bpy.data.texts.new(filename);t.write(Path(filename).read_text())
assert not [img for img in bpy.data.images if img.source=='FILE']
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Hoshikawa.blend'),compress=True)
log('saved',len(bpy.data.meshes),len(bpy.data.materials),len(bpy.data.images))
