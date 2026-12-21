"""
Builds the 3D construction site used as the login page background
(src/app/login/towerScene.ts) and exports it for the web.

Run in a separate, background Blender (never touches an open project):

    D:\\Tools\\Blender\\blender.exe --background --factory-startup \
        --python scripts/blender/build_login_site.py -- public/models

Outputs (in the folder given after "--"):
    buildora-site.glb      geometry, one object per floor and part, named for the web animation
    buildora-site-ao.jpg   baked ambient occlusion (soft contact shading), mapped on the "AO" UV set

Coordinates: Blender Z is up and -Y faces the camera; glTF export converts to three.js
(x, y, z) = (x, z, -y). Dimensions must stay in sync with the constants in towerScene.ts.
"""

import math
import os
import random
import sys
import time

import bmesh
import bpy
from mathutils import Matrix, Vector

T0 = time.time()
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT_DIR = os.path.abspath(argv[0] if argv else "public/models")
BAKE = "--no-bake" not in argv
AO_SIZE = 2048
os.makedirs(OUT_DIR, exist_ok=True)

rng = random.Random(20261221)

# ---- shared dimensions (keep in sync with towerScene.ts) ----
FLOORS = 14
FH = 1.7
GLASS_FLOORS = 12
W = 12.0  # x
D = 9.0  # y (three.js z)
SLAB = 0.22
CLEAR = FH - SLAB
ROOF = FLOORS * FH


