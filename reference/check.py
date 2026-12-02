"""Places every part in 3D and checks each hook: it fits through its slot in the
'insert' position, and in the 'locked' position the neck fills the slot end and the
overhang sits behind solid wood. Also checks the roof can go on past the loop and ridge."""
import math
import sys
import types

sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
import birdhouse as b  # noqa: E402

a = types.SimpleNamespace(width=150.0, depth_ratio=0.9, wall_ratio=1.1, pitch=40.0,
                          thickness=4.0, edge=8.0, hole=64.0)
p = b.params(a)
t, W, D, HW, HP, th = p["t"], p["W"], p["D"], p["HW"], p["HP"], p["th"]
c, s = math.cos(th), math.sin(th)
named = dict(b.build(p))


def area(poly):
    return sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1])) / 2


def crosses(poly):
    def ccw(A, B, C):
        return (C[1] - A[1]) * (B[0] - A[0]) - (B[1] - A[1]) * (C[0] - A[0])
    n = len(poly)
    for i in range(n):
        for j in range(i + 2, n):
            if i == 0 and j == n - 1:
                continue
            A, B, C, E = poly[i], poly[(i + 1) % n], poly[j], poly[(j + 1) % n]
            if ccw(A, B, C) * ccw(A, B, E) < -1e-9 and ccw(C, E, A) * ccw(C, E, B) < -1e-9:
                return True
    return False


def inside(pt, poly):
    x, y, r = pt[0], pt[1], False
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            r = not r
    return r


def seg_dist(P, A, B):
    vx, vy, wx, wy = B[0] - A[0], B[1] - A[1], P[0] - A[0], P[1] - A[1]
    u = max(0, min(1, (vx * wx + vy * wy) / (vx * vx + vy * vy)))
    return math.hypot(P[0] - A[0] - u * vx, P[1] - A[1] - u * vy)


for n, q in named.items():
    o = q["outline"]
    assert area(o) > 0 and not crosses(o), n
    assert all(math.dist(u, v) > 1e-6 for u, v in zip(o, o[1:] + o[:1])), f"{n}: duplicate point"
    cuts = list(q["holes"]) + [[(cx + r * math.cos(i / 8), cy + r * math.sin(i / 8)) for i in range(51)]
                               for cx, cy, r in q["circles"]]
    for h in cuts:
        assert all(inside(pt, o) for pt in h), f"{n}: cut outside outline"
        gap = min(seg_dist(pt, A, B) for pt in h for A, B in zip(o, o[1:] + o[:1]))
        assert gap > 5.9, f"{n}: internal cut only {gap:.1f} mm from the edge"
print("outlines closed, no self-crossings; every slot and hole has at least 6 mm of wood to the nearest edge")

eR, eL = p["ridge_R"], p["ridge_L"]
F = {
    "front": ([0, t, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]),
    "back": ([0, D, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]),
    "side 1": ([p["xs"], 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]),
    "side 2": ([-p["xs"] - t, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]),
    "base": ([0, 0, -t], [1, 0, 0], [0, 1, 0], [0, 0, 1]),
    "roof right": ([eR * c + t * s, -p["oh_front"], HP - eR * s + t * c], [0, 1, 0], [c, 0, -s], [-s, 0, -c]),
    "roof left": ([-eL * c, -p["oh_front"], HP - eL * s], [0, 1, 0], [-c, 0, -s], [-s, 0, c]),
    "spine + loop": ([-t / 2, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]),
}


def world(name, pt, w=0.5):
    o, ea, eb, ec = F[name]
    return [o[i] + ea[i] * pt[0] + eb[i] * pt[1] + ec[i] * t * w for i in range(3)]


def local(name, P):
    o, ea, eb, ec = F[name]
    d = [P[i] - o[i] for i in range(3)]
    return tuple(sum(e[i] * d[i] for i in range(3)) for e in (ea, eb, ec))


def slot_gap(recv, P):
    """> 0: P is inside a slot of recv, by that margin. < 0: P is over solid wood (or off the part)."""
    u, v, _ = local(recv, P)
    best = -1e9
    for h in named[recv]["holes"]:
        xs, ys = [q[0] for q in h], [q[1] for q in h]
        best = max(best, min(u - min(xs), max(xs) - u, v - min(ys), max(ys) - v))
    return best


def on_wood(recv, P):
    u, v, _ = local(recv, P)
    return inside((u, v), named[recv]["outline"]) and slot_gap(recv, P) < -0.5


# each hook: carrier, neck centre on the shoulder line (2D in the carrier), outward dir,
# overhang dir (2D in the carrier), overhang, receiver
hooks = []
for sd in ("side 1", "side 2"):
    for zc in p["corner_z"]:
        hooks.append((sd, (t, zc), (-1, 0), (0, -1), p["ov"], "front"))
        hooks.append((sd, (D - t, zc), (1, 0), (0, -1), p["ov"], "back"))
for g in ("front", "back"):
    for cx in p["base_x"]:
        hooks.append((g, (cx, 0), (0, -1), (1, 0), p["ov"], "base"))
    v = p["roof_tab_v"]
    hooks.append((g, (v * c, HP - v * s), (s, c), (-c, s), p["ov_roof"], "roof right"))
    hooks.append((g, (-v * c, HP - v * s), (-s, c), (c, s), p["ov_roof"], "roof left"))
