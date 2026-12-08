"""Génère un avatar MakeHuman (MPFB2, assets CC0) et l'exporte en GLB pour /essayage.

Usage :
  blender -b --python scripts/avatar/build_avatar.py -- <homme|femme> <dossier_sortie> [--preview]

Produit :
  <sortie>/avatar-<genre>.glb          corps + yeux + cheveux + bas + chaussures (posé, statique)
  <sortie>/top-<genre>-<style>.glb     un haut par style, posé sur le même corps
  <sortie>/preview-<genre>.png         rendu de contrôle (option --preview)
"""
import bpy, sys, os, math
import bmesh
from mathutils import Vector
from bl_ext.user_default.mpfb.services import HumanService

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
GENDER = argv[0] if argv else "homme"
OUT = argv[1] if len(argv) > 1 else "."
PREVIEW = "--preview" in argv
os.makedirs(OUT, exist_ok=True)

PROFILES = {
    "homme": dict(
        gender=1.0, age=0.45, muscle=0.6, weight=0.5, height=0.6, proportions=0.7,
        skin="young_caucasian_male.mhmat", hair="short02.mhclo", brows="eyebrow001.mhclo",
        base_suit="male_casualsuit06.mhclo", waist=0.96, shoes="shoes01.mhclo",
        tops={"tshirt": "male_casualsuit06.mhclo", "shirt": "male_casualsuit01.mhclo",
              "sweater": "male_casualsuit02.mhclo"},
    ),
    "femme": dict(
        gender=0.0, age=0.4, muscle=0.5, weight=0.45, height=0.55, proportions=0.7, cupsize=0.5,
        skin="young_caucasian_female.mhmat", hair="ponytail01.mhclo", brows="eyebrow010.mhclo",
        base_suit="female_casualsuit01.mhclo", waist=0.86, shoes="shoes03.mhclo",
        tops={"tshirt": "female_casualsuit01.mhclo", "shirt": "female_elegantsuit01.mhclo"},
    ),
}
P = PROFILES[GENDER]

# Pose naturelle : bras le long du corps, légèrement décollés (degrés, axe local de l'os).
ARM_DOWN = 33.0
ARM_BACK = -16.0  # ramène les bras le long des flancs
FOREARM_BEND = 3.0
FOREARM_TWIST = 40.0  # paumes tournées vers les cuisses


def build(clothes):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    info = HumanService._create_default_human_info_dict()
    ph = info["phenotype"]
    for k in ("gender", "age", "muscle", "weight", "height", "proportions", "cupsize"):
        if k in P:
            ph[k] = P[k]
    info["rig"] = "default"
    info["eyes"] = "high-poly.mhclo"
    info["eyebrows"] = P["brows"]
    info["eyelashes"] = "eyelashes01.mhclo"
    info["hair"] = P["hair"]
    info["clothes"] = clothes
    info["skin_mhmat"] = P["skin"]
    info["skin_material_type"] = "MAKESKIN"
    s = HumanService.get_default_deserialization_settings()
    s["subdiv_levels"] = 0
    HumanService.deserialize_from_dict(info, s)
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    trim_body_masks(P["waist"])
    pose_rig(rig)
    bake_pose(rig)
    return rig


def trim_body_masks(waist=0.96):
    """Le corps est masqué sous les vêtements. On ne garde ce masque que sous le bas :
    le haut est retiré de l'avatar et remplacé par le vêtement essayé."""
    body = next(o for o in bpy.data.objects if o.type == "MESH" and o.name == "Human")
    for m in body.modifiers:
        if m.type == "MASK" and m.name.startswith("Delete."):
            vg = body.vertex_groups.get(m.vertex_group)
            if vg:
                upper = [v.index for v in body.data.vertices if (body.matrix_world @ v.co).z > waist]
                vg.remove(upper)


def pose_rig(rig):
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="POSE")
    for side, sign in (("L", 1), ("R", -1)):
        pb = rig.pose.bones[f"upperarm01.{side}"]
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (math.radians(ARM_BACK), 0, -math.radians(ARM_DOWN) * sign)
        fa = rig.pose.bones[f"lowerarm01.{side}"]
        fa.rotation_mode = "XYZ"
        fa.rotation_euler = (math.radians(FOREARM_BEND), math.radians(FOREARM_TWIST) * sign, 0)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake_pose(rig):
    """Applique la pose aux maillages (modèle statique, plus simple et plus léger côté site)."""
    deps = bpy.context.evaluated_depsgraph_get()
    for o in list(bpy.data.objects):
        if o.type != "MESH":
            continue
        mw = o.matrix_world.copy()
        mesh = bpy.data.meshes.new_from_object(o.evaluated_get(deps), preserve_all_data_layers=True, depsgraph=deps)
        old = o.data
        o.modifiers.clear()
        if old.shape_keys:
            o.shape_key_clear()
        o.data = mesh
        o.parent = None
        o.matrix_world = mw
    bpy.data.objects.remove(rig)
    make_opaque()