def log(msg):
    print(f"[build {time.time() - T0:6.1f}s] {msg}", flush=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COL = bpy.data.collections.new("BuildoraSite")
scene.collection.children.link(COL)

# ---------------------------------------------------------------- materials


def lin(hexstr):
    h = hexstr.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


MATS = {}


def mat(name, color, rough=0.6, metal=0.0, emit=None, strength=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*lin(color), 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if emit:
        p.inputs["Emission Color"].default_value = (*lin(emit), 1)
        p.inputs["Emission Strength"].default_value = strength
    if alpha < 1:
        p.inputs["Alpha"].default_value = alpha
    MATS[name] = m
    return m


# Names matter: towerScene.ts swaps in its own tuned material per name.
mat("Concrete", "#d6cfc4", 0.85)
mat("Column", "#cbc4b8", 0.9)
mat("Core", "#a8a199", 0.9)
mat("Glass", "#9ec2dc", 0.02, alpha=0.5)
mat("Frame", "#3a4048", 0.35, 0.7)
mat("Fin", "#e9e7e2", 0.4, 0.2)
mat("RoomLit", "#2a1d14", 0.8, emit="#ffa340", strength=1.5)
mat("RoomDark", "#2a2826", 0.9)
mat("Partition", "#8d8780", 0.9)
mat("FloorFinish", "#9a8f82", 0.7)
mat("Desk", "#b08a62", 0.6)
mat("Furniture", "#2b2b2e", 0.7)
mat("Screen", "#111418", 0.3)
mat("Pot", "#e6e1d8", 0.6)
mat("Leaf", "#4f7a36", 0.8)
mat("CeilingLight", "#fff0d4", 0.5, emit="#fff0d4", strength=8)
mat("RailGlass", "#d8ebf5", 0.05, alpha=0.3)
mat("Steel", "#5d6168", 0.45, 0.8)
mat("Timber", "#b98a55", 0.8)
mat("ScreenMesh", "#f08a1c", 0.7, alpha=0.6)
mat("ScreenFrame", "#2d3136", 0.5, 0.7)
mat("Signage", "#ffffff", 0.5)
mat("Rebar", "#6b4a35", 0.6, 0.4)
mat("CraneYellow", "#f2a900", 0.5, 0.35)
mat("CabWhite", "#eceff2", 0.5)
mat("WindowDark", "#1b232c", 0.1, 0.3)
mat("Counterweight", "#9a958d", 0.9)
mat("BeamSteel", "#b8481c", 0.45, 0.4)
mat("Container", "#e8ecef", 0.6, 0.2)
mat("ContainerBlue", "#2f5d8a", 0.6, 0.2)
mat("Hoarding", "#f4f1ea", 0.7)
mat("Orange", "#f97316", 0.6)
mat("Block", "#a9a39a", 0.9)
mat("Sand", "#c9ab7c", 1.0)
mat("Bark", "#5b4433", 0.9)
mat("LeafLight", "#6f9440", 0.8)
mat("LeafDark", "#3a5c2a", 0.85)
mat("PalmLeaf", "#5c8a34", 0.75)
mat("Coconut", "#6b4f2a", 0.8)
# Road surfaces: flat, huge and shadowed live on the web, so they skip the AO bake (see NO_BAKE).
mat("Asphalt", "#4a4c50", 0.95)
mat("LaneMark", "#e9e6dc", 0.8)
mat("Paving", "#b9b2a6", 0.9)
mat("Curb", "#d2ccc2", 0.85)
mat("Grass", "#6f8a45", 1.0)
# Cars
mat("PaintWhite", "#e9ebec", 0.3, 0.2)
mat("PaintSilver", "#a9adb2", 0.3, 0.6)
mat("PaintGrey", "#5a5f66", 0.35, 0.5)
mat("PaintBlack", "#1d1f22", 0.3, 0.4)
mat("PaintRed", "#a3201c", 0.3, 0.3)
mat("PaintBlue", "#24508a", 0.3, 0.4)
mat("CarPaint", "#ffffff", 0.3, 0.3)  # templates: recoloured per car on the web
mat("CarGlass", "#1a2229", 0.08, 0.4)
mat("Tyre", "#1b1b1c", 0.9)
mat("HeadLight", "#f3efe2", 0.2)
mat("TailLight", "#b3191b", 0.3)
mat("MixerDrum", "#e8e6e1", 0.45, 0.3)

# ---------------------------------------------------------------- mesh builder


class Part:
    """Accumulates boxes/tubes into one bmesh; finish() makes the object."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mats = []

    def _tag(self, verts, m):
        if m not in self.mats:
            self.mats.append(m)
        mi = self.mats.index(m)
        faces = set()
        for v in verts:
            faces.update(v.link_faces)
        for f in faces:
            f.material_index = mi

    def box(self, cx, cy, z0, sx, sy, sz, m, rz=0.0):
        r = bmesh.ops.create_cube(self.bm, size=1.0)
        M = Matrix.Translation((cx, cy, z0 + sz / 2)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Diagonal((sx, sy, sz, 1.0))
        bmesh.ops.transform(self.bm, matrix=M, verts=r["verts"])
        self._tag(r["verts"], MATS[m])

    def frustum(self, cx, cy, z0, sx, sy, sz, m, rz=0.0, front=0.0, back=0.0, side=0.0):
        """Box whose top face is pulled in: front/back along +x/-x, side on both y faces."""
        r = bmesh.ops.create_cube(self.bm, size=1.0)
        for v in r["verts"]:
            x, y, z = v.co.x * sx, v.co.y * sy, v.co.z * sz
            if z > 0:
                x = x - front if x > 0 else x + back
                y = y - side if y > 0 else y + side
            v.co = Vector((x, y, z + sz / 2))
        bmesh.ops.transform(self.bm, matrix=Matrix.Translation((cx, cy, z0)) @ Matrix.Rotation(rz, 4, "Z"), verts=r["verts"])
        self._tag(r["verts"], MATS[m])

    def tube(self, a, b, r, m, seg=6):
        a, b = Vector(a), Vector(b)
        d = b - a
        if d.length < 1e-6:
            return
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r, depth=d.length)
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        M = Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4()
        bmesh.ops.transform(self.bm, matrix=M, verts=res["verts"])
        self._tag(res["verts"], MATS[m])

    def blob(self, c, r, m, jitter=0.0, subdiv=2):
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=subdiv, radius=r)
        for v in res["verts"]:
            v.co = v.co * (1 + rng.uniform(-jitter, jitter)) + Vector(c)
        self._tag(res["verts"], MATS[m])

    def cone(self, c, r, h, m, seg=16):
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=0.02, depth=h)
        bmesh.ops.translate(self.bm, vec=Vector(c) + Vector((0, 0, h / 2)), verts=res["verts"])
        self._tag(res["verts"], MATS[m])

    def finish(self, origin=(0, 0, 0), bevel=0.0, smooth=False, parent=None):
        if not self.bm.verts:
            self.bm.free()
            return None
        origin = Vector(origin)
        bmesh.ops.translate(self.bm, vec=-origin, verts=self.bm.verts)
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        if smooth:
            for poly in me.polygons:
                poly.use_smooth = True
        ob = bpy.data.objects.new(self.name, me)
        ob.location = origin
        COL.objects.link(ob)
        if parent is not None:
            ob.parent = parent
        if bevel > 0:
            mod = ob.modifiers.new("Bevel", "BEVEL")
            mod.width = bevel
            mod.segments = 1
            mod.limit_method = "ANGLE"
        return ob


def empty(name, loc=(0, 0, 0), parent=None):
    ob = bpy.data.objects.new(name, None)
    ob.location = loc
    COL.objects.link(ob)
    if parent is not None:
        ob.parent = parent
    return ob


# ---------------------------------------------------------------- tower

FACES = [
    # name, axis along, fixed coordinate, bays, outward sign
    ("front", "x", -D / 2, 6, -1),
    ("back", "x", D / 2, 6, 1),
    ("west", "y", -W / 2, 4, -1),
    ("east", "y", W / 2, 4, 1),
]
COL_X = [-W / 2 + 0.3, -W / 6, W / 6, W / 2 - 0.3]
COL_Y = [-D / 2 + 0.3, D / 2 - 0.3]
BAY = 2.0
CORR = 1.55  # corridor wall offset from centre (y)


def at(axis, along, fixed, out, offset=0.0):
    """Point on a facade: 'along' the face, pushed 'offset' outward."""
    if axis == "x":
        return along, fixed + out * offset
    return fixed + out * offset, along


def sized(axis, along_len, depth):
    return (along_len, depth) if axis == "x" else (depth, along_len)


def build_floor(f):
    z0 = f * FH
    tag = f"F{f:02d}"

    cols = Part(f"{tag}_columns")
    for x in COL_X:
        for y in COL_Y:
            cols.box(x, y, z0, 0.42, 0.42, CLEAR, "Column")
    cols.finish((0, 0, z0), bevel=0.015)

    slab = Part(f"{tag}_slab")
    slab.box(0, 0, z0 + CLEAR, W + 0.6, D + 0.6, SLAB, "Concrete")
    slab.box(0, 0, z0 + CLEAR + SLAB - 0.02, W + 0.64, D + 0.64, 0.05, "Concrete")  # edge band lip
    slab.finish((0, 0, z0 + CLEAR), bevel=0.012)

    if f >= GLASS_FLOORS:
        build_open_floor(f, z0, tag)
        return

    # ----- curtain wall: glass and frames are separate objects (glass skips the AO bake)
    glass = Part(f"{tag}_glass")
    frames = Part(f"{tag}_frames")
    for name, axis, fixed, bays, out in FACES:
        length = W if axis == "x" else D
        bw = length / bays
        for k in range(bays):
            c = -length / 2 + bw * (k + 0.5)
            gx, gy = at(axis, c, fixed, out)
            sx, sy = sized(axis, bw - 0.05, 0.025)
            glass.box(gx, gy, z0 + 0.02, sx, sy, CLEAR - 0.04, "Glass")
            # sill, transom (guard height) and head rails
            for zz, hh in ((z0, 0.06), (z0 + 0.55, 0.04), (z0 + CLEAR - 0.06, 0.06)):
                fx, fy = at(axis, c, fixed, out, 0.02)
                sx, sy = sized(axis, bw, 0.09)
                frames.box(fx, fy, zz, sx, sy, hh, "Frame")
        for k in range(bays + 1):
            e = -length / 2 + bw * k
            fx, fy = at(axis, e, fixed, out, 0.03)
            sx, sy = sized(axis, 0.05, 0.1)
            frames.box(fx, fy, z0, sx, sy, CLEAR, "Frame")
            # vertical sun fins on the front and east faces, every other mullion
            if name in ("front", "east") and k % 2 == 0:
                fx, fy = at(axis, e, fixed, out, 0.33)
                sx, sy = sized(axis, 0.06, 0.55)
                frames.box(fx, fy, z0 - SLAB, sx, sy, FH, "Fin")
    glass.finish((0, 0, z0))
    frames.finish((0, 0, z0), bevel=0.006)

    # ----- interior: core, corridor walls (lit or dark per bay), partitions, furniture
    inner = Part(f"{tag}_interior")
    lights = Part(f"{tag}_lights")
    inner.box(0, 0, z0, W - 0.1, D - 0.1, 0.015, "FloorFinish")
    inner.box(0, 0, z0, 3.4, 2.6, CLEAR, "Core")

    if f == 0:
        # Lobby: open plan, all lit, reception desk
        for side in (-1, 1):
            inner.box(0, side * CORR, z0, W - 0.3, 0.06, CLEAR, "RoomLit")
        inner.box(0, -2.7, z0, 3.2, 0.6, 0.55, "Desk")
        inner.box(0, -2.7, z0 + 0.55, 3.3, 0.7, 0.04, "Furniture")
        for x in (-4.8, 4.8):
            inner.box(x, -3.6, z0, 0.3, 0.3, 0.3, "Pot")
            inner.blob((x, -3.6, z0 + 0.55), 0.32, "Leaf", 0.15)
        for k in range(6):
            cx = -W / 2 + BAY * (k + 0.5)
            for side in (-1, 1):
                lights.box(cx, side * 2.95, z0 + CLEAR - 0.035, 1.3, 0.5, 0.03, "CeilingLight")
    else:
        for side in (-1, 1):  # -1 = front zone, +1 = back zone
            for k in range(6):
                cx = -W / 2 + BAY * (k + 0.5)
                lit = rng.random() < 0.4
                inner.box(cx, side * CORR, z0, BAY, 0.06, CLEAR, "RoomLit" if lit else "RoomDark")
                if lit:
                    lights.box(cx, side * 2.95, z0 + CLEAR - 0.035, 1.3, 0.5, 0.03, "CeilingLight")
                # desk facing the window, chair behind it, screen, sometimes a plant
                dx = cx + rng.uniform(-0.35, 0.35)
                dy = side * (D / 2 - 1.05)
                inner.box(dx, dy, z0 + 0.36, 0.9, 0.42, 0.035, "Desk")
                for px in (-0.43, 0.43):
                    inner.box(dx + px, dy, z0, 0.035, 0.42, 0.36, "Furniture")
                inner.box(dx, dy - side * 0.1, z0 + 0.395, 0.32, 0.02, 0.19, "Screen")
                inner.box(dx, dy - side * 0.4, z0 + 0.2, 0.22, 0.22, 0.04, "Furniture")
                inner.box(dx, dy - side * 0.52, z0 + 0.2, 0.22, 0.03, 0.27, "Furniture")
                inner.box(dx, dy - side * 0.4, z0, 0.03, 0.03, 0.2, "Furniture")
                if rng.random() < 0.35:
                    px = cx + BAY / 2 - 0.25
                    py = side * (D / 2 - 0.4)
                    inner.box(px, py, z0, 0.16, 0.16, 0.18, "Pot")
                    inner.blob((px, py, z0 + 0.32), 0.17, "Leaf", 0.2, 1)
            for k in range(1, 6):
                x = -W / 2 + BAY * k
                inner.box(x, side * 2.95, z0, 0.05, 2.8, CLEAR, "Partition")
        for sx in (-1, 1):
            lit = rng.random() < 0.4
            inner.box(sx * (W / 2 - 1.6), 0, z0, 0.06, 3.0, CLEAR, "RoomLit" if lit else "RoomDark")
            if lit:
                lights.box(sx * (W / 2 - 0.9), 0, z0 + CLEAR - 0.035, 0.5, 2.4, 0.03, "CeilingLight")
    inner.finish((0, 0, z0))
    lights.finish((0, 0, z0))

    # ----- balconies on the west face
    if f >= 1:
        ox = -W / 2 - 0.3
        bal = Part(f"{tag}_balcony")
        bal.box(ox - 0.7, 0, z0 - 0.16, 1.4, 6.5, 0.16, "Concrete")
        for y in [-3.2 + i * 1.07 for i in range(7)]:
            bal.box(ox - 1.38, y, z0, 0.035, 0.035, 0.58, "Steel")
        bal.box(ox - 1.38, 0, z0 + 0.56, 0.06, 6.5, 0.035, "Steel")
        for y in (-3.24, 3.24):
            bal.box(ox - 0.7, y, z0 + 0.56, 1.4, 0.06, 0.035, "Steel")
        bal.finish((ox, 0, z0), bevel=0.008)
        bg = Part(f"{tag}_balconyglass")
        bg.box(ox - 1.38, 0, z0 + 0.04, 0.02, 6.4, 0.5, "RailGlass")
        for y in (-3.24, 3.24):
            bg.box(ox - 0.7, y, z0 + 0.04, 1.36, 0.02, 0.5, "RailGlass")
        bg.finish((ox, 0, z0))


def build_open_floor(f, z0, tag):
    """Top floors under construction: shoring props, timber bearers, edge protection."""
    props = Part(f"{tag}_props")
    xs = [-5.4 + i * 1.35 for i in range(9)]
    ys = [-3.9 + i * 1.3 for i in range(7)]
    for x in xs:
        for y in ys:
            props.tube((x, y, z0), (x, y, z0 + CLEAR - 0.08), 0.025, "Steel")
    for y in ys:
        props.box(0, y, z0 + CLEAR - 0.08, W - 0.6, 0.08, 0.07, "Timber")
    # edge protection rails around the slab below
    e = 0.12
    for (ax, ay, bx, by) in (
        (-W / 2 - 0.3 + e, -D / 2 - 0.3 + e, W / 2 + 0.3 - e, -D / 2 - 0.3 + e),
        (-W / 2 - 0.3 + e, D / 2 + 0.3 - e, W / 2 + 0.3 - e, D / 2 + 0.3 - e),
        (-W / 2 - 0.3 + e, -D / 2 - 0.3 + e, -W / 2 - 0.3 + e, D / 2 + 0.3 - e),
        (W / 2 + 0.3 - e, -D / 2 - 0.3 + e, W / 2 + 0.3 - e, D / 2 + 0.3 - e),
    ):
        for h in (0.3, 0.55):
            props.tube((ax, ay, z0 + h), (bx, by, z0 + h), 0.02, "Orange")
    props.finish((0, 0, z0))


for f in range(FLOORS):
    build_floor(f)
log("floors built")

# ----- roof starter bars
rebar = Part("Rebar")
for x in COL_X:
    for y in COL_Y:
        for dx, dy in ((-0.12, -0.12), (0.12, -0.12), (-0.12, 0.12), (0.12, 0.12)):
            rebar.tube((x + dx, y + dy, ROOF), (x + dx, y + dy, ROOF + 0.6), 0.016, "Rebar", 5)
rebar.finish((0, 0, ROOF))

# ----- climbing screens around the top floors, with the Buildora name on the front
SCREEN_Z0 = GLASS_FLOORS * FH - 0.35
SCREEN_Z1 = ROOF + 1.3
screens = Part("Screens")
screen_mesh = Part("ScreensMesh")
off = 0.3 + 0.25
for name, axis, fixed, bays, out in FACES:
    if name == "back":
        continue
    length = (W if axis == "x" else D) + 0.6
    n = int(round(length / 2.0))
    pw = length / n
    for k in range(n):
        c = -length / 2 + pw * (k + 0.5)
        for zz in (SCREEN_Z0, SCREEN_Z1 - 0.05, (SCREEN_Z0 + SCREEN_Z1) / 2):
            fx, fy = at(axis, c, fixed, out, off)
            sx, sy = sized(axis, pw - 0.06, 0.06)
            screens.box(fx, fy, zz, sx, sy, 0.05, "ScreenFrame")
        e = -length / 2 + pw * k + 0.03
        fx, fy = at(axis, e, fixed, out, off)
        screens.box(fx, fy, SCREEN_Z0, 0.06, 0.06, SCREEN_Z1 - SCREEN_Z0, "ScreenFrame")
        fx, fy = at(axis, c, fixed, out, off + 0.02)
        sx, sy = sized(axis, pw - 0.1, 0.01)
        screen_mesh.box(fx, fy, SCREEN_Z0 + 0.05, sx, sy, SCREEN_Z1 - SCREEN_Z0 - 0.1, "ScreenMesh")
    # catwalks behind the screens at each floor level
    for ff in range(GLASS_FLOORS, FLOORS + 1):
        fx, fy = at(axis, 0, fixed, out, off - 0.17)
        sx, sy = sized(axis, length, 0.3)
        screens.box(fx, fy, ff * FH - 0.04, sx, sy, 0.04, "Steel")
screens.finish((0, 0, SCREEN_Z0))
screen_mesh.finish((0, 0, SCREEN_Z0))

bpy.ops.object.text_add(location=(0, -D / 2 - off - 0.07, (SCREEN_Z0 + SCREEN_Z1) / 2 - 0.42))
txt = bpy.context.active_object
txt.data.body = "BUILDORA"
txt.data.size = 0.95
txt.data.extrude = 0.02
txt.data.align_x = "CENTER"
txt.rotation_euler = (math.radians(90), 0, 0)
txt.data.materials.append(MATS["Signage"])
bpy.ops.object.convert(target="MESH")
sign = bpy.context.active_object
sign.name = "ScreensSign"
for c in list(sign.users_collection):
    c.objects.unlink(sign)
COL.objects.link(sign)
log("top floors, screens and sign built")

# ----- podium, entrance canopy, steps
pod = Part("Podium")
pod.box(0, 0, -0.3, W + 2.4, D + 2.4, 0.3, "Concrete")
pod.box(0, -D / 2 - 1.6, -0.3, 4.6, 0.6, 0.15, "Concrete")
pod.box(0, -D / 2 - 0.3 - 0.85, 1.22, 4.4, 1.7, 0.08, "Fin")
for x in (-2.0, 2.0):
    pod.tube((x, -D / 2 - 1.9, 0), (x, -D / 2 - 1.9, 1.22), 0.035, "Steel")
pod.finish((0, 0, 0), bevel=0.01)

# ----- site props (behind the tower), standing on the ground (z = -0.3)
GL = -0.3
site = Part("SiteProps")


for i in range(4):
    px, py = 12 + (i % 2) * 0.75, 8.5 + (i // 2) * 0.75
    site.box(px, py, 0, 0.62, 0.62, 0.08, "Timber")
    site.box(px, py, 0.08, 0.56, 0.56, 0.42, "Block")
for i in range(12):
    yy = 12.6 + (i % 6) * 0.13
    zz = 0.12 + (i // 6) * 0.04
    site.tube((8, yy, zz), (13, yy, zz), 0.02, "Rebar", 5)
site.finish((0, 0, 0)).location.z = GL
log("podium and site props built")

# ----- finished compound wall around the site: painted panels between piers, plinth, coping and caps
mat("WallPaint", "#efe9de", 0.92)
mat("WallPier", "#e2dbcf", 0.9)
mat("WallCoping", "#bab3a7", 0.85)
mat("WallPlinth", "#7d776f", 0.95)
mat("WallBand", "#a39b8f", 0.9)
WALL_H, WALL_T, WALL_BAY = 0.9, 0.12, 1.6       # 1.8 m high at the tower's half scale, piers every 3.2 m
PIER, PIER_H = 0.22, 1.0
WALL_FRONT_Y = -27.1                            # side walls stop just behind the pavement hedge
wall = Part("BoundaryWall")


def wall_run(x0, y0, x1, y1):
    d = Vector((x1 - x0, y1 - y0))
    n = max(1, round(d.length / WALL_BAY))
    step = d.length / n
    rz = math.atan2(d.y, d.x)
    u = d.normalized()
    for i in range(n + 1):
        c = Vector((x0, y0)) + u * (i * step)
        wall.box(c.x, c.y, GL, PIER + 0.05, PIER + 0.05, 0.16, "WallPlinth", rz=rz)
        wall.box(c.x, c.y, GL, PIER, PIER, PIER_H, "WallPier", rz=rz)
        wall.box(c.x, c.y, GL + PIER_H, PIER + 0.06, PIER + 0.06, 0.045, "WallCoping", rz=rz)
        wall.box(c.x, c.y, GL + PIER_H + 0.045, PIER - 0.02, PIER - 0.02, 0.02, "WallCoping", rz=rz)
        if i == n:
            break
        m = c + u * (step / 2)
        span = step - PIER
        wall.box(m.x, m.y, GL, span, WALL_T + 0.04, 0.16, "WallPlinth", rz=rz)
        wall.box(m.x, m.y, GL + 0.16, span, WALL_T, WALL_H - 0.16, "WallPaint", rz=rz)
        wall.box(m.x, m.y, GL + 0.6, span, WALL_T + 0.012, 0.025, "WallBand", rz=rz)
        wall.box(m.x, m.y, GL + WALL_H, span, WALL_T + 0.06, 0.04, "WallCoping", rz=rz)


wall_run(-26.0, 17.0, 26.0, 17.0)
wall_run(-26.0, 17.0, -26.0, WALL_FRONT_Y)
wall_run(26.0, 17.0, 26.0, WALL_FRONT_Y)
wall.finish((0, 0, 0), bevel=0.006)# ----- the approach: lawn, forecourt, a curved drive out to the main road, a footpath
ROAD_Y0, ROAD_Y1 = -30.2, -36.8           # carriageway (three.js z 30.2..36.8)
PAVE_Y = -28.3                             # site-side pavement starts here
FORE_X, FORE_Y0, FORE_Y1 = 6.5, -6.4, -12.5  # forecourt half-width and depth
DRIVE_W = 3.4
DRIVE_PTS = ((0, -12.0), (0, -19.5), (-12.5, -18.5), (-12.5, ROAD_Y0 + 0.05))
DRIVE_GAP = (-16.0, -9.0)                  # where the drive crosses the pavement
PATH_W = 1.4
PATH_PTS = ((5.2, -12.2), (6.0, -19.0), (11.5, -21.0), (11.5, PAVE_Y + 0.05))
PATH_GAP = (10.5, 12.5)


def bezier(pts, n):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = pts
    out = []
    for i in range(n + 1):
        t = i / n
        a, b, c, d = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3
        out.append(Vector((a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3)))
    return out


def ribbon(part, pts, width, z0, z1, m, offset=0.0):
    """Flat strip of the given width along a polyline (top and both sides), optionally offset sideways."""
    bm = part.bm
    rows = []
    for i, p in enumerate(pts):
        a = pts[max(i - 1, 0)]
        b = pts[min(i + 1, len(pts) - 1)]
        t = (b - a).normalized()
        nrm = Vector((-t.y, t.x))
        c = p + nrm * offset
        l, r = c + nrm * (width / 2), c - nrm * (width / 2)
        rows.append([bm.verts.new((l.x, l.y, z1)), bm.verts.new((r.x, r.y, z1)),
                     bm.verts.new((l.x, l.y, z0)), bm.verts.new((r.x, r.y, z0))])
    new = []
    for i in range(len(rows) - 1):
        A, B = rows[i], rows[i + 1]
        new += [A[0], A[1], A[2], A[3]]
        bm.faces.new((A[0], A[1], B[1], B[0]))   # top
        bm.faces.new((A[2], A[0], B[0], B[2]))   # left side
        bm.faces.new((A[1], A[3], B[3], B[1]))   # right side
    new += rows[-1]
    part._tag(new, MATS[m])


ground = Part("Approach")
ground.box(0, (FORE_Y0 + PAVE_Y) / 2, GL, 64, FORE_Y0 - PAVE_Y, 0.02, "Grass")                 # lawn
ground.box(0, (FORE_Y0 + FORE_Y1) / 2, GL, FORE_X * 2, FORE_Y0 - FORE_Y1, 0.06, "Paving")     # forecourt
for sx in (-1, 1):
    ground.box(sx * (FORE_X + 0.08), (FORE_Y0 + FORE_Y1) / 2, GL, 0.16, FORE_Y0 - FORE_Y1, 0.1, "Curb")
drive = bezier(DRIVE_PTS, 48)
ribbon(ground, drive, DRIVE_W, GL, GL + 0.05, "Asphalt")
for side in (-1, 1):
    ribbon(ground, [q for q in drive[2:] if q.y > PAVE_Y + 0.3], 0.16, GL, GL + 0.11, "Curb", offset=side * (DRIVE_W / 2 + 0.08))
ground.box(sum(DRIVE_GAP) / 2, (PAVE_Y + ROAD_Y0) / 2, GL, DRIVE_GAP[1] - DRIVE_GAP[0], PAVE_Y - ROAD_Y0, 0.045, "Asphalt")
path = bezier(PATH_PTS, 40)
ribbon(ground, path, PATH_W, GL, GL + 0.045, "Paving")
for side in (-1, 1):
    ribbon(ground, [q for q in path if q.y > PAVE_Y + 0.2], 0.08, GL, GL + 0.07, "Curb", offset=side * (PATH_W / 2 + 0.04))
ground.finish((0, 0, 0))

road = Part("Road")
road.box(0, (ROAD_Y0 + ROAD_Y1) / 2, GL, 320, ROAD_Y0 - ROAD_Y1, 0.03, "Asphalt")
for x in range(-158, 160, 6):  # dashed centre line
    road.box(x, (ROAD_Y0 + ROAD_Y1) / 2, GL + 0.03, 3.0, 0.14, 0.005, "LaneMark")
for y in (ROAD_Y0 - 0.35, ROAD_Y1 + 0.35):  # edge lines
    road.box(0, y, GL + 0.03, 320, 0.1, 0.005, "LaneMark")
# Site-side pavement and kerb, broken where the drive and the footpath meet them.
spans = [(-160.0, DRIVE_GAP[0]), (DRIVE_GAP[1], 160.0)]
for x0, x1 in spans:
    road.box((x0 + x1) / 2, (PAVE_Y + ROAD_Y0) / 2, GL, x1 - x0, PAVE_Y - ROAD_Y0, 0.14, "Paving")
    road.box((x0 + x1) / 2, ROAD_Y0 + 0.1, GL, x1 - x0, 0.2, 0.16, "Curb")
road.box(0, (ROAD_Y1 + -39.0) / 2, GL, 320, ROAD_Y1 + 39.0, 0.14, "Paving")   # far pavement
road.box(0, ROAD_Y1 - 0.1, GL, 320, 0.2, 0.16, "Curb")
road.box(0, -55, GL, 320, 32, 0.02, "Grass")  # verge across the road
for i in range(7):  # zebra crossing
    road.box(20 + i * 0.9, (ROAD_Y0 + ROAD_Y1) / 2, GL + 0.03, 0.5, 6.0, 0.005, "LaneMark")
road.finish((0, 0, 0))

lights = Part("StreetLights")
for x in range(-72, 73, 18):
    if -19 < x < -6 or 8 < x < 15:
        continue
    y = -29.5
    lights.tube((x, y, GL + 0.14), (x, y, GL + 6.2), 0.08, "Steel", 8)
    lights.tube((x, y, GL + 6.2), (x, y - 1.4, GL + 6.45), 0.05, "Steel", 6)
    lights.box(x, y - 1.6, GL + 6.3, 0.35, 0.7, 0.14, "Steel")
lights.finish((0, 0, 0))

planters = Part("Planters")
for x in (-4.6, 4.6):  # planters either side of the entrance
    planters.box(x, -7.4, GL, 1.4, 1.4, 0.55, "Concrete")
planters.finish((0, 0, 0), bevel=0.02)
log("approach, street and planting built")

# ----- the car at the entrance (modelled in metres; the tower is built at half scale)
CAR_S = 0.5


def lerp_keys(keys, x):
    for (x0, v0), (x1, v1) in zip(keys, keys[1:]):
        if x0 <= x <= x1:
            t = (x - x0) / (x1 - x0) if x1 > x0 else 0
            return v0 + (v1 - v0) * t
    return keys[0][1] if x < keys[0][0] else keys[-1][1]


def build_car(name, cx, cy, heading):
    """Lofted body (smoothed by subdivision) with real window openings, plus wheels and trim."""
    S = CAR_S
    ch, sh = math.cos(heading), math.sin(heading)

    def w(lx, ly, lz):
        return Vector((cx + (lx * ch - ly * sh) * S, cy + (lx * sh + ly * ch) * S, GL + 0.06 + lz * S))

    xs = [-2.35, -2.30, -2.15, -1.90, -1.50, -1.25, -1.05, -0.75, -0.32, -0.22, 0.10, 0.50, 0.70, 0.90,
          1.15, 1.45, 1.85, 2.15, 2.30, 2.35]
    zt_k = [(-2.35, 0.80), (-2.30, 0.93), (-2.15, 1.00), (-1.90, 1.04), (-1.50, 1.07), (-1.05, 1.30),
            (-0.75, 1.42), (-0.32, 1.47), (0.10, 1.47), (0.50, 1.42), (0.70, 1.32), (0.90, 1.18), (1.15, 1.00),
            (1.45, 0.95), (1.85, 0.90), (2.15, 0.84), (2.30, 0.76), (2.35, 0.66)]
    zbelt_k = [(-2.35, 0.78), (-2.30, 0.90), (-2.15, 0.96), (-1.9, 0.99), (-1.5, 1.0), (-1.05, 0.99), (0.5, 0.96),
               (0.9, 0.95), (1.15, 0.94), (1.45, 0.91), (1.85, 0.87), (2.15, 0.81), (2.30, 0.74), (2.35, 0.64)]
    zb_k = [(-2.35, 0.52), (-2.30, 0.40), (-2.15, 0.32), (-1.9, 0.28), (1.85, 0.28), (2.15, 0.31), (2.30, 0.38),
            (2.35, 0.50)]
    w_k = [(-2.35, 0.62), (-2.30, 0.80), (-2.15, 0.88), (-1.9, 0.915), (1.6, 0.92), (1.85, 0.90), (2.15, 0.85),
           (2.30, 0.76), (2.35, 0.62)]

    body = Part(name + "_Body")
    bm = body.bm
    rings = []
    for x in xs:
        zt, zbelt = lerp_keys(zt_k, x), lerp_keys(zbelt_k, x)
        zb, hw = lerp_keys(zb_k, x), lerp_keys(w_k, x)
        h = max(zt - zbelt, 0.02)
        f = min(1.0, h / 0.4)
        p5w = hw - 0.04 - 0.2 * f
        half = [(hw - 0.10, zb), (hw, zb + 0.14), (hw + 0.01, zbelt - 0.25), (hw - 0.02, zbelt),
                (p5w, zbelt + 0.82 * h), (max(0.2, p5w - 0.14), zt)]
        ring = [(0, zb)] + half + [(0, zt + 0.02)] + [(-y, z) for (y, z) in reversed(half)]
        rings.append([bm.verts.new(w(x, y, z)) for (y, z) in ring])
    n = len(rings[0])
    paint_f, glass_f = [], []
    for i in range(len(rings) - 1):
        xc = (xs[i] + xs[i + 1]) / 2
        side_glass = -1.0 < xc < 0.85 and not (-0.32 < xc < -0.22)
        screen = 0.5 < xc < 1.15 or -1.5 < xc < -0.75
        for k in range(n):
            a, b = rings[i], rings[i + 1]
            face = bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
            glass = (k in (4, 9) and side_glass) or (k in (6, 7) and screen)
            (glass_f if glass else paint_f).append(face)
    for ring in (rings[0], rings[-1]):
        paint_f.append(bm.faces.new(ring))
    body.mats = [MATS["CarBody"], MATS["CarGlass"]]
    for fc in glass_f:
        fc.material_index = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ob = body.finish((cx, cy, GL), smooth=True)
    sub = ob.modifiers.new("Subdivision", "SUBSURF")
    sub.levels = 2
    sub.render_levels = 2

    trim = Part(name + "_Trim")

    def tb(lx, ly, lz, sx, sy, sz, m):
        p = w(lx, ly, lz)
        trim.box(p.x, p.y, p.z, sx * S, sy * S, sz * S, m, rz=heading)

    for wx in (-1.42, 1.42):
        for sy in (-1, 1):
            c_in, c_out = w(wx, sy * 0.62, 0.33), w(wx, sy * 0.94, 0.33)
            trim.tube(w(wx, sy * 0.70, 0.33), w(wx, sy * 0.912, 0.33), 0.41 * S, "Tyre", 28)    # arch shadow
            trim.tube(c_in, c_out, 0.33 * S, "Tyre", 28)                                       # tyre
            trim.tube(w(wx, sy * 0.93, 0.33), w(wx, sy * 0.95, 0.33), 0.235 * S, "Chrome", 28)  # rim
            trim.tube(w(wx, sy * 0.948, 0.33), w(wx, sy * 0.962, 0.33), 0.06 * S, "Tyre", 12)    # hub
            for k in range(5):  # spokes
                a = k * 2 * math.pi / 5
                trim.tube(w(wx, sy * 0.955, 0.33),
                          w(wx + math.cos(a) * 0.2, sy * 0.955, 0.33 + math.sin(a) * 0.2), 0.03 * S, "Chrome", 6)
    for sy in (-1, 1):
        tb(2.27, sy * 0.58, 0.70, 0.12, 0.40, 0.07, "HeadLight")       # headlamp strips
        tb(2.24, sy * 0.70, 0.62, 0.10, 0.18, 0.04, "HeadLight")
        tb(-2.30, sy * 0.62, 0.86, 0.10, 0.34, 0.07, "TailLight")      # tail lamps
        tb(0.86, sy * 0.99, 0.97, 0.14, 0.18, 0.12, "CarBody")         # mirrors
        tb(0.80, sy * 1.07, 1.00, 0.04, 0.02, 0.08, "CarGlass")
        for hx in (0.18, -0.78):                                        # door handles
            tb(hx, sy * 0.935, 0.86, 0.16, 0.02, 0.03, "Chrome")
        for sx in (-0.27, 0.93, -1.08):                                  # door shut lines
            tb(sx, sy * 0.93, 0.36, 0.012, 0.02, 0.6, "Tyre")
        tb(0.2, sy * 0.92, 0.30, 2.5, 0.03, 0.08, "Tyre")               # sill
    tb(-2.30, 0, 0.88, 0.08, 0.9, 0.03, "TailLight")                    # light bar across the tailgate
    tb(2.30, 0, 0.42, 0.10, 1.0, 0.20, "Tyre")                          # grille
    tb(2.31, 0, 0.45, 0.02, 0.9, 0.02, "Chrome")
    tb(2.29, 0, 0.30, 0.10, 1.5, 0.06, "Tyre")                          # bumper lip
    tb(-2.32, 0, 0.34, 0.08, 1.5, 0.12, "Tyre")
    tb(-2.33, 0, 0.55, 0.01, 0.42, 0.10, "Chrome")                      # plate
    tb(2.33, 0, 0.50, 0.01, 0.42, 0.10, "Chrome")
    trim.finish((cx, cy, GL), bevel=0.004)


mat("CarBody", "#163a63", 0.3, 0.55)
mat("Chrome", "#d9dde2", 0.18, 1.0)
build_car("Car", -1.6, -9.9, math.radians(-62))
log("car built")

# ----- photo-scanned assets from Poly Haven (CC0), slimmed down for the web
# Sources: scripts/blender/assets/polyhaven/<id>/ (download with: node scripts/blender/fetch_assets.mjs)
ASSET_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "assets", "polyhaven"))
ASSET_PREFIXES = ("island_tree",)
TEX_SIZE = 512


def import_asset(asset_id):
    """Imports the asset's glTF; returns its mesh objects (unparented, in COL), deleting helper empties."""
    path = os.path.join(ASSET_DIR, asset_id, f"{asset_id}_1k.gltf")
    if not os.path.exists(path):
        raise SystemExit(f"missing {path}: run  node scripts/blender/fetch_assets.mjs")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = []
    for o in new:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
    for o in new:
        if o.type != "MESH":
            bpy.data.objects.remove(o)
            continue
        for c in list(o.users_collection):
            c.objects.unlink(o)
        COL.objects.link(o)
        meshes.append(o)
    return meshes


def apply_transform(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)


def decimate(o, ratio):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new("Decimate", "DECIMATE")
    m.ratio = ratio
    m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=m.name)


def slim_material(m, keep_normal=False):
    """Halve the textures and drop the maps that don't show at this distance."""
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    for inp in ("Roughness", "Metallic") + (() if keep_normal else ("Normal",)):
        for l in list(bsdf.inputs[inp].links):
            links.remove(l)
    bsdf.inputs["Roughness"].default_value = 0.85
    for n in nodes:
        if n.type == "TEX_IMAGE" and n.image and n.image.size[0] > TEX_SIZE:
            n.image.scale(TEX_SIZE, TEX_SIZE)


def leaf_alpha(m):
    """The 1k leaf textures have no alpha (leaves were modelled leaf-shaped on black): derive one from the
    colour so the simplified cards can be cut out."""
    import numpy as np

    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    tex = bsdf.inputs["Base Color"].links[0].from_node
    img = tex.image
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    px[:, 3] = np.clip((px[:, :3].max(axis=1) - 0.035) / 0.05, 0.0, 1.0)
    img.pixels.foreach_set(px.ravel())
    img.alpha_mode = "STRAIGHT"
    img.file_format = "PNG"
    img.update()
    m.node_tree.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])


