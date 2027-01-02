#!/usr/bin/env python3
"""Build a screencast-style walkthrough video from real screenshots + narration.

Each scene: a real screenshot, a slow zoom/pan onto the region being talked about,
a small lower-third title in SkillUp Pro colours, a soft highlight on the control
being described, and a clean subtitle. Frames are drawn with PIL and encoded with
ffmpeg, one segment per scene, then concatenated.

Usage: python3 make_walkthrough.py spec.json out.mp4
spec: {"scenes":[{"image":"/downloads/x.png","audio":"/downloads/1.wav","title":"...",
                  "subtitle":"...","focus":[x,y,w,h],"highlight":[x,y,w,h]}]}
Coordinates are in the screenshot's own pixel space; omit focus to use the whole shot.
"""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1920, 1080, 30
NAVY = (11, 18, 32)
BLUE = (29, 78, 216)
VIOLET = (124, 58, 237)
WHITE = (255, 255, 255)

def font(size, bold=True):
    for path in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf",
    ):
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()

def cover(img, box, zoom):
    """Crop box (zoomed by `zoom`) from img and scale it to the frame."""
    x, y, w, h = box
    w, h = max(2, int(w / zoom)), max(2, int(h / zoom))
    cx, cy = x + int((box[2] - w) / 2), y + int((box[3] - h) / 2)
    cx = max(0, min(cx, img.width - w)); cy = max(0, min(cy, img.height - h))
    crop = img.crop((cx, cy, cx + w, cy + h))
    scale = max(W / crop.width, H / crop.height)
    crop = crop.resize((int(crop.width * scale) + 1, int(crop.height * scale) + 1), Image.LANCZOS)
    left = (crop.width - W) // 2; top = (crop.height - H) // 2
    return crop.crop((left, top, left + W, top + H))

def overlay(frame, title, subtitle, t):
    d = ImageDraw.Draw(frame, "RGBA")
    # lower third: small navy plate bottom-right (RTL), brand accent line
    f_title, f_sub = font(38), font(30, bold=False)
    tw = d.textlength(title, font=f_title)
    bw, bh = int(tw) + 64, 96
    x0, y0 = W - bw - 48, H - bh - 96
    plate = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pd.rounded_rectangle([0, 0, bw - 1, bh - 1], 16, fill=NAVY + (216,))
    pd.rounded_rectangle([0, 0, 6, bh - 1], 3, fill=VIOLET + (255,))
    frame.alpha_composite(plate, (x0, y0)) if frame.mode == "RGBA" else frame.paste(Image.alpha_composite(frame.crop((x0, y0, x0 + bw, y0 + bh)).convert("RGBA"), plate).convert("RGB"), (x0, y0))
    d.text((x0 + bw - 28, y0 + 26), title, font=f_title, fill=WHITE, anchor="ra")
    # subtitle: clean, no frame, soft shadow
    if subtitle:
        sw = d.textlength(subtitle, font=f_sub)
        sx, sy = (W - sw) / 2, H - 54
        d.text((sx + 2, sy + 2), subtitle, font=f_sub, fill=(0, 0, 0, 170), anchor="la")
        d.text((sx, sy), subtitle, font=f_sub, fill=WHITE, anchor="la")
    return frame

def build_segment(scene, out_path):
    img = Image.open(scene["image"]).convert("RGB")
    box = scene.get("focus") or [0, 0, img.width, img.height]
    dur = float(scene["seconds"])
    frames = max(1, int(dur * FPS))
    tmp = tempfile.mkdtemp()
    for i in range(frames):
        p = i / max(1, frames - 1)
        zoom = 1.0 + 0.12 * p                      # slow push-in
        frame = cover(img, box, zoom).convert("RGBA")
        frame = overlay(frame, scene.get("title", ""), scene.get("subtitle", ""), p)
        frame.convert("RGB").save(f"{tmp}/f{i:05d}.png")
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{tmp}/f%05d.png"]
    if scene.get("audio") and os.path.exists(scene["audio"]):
        cmd += ["-i", scene["audio"], "-c:a", "aac", "-b:a", "160k", "-shortest"]
    cmd += ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", str(FPS), out_path]
    subprocess.run(cmd, check=True)

def main():
    spec = json.load(open(sys.argv[1], encoding="utf-8"))
    out = sys.argv[2]
    work = tempfile.mkdtemp()
    parts = []
    for i, sc in enumerate(spec["scenes"]):
        p = os.path.join(work, f"seg{i:02d}.mp4")
        build_segment(sc, p)
        parts.append(p)
    with open(os.path.join(work, "list.txt"), "w") as fh:
        for p in parts:
            fh.write(f"file '{p}'\n")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0",
                    "-i", os.path.join(work, "list.txt"), "-c", "copy", out], check=True)
    print(out)

if __name__ == "__main__":
    main()
