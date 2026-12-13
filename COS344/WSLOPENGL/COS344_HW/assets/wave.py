import bpy
import math

# Load your texture image and create material
img = bpy.data.images.load("/home/willem/Documents/Third Year/COS 344/HA/Objects/wood.jpg")

mat = bpy.data.materials.new(name="StrutMaterial")
mat.use_nodes = True
nodes = mat.node_tree.nodes
nodes.clear()

tex_node = nodes.new(type='ShaderNodeTexImage')
tex_node.image = img
tex_node.location = (-300, 0)

bsdf_node = nodes.new(type='ShaderNodeBsdfPrincipled')
bsdf_node.location = (0, 0)

output_node = nodes.new(type='ShaderNodeOutputMaterial')
output_node.location = (300, 0)

links = mat.node_tree.links
links.new(tex_node.outputs['Color'], bsdf_node.inputs['Base Color'])
links.new(bsdf_node.outputs['BSDF'], output_node.inputs['Surface'])

# Parameters for struts
num_struts = 25
strut_spacing = 0.6
strut_width = 0.2
strut_depth = 0.3
wave_height = 4.0

# Delete existing struts named "Strut_"
bpy.ops.object.select_all(action='DESELECT')
for obj in bpy.data.objects:
    if "Strut_" in obj.name:
        obj.select_set(True)
bpy.ops.object.delete()

for i in range(num_struts):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(i * strut_spacing, 0, 0))
    strut = bpy.context.active_object
    strut.name = f"Strut_{i}"

    # Shift geometry so bottom is at origin
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.transform.translate(value=(0, 0, 0.5))
    bpy.ops.object.mode_set(mode='OBJECT')

    peak = num_struts // 2
    wave_factor = i / peak if i <= peak else (num_struts - i) / peak
    strut_height = 1.0 + wave_factor * wave_height

    strut.scale = (strut_width, strut_depth, strut_height)
    strut.location.z = 0

    # Assign the material with texture
    if strut.data.materials:
        strut.data.materials[0] = mat
    else:
        strut.data.materials.append(mat)