def leaves_to_cards(o, keep, grow, seed):
    """Replaces each modelled leaf (a 24-triangle island) by one textured quad and keeps a share of them,
    slightly enlarged, so the crown keeps its look at a fraction of the weight."""
    tr = random.Random(seed)
    src = bmesh.new()
    src.from_mesh(o.data)
    uv = src.loops.layers.uv.active
    src.faces.ensure_lookup_table()
    seen = set()
    out = bmesh.new()
    ouv = out.loops.layers.uv.new("UVMap")
    for f in src.faces:
        if f.index in seen:
            continue
        stack, island = [f], []
        seen.add(f.index)
        while stack:
            g = stack.pop()
            island.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index)
                        stack.append(h)
        if tr.random() > keep:
            continue
        pts = {}
        for g in island:
            for lp in g.loops:
                pts[lp.vert.index] = (lp.vert.co.copy(), lp[uv].uv.copy())
        vals = list(pts.values())
        # Fit the leaf's UV -> 3D mapping (least squares, p = A [u v 1]), then place a card over the
        # leaf's whole rectangle in the texture; the alpha made in leaf_alpha() cuts the leaf back out.
        M = Matrix(((0.0, 0.0, 0.0), (0.0, 0.0, 0.0), (0.0, 0.0, 0.0)))
        rhs = [Vector((0.0, 0.0, 0.0)) for _ in range(3)]
        for p, u in vals:
            q = Vector((u.x, u.y, 1.0))
            for r in range(3):
                for c in range(3):
                    M[r][c] += q[r] * q[c]
                for axis in range(3):
                    rhs[axis][r] += q[r] * p[axis]
        Minv = M.inverted_safe()
        coef = [Minv @ rhs[axis] for axis in range(3)]
        u0, u1 = min(u.x for _, u in vals), max(u.x for _, u in vals)
        v0, v1 = min(u.y for _, u in vals), max(u.y for _, u in vals)
        if u1 - u0 < 1e-4 or v1 - v0 < 1e-4:
            continue
        centre = sum((p for p, _ in vals), Vector()) / len(vals)
        uvs = [Vector((u0, v0)), Vector((u1, v0)), Vector((u1, v1)), Vector((u0, v1))]
        corners = [Vector([coef[a].dot(Vector((t.x, t.y, 1.0))) for a in range(3)]) for t in uvs]
        vs = [out.verts.new(centre + (p - centre) * grow) for p in corners]
        try:
            nf = out.faces.new(vs)
        except ValueError:
            continue
        for lp, t in zip(nf.loops, uvs):
            lp[ouv].uv = t
    src.free()
    out.to_mesh(o.data)
    out.free()


