/*
 * 대강당 좌석 구조 설정 ('27년 무재해 원년 선포식 좌석배치도 기준)
 *
 * - 열(row): 무대에서 가장 가까운 줄이 A열, 가장 먼 줄이 W열 (총 23열)
 * - 번호(seat): 무대를 바라보고 서서 '왼쪽 끝'이 1번, '오른쪽 끝'이 19번 (통로는 세지 않음)
 * - 한 열은 통로로 나뉜 3개 구간(왼쪽 5석 / 가운데 9석 / 오른쪽 5석) = 19석
 */
window.SEAT_CONFIG = {
  event: {
    title: '안전 결의대회',
    date: '12월 30일',
    place: '계동사옥 대강당 (지하 2층)',
    help: '현장 안내데스크'
  },
  rowLabels: 'ABCDEFGHIJKLMNOPQRSTUVW',
  sections: [5, 9, 5],
  sectionNames: ['왼쪽 구간', '가운데 구간', '오른쪽 구간'],
  // 구역: from/to 는 열 순번(1=A열). 통로로 구분되는 3개 구역
  blocks: [
    { name: '이동식 3열', short: '이동식', from: 1, to: 3, note: '이동식 좌석' },
    { name: '고정석 9열', short: '고정 9열', from: 4, to: 12, note: '' },
    { name: '고정석 11열', short: '고정 11열', from: 13, to: 23, note: '' }
  ],
  // 배정에서 제외되는 좌석 (장애인석)
  reserved: [{ row: 'W', from: 15, to: 19, label: '장애인석' }],
  // 기둥 위치(열) - 배치도에 참고용으로만 표시
  pillars: ['B', 'I', 'O', 'W']
};
