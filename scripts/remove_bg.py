"""Background removal and proportional silhouette alignment for About Me portraits.

Usage:
  # 1. Cut out base profile photo (default: public/assets/profile.jpg -> public/assets/profile-nobg.png)
  uv run --python 3.12 --with "rembg[cpu]" --with pillow --with numpy scripts/remove_bg.py

  # 2. Remove bg & align Spider-Man suit layer to base cutout
  uv run --python 3.12 --with "rembg[cpu]" --with pillow --with numpy scripts/remove_bg.py \
      --align-suit <raw_suit> public/assets/profile-nobg.png public/assets/spiderman-suit.png \
      --debug-overlay <overlay.png>
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter, ImageOps
from rembg import new_session, remove

CANVAS_W = 720
CANVAS_H = 900


def keep_largest_component(alpha: np.ndarray, threshold: int = 18) -> np.ndarray:
    mask = alpha > threshold
    if not np.any(mask):
        return alpha

    try:
        from scipy import ndimage

        labeled, count = ndimage.label(mask)
        if count <= 1:
            return alpha
        sizes = np.bincount(labeled.ravel())
        sizes[0] = 0
        largest = int(np.argmax(sizes))
        keep = labeled == largest
        return np.where(keep, alpha, 0).astype(np.uint8)
    except ImportError:
        return alpha


def defringe_rgba(img: Image.Image, alpha_gamma: float = 1.2, bg_luma_thresh: int = 195) -> Image.Image:
    """Tighten soft alpha edges and darken light-wall spill along silhouette rim."""
    rgba = np.array(img.convert("RGBA"), dtype=np.float32)
    rgb = rgba[..., :3]
    alpha = rgba[..., 3]

    # Remove faint disconnected haze
    alpha = np.where(alpha < 14.0, 0.0, alpha)
    alpha_clean = keep_largest_component(alpha.astype(np.uint8), threshold=18).astype(np.float32)

    # Tighten semi-transparent edge halo slightly
    norm_a = np.clip(alpha_clean / 255.0, 0.0, 1.0)
    tight_a = np.where((norm_a > 0.0) & (norm_a < 0.96), np.power(norm_a, alpha_gamma), norm_a)
    alpha_out = np.clip(tight_a * 255.0, 0.0, 255.0)

    # Build an interior foreground reference via morphological blur from solid core
    core_mask = (alpha_out > 235.0).astype(np.float32)
    core_img = Image.fromarray((core_mask * 255).astype(np.uint8), mode="L")
    eroded_core = np.array(core_img.filter(ImageFilter.MinFilter(5)), dtype=np.float32) > 128

    edge_band = (alpha_out > 0.0) & (~eroded_core)
    if np.any(edge_band):
        # Compute blurred interior RGB to pull white wall halo back to subject color
        rgb_u8 = np.clip(rgb, 0, 255).astype(np.uint8)
        blurred_rgb = np.array(
            Image.fromarray(rgb_u8, mode="RGB").filter(ImageFilter.GaussianBlur(radius=4)),
            dtype=np.float32,
        )
        luma = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
        bright_fringe = edge_band & (luma > bg_luma_thresh)
        if np.any(bright_fringe):
            blend = np.clip((luma - bg_luma_thresh) / 55.0, 0.0, 1.0) * 0.72
            blend = np.where(bright_fringe, blend, 0.0)[..., None]
            rgb = rgb * (1.0 - blend) + blurred_rgb * blend

        # Also gently attenuate bright white outer pixels that are very transparent
        faint_bright = edge_band & (alpha_out < 150.0) & (luma > 180.0)
        alpha_out = np.where(faint_bright, alpha_out * 0.55, alpha_out)

    out = np.dstack([np.clip(rgb, 0, 255), alpha_out]).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def run_rembg(img: Image.Image, model_name: str, alpha_matting: bool = True) -> Image.Image:
    session = new_session(model_name)
    if alpha_matting:
        try:
            result = remove(
                img,
                session=session,
                alpha_matting=True,
                alpha_matting_foreground_threshold=240,
                alpha_matting_background_threshold=15,
                alpha_matting_erode_size=8,
            )
            return result.convert("RGBA")
        except Exception as exc:
            print(f"[warn] alpha_matting failed ({exc}), retrying without alpha_matting...")
    return remove(img, session=session).convert("RGBA")


def alpha_bbox(img: Image.Image, threshold: int = 24) -> tuple[int, int, int, int]:
    alpha = np.array(img.convert("RGBA"))[..., 3]
    ys, xs = np.where(alpha > threshold)
    if len(xs) == 0:
        raise ValueError("No foreground pixels found in cutout.")
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def clean_wall_letter_artifacts(img: Image.Image) -> Image.Image:
    """Erase small Huawei wall text fragments caught behind the ears in profile.jpg."""
    from PIL import ImageDraw

    if img.size != (CANVAS_W, CANVAS_H):
        return img
    erase_mask = Image.new("L", (CANVAS_W, CANVAS_H), 0)
    draw = ImageDraw.Draw(erase_mask)

    # Left side: curved letter "C" and enclosed white wall behind left hair/ear
    left_poly = [
        (250, 110),
        (285, 110),
        (285, 125),
        (283, 138),
        (289, 149),
        (296, 158),
        (296, 178),
        (250, 178),
    ]
    draw.polygon(left_poly, fill=255)

    # Right side: vertical letter stem behind right ear
    right_poly = [
        (456, 160),
        (472, 160),
        (472, 205),
        (451, 205),
        (451, 170),
        (456, 165),
    ]
    draw.polygon(right_poly, fill=255)

    # Feather the cutout boundary by 1px for natural hair/ear edge transition
    erase_soft = np.array(erase_mask.filter(ImageFilter.GaussianBlur(radius=0.8)), dtype=np.float32) / 255.0
    rgba = np.array(img.convert("RGBA"), dtype=np.float32)
    rgba[..., 3] = rgba[..., 3] * (1.0 - erase_soft)
    return Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), mode="RGBA")


def horizontal_center_at_torso(img: Image.Image, bbox: tuple[int, int, int, int]) -> float:
    x0, y0, x1, y1 = bbox
    alpha = np.array(img.convert("RGBA"))[..., 3]
    h = y1 - y0
    ty0 = y0 + int(h * 0.18)
    ty1 = y0 + int(h * 0.65)
    band = alpha[ty0:ty1, x0:x1] > 40
    ys, xs = np.where(band)
    if len(xs) == 0:
        return (x0 + x1) / 2.0
    return x0 + float(np.mean(xs))


def cutout_base(
    src_path: Path,
    out_path: Path,
    model_name: str,
    top_pad: int,
    max_width_ratio: float,
    alpha_gamma: float,
) -> None:
    if not src_path.exists():
        raise FileNotFoundError(f"Source image not found: {src_path}")

    img = ImageOps.exif_transpose(Image.open(src_path)).convert("RGB")
    raw_cut = run_rembg(img, model_name=model_name, alpha_matting=True)
    clean_cut = defringe_rgba(raw_cut, alpha_gamma=alpha_gamma)

    x0, y0, x1, y1 = alpha_bbox(clean_cut, threshold=24)
    cropped = clean_cut.crop((x0, y0, x1, y1))
    cw, ch = cropped.size

    # Scale to fill height (with top_pad) while ensuring shoulders don't clip horizontally
    target_h = CANVAS_H - top_pad
    scale_h = target_h / ch
    scale_w = (CANVAS_W * max_width_ratio) / cw
    scale = min(scale_h, scale_w)

    new_w = max(1, round(cw * scale))
    new_h = max(1, round(ch * scale))
    resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    paste_x = (CANVAS_W - new_w) // 2
    paste_y = CANVAS_H - new_h
    canvas.paste(resized, (paste_x, paste_y), resized)
    canvas = clean_wall_letter_artifacts(canvas)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="PNG", optimize=True)
    print(f"[ok] Saved base cutout: {out_path} ({CANVAS_W}x{CANVAS_H} RGBA, subject={new_w}x{new_h}, top_y={paste_y})")


def has_real_alpha(img: Image.Image) -> bool:
    if img.mode != "RGBA":
        return False
    alpha = np.array(img)[..., 3]
    return bool(np.mean(alpha < 10) > 0.05)


def strip_black_halo(img: Image.Image) -> Image.Image:
    """Remove exterior baked-in black drop-shadow halo via border flood-fill."""
    from collections import deque

    rgba = np.array(img.convert("RGBA"), dtype=np.uint8)
    h, w = rgba.shape[:2]
    rgb_max = rgba[..., :3].max(axis=2)
    alpha = rgba[..., 3]

    # Separate thresholds keep the darkened lower torso intact while stripping upper halo lobes.
    upper_bg = (alpha < 240) | (rgb_max <= 6)
    lower_bg = (alpha < 248) | (rgb_max <= 2)
    row_cut = min(h, round(h * 0.80))  # y=1600 on a 2000px image
    eligible = upper_bg.copy()
    if row_cut < h:
        eligible[row_cut:, :] = lower_bg[row_cut:, :]

    exterior = np.zeros((h, w), dtype=bool)
    queue: deque[tuple[int, int]] = deque()

    def seed(y: int, x: int) -> None:
        if eligible[y, x] and not exterior[y, x]:
            exterior[y, x] = True
            queue.append((y, x))

    for x in range(w):
        seed(0, x)
    for y in range(h):
        seed(y, 0)
        seed(y, w - 1)

    while queue:
        cy, cx = queue.popleft()
        if cy > 0 and eligible[cy - 1, cx] and not exterior[cy - 1, cx]:
            exterior[cy - 1, cx] = True
            queue.append((cy - 1, cx))
        if cy + 1 < h and eligible[cy + 1, cx] and not exterior[cy + 1, cx]:
            exterior[cy + 1, cx] = True
            queue.append((cy + 1, cx))
        if cx > 0 and eligible[cy, cx - 1] and not exterior[cy, cx - 1]:
            exterior[cy, cx - 1] = True
            queue.append((cy, cx - 1))
        if cx + 1 < w and eligible[cy, cx + 1] and not exterior[cy, cx + 1]:
            exterior[cy, cx + 1] = True
            queue.append((cy, cx + 1))

    alpha_out = np.where(exterior, 0, alpha).astype(np.uint8)
    alpha_out = np.where(alpha_out < 18, 0, alpha_out).astype(np.uint8)
    alpha_out = keep_largest_component(alpha_out, threshold=18)

    # Trim 1px outer black fringe and pull remaining dark rim RGB toward interior subject color.
    mask_img = Image.fromarray(alpha_out, mode="L")
    eroded = np.array(mask_img.filter(ImageFilter.MinFilter(3)), dtype=np.uint8)
    feathered = np.array(
        Image.fromarray(eroded, mode="L").filter(ImageFilter.GaussianBlur(radius=0.8)),
        dtype=np.float32,
    )
    # Only soften near the silhouette edge so interior stays completely opaque.
    core_inner = np.array(mask_img.filter(ImageFilter.MinFilter(7)), dtype=np.uint8) > 200
    alpha_final = np.where(core_inner, alpha_out.astype(np.float32), feathered)

    rgb_f = rgba[..., :3].astype(np.float32)
    edge_band = (alpha_final > 0.0) & (~core_inner)
    if np.any(edge_band):
        # Compute interior-weighted RGB bleed so black halo pixels don't darken the red/blue rim.
        weight = core_inner.astype(np.float32)
        num = np.stack(
            [
                np.array(
                    Image.fromarray(np.clip(rgb_f[..., c] * weight, 0, 255).astype(np.uint8), mode="L").filter(
                        ImageFilter.GaussianBlur(radius=5)
                    ),
                    dtype=np.float32,
                )
                for c in range(3)
            ],
            axis=2,
        )
        den = np.array(
            Image.fromarray((weight * 255).astype(np.uint8), mode="L").filter(ImageFilter.GaussianBlur(radius=5)),
            dtype=np.float32,
        ) / 255.0
        safe_den = np.maximum(den, 1e-3)[..., None]
        bleed_rgb = np.clip(num / safe_den, 0, 255)
        max_c = rgb_f.max(axis=2)
        dark_rim = edge_band & (max_c < 45.0) & (den > 0.02)
        if np.any(dark_rim):
            rgb_f = np.where(dark_rim[..., None], bleed_rgb, rgb_f)

    out = np.dstack([np.clip(rgb_f, 0, 255), np.clip(alpha_final, 0, 255)]).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def extend_bottom_smooth(canvas: Image.Image) -> Image.Image:
    """Fade the dark lower torso alpha smoothly to transparent inside the real silhouette."""
    rgba = np.array(canvas.convert("RGBA"), dtype=np.float32)
    h = rgba.shape[0]
    alpha = rgba[..., 3]
    row_has_fg = np.where((alpha > 120).sum(axis=1) > 40)[0]
    if len(row_has_fg) == 0:
        return canvas

    last_y = int(row_has_fg[-1])
    fade_start = max(0, last_y - 115)
    fade_end = max(fade_start + 1, last_y - 1)
    span = fade_end - fade_start
    for y in range(fade_start, fade_end):
        t = (y - fade_start) / span
        s = t * t * (3.0 - 2.0 * t)
        rgba[y, :, 3] = rgba[y, :, 3] * (1.0 - s)

    if fade_end < h:
        rgba[fade_end:, :, 3] = 0.0

    return Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), mode="RGBA")


def align_suit(
    raw_suit_path: Path,
    base_nobg_path: Path,
    out_path: Path,
    model_name: str,
    scale_mult: float,
    offset_x: int,
    offset_y: int,
    match_by: str,
    strip_halo: bool,
    debug_overlay: Path | None,
    dark_preview: Path | None,
) -> None:
    if not raw_suit_path.exists():
        raise FileNotFoundError(f"Suit source not found: {raw_suit_path}")
    if not base_nobg_path.exists():
        raise FileNotFoundError(f"Base cutout not found: {base_nobg_path}")

    base = Image.open(base_nobg_path).convert("RGBA")
    if base.size != (CANVAS_W, CANVAS_H):
        raise ValueError(f"Expected base cutout size {CANVAS_W}x{CANVAS_H}, got {base.size}")

    suit_raw = ImageOps.exif_transpose(Image.open(raw_suit_path))
    if strip_halo:
        suit_cut = strip_black_halo(suit_raw)
    elif has_real_alpha(suit_raw):
        suit_cut = defringe_rgba(suit_raw, alpha_gamma=1.1, bg_luma_thresh=215)
    else:
        removed = run_rembg(suit_raw.convert("RGB"), model_name=model_name, alpha_matting=True)
        suit_cut = defringe_rgba(removed, alpha_gamma=1.1, bg_luma_thresh=215)

    base_box = alpha_bbox(base, threshold=24)
    suit_box = alpha_bbox(suit_cut, threshold=24)

    base_w = base_box[2] - base_box[0]
    base_h = base_box[3] - base_box[1]
    suit_cropped = suit_cut.crop(suit_box)
    sw, sh = suit_cropped.size

    if match_by == "width":
        scale = (base_w / sw) * scale_mult
    elif match_by == "height":
        scale = (base_h / sh) * scale_mult
    else:
        # Match primarily by height, ensuring suit still covers full shoulder width
        scale = max(base_h / sh, (base_w / sw) * 0.96) * scale_mult

    new_w = max(1, round(sw * scale))
    new_h = max(1, round(sh * scale))
    resized = suit_cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)

    # Align torso horizontal centers and head top
    base_cx = horizontal_center_at_torso(base, base_box)
    suit_cx_local = horizontal_center_at_torso(suit_cropped, (0, 0, sw, sh)) * scale
    paste_x = round(base_cx - suit_cx_local) + offset_x
    paste_y = base_box[1] + offset_y

    canvas = Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    canvas.paste(resized, (paste_x, paste_y), resized)
    if strip_halo:
        canvas = extend_bottom_smooth(canvas)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="PNG", optimize=True)
    print(
        f"[ok] Saved aligned suit: {out_path} ({CANVAS_W}x{CANVAS_H} RGBA, "
        f"scale={scale:.4f}, placed={new_w}x{new_h} at ({paste_x},{paste_y}), "
        f"suit_box={suit_box}, base_box={base_box})"
    )

    if dark_preview is not None:
        bg_dark = Image.new("RGBA", (CANVAS_W, CANVAS_H), (7, 8, 12, 255))
        comp_dark = Image.alpha_composite(bg_dark, canvas)
        dark_preview.parent.mkdir(parents=True, exist_ok=True)
        comp_dark.convert("RGB").save(dark_preview, format="PNG")
        print(f"[ok] Saved dark preview: {dark_preview}")

    if debug_overlay is not None:
        bg = Image.new("RGBA", (CANVAS_W, CANVAS_H), (7, 8, 12, 255))
        comp = Image.alpha_composite(bg, base)
        suit_half = canvas.copy()
        a = np.array(suit_half, dtype=np.float32)
        a[..., 3] *= 0.55
        suit_half = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), mode="RGBA")
        comp = Image.alpha_composite(comp, suit_half)
        debug_overlay.parent.mkdir(parents=True, exist_ok=True)
        comp.convert("RGB").save(debug_overlay, format="PNG")
        print(f"[ok] Saved debug overlay: {debug_overlay}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Remove background & align About Me Spider-Man layers.")
    parser.add_argument("--src", default="public/assets/profile.jpg", help="Source photo for base cutout")
    parser.add_argument("--out", default="public/assets/profile-nobg.png", help="Output PNG path for base cutout")
    parser.add_argument("--model", default="u2net_human_seg", help="rembg model name (default: u2net_human_seg)")
    parser.add_argument("--top-pad", type=int, default=52, help="Top padding in px on 720x900 canvas")
    parser.add_argument("--max-width-ratio", type=float, default=0.94, help="Max subject width ratio on canvas")
    parser.add_argument("--alpha-gamma", type=float, default=1.2, help="Gamma tightening for edge alpha")

    parser.add_argument(
        "--align-suit",
        nargs=3,
        metavar=("RAW_SUIT", "BASE_NOBG", "OUT_SUIT"),
        help="Remove bg from RAW_SUIT and proportionally align it to BASE_NOBG -> OUT_SUIT",
    )
    parser.add_argument("--scale", type=float, default=1.0, help="Extra scale multiplier for suit alignment")
    parser.add_argument("--offset-x", type=int, default=0, help="Horizontal pixel offset for suit alignment")
    parser.add_argument("--offset-y", type=int, default=0, help="Vertical pixel offset for suit alignment")
    parser.add_argument(
        "--match-by",
        choices=("auto", "height", "width"),
        default="auto",
        help="Dimension strategy for proportional suit alignment",
    )
    parser.add_argument(
        "--strip-black-halo",
        action="store_true",
        help="Strip exterior baked-in black drop-shadow halo via border flood-fill and smoothly fade bottom",
    )
    parser.add_argument("--debug-overlay", default=None, help="Optional path to save 50/50 alignment check image")
    parser.add_argument("--dark-preview", default=None, help="Optional path to save standalone preview on #07080c")

    args = parser.parse_args()

    if args.align_suit:
        raw_suit, base_nobg, out_suit = args.align_suit
        align_suit(
            raw_suit_path=Path(raw_suit),
            base_nobg_path=Path(base_nobg),
            out_path=Path(out_suit),
            model_name=args.model,
            scale_mult=args.scale,
            offset_x=args.offset_x,
            offset_y=args.offset_y,
            match_by=args.match_by,
            strip_halo=args.strip_black_halo,
            debug_overlay=Path(args.debug_overlay) if args.debug_overlay else None,
            dark_preview=Path(args.dark_preview) if args.dark_preview else None,
        )
    else:
        cutout_base(
            src_path=Path(args.src),
            out_path=Path(args.out),
            model_name=args.model,
            top_pad=args.top_pad,
            max_width_ratio=args.max_width_ratio,
            alpha_gamma=args.alpha_gamma,
        )


if __name__ == "__main__":
    main()
