// 맛다시 긴빠이 규칙 숫자 (서버·클라이언트가 같이 쓴다)
export const TICK = 20;            // 초당 판정 횟수
export const DT = 1 / TICK;
export const DUR = 180;            // 한 판 길이(초)
export const COUNTDOWN = 3;
export const QUICK_WAIT = 6;       // 빠른 입장 방이 사람을 기다리는 시간(초)

// 생활관 바닥: x, z 모두 -ARENA ~ ARENA
export const ARENA = 12;
export const PR = 0.45;            // 해병 몸 반지름
export const CRATE_R = 0.95;       // 보급창고 가운데 상자 더미(못 지나감)
export const DEPOT_R = 2.6;        // 맛다시가 생기는 범위
export const BASE_R = 2.6;         // 관물대 구역 반지름
export const BASES = [[-8.4, -8.4], [8.4, -8.4], [-8.4, 8.4], [8.4, 8.4]];
export const COLORS = ['#e2453c', '#3a7be0', '#2fae5b', '#f0b429'];
export const COLOR_NAMES = ['빨강', '파랑', '초록', '노랑'];

// 맛다시: 비쌀수록 들고 다닐 때 느려진다
export const ITEMS = [
  { pts: 1, w: 0.07, name: '맛다시' },
  { pts: 3, w: 0.14, name: '특제 맛다시' },
  { pts: 10, w: 0.3, name: '전설의 맛다시' },
];
export const SPAWN_EVERY = 0.85;   // 보급창고에 새로 떨어지는 간격(초)
export const DEPOT_MAX = 9;
export const GROUND_MAX = 48;
export const LEGEND_AT = [40, 95, 140]; // 이때는 꼭 전설이 떨어진다(초)

export const SPEED = 5.2;
export const SPD = [1, 1.12, 1.24, 1.36];  // 속도 업그레이드 배수
export const BAG = [2, 3, 4, 5];           // 가방 용량
export const LOCK = [3, 4.5, 6, 8];        // 잠금 시간(초)
export const LOCK_CD = 12;                 // 잠금 쿨타임(초, 잠근 때부터)
export const UPS = ['spd', 'bag', 'lck'];
export const UP_NAMES = { spd: '속도', bag: '가방', lck: '자물쇠' };
export const COST = { spd: [25, 55, 100], bag: [20, 45, 90], lck: [15, 35, 70] };
export const INCOME_BASE = 0.4;            // 초당 기본 수입
export const INCOME_RATE = 0.04;           // 관물대 점수 1점당 초당 수입

export const DASH_V = 13;          // 박치기 돌진 속도
export const DASH_T = 0.22;        // 돌진 시간
export const DASH_CD = 2.4;        // 박치기 쿨타임
export const HIT_R = 1.05;         // 박치기가 맞는 거리
export const STUN = 1.5;           // 기절 시간
export const IMMUNE = 1.0;         // 기절이 풀린 뒤 다시 안 맞는 시간
export const KNOCK = 7;            // 밀려나는 속도
export const STEAL_T = 0.75;       // 남의 관물대에서 하나 긴빠이하는 데 걸리는 시간
export const PICK_R = 0.8;

export const MAX_PLAYERS = 4;
export const NICK_MAX = 10;
export const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function cleanNick(s) {
  if (typeof s !== 'string') return '';
  return s.replace(/[\u0000-\u001f\u007f<>&"']/g, '').trim().slice(0, NICK_MAX);
}
