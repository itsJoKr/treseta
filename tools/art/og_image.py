#!/usr/bin/env python3
"""Build public/og-image.jpg, the 1200x630 picture link previews show (Reddit, Facebook,
WhatsApp, Discord, X). Composed from the game's own art, no generation:
the konoba background, the logo, and a fan of the Triestine cards on the table.

Usage: tools/.venv/bin/python tools/art/og_image.py
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
PUB = ROOT / "public"
MASTERS = ROOT / "assets_src" / "masters"
W, H = 1200, 630


def load(rel):
    """Prefer the full-quality master, else the shipped WebP."""
    for p in (MASTERS / rel, (PUB / "assets" / rel).with_suffix(".webp")):
        for cand in (p, p.with_suffix(".png"), p.with_suffix(".jpg")):
            if cand.exists():
                return Image.open(cand).convert("RGBA")
    raise FileNotFoundError(rel)


def cover(img, w, h):
    k = max(w / img.width, h / img.height)
    img = img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)
    x, y = (img.width - w) // 2, (img.height - h) // 2
    return img.crop((x, y, x + w, y + h))


def shadowed(card, blur=10, offset=(8, 12), alpha=150):
    pad = blur * 3
    sh = Image.new("RGBA", (card.width + pad * 2, card.height + pad * 2), (0, 0, 0, 0))
    a = card.getchannel("A").point(lambda v: alpha if v > 0 else 0)
    sh.paste((0, 0, 0, 255), (pad + offset[0], pad + offset[1]), a)
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    sh.alpha_composite(card, (pad, pad))
    return sh


def main():
    bg = cover(load("env/bg_konoba.jpg"), W, H)
    bg = ImageEnhance.Brightness(bg).enhance(0.62)
    # warm vignette like the game
    vig = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(vig)
    for i in range(60):
        k = i / 60
        d.ellipse((-W * 0.25 + k * W * 0.25, -H * 0.35 + k * H * 0.3, W * 1.25 - k * W * 0.25, H * 1.35 - k * H * 0.3), fill=int(170 * k))
    vig = vig.filter(ImageFilter.GaussianBlur(40))
    dark = Image.new("RGBA", (W, H), (18, 9, 4, 255))
    bg = Image.composite(bg, dark, vig)

    # a fan of cards on the right: the strongest cards of the game
    cards = ["cards/kupe_3", "cards/bate_a", "cards/spade_k", "cards/dinari_2", "cards/kupe_c"]
    ch = 330
    fan = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cx, cy, n = 880, 700, len(cards)
    for i, rel in enumerate(cards):
        c = load(rel)
        c = c.resize((round(c.width * ch / c.height), ch), Image.LANCZOS)
        ang = (i - (n - 1) / 2) * 11
        s = shadowed(c)
        s = s.rotate(-ang, resample=Image.BICUBIC, expand=True)
        r = 440
        x = cx + r * math.sin(math.radians(ang)) - s.width / 2
        y = cy - r * math.cos(math.radians(ang)) - s.height / 2
        fan.alpha_composite(s, (round(x), round(y)))
    bg.alpha_composite(fan)

    # the logo on the left
    logo = load("ui/logo.png")
    lw = 560
    logo = logo.resize((lw, round(logo.height * lw / logo.width)), Image.LANCZOS)
    bg.alpha_composite(shadowed(logo, blur=14, offset=(0, 10), alpha=170), (20, (H - logo.height) // 2 - 50))

    out = PUB / "og-image.jpg"
    bg.convert("RGB").save(out, "JPEG", quality=88, optimize=True, progressive=True)
    print("wrote", out.relative_to(ROOT), f"{out.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
