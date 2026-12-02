#!/usr/bin/env python3
"""Parametric hanging birdhouse -> laser-cut SVG. Hook-and-slide version.

No glue, no loose fasteners, nothing that has to bend. Each connector is an
L-shaped hook: push it through its slot, then slide the panel so the hook
sits behind solid wood. All dimensions in millimetres.

Parts: front, back, two sides, base, left roof, right roof, and a ridge
spine with a rigid hanging loop.

Assembly order (each step locks the one before):
  1. Hold the two sides 6 mm high and push the front and back onto their end
     hooks, trapping the spine between the gables.
  2. Lower that onto the base so the hooks under the front and back go through.
  3. Slide the base sideways 6 mm. It now hangs on those hooks.
  4. Push both sides down 6 mm. Their end hooks lock, and the tabs under them
     drop into the base so it cannot slide back.
  5. Right roof on and slid down the slope, then the left roof the same way.
     The roof stops the sides lifting, and gravity keeps the roof down.

Coordinates used below
  x  across the width (0 at the centre line)
  y  front to back (0 at the outer face of the front wall)
  z  up (0 at the top face of the base)

Run:  python3 birdhouse.py --width 150 --thickness 4.0 --out birdhouse.svg
"""
import argparse
import math

CUT = "#ff0000"      # through cut
MARK = "#0000ff"     # labels only: engrave lightly or switch off


def params(a):
    p = dict(
        W=a.width,                       # outer width of the front and back panels
        D=round(a.width * a.depth_ratio, 1),   # outer depth, front face to back face
        HW=round(a.width * a.wall_ratio, 1),   # wall height to the eaves
        pitch=a.pitch,                   # roof pitch, degrees from horizontal
        t=a.thickness,                   # material thickness
        edge=a.edge,                     # how far the side walls sit in from the front panel edges
        hole_d=a.hole,                   # entrance hole diameter
        hole_frac=0.65,                  # hole centre as a fraction of wall height
        neck=8.0,                        # hook neck width
        ov=6.0,                          # hook overhang = slide distance, walls and base
        ov_roof=4.0,                     # hook overhang = slide distance, roof
        head=5.0,                        # hook head height beyond the panel
        gap=0.2,                         # slack between the hook and the panel face
        clr=0.1,                         # extra slot width, on top of the laser kerf
        plain_tab=20.0,                  # plain tab under each side wall
        margin=10.0,                     # base margin at the sides and back
        porch=round(a.width * 0.4, 1),   # base extension in front
        oh_eave=20.0, oh_front=20.0, oh_back=10.0,   # roof overhangs
        roof_tab_v=52.5,                 # roof hook neck centre, distance from the peak along the slope
        bridge=12.0,                     # wood left above the spine slot in each gable
        tenon_h=15.0,                    # spine tenon height
        loop_w=30.0, loop_hole=14.0,     # hanging loop width and hole diameter
    )
    th = math.radians(p["pitch"])
    t = p["t"]
    p["th"] = th
    p["rise"] = p["W"] / 2 * math.tan(th)
    p["HP"] = p["HW"] + p["rise"]                 # peak height
    p["LS"] = p["W"] / 2 / math.cos(th)           # slope length, peak to eave corner
    p["HS"] = p["HW"] + p["edge"] * math.tan(th) - 0.5    # side wall height, just under the roof
    p["xs"] = p["W"] / 2 - p["edge"] - t          # inner face of the right side wall
    p["zs2"] = p["HP"] - p["bridge"]              # spine slot top
    p["zs1"] = p["zs2"] - p["tenon_h"]            # spine slot bottom
    p["corner_z"] = (round(p["HW"] * 0.25, 2), round(p["HW"] * 0.75, 2))
    p["side_y"] = (round(p["D"] * 0.3, 2), round(p["D"] * 0.7, 2))
    p["base_x"] = (-p["W"] / 4, p["W"] / 4)
    # Ridge: the right roof stops just short of the peak, the left roof runs past it and laps over.
    p["ridge_R"] = t * math.cos(2 * th) / math.sin(2 * th) + 0.3     # right panel edge, down-slope of the peak
    p["ridge_L"] = -(t / math.sin(2 * th) + 0.3)                     # left panel edge, past the peak
    # The loop plate crosses the roof between these slope positions (measured down-slope from the peak).
    p["loop_reach"] = (t / 2) / math.cos(th)
    p["loop_y"] = balance_point(p)
    return p