ALPHA_PARTS = ("high-poly", "eyebrow", "eyelash", "short0", "ponytail", "bob", "long0", "braid", "afro")


def make_opaque():
    """La peau est rendue opaque. Les vêtements gardent leur alpha mais en découpe nette
    (seuil 0,5, exporté en glTF alphaMode MASK) : les franges sont découpées et le tissu
    n'est jamais semi-transparent. Cheveux, cils, sourcils et yeux gardent leur matériau."""
    for o in bpy.data.objects:
        if o.type != "MESH" or any(k in o.name.lower() for k in ALPHA_PARTS):
            continue
        is_body = o.name in ("Human",) or o.name.endswith(".body")
        for mat in o.data.materials:
            if not mat or not mat.use_nodes:
                continue
            nt = mat.node_tree
            for n in list(nt.nodes):
                if n.type != "BSDF_PRINCIPLED":
                    continue
                a = n.inputs["Alpha"]
                src = a.links[0].from_socket if a.links else None
                for l in list(a.links):
                    nt.links.remove(l)
                a.default_value = 1.0
                if src is not None and not is_body:
                    cut = nt.nodes.new("ShaderNodeMath")
                    cut.operation = "GREATER_THAN"
                    cut.inputs[1].default_value = 0.5
                    nt.links.new(src, cut.inputs[0])
                    nt.links.new(cut.outputs[0], a)
            mat.surface_render_method = "DITHERED"


def strip_alpha(obj):
    """Un haut est toujours opaque (son tissu sera recoloré par le site)."""
    for mat in obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        for n in mat.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                for l in list(n.inputs["Alpha"].links):
                    mat.node_tree.links.remove(l)
                n.inputs["Alpha"].default_value = 1.0


def prepare_top(obj, normal_size=2048):
    """Le site recolore chaque haut avec la couleur du produit : on retire la texture de couleur
    (logo, rayures MakeHuman) et on ne garde que le relief du tissu (normal map), réduit en taille."""
    strip_alpha(obj)
    for mat in obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        for n in nt.nodes:
            if n.type == "BSDF_PRINCIPLED":
                bc = n.inputs["Base Color"]
                for l in list(bc.links):
                    nt.links.remove(l)
                bc.default_value = (1, 1, 1, 1)
                n.inputs["Roughness"].default_value = 0.85
        for n in nt.nodes:
            if n.type == "TEX_IMAGE" and n.image and "normal" in n.image.name.lower():
                w, h = n.image.size
                if max(w, h) > normal_size:
                    n.image.scale(normal_size, normal_size)


def push_out_of(garment, colliders, gap=0.004):
    """Repousse les sommets du vêtement qui passent sous la peau ou sous le bas (ou trop près)."""
    from mathutils.bvhtree import BVHTree
    deps = bpy.context.evaluated_depsgraph_get()
    inv = garment.matrix_world.inverted()
    for col in colliders:
        tree = BVHTree.FromObject(col, deps)
        moved = 0
        for v in garment.data.vertices:
            w = garment.matrix_world @ v.co
            hit, normal, _, dist = tree.find_nearest(w)
            if hit is None:
                continue
            # On ne corrige que les petites pénétrations : au-delà, le point le plus proche
            # est une autre partie du corps (bras, dos) et le déplacement serait faux.
            if dist < 0.025 and ((w - hit).dot(normal) < 0 or dist < gap):
                v.co = inv @ (hit + normal * gap)
                moved += 1
        print("PUSHED", garment.name, col.name, moved)


