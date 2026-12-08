#!/usr/bin/env python3
# OG 이미지·파비콘 생성 (한지 톤 + 인장 레드)
# 사용: python3 tools/make_images.py
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets"
FONTS = Path("/workspace/downloads/clips/assets/fonts")
CJK_SERIF = "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.otf"  # 나눔명조 서브셋에는 한자 '史'가 없음

PAPER = (248, 241, 229)
INK = (36, 29, 23)
SOFT = (107, 95, 82)
SEAL = (165, 51, 43)
LINE = (226, 213, 190)


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


def seal_glyph(draw, cx, cy, size, fill):
    """인장 글자 史 — 한자 글리프가 있는 Noto Serif CJK로 그리고 획을 살짝 굵힌다."""
    f = ImageFont.truetype(CJK_SERIF, size)
    box = draw.textbbox((0, 0), "史", font=f, stroke_width=1)
    draw.text((cx - (box[2] - box[0]) / 2 - box[0], cy - (box[3] - box[1]) / 2 - box[1]),
              "史", font=f, fill=fill, stroke_width=2, stroke_fill=fill)


def make_og():
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)

    # 은은한 한지 결 (점·타원 몇 개)
    for i, (x, y, r, c) in enumerate([
        (120, 90, 180, (240, 230, 212)),
        (1080, 560, 220, (243, 233, 216)),
        (980, 120, 140, (244, 235, 219)),
        (200, 560, 160, (244, 234, 217)),
    ]):
        d.ellipse([x - r, y - r, x + r, y + r], fill=c)

    # 테두리
    d.rectangle([28, 28, W - 29, H - 29], outline=LINE, width=3)

    # 인장 (史)
    sq = 116
    x0, y0 = 72, 74
    d.rounded_rectangle([x0, y0, x0 + sq, y0 + sq], radius=18, fill=SEAL)
    seal_glyph(d, x0 + sq / 2, y0 + sq / 2 + 2, 76, (255, 247, 238))

    f_brand = font("NanumMyeongjo-Bold.ttf", 38)
    d.text((216, 82), "역사탐구", font=f_brand, fill=INK)
    f_brand_small = font("NanumMyeongjo-Bold.ttf", 23)
    d.text((218, 138), "한국사 · 성씨 · 미스터리", font=f_brand_small, fill=SOFT)

    f_title = font("NanumMyeongjo-ExtraBold.ttf", 74)
    y = 208
    for line in ["한국 성씨·역사", "미스터리 퀴즈"]:
        box = d.textbbox((0, 0), line, font=f_title)
        d.text(((W - (box[2] - box[0])) / 2 - box[0], y), line, font=f_title, fill=INK)
        y += 96

    # 구분선
    d.line([(W / 2 - 44, 424), (W / 2 + 44, 424)], fill=SEAL, width=4)

    f_sub = font("NanumMyeongjo-Bold.ttf", 34)
    box = d.textbbox((0, 0), "10문제 · 약 2분 · 4지선다", font=f_sub)
    d.text(((W - (box[2] - box[0])) / 2 - box[0], 446), "10문제 · 약 2분 · 4지선다", font=f_sub, fill=SEAL)

    f_foot = font("NanumMyeongjo-Bold.ttf", 24)
    box = d.textbbox((0, 0), "정답을 고르면 그 이야기 영상으로 바로 이어집니다", font=f_foot)
    d.text(((W - (box[2] - box[0])) / 2 - box[0], 544),
           "정답을 고르면 그 이야기 영상으로 바로 이어집니다", font=f_foot, fill=SOFT)

    OUT.mkdir(parents=True, exist_ok=True)
    img.save(OUT / "og.png", optimize=True)
    print("assets/og.png", img.size)


def make_icon(size, name, radius_ratio=0.22):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = int(size * radius_ratio)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=SEAL)
    seal_glyph(d, size / 2, size / 2, int(size * 0.62), (255, 247, 238))
    img.save(OUT / name, optimize=True)
    print("assets/" + name, img.size)


if __name__ == "__main__":
    make_og()
    make_icon(180, "apple-touch-icon.png", 0.0)
    make_icon(64, "favicon.png")
