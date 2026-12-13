import bpy
import bmesh
import math

# Parameters
outer_radius = 10.0       # Outer dome radius
thickness = 0.5           # Shell thickness
length = 30.0             # Dome length
height_scale = 0.3        # Flattening factor
segments = 64             # Smoothness

# Cleanup
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

# Create mesh and object
mesh = bpy.data.meshes.new("ClosedSemiDome")
obj = bpy.data.objects.new("ClosedSemiDome", mesh)
bpy.context.collection.objects.link(obj)
bm = bmesh.new()

# Build outer and inner arcs
outer_verts = []
inner_verts = []
for i in range(segments + 1):
    angle = math.pi * i / segments
    y = outer_radius * math.cos(angle)
    z = outer_radius * math.sin(angle) * height_scale
    outer_verts.append(bm.verts.new((0, y, z)))

    r_inner = outer_radius - thickness
    y2 = r_inner * math.cos(angle)
    z2 = r_inner * math.sin(angle) * height_scale
    inner_verts.append(bm.verts.new((0, y2, z2)))

bm.verts.ensure_lookup_table()

# Side wall faces
faces = []
for i in range(segments):
    f = bm.faces.new([
        outer_verts[i],
        outer_verts[i + 1],
        inner_verts[i + 1],
        inner_verts[i]
    ])
    faces.append(f)

# Extrude shell along X
bmesh.ops.recalc_face_normals(bm, faces=faces)
geom = bmesh.ops.extrude_face_region(bm, geom=faces)["geom"]
bmesh.ops.translate(bm, vec=(length, 0, 0), verts=[v for v in geom if isinstance(v, bmesh.types.BMVert)])

# Bridge side edges (start and end caps)
bm.faces.ensure_lookup_table()
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0001)

# Get boundary edges for front and back openings
boundaries = [e for e in bm.edges if e.is_boundary]

# Use `edge_loops_from_edges` to find loops
loops = bmesh.ops.find_doubles(bm, verts=bm.verts, dist=0.0001)   # Deprecated – instead:

# Workaround: bridge two boundary loops (front and back)
loops = []
seen = set()
for edge in boundaries:
    for vert in edge.verts:
        if vert not in seen:
            loop = bmesh.ops.region_extend(bm, geom=[vert])["geom"]
            loops.append([v for v in loop if isinstance(v, bmesh.types.BMVert)])
            seen.update(loop)
        if len(loops) == 2:
            break
    if len(loops) == 2:
        break

# If we successfully found both ends, bridge them
if len(loops) == 2:
    bmesh.ops.bridge_loops(bm, edges=[e for e in boundaries])

# Fill front and back with faces
# Create loops manually to fill
def cap_end(verts_loop):
    face = bmesh.ops.contextual_create(bm, geom=verts_loop)["faces"]
    return face

# Get vertices at each cap
start_cap_verts = [v for v in bm.verts if abs(v.co.x) < 1e-5]
end_cap_verts = [v for v in bm.verts if abs(v.co.x - length) < 1e-5]

# Sort them in circular order (roughly)
start_cap_verts = sorted(start_cap_verts, key=lambda v: math.atan2(v.co.z, v.co.y))
end_cap_verts = sorted(end_cap_verts, key=lambda v: math.atan2(v.co.z, v.co.y))

cap_end(start_cap_verts)
cap_end(end_cap_verts)

# Finish
bm.to_mesh(mesh)
bm.free()

# Smooth shading
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.ops.object.shade_smooth()