def split_suit(obj, waist=0.93):
    """Sépare une tenue en haut / bas. Les pièces sont repérées par leurs îlots de texture (UV) :
    une chemise et un jean partagent parfois le même maillage, mais jamais la même zone de texture.
    Un îlot dont le centre est au-dessus de la taille appartient au haut."""
    me = obj.data
    bm = bmesh.new(); bm.from_mesh(me)
    uv = bm.loops.layers.uv.active
    bm.faces.ensure_lookup_table()
    parent = list(range(len(bm.faces)))
    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]; i = parent[i]
        return i
    def same(a, b):
        return (a - b).length < 1e-5
    for e in bm.edges:
        lf = e.link_loops
        if len(lf) != 2:
            continue
        l1, l2 = lf
        # même UV aux deux extrémités de l'arête => même îlot
        if same(l1[uv].uv, l2.link_loop_next[uv].uv) and same(l1.link_loop_next[uv].uv, l2[uv].uv):
            ra, rb = find(l1.face.index), find(l2.face.index)
            if ra != rb:
                parent[ra] = rb
    groups = {}
    for f in bm.faces:
        groups.setdefault(find(f.index), []).append(f)
    mw = obj.matrix_world
    top_faces = set()
    for fs in groups.values():
        zs = [(mw @ f.calc_center_median()).z for f in fs]
        if sum(zs) / len(zs) > waist:
            top_faces.update(f.index for f in fs)
    bm.free()
    for p in me.polygons:
        p.select = p.index in top_faces
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_mode(type="FACE")
    bpy.ops.object.mode_set(mode="OBJECT")
    for p in me.polygons:
        p.select = p.index in top_faces
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.separate(type="SELECTED")
    bpy.ops.object.mode_set(mode="OBJECT")
    others = [o for o in bpy.context.selected_objects if o is not obj]
    return others, [obj]


def join(objs, name):
    if not objs:
        return None
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


def export(objs, path):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True,
                              export_apply=True, export_yup=True, export_image_format="WEBP",
                              export_image_quality=85, export_draco_mesh_compression_enable=False)
    print("EXPORTED", path, os.path.getsize(path))


def suit_object(name):
    stem = name.replace(".mhclo", "")
    return next(o for o in bpy.data.objects if o.type == "MESH" and stem in o.name)


# 1) Avatar : corps + bas de la tenue de base + chaussures
build([P["base_suit"], P["shoes"]])
tops, bottoms = split_suit(suit_object(P["base_suit"]))
for t in tops:
    bpy.data.objects.remove(t)
strip_alpha(join(bottoms, "bas"))
avatar_objs = [o for o in bpy.data.objects if o.type == "MESH"]
for o in avatar_objs:
    o.name = o.name.replace("Human.", "")
export(avatar_objs, os.path.join(OUT, f"avatar-{GENDER}.glb"))

# 2) Un haut par style, posé sur le même corps et au-dessus du même bas que l'avatar
for style, suit in P["tops"].items():
    clothes = [suit] if suit == P["base_suit"] else [suit, P["base_suit"]]
    build(clothes)
    tops, rest = split_suit(suit_object(suit))
    top = join(tops, f"haut-{style}")
    colliders = [next(o for o in bpy.data.objects if o.type == "MESH" and o.name == "Human")]
    if suit == P["base_suit"]:
        colliders += rest
    else:
        btops, bbottoms = split_suit(suit_object(P["base_suit"]))
        colliders += bbottoms
    push_out_of(top, colliders)
    prepare_top(top)
    export([top], os.path.join(OUT, f"top-{GENDER}-{style}.glb"))


def render_preview(style, angle=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, f"avatar-{GENDER}.glb"))
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, f"top-{GENDER}-{style}.glb"))
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new("cam"); cam_data.lens = 70
    cam = bpy.data.objects.new("cam", cam_data); scene.collection.objects.link(cam)
    r = math.radians(angle)
    cam.location = (-4.6 * math.sin(r), 4.6 * math.cos(r), 1.0); cam.rotation_euler = (math.radians(90), 0, math.pi + r)
    scene.camera = cam
    for loc, en in (((2, -3, 3), 600), ((-3, -2, 2), 250), ((0, 3, 3), 300)):
        ld = bpy.data.lights.new("l", "AREA"); ld.energy = en; ld.size = 3
        lo = bpy.data.objects.new("l", ld); lo.location = loc; scene.collection.objects.link(lo)
        lo.rotation_euler = (Vector((0, 0, 1)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.world = bpy.data.worlds.new("w"); scene.world.color = (0.55, 0.5, 0.45)
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x, scene.render.resolution_y = 600, 950
    scene.render.filepath = os.path.join(OUT, f"preview-{GENDER}-{style}-{angle}.png")
    bpy.ops.render.render(write_still=True)


if PREVIEW:
    for style in P["tops"]:
        render_preview(style, 180)
    render_preview(next(iter(P["tops"])), 215)

print("DONE")