def build_tree(asset_id, name, loc, scale, rot, keep, seed):
    parts = import_asset(asset_id)
    o = parts[0]
    o.name = name
    o.scale = (scale, scale, scale)
    apply_transform(o)
    # split trunk / branches / leaves so each gets its own treatment
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.separate(type="MATERIAL")
    bpy.ops.object.mode_set(mode="OBJECT")
    pieces = [p for p in COL.objects if p.name.startswith(name)]
    for p in pieces:
        mname = p.data.materials[0].name if p.data.materials else ""
        # separate() keeps every material slot; drop the unused ones
        used = {f.material_index for f in p.data.polygons}
        for i in reversed(range(len(p.data.materials))):
            if i not in used:
                p.data.materials.pop(index=i)
        mname = p.data.materials[0].name
        if mname.endswith("_leaves"):
            leaves_to_cards(p, keep, 1.2, seed)
            slim_material(p.data.materials[0])
            leaf_alpha(p.data.materials[0])
        elif mname.endswith("_branches"):
            decimate(p, 0.035)
            slim_material(p.data.materials[0])
        else:
            decimate(p, 0.3)
            slim_material(p.data.materials[0], keep_normal=True)
    bpy.ops.object.select_all(action="DESELECT")
    for p in pieces:
        p.select_set(True)
    bpy.context.view_layer.objects.active = pieces[0]
    bpy.ops.object.join()
    t = bpy.context.view_layer.objects.active
    t.name = name
    t.location = loc
    t.rotation_euler = (0, 0, rot)
    log(f"{name}: {sum(len(p.vertices) - 2 for p in t.data.polygons)} triangles")
    return t


