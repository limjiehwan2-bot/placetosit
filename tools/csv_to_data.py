"""참석자 명단(CSV/XLSX) -> js/data.js 변환 + 좌석 검증

[개인정보 원칙] 이름, 열, 번호 외에는 어떤 정보도 앱에 넣지 않습니다.
  - 명단에 사번·연락처 등 다른 열이 있어도 읽지 않고 버립니다(열 이름만 안내).
  - 이름 칸에 숫자·기호(사번, 전화번호, 이메일, 부서 표기 등)가 섞여 있으면 오류로 중단합니다.
  - 유일한 예외: '소속' 열은 **동명이인(같은 이름이 2번 이상 나오는 사람)에게만** 반영합니다.
    동명이인이 아닌 사람의 소속은 입력돼 있어도 버리고 알려 줍니다. 전화번호·이메일 형태도 거부합니다.

사용법:
    python tools/csv_to_data.py 명단.csv
    python tools/csv_to_data.py 명단.xlsx          (openpyxl 설치 시)

열 이름(첫 줄): 이름, 열, 번호  (선택: 소속 — 동명이인 구분용)
  - 열   : A~U (js/config.js 의 rowLabels. 무대에서 가장 가까운 줄이 A열. 'E열', 숫자 5 도 허용)
  - 번호 : 1~19  (무대를 바라보고 왼쪽 끝이 1번)
엑셀에서 'CSV UTF-8'로 저장하면 됩니다. 명단 원본 파일은 배포 폴더(seat-finder) 밖에 보관하세요.
"""
import csv
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _row_labels():
    """열 표기는 js/config.js 의 rowLabels 를 그대로 읽어 씁니다(한 곳만 고치면 되도록)."""
    with open(os.path.join(ROOT, "js", "config.js"), encoding="utf-8") as f:
        m = re.search(r"rowLabels:\s*'([A-Za-z]+)'", f.read())
    if not m:
        sys.exit("js/config.js 에서 rowLabels 를 찾지 못했습니다.")
    return m.group(1)


ROW_LABELS = _row_labels()                # 현재: A~U (총 21열)
SEATS = 19                                # 5 + 9 + 5
CLOSED = [("U", 8, 14)]                   # 카메라 촬영 간섭 공석. js/config.js 의 closed 와 동일하게 유지
RESERVED = [("U", 15, 19)]                # (열, 시작번호, 끝번호) - 장애인석. js/config.js 의 reserved 와 동일하게 유지

OUT = os.path.join(ROOT, "js", "data.js")
ALIASES = {"이름": "name", "성명": "name", "name": "name",
           "열": "row", "row": "row", "번호": "seat", "좌석": "seat", "seat": "seat",
           "소속": "desc", "소속(동명이인만)": "desc", "desc": "desc"}
# 한글/영문과 공백, 가운뎃점만 허용 (숫자·기호가 있으면 이름이 아닌 정보가 섞인 것으로 간주)
NAME_RE = re.compile(r"^[가-힣A-Za-z·\s]{2,20}$")
# 소속: 한글/영문/숫자/공백과 , . ( ) / - · 만 허용. 전화번호·이메일 형태(@, 연속 숫자 7자리 이상)는 거부
DESC_RE = re.compile(r"^[가-힣A-Za-z0-9·\s,.()/\-]{1,80}$")
PHONE_RE = re.compile(r"\d{7,}|\d{2,4}-\d{3,4}-\d{4}")


def parse_row(v):
    """'E', 'e열', '5' -> 'E'. 해석 불가면 None"""
    v = v.strip().upper().replace("열", "")
    if len(v) == 1 and v in ROW_LABELS:
        return v
    if v.isdigit() and 1 <= int(v) <= len(ROW_LABELS):
        return ROW_LABELS[int(v) - 1]
    return None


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
        row = parse_row(cell("row"))
        try:
            seat = int(float(cell("seat")))
        except ValueError:
            seat = None
        if row is None or seat is None:
            errors.append("%d행: 열(%s) 또는 번호가 올바르지 않습니다" % (n, ROW_LABELS))
            continue
        if not NAME_RE.match(name):
            errors.append("%d행: 이름 칸에 이름 외의 내용(숫자·기호 등)이 있습니다. 이름만 남겨 주세요" % n)
            continue
        if not (1 <= seat <= SEATS):
            errors.append("%d행: 범위 밖 번호 %s (%s열 %d번, 1~%d)" % (n, name, row, seat, SEATS))
        if any(rr == row and a <= seat <= b for rr, a, b in RESERVED):
            errors.append("%d행: 배정 제외 좌석(장애인석) %s (%s열 %d번)" % (n, name, row, seat))
        if any(rr == row and a <= seat <= b for rr, a, b in CLOSED):
            errors.append("%d행: 공석(카메라 촬영 간섭) 자리에는 배정할 수 없습니다 %s (%s열 %d번)" % (n, name, row, seat))
        key = (row, seat)
        if key in seen:
            errors.append("%d행: 좌석 중복 %s / %s (%s열 %d번)" % (n, name, seen[key], row, seat))
        seen[key] = name
        desc = cell("desc").strip() if "desc" in idx else ""
        if desc and (not DESC_RE.match(desc) or PHONE_RE.search(desc)):
            errors.append("%d행: 소속 칸에 허용되지 않는 내용(연락처 형태·특수문자 등)이 있습니다 (%s)" % (n, name))
            continue
        people.append({"name": name, "row": row, "seat": seat, "desc": desc})

    if errors:
        print("오류 %d건 - 수정 후 다시 실행해 주세요." % len(errors))
        for e in errors:
            print("  -", e)
        sys.exit(1)

    # 동명이인 확인 + 소속은 동명이인에게만 남김
    by_name = {}
    for p in people:
        by_name.setdefault(p["name"], []).append(p)
    for nm, ps in by_name.items():
        if len(ps) > 1:
            where = ", ".join("%s열 %d번" % (p["row"], p["seat"]) for p in ps)
            missing = [p for p in ps if not p["desc"]]
            print("동명이인: %s -> %s%s" % (nm, where, "  ※ 소속이 비어 있는 자리가 있어 검색 결과에서 구분이 어렵습니다" if missing else ""))
        else:
            if ps[0]["desc"]:
                print("개인정보 보호: 동명이인이 아니라서 소속을 반영하지 않았습니다 -> %s" % nm)
                ps[0]["desc"] = ""
    for p in people:
        if not p["desc"]:
            del p["desc"]
    n_desc = sum(1 for p in people if "desc" in p)

    lines = ["/* 자동 생성: tools/csv_to_data.py (%d명) - 이름·열·번호 (동명이인 %d명만 소속 포함) */" % (len(people), n_desc),
             "window.DATA_MODE = 'live';",
             "window.ATTENDEES = ["]
    lines += ["  " + json.dumps(p, ensure_ascii=False) + ("," if i < len(people) - 1 else "")
              for i, p in enumerate(people)]
    lines.append("];")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    print("%d명 변환 완료 (소속 표시: 동명이인 %d명)" % (len(people), n_desc))
    print("[CREATED_FILE] " + OUT)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
