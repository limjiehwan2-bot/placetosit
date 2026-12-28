"""현장용 QR 코드 + A4 안내 포스터 생성

사용법:
    python tools/make_qr.py                       (기본 주소 사용)
    python tools/make_qr.py https://주소/          (주소 변경 시)

필요: pip install segno   (PDF/PNG 포스터는 playwright 가 있을 때만 추가 생성)
결과: qr/ 폴더에 qr.png, qr.svg, poster-a4.html (+ poster-a4.pdf, poster-a4.png)
"""
import os
import sys

import segno

URL = sys.argv[1] if len(sys.argv) > 1 else "https://limjiehwan2-bot.github.io/placetosit/"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "qr")
os.makedirs(OUT, exist_ok=True)

# 오류 정정 H(약 30% 훼손까지 복원): 현장에서 구겨지거나 가려져도 읽히도록
qr = segno.make(URL, error="h", boost_error=False)
png = os.path.join(OUT, "qr.png")
svg = os.path.join(OUT, "qr.svg")
qr.save(png, scale=24, border=4, dark="#191f28", light="#ffffff")
qr.save(svg, scale=10, border=4, dark="#191f28", light="#ffffff")
print("[CREATED_FILE] " + png)
print("[CREATED_FILE] " + svg)

img = qr.svg_data_uri(scale=10, border=0, dark="#191f28", light="#ffffff")
html = """<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>2027 BEST 현장리더 안전품질 전략회의 무재해 원년 선포식 - 좌석 안내 QR</title>
<style>
@page { size: A4; margin: 0 }
* { box-sizing: border-box }
html, body { margin: 0 }
body { width: 210mm; height: 297mm; font-family: 'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif; color: #191f28; background: #fff; display: flex; flex-direction: column; align-items: center; padding: 16mm 18mm 12mm; }
.ev { text-align: center }
.ev .d { margin: 0; font-size: 14pt; color: #8b95a1; font-weight: 600 }
.ev .n1 { margin: 4mm 0 0; font-size: 21pt; color: #191f28; font-weight: 800; letter-spacing: -0.02em }
.ev .n2 { margin: 1mm 0 0; font-size: 34pt; color: #3182f6; font-weight: 900; letter-spacing: -0.03em }
h1 { font-size: 34pt; line-height: 1.25; letter-spacing: -0.03em; margin: 9mm 0 0; text-align: center; font-weight: 900 }
h1 em { color: #3182f6; font-style: normal }
.qr { margin-top: 7mm; padding: 8mm; border-radius: 10mm; background: #f2f4f6 }
.qr .in { background: #fff; padding: 6mm; border-radius: 6mm }
.qr img { width: 80mm; height: 80mm; display: block }
.scan { margin-top: 8mm; font-size: 20pt; font-weight: 800; color: #3182f6 }
.steps { margin-top: 8mm; width: 100%; display: flex; gap: 6mm }
.s { flex: 1; background: #f2f4f6; border-radius: 6mm; padding: 6mm 5mm; text-align: center }
.s b { display: inline-block; width: 9mm; height: 9mm; line-height: 9mm; border-radius: 50%; background: #3182f6; color: #fff; font-size: 14pt }
.s p { margin: 3mm 0 0; font-size: 14pt; font-weight: 700; line-height: 1.4 }
.s small { display: block; margin-top: 1mm; font-size: 10pt; color: #6b7684; font-weight: 500 }
.url { margin-top: auto; padding-top: 6mm; font-size: 12pt; color: #6b7684; text-align: center; line-height: 1.6 }
.url b { color: #191f28; font-size: 13pt }
</style></head><body>
<div class="ev">
  <p class="d">12월 30일 · 계동사옥 대강당 (지하 2층)</p>
  <p class="n1">2027 BEST 현장리더 안전품질 전략회의</p>
  <p class="n2">무재해 원년 선포식</p>
</div>
<h1>내 자리를 <em>QR로 바로 확인</em>하세요</h1>
<div class="qr"><div class="in"><img src="__IMG__" alt="좌석 안내 QR 코드"></div></div>
<div class="scan">휴대폰 카메라로 찍어 보세요</div>
<div class="steps">
  <div class="s"><b>1</b><p>카메라로 QR 촬영<small>앱 설치는 필요 없어요</small></p></div>
  <div class="s"><b>2</b><p>이름 입력<small>초성(ㅇㅈㅎ)도 가능해요</small></p></div>
  <div class="s"><b>3</b><p>내 자리 확인<small>열 · 왼쪽/오른쪽 번호</small></p></div>
</div>
<div class="url">QR이 안 찍히면 주소창에 직접 입력해 주세요<br><b>__URL__</b></div>
</body></html>
""".replace("__IMG__", img).replace("__URL__", URL)

poster = os.path.join(OUT, "poster-a4.html")
with open(poster, "w", encoding="utf-8", newline="\n") as f:
    f.write(html)
print("[CREATED_FILE] " + poster)

try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page(viewport={"width": 794, "height": 1123}, device_scale_factor=2)
        page.goto("file:///" + poster.replace("\\", "/"))
        page.wait_for_timeout(300)
        pdf = os.path.join(OUT, "poster-a4.pdf")
        pic = os.path.join(OUT, "poster-a4.png")
        page.pdf(path=pdf, format="A4", print_background=True, prefer_css_page_size=True)
        page.screenshot(path=pic, full_page=False)
        b.close()
    print("[CREATED_FILE] " + pdf)
    print("[CREATED_FILE] " + pic)
except Exception as e:  # playwright 미설치 등
    print("PDF/PNG 포스터는 건너뜀:", type(e).__name__)

