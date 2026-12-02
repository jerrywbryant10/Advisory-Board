"""Render the PWA PNG icons (same design as public/icons/icon.svg)."""
from PIL import Image, ImageDraw

TEAL, LIGHT, WHITE = (15, 118, 110), (20, 184, 166), (255, 255, 255)

def draw(size: int, maskable: bool = False) -> Image.Image:
    s = 4  # supersample for smooth edges
    W = size * s
    img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if maskable:
        d.rectangle([0, 0, W, W], fill=TEAL)
        k, off = 0.72, W * 0.14  # keep the glyph inside the safe zone
    else:
        d.rounded_rectangle([0, 0, W - 1, W - 1], radius=W * 112 / 512, fill=TEAL)
        k, off = 1.0, 0
    u = lambda v: off + v * k * W / 512
    d.rounded_rectangle([u(96), u(132), u(416), u(340)], radius=40 * k * W / 512, fill=WHITE)
    d.polygon([(u(164), u(330)), (u(236), u(330)), (u(164), u(396))], fill=WHITE)
    for cx, col in ((186, TEAL), (256, LIGHT), (326, TEAL)):
        r = 24
        d.ellipse([u(cx - r), u(236 - r), u(cx + r), u(236 + r)], fill=col)
    return img.resize((size, size), Image.LANCZOS)

for name, size, mask in [("icon-192", 192, False), ("icon-512", 512, False), ("maskable-512", 512, True)]:
    draw(size, mask).save(f"public/icons/{name}.png")
# iOS ignores transparency: use the full-bleed variant.
draw(180, True).convert("RGB").save("public/icons/apple-touch-icon.png")
print("icons written")
