"""Generate a 2x-supersampled, 3D-shaded full-body Spider-Man suit layer
conformed pixel-perfectly to public/assets/profile-nobg.png (720x900 RGBA).

Outputs:
  public/assets/spiderman-suit.png (720x900 32-bit RGBA)
  Optional previews via --dark-preview and --debug-overlay.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

OUT_W, OUT_H = 720, 900
SS = 2
W, H = OUT_W * SS, OUT_H * SS

# Exact landmarks verified on public/assets/profile-nobg.png (720x900)
HEAD_CX, HEAD_CY = 371.0, 162.0
NOSE_X, NOSE_Y = 371.0, 174.0
LEFT_EYE = (340.0, 162.0)
RIGHT_EYE = (402.0, 160.0)
CHEST_CX, CHEST_CY = 364.0, 428.0


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    if edge1 == edge0:
        return (x >= edge0).astype(np.float32)
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def make_honeycomb(w: int, h: int, period: float = 10.0) -> np.ndarray:
    """Tileable micro-honeycomb/hex weave shading map in [-1, 1]."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    s3 = math.sqrt(3.0)
    q = xx / period
    r = yy / (period * 0.866)
    g1 = np.cos(2.0 * math.pi * q)
    g2 = np.cos(2.0 * math.pi * (0.5 * q + 0.5 * s3 * r / 1.5))
    g3 = np.cos(2.0 * math.pi * (-0.5 * q + 0.5 * s3 * r / 1.5))
    hex_pat = (g1 + g2 + g3) / 3.0
    # Crisp fabric dimples
    return np.tanh(hex_pat * 1.9).astype(np.float32)