def balance_point(p):
    """Front-to-back centre of mass, so the house hangs level from the loop."""
    W, D, HW, t = p["W"], p["D"], p["HW"], p["t"]
    gable = W * HW + 0.5 * W * p["rise"]
    base_d = p["porch"] + D + p["margin"]
    roof_l = p["oh_front"] + D + p["oh_back"]
    roof_w = p["LS"] + p["oh_eave"]
    parts = [
        (gable - math.pi * p["hole_d"] ** 2 / 4, t / 2), (gable, D - t / 2),
        (2 * D * p["HS"], D / 2),
        ((W + 2 * p["margin"]) * base_d, (D + p["margin"] - p["porch"]) / 2),
        (2 * roof_l * roof_w, (D + p["oh_back"] - p["oh_front"]) / 2),
    ]
    y = sum(a * c for a, c in parts) / sum(a for a, _ in parts)
    lo = t + p["loop_w"] / 2 + 5
    return round(min(max(y, lo), D - lo), 1)


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def hook(p0, u, sc, direction, ov, p):
    """L-shaped hook on an edge that starts at p0 and runs in direction u (unit vector,
    counter-clockwise traversal). The neck is centred sc along the edge; the head
    overhangs by ov towards +u (direction = 1) or -u (direction = -1)."""
    n = (u[1], -u[0])                       # outward normal
    h, r = p["neck"] / 2, 1.5
    d0 = p["t"] + p["gap"]                  # underside of the head
    d1 = d0 + p["head"]                     # top of the head
    prof = [(-h, 0), (-h, d1 - r), (-h + r, d1), (h + ov - r, d1), (h + ov, d1 - r),
            (h + ov, d0), (h, d0), (h, 0)]
    if direction < 0:
        prof = [(-s, d) for s, d in reversed(prof)]
    return [(p0[0] + u[0] * (sc + s) + n[0] * d, p0[1] + u[1] * (sc + s) + n[1] * d) for s, d in prof]


def hook_slot(p, lo, hi, direction, ov):
    """Range along the slide axis of the slot for a hook whose neck ends up at lo..hi
    and whose head overhangs towards +axis (1) or -axis (-1). The head goes in at the
    far end of the slot, then the neck slides to the overhang end."""
    c = p["clr"]
    return (lo - c, hi + ov + 0.3) if direction < 0 else (lo - ov - 0.3, hi + c)


def gable(p):
    W, HW, HP, t, th = p["W"], p["HW"], p["HP"], p["t"], p["th"]
    c, s = math.cos(th), math.sin(th)
    pts = [(-W / 2, 0.0)]
    for cx in p["base_x"]:                                  # hooks down through the base, pointing +x
        pts += hook((-W / 2, 0.0), (1, 0), cx + W / 2, 1, p["ov"], p)
    pts += [(W / 2, 0.0), (W / 2, HW)]
    # roof hooks point up the slope, so each roof panel slides down the slope to lock
    pts += hook((W / 2, HW), (-c, s), p["LS"] - p["roof_tab_v"], 1, p["ov_roof"], p) + [(0.0, HP)]
    pts += hook((0.0, HP), (-c, -s), p["roof_tab_v"], -1, p["ov_roof"], p) + [(-W / 2, HW)]
    return pts


def front_back(p, entrance):
    t, cl = p["t"], p["clr"]
    holes = [rect(-t / 2 - cl / 2, p["zs1"], t / 2 + cl / 2, p["zs2"])]            # spine tenon slot
    for zc in p["corner_z"]:                                # slots for the side wall hooks (they point down)
        z0, z1 = hook_slot(p, zc - p["neck"] / 2, zc + p["neck"] / 2, -1, p["ov"])
        holes.append(rect(p["xs"] - cl / 2, z0, p["xs"] + t + cl / 2, z1))
        holes.append(rect(-p["xs"] - t - cl / 2, z0, -p["xs"] + cl / 2, z1))
    circles = [(0.0, p["HW"] * p["hole_frac"], p["hole_d"] / 2)] if entrance else []
    return dict(outline=gable(p), holes=holes, circles=circles)


