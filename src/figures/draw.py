"""Draws the lifters in the moment arm and squat diagrams (src/widgets/moment-*.html, squat-diagram.html).
Run by hand after a change:  pip install shapely && python3 src/figures/draw.py
Each body is built from joint positions, so the angles on the page stay true to the lift."""
import math, pathlib
from shapely.geometry import Point, Polygon, LineString
from shapely.ops import unary_union

OUT = pathlib.Path(__file__).parent.parent / "widgets"
INK, SHIRT, SHORTS, SKIN, PAPER = "#15171A", "#15171A", "#4A4F57", "#A3A69F", "#E6E6E2"


def limb(*pts):
    """A tapered, rounded shape through (x, y, radius) points."""
    parts = []
    for (x1, y1, r1), (x2, y2, r2) in zip(pts, pts[1:]):
        parts.append(unary_union([Point(x1, y1).buffer(r1), Point(x2, y2).buffer(r2)]).convex_hull)
    return unary_union(parts).buffer(3).buffer(-3)


def path(shape, fill):
    shapes = shape.geoms if hasattr(shape, "geoms") else [shape]
    d = "".join("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in s.simplify(.25).exterior.coords[:-1]) + "Z" for s in shapes)
    return f'<path d="{d}" fill="{fill}"/>'


def at(a, b, t, off=0):
    """A point part way from a to b, pushed sideways by off (positive = to the lifter's front, facing right)."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy)
    return a[0] + dx * t - dy / n * off, a[1] + dy * t + dx / n * off


def body(ankle, knee, hip, shoulder, head, hand, elbow):
    k = lambda p, r: (*p, r)
    shank = limb(k(knee, 7.5), k(at(knee, ankle, .32, 3.5), 9.5), k(at(knee, ankle, .7, 1), 6), k(ankle, 4.8))
    thigh = limb(k(hip, 14), k(at(hip, knee, .4, -2), 13), k(knee, 8.5))
    shorts = limb(k(at(hip, shoulder, .08), 14), k(hip, 15), k(at(hip, knee, .52, -1.5), 13.5))
    torso = limb(k(at(hip, shoulder, .1), 12.5), k(at(hip, shoulder, .45, 0), 12), k(at(hip, shoulder, .8, 2), 16), k(shoulder, 11.5))
    neck = limb(k(at(shoulder, head, .1), 7), k(at(shoulder, head, .75), 5.5))
    lean = math.atan2(head[0] - shoulder[0], shoulder[1] - head[1])
    skull = unary_union([Point(*head).buffer(11), Point(head[0] + 3.5 * math.cos(lean * .4), head[1] + 5).buffer(8)]).convex_hull
    hair = skull.intersection(Polygon([(head[0] - 20, head[1] - 20), (head[0] + 14, head[1] - 20), (head[0] + 8, head[1] - 4), (head[0] - 4, head[1] - 3), (head[0] - 7, head[1] + 7), (head[0] - 20, head[1] + 7)]))
    upper = limb(k(shoulder, 9.5), k(at(shoulder, elbow, .45), 7.8), k(elbow, 5.6))
    sleeve = limb(k(shoulder, 10.5), k(at(shoulder, elbow, .38), 9.2))
    fore = limb(k(elbow, 5.6), k(at(elbow, hand, .3), 6.6), k(hand, 4), )
    palm = Point(*hand).buffer(5)
    ax, ay = ankle
    shoe = Polygon([(ax - 11, ay + 8), (ax - 10, ay - 2), (ax - 5, ay - 6), (ax + 6, ay - 5), (ax + 14, ay + 1), (ax + 26, ay + 3.5), (ax + 28, ay + 8)]).buffer(1.5)
    order = [(shank, SKIN), (shoe, INK), (thigh, SKIN), (neck, SKIN), (torso, SHIRT), (shorts, SHORTS), (skull, SKIN), (hair, INK), (upper, SKIN), (fore, SKIN), (palm, SKIN), (sleeve, "#2B2F35")]
    return f'<g stroke="{PAPER}" stroke-width="1.4" stroke-linejoin="round">' + "".join(path(s, c) for s, c in order) + "</g>"


def plate(x, y, r=33):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="#15171A" fill-opacity=".13" stroke="#15171A" stroke-opacity=".45" stroke-width="2"/>'
            f'<circle cx="{x}" cy="{y}" r="7" fill="#F4F4F0" stroke="#D2262F" stroke-width="4"/>')


def floor(*spans, y):
    return "".join(f'<path d="M{a} {y}H{b}" stroke="#C6C8C1" stroke-width="3" stroke-linecap="round"/>' for a, b in spans)


def dash(x, a, b, c="#2450E0"):
    return f'<path d="M{x} {a}V{b}" stroke="{c}" stroke-width="2" stroke-dasharray="5 6" fill="none"/>'


def label(x, y, t, c=INK, anchor="middle"):
    return f'<text x="{x}" y="{y}" fill="{c}" text-anchor="{anchor}">{t}</text>'


def figure(name, h, key, title, art, caption):
    (OUT / f"{name}.html").write_text(
        f'<figure class="diagram"><svg viewBox="0 0 440 {h}" width="440" height="{h}" role="img" aria-labelledby="{key}"><title id="{key}">{title}</title>\n'
        f'<g font-family="Inter,Arial,sans-serif" font-size="15" font-weight="600">{art}</g></svg>\n<figcaption>{caption}</figcaption></figure>\n')


# deadlift
L = body((100, 202), (115, 153), (66, 130), (117, 90), (138, 71), (110, 172), (114, 131))
R = body((320, 202), (336, 154), (286, 130), (343, 98), (366, 81), (358, 172), (352, 136))
figure("moment-deadlift", 246, "md-t",
       "Two deadlift starts. On the left the bar is over the middle of the foot, close to the shin. On the right it has rolled forward, so the distance from the hip to the bar is longer.",
       floor((14, 206), (234, 426), y=212) + dash(110, 46, 210) + dash(358, 46, 210) + L + plate(110, 178) + R + plate(358, 178)
       + dash(66, 130, 230, "#D2262F") + dash(286, 130, 230, "#D2262F")
       + '<path d="M66 229H110M286 229H358" stroke="#D2262F" stroke-width="5"/>' + label(110, 28, "Bar over mid-foot") + label(330, 28, "Bar drifted forward"),
       "The red line is the hip's moment arm. Let the bar roll forward and the same weight pulls much harder on your hips and back.")
# squat lean
L = body((104, 210), (137, 168), (82, 172), (113, 119), (131, 93), (104, 122), (92, 146))
R = body((324, 210), (347, 163), (293, 171), (335, 127), (357, 104), (324, 134), (312, 156))
figure("moment-squat", 250, "ms-t",
       "Two squats at the bottom, with the bar over the middle of the foot in both. Upright: the hip and the knee are about the same distance from the bar line. Leaning forward: the hip is further from the line and the knee is closer.",
       floor((20, 200), (240, 420), y=220) + dash(110, 46, 218) + dash(330, 46, 218) + L + R + plate(110, 119, 30) + plate(330, 128, 30)
       + '<g stroke-width="5"><path d="M82 236H110M293 236H330" stroke="#D2262F"/><path d="M110 236H137M330 236H347" stroke="#2450E0"/></g>'
       + dash(82, 176, 234, "#D2262F") + dash(293, 176, 234, "#D2262F") + dash(137, 172, 234) + dash(347, 168, 234)
       + label(110, 30, "More upright") + label(330, 30, "More lean"),
       "Red is the distance from the bar to the hip. Blue is the distance to the knee. Lean forward and the hips take more of the work. Stay upright and the knees do.")
# squat, top and bottom
L = body((104, 210), (110, 159), (104, 105), (110, 48), (122, 20), (102, 54), (94, 78))
R = body((324, 210), (356, 168), (302, 174), (333, 121), (351, 95), (324, 124), (312, 148))
figure("squat-diagram", 236, "sq-t",
       "Side view of a back squat, standing and at the bottom. In both, the bar stays over the middle of the foot. At the bottom the hip is slightly lower than the knee.",
       floor((20, 200), (240, 420), y=220) + dash(110, 6, 218) + dash(330, 6, 218) + L + R + plate(110, 50, 30) + plate(330, 121, 30),
       "The red circle is the bar. It stays over the middle of your foot the whole way down and up.")
# bag
L = body((78, 202), (80, 153), (77, 103), (80, 52), (85, 24), (103, 78), (84, 86))
R = body((266, 202), (268, 153), (265, 103), (268, 52), (273, 24), (362, 54), (315, 55))
bag = lambda x, y: f'<path d="M{x-14} {y}h28l3 30h-34zM{x-7} {y}q7 -14 14 0" fill="#D2262F" stroke="{PAPER}" stroke-width="1.4"/>'
figure("moment-bag", 220, "mb-t",
       "The same 20 pound bag held two ways. Close to the body the distance to the shoulder is short. At arm's length it is about four times longer.",
       floor((40, 150), (228, 340), y=212) + L + bag(104, 80) + R + bag(363, 58)
       + '<g stroke="#2450E0" stroke-width="4" fill="none"><path d="M80 128H104M80 121v14M104 121v14M268 108H363M268 101v14M363 101v14"/></g>'
       + label(114, 133, "Short arm: easy", "#2450E0", "start") + label(292, 134, "Long arm: hard", "#2450E0", "start"),
       "Same bag, same weight. The blue line is the moment arm: how far the weight sits from the joint holding it.")