assert len(hooks) == 16
h2 = p["neck"] / 2
for carrier, cen, nd, od, ov, recv in hooks:
    def pt(sa, d, shift=0.0):            # sa: along the overhang direction from the neck centre
        return (cen[0] + od[0] * (sa - shift) + nd[0] * d, cen[1] + od[1] * (sa - shift) + nd[1] * d)
    for face in (0.0, 1.0):
        # locked: neck inside the slot, tight against the overhang end; panel sits on the shoulder
        assert 0 < slot_gap(recv, world(carrier, pt(h2 - 0.01, t / 2), face)) <= p["clr"] + 0.05, (carrier, recv)
        assert slot_gap(recv, world(carrier, pt(-h2 + 0.01, t / 2), face)) > 0, (carrier, recv)
        # insert position (carrier shifted back by the overhang): the whole head is inside the slot
        for sa in (-h2, h2 + ov):
            assert slot_gap(recv, world(carrier, pt(sa, t / 2, ov), face)) > 0.04, f"{carrier}->{recv}: head does not fit"
    # locked: the overhang is behind solid wood, on the far side of the panel
    for sa in (h2 + 1.0, h2 + ov - 0.5):
        P = world(carrier, pt(sa, t + p["gap"] + 0.5))
        assert on_wood(recv, P), f"{carrier}->{recv}: overhang not over wood"
    w0 = local(recv, world(carrier, pt(0, 0)))[2] / t
    w1 = local(recv, world(carrier, pt(0, t)))[2] / t
    assert {round(w0, 6), round(w1, 6)} == {0.0, 1.0}, f"{carrier}->{recv}: panel not on the shoulder"
print("all 16 hooks: head passes through the slot, neck seats at the slot end, overhang lands behind solid wood")

# plain tabs under the sides only reach the base after the sides are pushed down
for sd in ("side 1", "side 2"):
    for yc in p["side_y"]:
        for dy in (-9.9, 9.9):
            assert slot_gap("base", world(sd, (yc + dy, -t / 2))) > 0
assert p["ov"] > t, "raised sides would still be in the base slots"
for g, y in (("front", t / 2), ("back", D - t / 2)):
    assert slot_gap(g, world("spine + loop", (y, (p["zs1"] + p["zs2"]) / 2))) > 0
print(f"side tabs drop into the base slots; raised {p['ov']:.0f} mm they clear the base by {p['ov'] - t:.0f} mm; spine tenons pass through both gables")


# roof going on: sample each panel while it is lowered and slid, against the loop plate and the other panel
def slab_pts(name, shift_up, lift):
    o, ea, eb, ec = F[name]
    out = []
    poly = named[name]["outline"]
    us = [i * 2.5 for i in range(int(max(q[0] for q in poly) / 2.5) + 1)]
    for u in us:
        for v in [i * 0.25 for i in range(0, 121)]:
            if not inside((u, v), poly) and (u, v) not in poly:
                continue
            for w in (0.0, 0.25, 0.5, 0.75, 1.0):
                P = world(name, (u, v - shift_up), w)
                n = [-x for x in ec] if name == "roof right" else list(ec)
                out.append([P[i] + n[i] * lift for i in range(3)])
    return out


def in_loop_plate(P):
    yl, r = p["loop_y"], p["loop_w"] / 2
    return abs(P[0]) < t / 2 - 0.05 and yl - r < P[1] < yl + r and P[2] > HP - 3


def in_panel(name, P):
    u, v, w = local(name, P)
    return 0.05 < w < t - 0.05 and inside((u, v), named[name]["outline"])


worst = 0
for name, other in (("roof right", None), ("roof left", "roof right")):
    for shift in (0.0, 1.0, 2.0, 3.0, p["ov_roof"]):
        for lift in ((0.0,) if shift < p["ov_roof"] else (0.0, 2.0, 5.0, 9.0)):
            for P in slab_pts(name, shift, lift):
                assert not in_loop_plate(P), f"{name} hits the loop (shift {shift}, lift {lift})"
                if other:
                    assert not in_panel(other, P), f"{name} hits {other} (shift {shift}, lift {lift})"
                worst += 1
print(f"roof panels go on and slide {p['ov_roof']:.0f} mm without touching the loop or each other ({worst} sample points)")

gap_R = p["loop_reach"] + 0.3 + p["ov_roof"] - p["loop_reach"]
print(f"ridge: left roof laps {-eL:.1f} mm past the peak over the right; open slot beside the loop about {gap_R:.1f} x {p['loop_w'] + 0.6:.0f} mm per side")
hole = named["front"]["circles"][0]
loop = named["spine + loop"]["circles"][0]
assert loop[1] - loop[2] > HP + t / math.cos(th) + 1
assert p["HS"] < HW + p["edge"] * math.tan(th) and HW + p["edge"] * math.tan(th) - p["HS"] < p["ov"]
print(f"entrance {2 * hole[2]:.0f} mm; side walls stop {HW + p['edge'] * math.tan(th) - p['HS']:.1f} mm under the roof, so they cannot lift the {p['ov']:.0f} mm needed to unhook")
print("ALL CHECKS PASSED")
