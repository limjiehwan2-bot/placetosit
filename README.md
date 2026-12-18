# 안전 결의대회 좌석 안내 (PWA)

이름을 검색하면 `블록 · 열 · 왼쪽/오른쪽에서 N번째`를 알려주는 모바일 웹앱입니다. 빌드 과정 없이 정적 파일만으로 동작합니다. iPhone(Safari)과 Android(Chrome) 모두 지원하고, 홈 화면에 추가할 수 있습니다.

## 좌석 번호 체계 (도면 기준)
| 구분 | 내용 |
|---|---|
| 블록 | A: 1~3열(이동식) / B: 4~12열 / C: 13~23열 |
| 열 | 무대에서 가까운 줄이 1열, 맨 뒤가 23열 |
| 번호 | 무대를 바라보고 왼쪽 끝 1번 ~ 오른쪽 끝 21번 (통로는 세지 않음) |
| 구간 | 왼쪽 1~5번 / 가운데 6~16번 / 오른쪽 17~21번 |
| 제외 | 23열 17~21번 (휠체어석) |

구조를 바꿔야 하면 `js/config.js`를 고치세요(`tools/csv_to_data.py`의 상수도 함께).

## 로컬에서 확인
```
cd seat-finder
python -m http.server 8080
```
PC 브라우저에서 `http://localhost:8080` 을 열고, 개발자도구의 모바일 보기로 확인합니다. 같은 Wi-Fi의 휴대폰에서는 `http://<PC IP>:8080` 으로 접속합니다. 이때 서비스워커와 홈 화면 설치는 HTTPS에서만 동작합니다.

## 실제 명단으로 교체
1. 엑셀에 `이름, 소속, 열, 번호` 열로 작성(소속은 비워도 됨) → **CSV UTF-8**로 저장. 양식은 `tools/attendees_sample.csv`입니다.
2. `python tools/csv_to_data.py 명단.csv`
   - 범위 밖 좌석, 좌석 중복, 휠체어석 배정을 검사해 오류가 있으면 알려주고 중단합니다.
   - 성공하면 `js/data.js`가 갱신되고 '테스트 데이터' 배지가 사라집니다.
3. 파일을 다시 배포합니다. 서비스워커가 네트워크 우선이라, 접속하면 최신 명단이 반영됩니다.

## 배포 (휴대폰 설치에는 HTTPS 필요)
- 사내 웹서버가 HTTPS를 지원하면 `seat-finder` 폴더를 그대로 올립니다.
- 외부 정적 호스팅(Cloudflare Pages, Netlify, GitHub Pages 등)도 가능합니다. 이 경우 명단이 `js/data.js`로 공개되니 개인정보 노출 여부를 보안 담당과 먼저 협의하세요. 이름과 좌석만 들어가고 소속은 비워 두는 것을 권장합니다.
- 현장 안내문에는 접속 주소 QR 코드를 넣어 두세요.

## 현장 부착물
`signs.html`을 브라우저로 열어 인쇄합니다.
1. 열 번호 표지 23종: 각 열 양 끝 의자 등받이나 통로 입간판
2. 블록 표지 A/B/C: 블록 사이 통로 위
3. 구간 경계 좌석 스티커: 1·5·6·16·17·21번 의자(휠체어석 제외)

## 파일 구성
```
index.html  style.css  manifest.webmanifest  sw.js  signs.html
js/config.js   좌석 구조 설정
js/data.js     참석자 데이터 (테스트용 7명)
js/app.js      검색, 결과 화면, 배치도
icons/         PWA 아이콘 (tools/make_icons.py 로 재생성)
tools/         csv_to_data.py, make_icons.py, attendees_sample.csv
```