def side(p):
    D, t, HS = p["D"], p["t"], p["HS"]
    hw = p["plain_tab"] / 2
    pts = [(t, 0.0)]
    for yc in p["side_y"]:                                  # plain tabs that drop into the base last
        pts += [(yc - hw, 0.0), (yc - hw, -t), (yc + hw, -t), (yc + hw, 0.0)]
    pts.append((D - t, 0.0))
    for zc in p["corner_z"]:                                # hooks through the back panel, pointing down
        pts += hook((D - t, 0.0), (0, 1), zc, -1, p["ov"], p)
    pts += [(D - t, HS), (t, HS)]
    for zc in reversed(p["corner_z"]):                      # hooks through the front panel, pointing down
        pts += hook((t, HS), (0, -1), HS - zc, 1, p["ov"], p)
    return dict(outline=pts, holes=[], circles=[])


def base(p):
    W, D, t, m, cl = p["W"], p["D"], p["t"], p["margin"], p["clr"]
    hw = p["plain_tab"] / 2 + cl / 2
    holes = []
    for cx in p["base_x"]:
        x0, x1 = hook_slot(p, cx - p["neck"] / 2, cx + p["neck"] / 2, 1, p["ov"])
        holes.append(rect(x0, -cl / 2, x1, t + cl / 2))                  # front wall hooks
        holes.append(rect(x0, D - t - cl / 2, x1, D + cl / 2))           # back wall hooks
    for c in p["side_y"]:
        holes.append(rect(p["xs"] - cl / 2, c - hw, p["xs"] + t + cl / 2, c + hw))       # right wall tab
        holes.append(rect(-p["xs"] - t - cl / 2, c - hw, -p["xs"] + cl / 2, c + hw))     # left wall tab
    return dict(outline=rect(-W / 2 - m, -p["porch"], W / 2 + m, D + m), holes=holes, circles=[])


def roof(p, left):
    """Roof panel. Local axes: u along the ridge from the front edge, v down the slope
    from the panel's own ridge edge."""
    D, t, cl = p["D"], p["t"], p["clr"]
    of = p["oh_front"]
    edge = p["ridge_L"] if left else p["ridge_R"]          # where this panel's ridge edge sits
    L = of + D + p["oh_back"]
    V = p["LS"] + p["oh_eave"] - edge
    # notch for the loop plate, long enough for the panel to go on up-slope and slide down
    nd = p["loop_reach"] + 0.3 + p["ov_roof"] - edge
    a = of + p["loop_y"] - p["loop_w"] / 2 - 0.3
    b = of + p["loop_y"] + p["loop_w"] / 2 + 0.3
    pts = [(0, 0), (a, 0), (a, nd), (b, nd), (b, 0), (L, 0), (L, V), (0, V)]
    v0, v1 = hook_slot(p, p["roof_tab_v"] - p["neck"] / 2, p["roof_tab_v"] + p["neck"] / 2, -1, p["ov_roof"])
    holes = [rect(of - cl / 2, v0 - edge, of + t + cl / 2, v1 - edge),
             rect(of + D - t - cl / 2, v0 - edge, of + D + cl / 2, v1 - edge)]
    return dict(outline=pts, holes=holes, circles=[])


def spine(p):
    D, t, HP = p["D"], p["t"], p["HP"]
    zs1, zs2, yl, r = p["zs1"], p["zs2"], p["loop_y"], p["loop_w"] / 2
    zb = zs1 - 4                                           # body bottom
    zt = HP - t / 2 * math.tan(p["th"]) - 0.5              # body top, just under the roof
    zc = HP + 16                                           # loop hole centre
    pts = [(0, zs1), (t, zs1), (t, zb), (D - t, zb), (D - t, zs1), (D, zs1), (D, zs2),
           (D - t, zs2), (D - t, zt), (yl + r, zt)]
    pts += [(yl + r * math.cos(math.pi * i / 36), zc + r * math.sin(math.pi * i / 36)) for i in range(37)]
    pts += [(yl - r, zt), (t, zt), (t, zs2), (0, zs2)]
    return dict(outline=pts, holes=[], circles=[(yl, zc, p["loop_hole"] / 2)])


