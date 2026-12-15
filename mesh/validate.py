"""Open the saved model in Blender, check its mesh data, lights and controls.
All temporary diagnostic edits stay in memory. The .blend file is not saved.
"""
import bpy
import numpy as np
from collections import Counter
from mathutils import Vector
s=bpy.context.scene
obs=[o for o in s.objects if o.type=='MESH']
stats=Counter(objects=len(obs),materials=len(bpy.data.materials),collections=len(bpy.data.collections),
              cameras=len(bpy.data.cameras),probes=len(bpy.data.lightprobes),
              lights=len(bpy.data.lights),images=len(bpy.data.images))
def values(seq,name,width=1,dtype='f'):
    a=np.empty(len(seq)*width,dtype=dtype)
    seq.foreach_get(name,a)
    assert np.isfinite(a).all(),name
    return a if width==1 else a.reshape(-1,width)
def mesh_check(o):
    m=o.data
    assert len(m.uv_layers)==0 and 'Pigment' in m.color_attributes, o.name
    assert len(m.materials)==1 and m.materials[0].use_nodes
    assert m.color_attributes['Pigment'].domain=='POINT'
    assert len(m.color_attributes['Pigment'].data)==len(m.vertices)
    stats['vertices']+=len(m.vertices);stats['faces']+=len(m.polygons)
    stats['custom normals']+=int(m.has_custom_normals)
    count=values(m.polygons,'loop_total',1,'i')
    stats['quads']+=int(np.sum(count==4))
    stats['triangles']+=int((count-2).sum())
    assert count.min()>=3
    idx=values(m.loops,'vertex_index',1,'i')
    assert idx.min()>=0 and idx.max()<len(m.vertices)
    assert len(idx)==count.sum()
    values(m.vertices,'co',3)
    values(m.vertices,'normal',3)
    values(m.color_attributes['Pigment'].data,'color',4)
    face_normals=values(m.polygons,'normal',3)
    assert (np.sum(face_normals*face_normals,axis=1)>.99).all(),o.name
    corners=values(m.corner_normals,'vector',3)
    assert len(corners)==len(idx)
    stats['corner normals']+=len(corners)
    # A valid split normal must have unit length and lie in the same
    # hemisphere as its own face. Check stored data after re-opening.
    assert (abs(np.sum(corners*corners,axis=1)-1.)<.001).all(),o.name
    agreement=np.sum(corners*np.repeat(face_normals,count,axis=0),axis=1)
    assert agreement.min()>=-.0001,(o.name,float(agreement.min()))
    assert np.isfinite(np.array(o.matrix_world)).all()
    assert not m.validate(verbose=False,clean_customdata=False),o.name
for o in obs:mesh_check(o)
for m in bpy.data.materials:
    assert all(n.type not in ('TEX_IMAGE','TEX_ENVIRONMENT') for n in m.node_tree.nodes)
    assert any(n.type=='OUTPUT_MATERIAL' and n.inputs[0].is_linked for n in m.node_tree.nodes)
assert len(bpy.data.images)==len(bpy.data.libraries)==0
assert all(light.energy>0 for light in bpy.data.lights)
assert s.eevee.use_raytracing and s.eevee.ray_tracing_options.resolution_scale=='1'
assert s.eevee.ray_tracing_options.screen_trace_quality==1 and s.eevee.taa_render_samples>=128
assert s.render.resolution_percentage==100 and not s.animation_data
assert stats['faces']==s['Mesh faces'] and stats['triangles']==s['Triangles']
assert stats['probes']==3 and all(p.type=='PLANE' for p in bpy.data.lightprobes)
assert {o.name for o in s.objects if o.type=='LIGHT_PROBE'}=={'水面反射','湿路反射','橱窗反射'}
# The road and river must be entirely on the far side of the planar capture
# clip, including the highest wave. A plane within the surface can end up
# reflecting the back of the road and obscure the lights on the other side.
def probe_bounds(name,obj,one_sided):
    probe=bpy.data.objects[name]
    local=probe.matrix_world.inverted()@obj.matrix_world
    bounds=np.array([local@Vector(p) for p in obj.bound_box])
    assert np.abs(bounds[:,:2]).max()<=1.00001,(name,obj.name)
    assert np.abs(bounds[:,2]).max()<probe.data.influence_distance,(name,obj.name)
    if one_sided:
        clearance=-bounds[:,2].max()-probe.data.clip_start
        assert 0<clearance<.01,(name,clearance)
        print('MIRROR',name,'clip clearance',round(clearance*1000,3),'mm',flush=True)
probe_bounds('湿路反射',bpy.data.objects['雨上がり · 车道与积水'],True)
probe_bounds('水面反射',bpy.data.objects['星川 · 波面'],True)
panes=[o for o in obs if o.data.materials[0].name.startswith('橱窗')]
assert len(panes)==4
for o in panes:probe_bounds('橱窗反射',o,False)
print('EDITOR',stats,flush=True)
road=bpy.data.objects['雨上がり · 车道与积水'].data
wet=values(road.attributes['Wetness'].data,'value')
assert wet.min()==0 and wet.max()==1 and wet.std()>.2
print('ROAD',len(wet),'vertices',float(wet.mean()),flush=True)
ctrl=bpy.data.objects['自动门 · Opening']
doors=[bpy.data.objects[n] for n in ('北门扇','南门扇')]
assert all(len(d.children)>=2 for d in doors)
initial=[o.matrix_world.translation.copy() for o in doors]
for fraction in [.5,1.,0.]:
    ctrl['Opening']=fraction;ctrl.update_tag()
    bpy.context.view_layer.update()
    for sign,p,o in zip([1,-1],initial,doors):
        assert (o.matrix_world.translation-p-Vector((0,sign*1.395*fraction,0))).length<.0005
print('DOORS',[(o.name,len(o.children)) for o in doors],'1.395 m per leaf',flush=True)
train=bpy.data.objects['电车 · Move along X']
head=bpy.data.objects['行车灯']
assert head.parent==train
test=[head]+[o for o in train.children if o.type=='MESH']
assert len(test)>2
start=[o.matrix_world.translation.copy() for o in test]
train.location.x+=3.45
bpy.context.view_layer.update()
for p,o in zip(start,test):
    assert (o.matrix_world.translation-p-Vector((3.45,0,0))).length<.0005
train.location.x-=3.45;bpy.context.view_layer.update()
print('TRAIN',len(test),'moving parts with lamp',flush=True)
print('PROBES',s.render.engine,[o.name for o in s.objects if o.type=='LIGHT_PROBE'],flush=True)
print('CAMERA',s.camera.location[:],(s.camera.matrix_world.to_quaternion()@Vector((0.,0.,-1.)))[:],flush=True)
