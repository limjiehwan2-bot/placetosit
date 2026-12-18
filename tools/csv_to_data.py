"""참석자 명단(CSV/XLSX) -> js/data.js 변환 + 좌석 검증

[개인정보 원칙] 이름, 열, 번호 외에는 어떤 정보도 앱에 넣지 않습니다.
  - 명단에 소속·사번·연락처 등 다른 열이 있어도 읽지 않고 버립니다(열 이름만 안내).
  - 이름 칸에 숫자·기호(사번, 전화번호, 이메일, 부서 표기 등)가 섞여 있으면 오류로 중단합니다.

사용법:
    python tools/csv_to_data.py 명단.csv
    python tools/csv_to_data.py 명단.xlsx          (openpyxl 설치 시)

열 이름(첫 줄): 이름, 열, 번호
  - 열   : 1~23   (무대에서 가까운 줄이 1열)
  - 번호 : 1~21   (무대를 바라보고 왼쪽 끝이 1번)
엑셀에서 'CSV UTF-8'로 저장하면 됩니다. 실제 명단으로 만들면 '테스트 데이터' 배지가 사라집니다.
"""
import csv
import json
import os
import re
import sys

ROWS = 23
SEATS = 21
# js/config.js 의 reserved 와 동일하게 유지
RESERVED = [(23, 17, 21)]  # (열, 시작번호, 끝번호) - 휠체어석

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "js", "data.js")
ALIASES = {"이름": "name", "성명": "name", "name": "name",
           "열": "row", "row": "row", "번호": "seat", "좌석": "seat", "seat": "seat"}
# 한글/영문과 공백, 가운뎃점만 허용 (숫자·기호가 있으면 이름이 아닌 정보가 섞인 것으로 간주)
NAME_RE = re.compile(r"^[가-힣A-Za-z·\s]{2,20}$")


def read_rows(path):
    if path.lower().endswith((".xlsx", ".xlsm")):
        from openpyxl import load_workbook
        ws = load_workbook(path, data_only=True).active
        rows = [[("" if c is None else str(c)).strip() for c in r] for r in ws.iter_rows(values_only=True)]
    else:
        for enc in ("utf-8-sig", "cp949"):
            try:
                with open(path, newline="", encoding=enc) as f:
                    rows = [[c.strip() for c in r] for r in csv.reader(f)]
                break
            except UnicodeDecodeError:
                continue
        else:
            sys.exit("파일 인코딩을 읽을 수 없습니다. 'CSV UTF-8'로 저장해 주세요.")
    return [r for r in rows if any(r)]


def main(path):
    rows = read_rows(path)
    head = [ALIASES.get(h.strip().lower(), None) for h in rows[0]]
    for need in ("name", "row", "seat"):
        if need not in head:
            sys.exit("첫 줄에 '이름', '열', '번호' 열이 필요합니다. (현재: %s)" % rows[0])
    dropped = [rows[0][i] for i, h in enumerate(head) if h is None]
    if dropped:
        print("개인정보 보호: 다음 열은 읽지 않고 버렸습니다 -> " + ", ".join(dropped))
    idx = {h: i for i, h in enumerate(head) if h}

    people, errors, seen = [], [], {}
    for n, r in enumerate(rows[1:], start=2):
        def cell(k):
            return r[idx[k]] if idx[k] < len(r) else ""
        name = cell("name")
        try:
            row, seat = int(float(cell("row"))), int(float(cell("seat")))
        except ValueError:
            errors.append("%d행: 열/번호가 숫자가 아닙니다" % n)
            continue
        if not NAME_RE.match(name):
            errors.append("%d행: 이름 칸에 이름 외의 내용(숫자·기호 등)이 있습니다. 이름만 남겨 주세요" % n)
            continue
        if not (1 <= row <= ROWS and 1 <= seat <= SEATS):
            errors.append("%d행: 범위 밖 좌석 %s (%d열 %d번)" % (n, name, row, seat))
        if any(rr == row and a <= seat <= b for rr, a, b in RESERVED):
            errors.append("%d행: 배정 제외 좌석(휠체어석) %s (%d열 %d번)" % (n, name, row, seat))
        key = (row, seat)
        if key in seen:
            errors.append("%d행: 좌석 중복 %s / %s (%d열 %d번)" % (n, name, seen[key], row, seat))
        seen[key] = name
        people.append({"name": name, "row": row, "seat": seat})

    if errors:
        print("오류 %d건 - 수정 후 다시 실행해 주세요." % len(errors))
        for e in errors:
            print("  -", e)
        sys.exit(1)

    lines = ["/* 자동 생성: tools/csv_to_data.py (%d명) - 이름·열·번호만 포함 */" % len(people),
             "window.DATA_MODE = 'live';",
             "window.ATTENDEES = ["]
    lines += ["  " + json.dumps(p, ensure_ascii=False) + ("," if i < len(people) - 1 else "")
              for i, p in enumerate(people)]
    lines.append("];")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    print("%d명 변환 완료" % len(people))
    print("[CREATED_FILE] " + OUT)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
