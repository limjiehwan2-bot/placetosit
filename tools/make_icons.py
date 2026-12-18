"""PWA 아이콘 생성 (파란 배경 + 흰색 의자). 사용: python tools/make_icons.py"""
import os
from PIL import Image, ImageDraw

BLUE = (49, 130, 246)
WHITE = (255, 255, 255)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "icons")


def seat_icon(size, scale):
    """scale: 의자 그림이 차지하는 비율(마스커블은 안전영역을 위해 작게)"""
    k = 4
    s = size * k
    img = Image.new("RGB", (s, s), BLUE)
    d = ImageDraw.Draw(img)
    u = s * scale / 100.0          # 의자 그림의 기준 단위
    ox = (s - 100 * u) / 2
    oy = (s - 100 * u) / 2

    def R(x0, y0, x1, y1, r):
        d.rounded_rectangle([ox + x0 * u, oy + y0 * u, ox + x1 * u, oy + y1 * u], radius=r * u, fill=WHITE)

    R(24, 8, 76, 58, 12)    # 등받이
    R(14, 50, 86, 74, 10)   # 좌석
    R(28, 72, 38, 92, 4)    # 왼쪽 다리
    R(62, 72, 72, 92, 4)    # 오른쪽 다리
    # 등받이 안쪽을 파란색으로 비워 입체감
    d.rounded_rectangle([ox + 32 * u, oy + 16 * u, ox + 68 * u, oy + 44 * u], radius=6 * u, fill=BLUE)
    return img.resize((size, size), Image.LANCZOS)


os.makedirs(OUT, exist_ok=True)
jobs = [
    ("icon-192.png", 192, 72),
    ("icon-512.png", 512, 72),
    ("icon-maskable-512.png", 512, 52),
    ("apple-touch-icon.png", 180, 66),
]
for name, size, scale in jobs:
    path = os.path.join(OUT, name)
    seat_icon(size, scale).save(path)
    print("[CREATED_FILE] " + path)
