# Builds launcher icons and the in-app logo images from resources/brand/logo.jpg (needs Pillow).
import base64, io, os
from PIL import Image, ImageDraw
R = os.path.join(os.path.dirname(__file__), "..")
src = Image.open(os.path.join(R, "resources/brand/logo.jpg")).convert("RGB")
W, H = src.size
cream = src.getpixel((8, 8))
emb = src.crop((int(W*.05), 0, int(W*.95), int(H*.62)))  # shield + spoon, no lettering
side = max(emb.size); sq = Image.new("RGB", (side, side), cream); sq.paste(emb, ((side-emb.width)//2, (side-emb.height)//2))
def icon(sz, round_):
    pad = int(sz*.06); inner = sz-2*pad
    art = sq.resize((inner, inner), Image.LANCZOS); base = Image.new("RGBA", (sz, sz), (0,0,0,0))
    bg = Image.new("RGBA", (sz, sz), cream+(255,)); m = Image.new("L", (sz*4, sz*4), 0); d = ImageDraw.Draw(m)
    box = (0, 0, sz*4-1, sz*4-1)
    d.ellipse(box, fill=255) if round_ else d.rounded_rectangle(box, radius=int(sz*4*.22), fill=255)
    m = m.resize((sz, sz), Image.LANCZOS); base.paste(bg, (0,0), m); base.paste(art, (pad, pad)); base.putalpha(m)
    return base
for d, s in {"mdpi":48,"hdpi":72,"xhdpi":96,"xxhdpi":144,"xxxhdpi":192}.items():
    p = os.path.join(R, "resources/android-icons", f"mipmap-{d}"); os.makedirs(p, exist_ok=True)
    icon(s, False).save(f"{p}/ic_launcher.png"); icon(s, False).save(f"{p}/ic_launcher_foreground.png"); icon(s, True).save(f"{p}/ic_launcher_round.png")
# web app icons (home-screen install on iPhone and Android browsers)
os.makedirs(os.path.join(R, "www/icons"), exist_ok=True)
for n, sz in (("icon-192", 192), ("icon-512", 512)):
    icon(sz, False).save(os.path.join(R, f"www/icons/{n}.png"))
mask = Image.new("RGB", (512, 512), cream); art = sq.resize((360, 360), Image.LANCZOS); mask.paste(art, (76, 76)); mask.save(os.path.join(R, "www/icons/maskable-512.png"))
ap = Image.new("RGB", (180, 180), cream); a2 = sq.resize((150, 150), Image.LANCZOS); ap.paste(a2, (15, 15)); ap.save(os.path.join(R, "www/icons/apple-touch-icon.png"))
def uri(im, fmt, **kw):
    b = io.BytesIO(); im.save(b, fmt, **kw); return f"data:image/{fmt.lower()};base64," + base64.b64encode(b.getvalue()).decode()
mark = sq.resize((96, 96), Image.LANCZOS).convert("P", palette=Image.ADAPTIVE, colors=64)
full = src.resize((420, int(420*H/W)), Image.LANCZOS)
open(os.path.join(R, "resources/brand/logo-uris.txt"), "w").write(uri(mark, "PNG", optimize=True) + "\n" + uri(full, "JPEG", quality=82))
print("cream", cream)
