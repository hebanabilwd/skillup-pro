#!/usr/bin/env python3
"""Build a screencast-style walkthrough from real screenshots + narration.

Each scene: a real screenshot of the live app, a slow push-in on the region being
talked about, a small lower-third title in SkillUp Pro colours, a soft highlight on
the control being described, and a clean subtitle with no frame.

Frames are drawn with PIL and piped straight into ffmpeg, one segment per scene,
then the segments are concatenated with their own audio.

Usage: python3 make_walkthrough.py spec.json out.mp4
"""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1920, 1080, 30
NAVY = (11, 18, 32)
VIOLET = (124, 58, 237)
BLUE = (37, 99, 235)
WHITE = (255, 255, 255)
AR = "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf"
AR_R = "/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf"


def font(size, bold=True):
    path = AR if bold else AR_R
    if not os.path.exists(path):
        path = AR
    return ImageFont.truetype(path, size)


def cover(img, box, zoom):
    """Crop `box` (further zoomed by `zoom`) and scale it to the frame."""
    x, y, w, h = [int(v) for v in box]
    w, h = max(16, int(w / zoom)), max(16, int(h / zoom))
    cx, cy = x + int((int(box[2]) - w) / 2), y + int((int(box[3]) - h) / 2)
    cx = max(0, min(cx, img.width - w))
    cy = max(0, min(cy, img.height - h))
    crop = img.crop((cx, cy, cx + w, cy + h))
    scale = max(W / crop.width, H / crop.height)
    crop = crop.resize((int(crop.width * scale) + 1, int(crop.height * scale) + 1), Image.LANCZOS)
    left = (crop.width - W) // 2
    top = (crop.height - H) // 2
    return crop.crop((left, top, left + W, top + H))


def map_rect(rect, img, box, zoom):
    """Map a screenshot-space rect into frame space for the current crop."""
    x, y, w, h = [int(v) for v in box]
    cw, ch = max(16, int(w / zoom)), max(16, int(h / zoom))
    cx, cy = x + int((w - cw) / 2), y + int((h - ch) / 2)
    cx = max(0, min(cx, img.width - cw))
    cy = max(0, min(cy, img.height - ch))
    scale = max(W / cw, H / ch)
    ox, oy = (cw * scale - W) / 2, (ch * scale - H) / 2
    rx, ry, rw, rh = rect
    return ((rx - cx) * scale - ox, (ry - cy) * scale - oy, rw * scale, rh * scale)


def draw_scene(img, scene, p):
    """One frame: p goes 0 to 1 across the scene."""
    box = scene.get("focus") or [0, 0, img.width, img.height]
    zoom = 1.0 + float(scene.get("zoom", 0.14)) * p
    frame = cover(img, box, zoom).convert("RGBA")

    # soft highlight on the control being described
    hl = scene.get("highlight")
    if hl:
        x, y, w, h = map_rect(hl, img, box, zoom)
        layer = Image.new("RGBA", frame.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        pulse = 0.35 + 0.25 * (1 - abs(2 * p - 1))
        d.rounded_rectangle([x - 8, y - 8, x + w + 8, y + h + 8], 14,
                            outline=(250, 204, 21, int(255 * pulse)), width=5)
        frame = Image.alpha_composite(frame, layer)

    d = ImageDraw.Draw(frame, "RGBA")
    title = scene.get("title", "")
    if title:
        f_title = font(34)
        tw = d.textlength(title, font=f_title, direction="rtl", language="ar")
        bw, bh = int(tw) + 72, 84
        x0, y0 = 56, H - bh - 128
        plate = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
        pd = ImageDraw.Draw(plate)
        pd.rounded_rectangle([0, 0, bw - 1, bh - 1], 18, fill=NAVY + (222,))
        pd.rounded_rectangle([0, 0, 6, bh - 1], 3, fill=VIOLET + (255,))
        pd.text((34, bh // 2), title, font=f_title, fill=WHITE, anchor="lm",
                direction="rtl", language="ar")
        frame.alpha_composite(plate, dest=(x0, y0))

    sub = scene.get("subtitle", "")
    if sub:
        d = ImageDraw.Draw(frame, "RGBA")
        f_sub = font(32, bold=False)
        sw = d.textlength(sub, font=f_sub, direction="rtl", language="ar")
        sx, sy = (W - sw) / 2, H - 68
        d.text((sx + 2, sy + 3), sub, font=f_sub, fill=(0, 0, 0, 190), anchor="la",
               direction="rtl", language="ar")
        d.text((sx, sy), sub, font=f_sub, fill=WHITE, anchor="la",
               direction="rtl", language="ar")
    return frame.convert("RGB")


def build_segment(scene, out_path):
    img = Image.open(scene["image"]).convert("RGB")
    dur = float(scene["seconds"])
    frames = max(2, int(dur * FPS))
    cmd = ["ffmpeg", "-y", "-loglevel", "error",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"]
    if scene.get("audio") and os.path.exists(scene["audio"]):
        cmd += ["-i", scene["audio"], "-c:a", "aac", "-b:a", "160k"]
    cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", out_path]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(frames):
        proc.stdin.write(draw_scene(img, scene, i / (frames - 1)).tobytes())
    proc.stdin.close()
    proc.wait()


def main():
    spec = json.load(open(sys.argv[1], encoding="utf-8"))
    out = sys.argv[2]
    work = sys.argv[3] if len(sys.argv) > 3 else tempfile.mkdtemp()
    os.makedirs(work, exist_ok=True)
    lo = int(os.environ.get("FROM", 0))
    hi = int(os.environ.get("TO", len(spec["scenes"])))
    for i, sc in enumerate(spec["scenes"]):
        if not (lo <= i < hi):
            continue
        build_segment(sc, os.path.join(work, f"seg{i:02d}.mp4"))
        print(f"segment {i + 1}/{len(spec['scenes'])} done", flush=True)
    if hi >= len(spec["scenes"]):
        parts = [os.path.join(work, f"seg{i:02d}.mp4") for i in range(len(spec["scenes"]))]
        if all(os.path.exists(p) for p in parts):
            with open(os.path.join(work, "list.txt"), "w") as fh:
                for p in parts:
                    fh.write(f"file '{p}'\n")
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0",
                            "-i", os.path.join(work, "list.txt"), "-c", "copy", out], check=True)
            print(out)


if __name__ == "__main__":
    main()