def build_normal_field(alpha_f: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Build smooth 3D surface normals by combining silhouette inflation and anatomical domes."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    px = xx / SS
    py = yy / SS

    mask = alpha_f > 0.25
    dist = ndimage.distance_transform_edt(mask).astype(np.float32)
    # Soft inflated dome heightfield from silhouette distance
    inflated = np.sqrt(np.clip(dist / (75.0 * SS), 0.0, 1.6))
    inflated = ndimage.gaussian_filter(inflated, sigma=14.0 * SS)

    # Analytical 3D ovoid head dome
    hx = (px - HEAD_CX) / 80.0
    hy = (py - 156.0) / 102.0
    hr2 = hx * hx + hy * hy
    head_dome = np.sqrt(np.clip(1.0 - hr2, 0.0, 1.0)) * smoothstep(285.0, 225.0, py)

    # Sculpted pectoral / chest volume dome (broad vertical radius so no crease appears at waist)
    cx = (px - CHEST_CX) / 185.0
    cy = (py - 495.0) / 360.0
    chest_dome = np.sqrt(np.clip(1.0 - (cx * cx * 0.72 + cy * cy * 0.55), 0.0, 1.0)) * smoothstep(270.0, 355.0, py)

    # Subtle pectoral ridge separation
    pec_l = np.exp(-(((px - 310.0) / 68.0) ** 2 + ((py - 420.0) / 56.0) ** 2))
    pec_r = np.exp(-(((px - 418.0) / 68.0) ** 2 + ((py - 420.0) / 56.0) ** 2))

    # Subtle deltoid / shoulder caps
    delt_l = np.exp(-(((px - 208.0) / 72.0) ** 2 + ((py - 392.0) / 68.0) ** 2))
    delt_r = np.exp(-(((px - 520.0) / 72.0) ** 2 + ((py - 392.0) / 68.0) ** 2))

    # Cylindrical arm shafts
    arm_l = np.exp(-(((px - 155.0) / 62.0) ** 2)) * smoothstep(370.0, 460.0, py)
    arm_r = np.exp(-(((px - 566.0) / 62.0) ** 2)) * smoothstep(370.0, 460.0, py)

    # Combine heights
    height = (
        inflated * 1.15
        + head_dome * 0.62
        + chest_dome * 0.45
        + (pec_l + pec_r) * 0.16
        + (delt_l + delt_r) * 0.18
        + (arm_l + arm_r) * 0.14
    )
    height = ndimage.gaussian_filter(height, sigma=2.5 * SS)

    gy, gx = np.gradient(height)
    scale = 26.0 * SS
    nx = -gx * scale
    ny = -gy * scale
    nz = np.ones_like(nx)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    return nx / norm, ny / norm, nz / norm


def build_panel_masks() -> tuple[np.ndarray, np.ndarray]:
    """Return (red_mask, seam_mask) in [0, 1] with smooth classic Spider-Man color blocking."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    px = xx / SS
    py = yy / SS

    # 1. Full crimson head mask & neck down to curved collar seam
    collar_curve = 304.0 + 18.0 * np.exp(-(((px - 368.0) / 92.0) ** 2))
    is_head_neck = py < collar_curve

    # 2. Classic central crimson chest/abdomen V-panel (smooth continuous taper)
    t_torso = np.clip((py - 310.0) / 590.0, 0.0, 1.0)
    # Broad across chest (half_w ~ 142), tapering sleekly through ribs/waist (half_w ~ 94..102)
    half_w = 148.0 * (1.0 - 0.36 * smoothstep(0.08, 0.62, t_torso)) + 8.0 * smoothstep(0.75, 1.0, t_torso)
    # Slight graceful pinch at lower ribs
    half_w -= 10.0 * np.exp(-(((t_torso - 0.56) / 0.20) ** 2))
    center_x = 365.0 - 11.0 * smoothstep(0.45, 1.0, t_torso)
    in_center_panel = np.abs(px - center_x) < half_w

    # 3. Sweeping crimson shoulder yoke & smooth outer-arm racing stripes
    # Smooth curved yoke arching from collarbone out across shoulders (y=280..418)
    yoke_bottom = 358.0 + 76.0 * np.exp(-(((px - 365.0) / 155.0) ** 2)) - 22.0 * np.exp(-(((np.abs(px - 365.0) - 210.0) / 65.0) ** 2))
    in_yoke = py < yoke_bottom

    # Outer sleeve crimson bands following the real outer jacket contour smoothly
    # Left outer edge roughly: y=330->192, y=440->128, y=520->101, y=620->89, y=720->86, y=820->100
    sleeve_inner_l = np.interp(py, [320, 400, 500, 620, 740, 860, 900], [238, 206, 178, 168, 170, 186, 198])
    sleeve_inner_r = np.interp(py, [320, 400, 500, 620, 740, 860, 900], [492, 524, 548, 558, 548, 520, 504])
    in_outer_sleeve_l = (px < sleeve_inner_l) & (py > 315.0)
    in_outer_sleeve_r = (px > sleeve_inner_r) & (py > 315.0)

    # Combine smoothly via morphological blur + crisp threshold (no jagged corners!)
    raw_union = (is_head_neck | in_yoke | in_center_panel | in_outer_sleeve_l | in_outer_sleeve_r).astype(np.float32)
    # Soften intersections gently so rib/armpit blue curves flow organically
    red_smooth = ndimage.gaussian_filter(raw_union, sigma=6.5 * SS)
    red_mask = smoothstep(0.46, 0.54, red_smooth)

    # Crisp dark piping seam along red/blue boundaries
    gy, gx = np.gradient(red_smooth)
    grad_mag = np.sqrt(gx * gx + gy * gy) * (10.5 * SS)
    seam_mask = np.clip(grad_mag * 1.65, 0.0, 1.0) * smoothstep(322.0, 355.0, py)
    return red_mask, seam_mask


def draw_embossed_line(
    web_layer: Image.Image,
    shadow_layer: Image.Image,
    hi_layer: Image.Image,
    pts: list[tuple[float, float]],
    width_px: float,
) -> None:
    if len(pts) < 2:
        return
    sp = [(x * SS, y * SS) for x, y in pts]
    w = max(2, round(width_px * SS))
    ImageDraw.Draw(shadow_layer).line(
        [(x + 1.0 * SS, y + 1.2 * SS) for x, y in sp], fill=(0, 0, 0, 165), width=w + SS, joint="curve"
    )
    ImageDraw.Draw(hi_layer).line(
        [(x - 0.65 * SS, y - 0.65 * SS) for x, y in sp], fill=(255, 220, 220, 82), width=max(1, w // 2), joint="curve"
    )
    ImageDraw.Draw(web_layer).line(sp, fill=(14, 15, 20, 245), width=w, joint="curve")


def build_head_webbing() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Perspective-curved geodesic webbing radiating across the 3D ovoid head mask."""
    web = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    shd = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    hi = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    # 16 radial spokes radiating smoothly from nose bridge (371, 174)
    spoke_angles_deg = [
        -90, -68, -46, -25, -5, 16, 37, 58, 78,
        102, 122, 143, 164, 185, 205, 226, 248,
    ]
    rx_max, ry_max = 115.0, 145.0
    for deg in spoke_angles_deg:
        th = math.radians(deg)
        pts: list[tuple[float, float]] = []
        for s in range(0, 26):
            t = s / 25.0
            # Bow slightly outward around face curvature for 3D spherical wrap
            bow = 1.0 + 0.14 * math.sin(t * math.pi)
            x = NOSE_X + math.cos(th) * (t * rx_max * bow)
            y = NOSE_Y + math.sin(th) * (t * ry_max * bow)
            pts.append((x, y))
        draw_embossed_line(web, shd, hi, pts, width_px=2.1)

    # 7 concentric curved scalloped web rings wrapping the head & neck
    ring_radii = [0.16, 0.28, 0.42, 0.56, 0.72, 0.88, 1.05]
    sorted_ang = sorted(math.radians(a) for a in spoke_angles_deg)
    sorted_ang.append(sorted_ang[0] + 2.0 * math.pi)

    for ri, r_frac in enumerate(ring_radii):
        for ai in range(len(sorted_ang) - 1):
            a0 = sorted_ang[ai]
            a1 = sorted_ang[ai + 1]
            # Slight authentic inward scallop between radial spokes
            pts = []
            for k in range(0, 11):
                u = k / 10.0
                ang = a0 + (a1 - a0) * u
                scallop = 1.0 - 0.10 * math.sin(u * math.pi)
                r = r_frac * scallop
                x = NOSE_X + math.cos(ang) * (r * rx_max)
                y = NOSE_Y + math.sin(ang) * (r * ry_max)
                pts.append((x, y))
            draw_embossed_line(web, shd, hi, pts, width_px=1.65 + ri * 0.08)

    return (
        np.array(web, dtype=np.float32) / 255.0,
        np.array(shd, dtype=np.float32) / 255.0,
        np.array(hi, dtype=np.float32) / 255.0,
    )


def build_body_webbing() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Curved anatomical webbing radiating from chest emblem center across crimson panels."""
    web = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    shd = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    hi = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    num_spokes = 22
    angles = [2.0 * math.pi * i / num_spokes - math.pi / 2.0 for i in range(num_spokes)]
    for ang in angles:
        pts: list[tuple[float, float]] = []
        for s in range(0, 32):
            t = s / 31.0
            r = t * 560.0
            # Subtle pectoral curve near upper torso & natural gravity drape downward
            dx = math.cos(ang) * r
            dy = math.sin(ang) * r * 1.15
            # Gentle horizontal spread on shoulders/chest
            curve_x = dx * (1.0 + 0.06 * math.sin(t * math.pi))
            curve_y = dy + 18.0 * (dx / 280.0) ** 2 * t
            pts.append((CHEST_CX + curve_x, CHEST_CY + curve_y))
        draw_embossed_line(web, shd, hi, pts, width_px=2.3)

    # Scalloped horizontal/concentric rings across chest, yoke, waist & outer arms
    ring_dists = [48, 86, 128, 174, 224, 278, 336, 398, 464, 534]
    sorted_ang = angles + [angles[0] + 2.0 * math.pi]
    for ri, r_base in enumerate(ring_dists):
        for ai in range(num_spokes):
            a0 = sorted_ang[ai]
            a1 = sorted_ang[ai + 1]
            pts = []
            for k in range(0, 10):
                u = k / 9.0
                ang = a0 + (a1 - a0) * u
                scallop = 1.0 - 0.11 * math.sin(u * math.pi)
                r = r_base * scallop
                t = r / 560.0
                dx = math.cos(ang) * r
                dy = math.sin(ang) * r * 1.15
                curve_x = dx * (1.0 + 0.06 * math.sin(t * math.pi))
                curve_y = dy + 18.0 * (dx / 280.0) ** 2 * t
                pts.append((CHEST_CX + curve_x, CHEST_CY + curve_y))
            draw_embossed_line(web, shd, hi, pts, width_px=1.8 + ri * 0.05)

    return (
        np.array(web, dtype=np.float32) / 255.0,
        np.array(shd, dtype=np.float32) / 255.0,
        np.array(hi, dtype=np.float32) / 255.0,
    )


def sample_cubic_bezier(
    p0: tuple[float, float],
    p1: tuple[float, float],
    p2: tuple[float, float],
    p3: tuple[float, float],
    steps: int = 24,
) -> list[tuple[float, float]]:
    out = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        out.append((x, y))
    return out


def render_single_lens(
    center: tuple[float, float],
    mirror: bool,
    hex_map: np.ndarray,
) -> Image.Image:
    """Render one expressive sculpted Spider-Man eye lens with black armored rim & pearl white core."""
    cx, cy = center
    sgn = -1.0 if mirror else 1.0

    # Local coordinates relative to eye center (left eye points up-left toward temple)
    def pt(dx: float, dy: float) -> tuple[float, float]:
        return ((cx + sgn * dx) * SS, (cy + dy) * SS)

    # Outer thick black armored rim polygon
    outer_pts = (
        sample_cubic_bezier(pt(24, 4), pt(18, -14), pt(-8, -26), pt(-31, -24))
        + sample_cubic_bezier(pt(-31, -24), pt(-35, -4), pt(-22, 19), pt(2, 19))
        + sample_cubic_bezier(pt(2, 19), pt(16, 18), pt(22, 12), pt(24, 4))
    )
    # Inner pearl-white lens cutout polygon (thicker frame on upper outer corner like classic/MCU suit)
    inner_pts = (
        sample_cubic_bezier(pt(18, 4), pt(13, -7), pt(-6, -15), pt(-22, -14))
        + sample_cubic_bezier(pt(-22, -14), pt(-23, -1), pt(-14, 12), pt(2, 12))
        + sample_cubic_bezier(pt(2, 12), pt(12, 12), pt(16, 9), pt(18, 4))
    )

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    # Subtle contact drop shadow beneath armored rim
    shd = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shd).polygon([(x + 2 * SS, y + 3 * SS) for x, y in outer_pts], fill=(0, 0, 0, 175))
    shd = shd.filter(ImageFilter.GaussianBlur(radius=3.2 * SS))
    layer = Image.alpha_composite(layer, shd)

    # Outer matte-black frame
    rim = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(rim).polygon(outer_pts, fill=(10, 12, 16, 255))
    # Subtle bevel sheen along top edge of rim
    ImageDraw.Draw(rim).line(outer_pts[:28], fill=(120, 132, 154, 120), width=max(2, round(1.3 * SS)))
    layer = Image.alpha_composite(layer, rim)

    # White convex gradient lens with faint shutter texture
    inner_mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(inner_mask).polygon(inner_pts, fill=255)
    im_arr = np.array(inner_mask, dtype=np.float32) / 255.0

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    lx = (xx / SS - (cx - sgn * 4.0)) / 24.0
    ly = (yy / SS - (cy - 2.0)) / 18.0
    radial = np.clip(1.0 - (lx * lx + ly * ly) * 0.52, 0.0, 1.0)
    # Recessed inner edge shadow
    inner_dist = ndimage.distance_transform_edt(im_arr > 0.5).astype(np.float32)
    edge_ao = smoothstep(0.0, 4.5 * SS, inner_dist)

    base_luma = (0.72 + 0.25 * radial) * (0.72 + 0.28 * edge_ao) + 0.025 * hex_map
    # Crisp soft studio specular reflection in upper-left quadrant
    glint = np.exp(-(((xx / SS - (cx - sgn * 5.0)) / 9.0) ** 2 + ((yy / SS - (cy - 5.5)) / 4.2) ** 2)) * 0.26
    val = np.clip(base_luma + glint, 0.0, 1.0)

    r_ch = np.clip(val * 244.0 + 4.0, 0, 255)
    g_ch = np.clip(val * 247.0 + 5.0, 0, 255)
    b_ch = np.clip(val * 255.0 + 6.0, 0, 255)
    lens_rgba = np.dstack([r_ch, g_ch, b_ch, im_arr * 255.0]).astype(np.uint8)
    lens_img = Image.fromarray(lens_rgba, mode="RGBA")
    return Image.alpha_composite(layer, lens_img)


def render_chest_emblem() -> Image.Image:
    """Crisp symmetric obsidian 8-legged Spider-Man chest emblem with contact shadow & rim highlight."""
    cx, cy = CHEST_CX, CHEST_CY
    scale = 1.18

    def poly(side: int, coords: list[tuple[float, float]]) -> list[tuple[float, float]]:
        return [((cx + side * x * scale) * SS, (cy + y * scale) * SS) for x, y in coords]

    emblem_mask = Image.new("L", (W, H), 0)
    draw = ImageDraw.Draw(emblem_mask)

    # Sleek angular head/thorax & abdomen core
    head_body = [
        (0, -24), (7, -14), (10, -2), (7, 10), (13, 24), (9, 44), (0, 58),
        (-9, 44), (-13, 24), (-7, 10), (-10, -2), (-7, -14),
    ]
    draw.polygon([((cx + x * scale) * SS, (cy + y * scale) * SS) for x, y in head_body], fill=255)

    # Symmetric 4 legs per side (2 sweeping up, 2 sweeping down)
    legs = [
        # Upper outer leg
        [(7, -10), (26, -24), (36, -62), (41, -78), (39, -52), (31, -18), (11, -2)],
        # Upper inner leg
        [(9, -4), (24, -12), (52, -38), (64, -56), (57, -30), (30, -4), (11, 4)],
        # Lower inner leg
        [(10, 4), (34, 6), (56, 28), (63, 52), (49, 28), (29, 14), (10, 12)],
        # Lower outer leg
        [(10, 14), (25, 28), (36, 62), (41, 88), (28, 60), (19, 34), (8, 22)],
    ]
    for side in (-1, 1):
        for leg in legs:
            draw.polygon(poly(side, leg), fill=255)

    em_arr = np.array(emblem_mask, dtype=np.float32) / 255.0
    # Contact shadow
    shd = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    shd_arr = np.array(emblem_mask.filter(ImageFilter.GaussianBlur(radius=3.8 * SS)), dtype=np.float32)
    shd_rgba = np.zeros((H, W, 4), dtype=np.uint8)
    shd_rgba[..., 3] = np.clip(shd_arr * 0.72, 0, 255).astype(np.uint8)
    shd_shift = Image.fromarray(shd_rgba, mode="RGBA")
    shd.paste(shd_shift, (round(2 * SS), round(3 * SS)), shd_shift)

    # Raised dark obsidian body with top-edge cool specular bevel
    gy, gx = np.gradient(ndimage.gaussian_filter(em_arr, sigma=1.4 * SS))
    bevel = np.clip((-gy * 2.2 - gx * 1.4), -0.4, 1.0)
    base_r = np.clip(10.0 + 38.0 * np.maximum(bevel, 0.0), 0, 255)
    base_g = np.clip(12.0 + 44.0 * np.maximum(bevel, 0.0), 0, 255)
    base_b = np.clip(18.0 + 62.0 * np.maximum(bevel, 0.0), 0, 255)
    em_rgba = np.dstack([base_r, base_g, base_b, em_arr * 255.0]).astype(np.uint8)
    em_img = Image.fromarray(em_rgba, mode="RGBA")
    return Image.alpha_composite(shd, em_img)


def generate_suit(base_path: Path, out_path: Path, dark_preview: Path | None, debug_overlay: Path | None) -> None:
    base_img = Image.open(base_path).convert("RGBA")
    if base_img.size != (OUT_W, OUT_H):
        raise ValueError(f"Expected base image {OUT_W}x{OUT_H}, got {base_img.size}")

    base_ss = base_img.resize((W, H), Image.Resampling.LANCZOS)
    base_arr = np.array(base_ss, dtype=np.float32)
    alpha_f = base_arr[..., 3] / 255.0

    # Build 3D surface normals, fine micro-honeycomb weave, and crisp panel masks
    nx, ny, nz = build_normal_field(alpha_f)
    hex_map = make_honeycomb(W, H, period=4.6 * SS)
    red_mask, seam_mask = build_panel_masks()

    # Very subtle logo-free fabric crease modulation strictly on the lower jacket area
    luma_base = (0.299 * base_arr[..., 0] + 0.587 * base_arr[..., 1] + 0.114 * base_arr[..., 2]) / 255.0
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    px = xx / SS
    py = yy / SS
    # Soften jacket zipper/fold contribution so no hard diagonal line crosses the blue panels
    broad_folds = ndimage.gaussian_filter(luma_base, sigma=22.0 * SS)
    fold_detail = np.clip((broad_folds - 0.10) * 0.9, -0.09, 0.10)
    fold_weight = smoothstep(330.0, 395.0, py) * (1.0 - np.exp(-(((px - 228.0) / 52.0) ** 2 + ((py - 395.0) / 44.0) ** 2)))
    fold_weight *= 1.0 - np.exp(-(((px - 505.0) / 60.0) ** 2 + ((py - 385.0) / 52.0) ** 2))

    # Dramatic dark-editorial studio lighting (matches Dewa's real moody cutout)
    key_dir = np.array([-0.22, -0.38, 0.90], dtype=np.float32)
    key_dir /= np.linalg.norm(key_dir)
    n_dot_l = np.clip(nx * key_dir[0] + ny * key_dir[1] + nz * key_dir[2], 0.0, 1.0)
    fill = np.clip(nx * 0.45 - ny * 0.15 + nz * 0.85, 0.0, 1.0) * 0.18

    # Half-vector specular for subtle satin performance-fabric sheen
    half_v = key_dir + np.array([0.0, 0.0, 1.0], dtype=np.float32)
    half_v /= np.linalg.norm(half_v)
    n_dot_h = np.clip(nx * half_v[0] + ny * half_v[1] + nz * half_v[2], 0.0, 1.0)
    spec = np.power(n_dot_h, 22.0) * (0.24 + 0.08 * hex_map)

    # Cool blue/white Fresnel rim light matching dark editorial site aesthetic
    fresnel = np.power(np.clip(1.0 - nz, 0.0, 1.0), 2.1)
    rim_left = fresnel * smoothstep(-0.08, -0.60, nx)
    rim_right = fresnel * smoothstep(0.08, 0.60, nx)

    # Deep anatomical AO under chin/neck, armpits, and natural lower-torso vignette
    chin_ao = 1.0 - 0.42 * np.exp(-(((px - 370.0) / 72.0) ** 2 + ((py - 262.0) / 30.0) ** 2))
    armpit_l = 1.0 - 0.34 * np.exp(-(((px - 224.0) / 48.0) ** 2 + ((py - 495.0) / 110.0) ** 2))
    armpit_r = 1.0 - 0.34 * np.exp(-(((px - 504.0) / 48.0) ** 2 + ((py - 495.0) / 110.0) ** 2))
    lower_vignette = 1.0 - 0.36 * smoothstep(580.0, 900.0, py)

    diffuse = np.clip(
        (0.20 + 0.86 * np.power(n_dot_l, 1.25) + fill) * chin_ao * armpit_l * armpit_r * lower_vignette
        + fold_detail * fold_weight,
        0.10,
        1.18,
    )
    weave_mod = 1.0 + 0.055 * hex_map

    # Rich cinematic movie crimson & midnight tactical navy palettes
    red_rgb = np.stack([
        np.full((H, W), 178.0, dtype=np.float32),
        np.full((H, W), 19.0, dtype=np.float32),
        np.full((H, W), 26.0, dtype=np.float32),
    ], axis=-1)
    blue_rgb = np.stack([
        np.full((H, W), 19.0, dtype=np.float32),
        np.full((H, W), 42.0, dtype=np.float32),
        np.full((H, W), 104.0, dtype=np.float32),
    ], axis=-1)

    albedo = red_rgb * red_mask[..., None] + blue_rgb * (1.0 - red_mask[..., None])
    color = albedo * (diffuse * weave_mod)[..., None]

    # Add satin specular highlight + crisp studio rim highlights
    color += spec[..., None] * np.array([255.0, 200.0, 205.0], dtype=np.float32) * red_mask[..., None]
    color += (spec * 1.25)[..., None] * np.array([135.0, 185.0, 255.0], dtype=np.float32) * (1.0 - red_mask[..., None])
    color += rim_left[..., None] * np.array([120.0, 185.0, 255.0], dtype=np.float32) * 0.55
    color += rim_right[..., None] * np.array([230.0, 95.0, 110.0], dtype=np.float32) * 0.45

    # Apply crisp dark beveled piping seam along red/blue boundaries
    color = color * (1.0 - 0.80 * seam_mask[..., None])

    # Composite raised geodesic webbing strictly onto crimson panels
    head_mask_zone = smoothstep(318.0, 292.0, py)
    body_mask_zone = 1.0 - head_mask_zone

    hw_web, hw_shd, hw_hi = build_head_webbing()
    bw_web, bw_shd, bw_hi = build_body_webbing()

    # Combine head & body webs cleanly at collar seam
    web_shd_a = (hw_shd[..., 3] * head_mask_zone + bw_shd[..., 3] * body_mask_zone) * red_mask
    web_hi_a = (hw_hi[..., 3] * head_mask_zone + bw_hi[..., 3] * body_mask_zone) * red_mask
    web_a = (hw_web[..., 3] * head_mask_zone + bw_web[..., 3] * body_mask_zone) * red_mask

    color = color * (1.0 - 0.65 * web_shd_a[..., None])
    color = color + web_hi_a[..., None] * np.array([255.0, 195.0, 195.0], dtype=np.float32) * 0.45
    web_col = np.array([16.0, 18.0, 24.0], dtype=np.float32) * (0.65 + 0.55 * n_dot_l[..., None])
    color = color * (1.0 - web_a[..., None]) + web_col * web_a[..., None]

    # Subtle dark seam line framing the neck-to-shoulder collar curve
    collar_y = 304.0 + 18.0 * np.exp(-(((px - 368.0) / 90.0) ** 2))
    collar_seam = np.exp(-(((py - collar_y) / 2.0) ** 2))
    color = color * (1.0 - 0.52 * collar_seam[..., None])

    # Assemble base suit RGBA clipped cleanly to profile-nobg.png alpha silhouette
    suit_rgba = np.dstack([np.clip(color, 0, 255), np.clip(alpha_f * 255.0, 0, 255)]).astype(np.uint8)
    suit_img = Image.fromarray(suit_rgba, mode="RGBA")

    # Composite crisp expressive Spider-Man lenses & sculpted chest emblem
    left_lens = render_single_lens(LEFT_EYE, mirror=False, hex_map=hex_map)
    right_lens = render_single_lens(RIGHT_EYE, mirror=True, hex_map=hex_map)
    chest_emblem = render_chest_emblem()

    suit_img = Image.alpha_composite(suit_img, left_lens)
    suit_img = Image.alpha_composite(suit_img, right_lens)
    suit_img = Image.alpha_composite(suit_img, chest_emblem)

    # Enforce exact profile-nobg.png alpha channel after compositing
    final_ss = np.array(suit_img, dtype=np.uint8)
    final_ss[..., 3] = base_arr[..., 3].astype(np.uint8)
    final_img = Image.fromarray(final_ss, mode="RGBA").resize((OUT_W, OUT_H), Image.Resampling.LANCZOS)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(out_path, format="PNG", optimize=True)
    print(f"[ok] Saved full-body Spider-Man suit: {out_path} ({final_img.size[0]}x{final_img.size[1]} {final_img.mode})")

    if dark_preview is not None:
        bg = Image.new("RGBA", (OUT_W, OUT_H), (7, 8, 12, 255))
        comp = Image.alpha_composite(bg, final_img).convert("RGB")
        dark_preview.parent.mkdir(parents=True, exist_ok=True)
        comp.save(dark_preview, format="PNG")
        print(f"[ok] Saved dark preview: {dark_preview}")

    if debug_overlay is not None:
        bg = Image.new("RGBA", (OUT_W, OUT_H), (7, 8, 12, 255))
        half = np.array(final_img, dtype=np.float32)
        half[..., 3] *= 0.55
        comp = Image.alpha_composite(Image.alpha_composite(bg, base_img), Image.fromarray(half.astype(np.uint8), mode="RGBA"))
        debug_overlay.parent.mkdir(parents=True, exist_ok=True)
        comp.convert("RGB").save(debug_overlay, format="PNG")
        print(f"[ok] Saved debug overlay: {debug_overlay}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate 3D-shaded full-body Spider-Man suit aligned to profile-nobg.png.")
    parser.add_argument("--base", default="public/assets/profile-nobg.png")
    parser.add_argument("--out", default="public/assets/spiderman-suit.png")
    parser.add_argument("--dark-preview", default=None)
    parser.add_argument("--debug-overlay", default=None)
    args = parser.parse_args()

    generate_suit(
        base_path=Path(args.base),
        out_path=Path(args.out),
        dark_preview=Path(args.dark_preview) if args.dark_preview else None,
        debug_overlay=Path(args.debug_overlay) if args.debug_overlay else None,
    )


if __name__ == "__main__":
    main()