build_tree("island_tree_01", "TreeWest", (-18.5, -15.5, GL), 1.05, 0.6, 0.42, 1)
build_tree("island_tree_02", "TreeEast", (10.0, -11.5, GL), 1.15, 2.2, 0.5, 2)

# Bushes: dense round shrubs made of the trees' real leaf cards around a dark core. Three variants,
# reused as linked copies (one mesh each in the file).
tree_w = bpy.data.objects["TreeWest"]
leaf_mat = next(m for m in tree_w.data.materials if m.name.endswith("_leaves"))
leaf_slot = list(tree_w.data.materials).index(leaf_mat)
uvl = tree_w.data.uv_layers[0].data
rects = set()
for poly in tree_w.data.polygons:
    if poly.material_index == leaf_slot:
        us = [uvl[i].uv for i in poly.loop_indices]
        rects.add((round(min(u.x for u in us), 3), round(min(u.y for u in us), 3),
                   round(max(u.x for u in us), 3), round(max(u.y for u in us), 3)))
rects = sorted(rects)
mat("BushCore", "#2c4220", 0.9)


def make_bush_mesh(name, seed, cards=280):
    tr = random.Random(seed)
    bm = bmesh.new()
    buv = bm.loops.layers.uv.new("UVMap")
    core = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.82)
    for v in core["verts"]:
        v.co = Vector((v.co.x, v.co.y, max(v.co.z * 0.85, -0.3)))
    for f in {f for v in core["verts"] for f in v.link_faces}:
        f.material_index = 1
    for _ in range(cards):
        while True:
            d = Vector((tr.uniform(-1, 1), tr.uniform(-1, 1), tr.uniform(-1, 1)))
            if 0.2 < d.length <= 1:
                break
        d.normalize()
        c = Vector((d.x, d.y, d.z * 0.85)) * tr.uniform(0.86, 1.04)
        c.z = max(c.z, -0.25)
        nrm = (d + Vector((tr.uniform(-.5, .5), tr.uniform(-.5, .5), tr.uniform(-.5, .5)))).normalized()
        t1 = nrm.orthogonal().normalized()
        t1 = Matrix.Rotation(tr.uniform(0, math.tau), 3, nrm) @ t1
        t2 = nrm.cross(t1)
        u0, v0, u1, v1 = rects[tr.randrange(len(rects))]
        k = 0.36 / max(v1 - v0, 1e-3) * tr.uniform(0.8, 1.15)
        w2, h2 = (u1 - u0) * k / 2, (v1 - v0) * k / 2
        vs = [bm.verts.new(c + t1 * sx * w2 + t2 * sy * h2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        f = bm.faces.new(vs)
        for lp, uvv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
            lp[buv].uv = uvv
        f.material_index = 0
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(leaf_mat)
    me.materials.append(MATS["BushCore"])
    for poly in me.polygons:
        poly.use_smooth = True
    return me


bush_meshes = [make_bush_mesh(f"Bush_{i}", 40 + i) for i in range(3)]


def bush(x, y, scale, k):
    r = scale * 1.5  # bush radius
    ob = bpy.data.objects.new(f"Bush_{len([o for o in COL.objects if o.name.startswith('Bush_')])}",
                              bush_meshes[k % len(bush_meshes)])
    ob.rotation_euler = (0, 0, rng.uniform(0, math.tau))
    ob.scale = (r * rng.uniform(1.0, 1.25), r, r * rng.uniform(0.85, 1.0))
    ob.location = (x, y, GL + 0.3 * r)
    COL.objects.link(ob)

x = -31.0
while x < 31:  # hedge line along the pavement
    if not (DRIVE_GAP[0] - 0.8 < x < DRIVE_GAP[1] + 0.8) and not (PATH_GAP[0] - 0.8 < x < PATH_GAP[1] + 0.8):
        bush(x + rng.uniform(-0.15, 0.15), -27.6 + rng.uniform(-0.1, 0.1), rng.uniform(0.34, 0.4), rng.randrange(3))
    x += 1.05
for x in (-4.6, 4.6):  # entrance planters
    bush(x, -7.4, 0.26, 1 if x < 0 else 3)
for (x, y) in ((-17.0, -14.6), (-19.6, -16.4), (11.2, -12.4), (8.9, -10.9)):  # at the foot of the trees
    bush(x, y, 0.3, rng.randrange(4))

log("trees and shrubs placed")


# ---------------------------------------------------------------- apply modifiers, UVs

bpy.ops.object.select_all(action="DESELECT")
meshes = [o for o in COL.objects if o.type == "MESH"]


def is_asset(o):
    return any(m and m.name.startswith(ASSET_PREFIXES) for m in o.data.materials)


for o in meshes:
    if is_asset(o):
        continue  # already slimmed; linked copies share one mesh
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)
    me = o.data
    if "UVMap" not in me.uv_layers:
        me.uv_layers.new(name="UVMap")
    if "AO" not in me.uv_layers:
        me.uv_layers.new(name="AO")
    me.uv_layers.active = me.uv_layers["AO"]

NO_BAKE = {"Glass", "RailGlass", "ScreenMesh", "CeilingLight", "Asphalt", "LaneMark", "Paving", "Curb", "Grass"}


def skip_bake(o):
    if is_asset(o):
        return True
    names = {m.name for m in o.data.materials}
    return names and names <= NO_BAKE


bake_objs = [o for o in meshes if not skip_bake(o)]
skip_objs = [o for o in meshes if skip_bake(o)]
log(f"{len(meshes)} meshes, {sum(len(o.data.polygons) for o in meshes)} faces; baking {len(bake_objs)}")

if BAKE:
    for o in bake_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = bake_objs[0]
    bpy.ops.uv.lightmap_pack(PREF_CONTEXT="ALL_FACES", PREF_PACK_IN_ONE=True, PREF_NEW_UVLAYER=False,
                             PREF_BOX_DIV=48, PREF_MARGIN_DIV=0.15)
    log("lightmap UVs packed")

    scene.render.engine = "CYCLES"
    scene.cycles.samples = 128
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for dev_type in ("OPTIX", "CUDA", "HIP", "ONEAPI", "METAL"):
            try:
                prefs.compute_device_type = dev_type
                prefs.get_devices()
                gpus = [d for d in prefs.devices if d.type != "CPU"]
                if gpus:
                    for d in prefs.devices:
                        d.use = True
                    scene.cycles.device = "GPU"
                    log(f"baking on GPU ({dev_type}: {', '.join(d.name for d in gpus)})")
                    break
            except Exception:
                continue
    except Exception as e:
        log(f"GPU setup skipped: {e}")

    world = bpy.data.worlds.new("World")
    scene.world = world
    world.light_settings.distance = 1.2

    img = bpy.data.images.new("BuildoraAO", AO_SIZE, AO_SIZE, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    bake_mats = {m for o in bake_objs for m in o.data.materials}
    added = []
    for m in bake_mats:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image = img
        m.node_tree.nodes.active = n
        added.append((m, n))
    # Glass, lights and screen mesh must not block the occlusion rays.
    for o in skip_objs:
        o.hide_render = True
    scene.render.bake.margin = 6
    bpy.ops.object.bake(type="AO")
    log("AO baked")
    for o in skip_objs:
        o.hide_render = False
    for m, n in added:
        m.node_tree.nodes.remove(n)
    ao_path = os.path.join(OUT_DIR, "buildora-site-ao.jpg")
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    settings = scene.render.image_settings
    settings.file_format = "JPEG"
    settings.color_mode = "BW"
    settings.quality = 88
    img.save_render(ao_path, scene=scene)
    log(f"saved {ao_path}")

# ---------------------------------------------------------------- export

bpy.ops.object.select_all(action="DESELECT")
for o in COL.objects:
    o.select_set(True)
glb_path = os.path.join(OUT_DIR, "buildora-site.glb")
bpy.ops.export_scene.gltf(
    filepath=glb_path,
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="WEBP",
    export_image_quality=80,
    export_yup=True,
    export_animations=False,
    export_cameras=False,
    export_lights=False,
    # Draco compression (decoded in the browser by three's DRACOLoader, files in public/draco/)
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_draco_position_quantization=14,
    export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=12,
)
log(f"exported {glb_path} ({os.path.getsize(glb_path) / 1e6:.2f} MB)")