def build(p):
    return [("front", front_back(p, True)), ("back", front_back(p, False)),
            ("base", base(p)), ("side 1", side(p)), ("side 2", side(p)),
            ("roof right", roof(p, False)), ("roof left", roof(p, True)), ("spine + loop", spine(p))]


def bbox(part):
    xs = [x for x, _ in part["outline"]]
    ys = [y for _, y in part["outline"]]
    return min(xs), min(ys), max(xs), max(ys)


def layout(parts, sheet_w, gap=5.0):
    """Shelf packing, tallest first. Returns placements and the sheet size used."""
    items = sorted(parts, key=lambda q: -(bbox(q[1])[3] - bbox(q[1])[1]))
    shelves, placed = [], []          # shelf: [y, height, x_cursor]
    for name, part in items:
        x0, y0, x1, y1 = bbox(part)
        w, h = x1 - x0, y1 - y0
        for sh in shelves:
            if sh[2] + w + gap <= sheet_w and h <= sh[1]:
                break
        else:
            y = gap + sum(s[1] + gap for s in shelves)
            sh = [y, h, gap]
            shelves.append(sh)
        placed.append((name, part, sh[2] - x0, sh[0] + sh[1]))   # dx, shelf bottom
        sh[2] += w + gap
    width = max(s[2] for s in shelves)
    height = gap + sum(s[1] + gap for s in shelves)
    return placed, width, height


def svg(parts, sheet_w):
    placed, w, h = layout(parts, sheet_w)
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.2f}mm" height="{h:.2f}mm" '
           f'viewBox="0 0 {w:.2f} {h:.2f}">',
           f'<g fill="none" stroke="{CUT}" stroke-width="0.1">']
    labels = []
    for name, part, dx, shelf_bottom in placed:
        x0, y0, x1, y1 = bbox(part)
        for poly in [part["outline"]] + part["holes"]:
            d = " ".join(f"{x + dx:.3f},{shelf_bottom - (y - y0):.3f}" for x, y in poly)
            out.append(f'<polygon points="{d}"/>')
        for cx, cy, r in part["circles"]:
            out.append(f'<circle cx="{cx + dx:.3f}" cy="{shelf_bottom - (cy - y0):.3f}" r="{r:.3f}"/>')
        lx = x0 + dx + (x1 - x0) * 0.42
        labels.append(f'<text x="{lx:.2f}" y="{shelf_bottom - min(30, (y1 - y0) * 0.2):.2f}">{name}</text>')
    out.append("</g>")
    out.append(f'<g fill="{MARK}" font-family="sans-serif" font-size="5">' + "".join(labels) + "</g>")
    out.append("</svg>")
    return "\n".join(out), w, h


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--width", type=float, default=150.0, help="outer width, the one real measurement")
    ap.add_argument("--depth-ratio", type=float, default=0.9)
    ap.add_argument("--wall-ratio", type=float, default=1.1)
    ap.add_argument("--pitch", type=float, default=40.0)
    ap.add_argument("--thickness", type=float, default=4.0, help="measured sheet thickness")
    ap.add_argument("--edge", type=float, default=8.0, help="side wall inset from the front panel edge")
    ap.add_argument("--hole", type=float, default=64.0, help="entrance hole diameter")
    ap.add_argument("--sheet-width", type=float, default=600.0)
    ap.add_argument("--out", default="birdhouse.svg")
    a = ap.parse_args()
    p = params(a)
    text, w, h = svg(build(p), a.sheet_width)
    with open(a.out, "w") as f:
        f.write(text)
    print(f"house {p['W']} x {p['D']} x {p['HP']:.1f} to the peak, walls {p['HW']}, pitch {p['pitch']} deg, {p['t']} mm sheet")
    print(f"entrance {p['hole_d']} mm, loop at y = {p['loop_y']} (house centre {p['D'] / 2})")
    print(f"8 parts, 16 hooks, layout {w:.0f} x {h:.0f} mm -> {a.out}")


if __name__ == "__main__":
    main()
