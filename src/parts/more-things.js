// v0.7.0 새 물건 4묶음 18개 (쿼터뷰). 모두 입체 모형(models/*.js)이 있어 돌리기 GIF가 되고,
// 놓는 그림은 모형의 0번 장이다: more-things-grids.js (node tools/draw-more-things.mjs).
import { KEY, GRIDS } from './more-things-grids.js';
import { partBuilder } from './build.js';

const { fixed } = partBuilder(GRIDS, KEY);
const thing = (id, name) => fixed(id, name, 'thing');

export const MORE_THING_PARTS = [
  // 마을 지킴이
  thing('jangseung', '장승 한 쌍'),
  thing('sotdae', '솟대'),
  thing('doltap', '서낭당 돌탑'),
  thing('jangdokdae', '장독대'),
  // 농사·일
  thing('didilbanga', '디딜방아'),
  thing('jaenggi', '쟁기'),
  thing('dalguji', '소달구지'),
  thing('meongseok', '멍석 (고추 말리기)'),
  thing('mulle', '물레'),
  // 부엌·살림
  thing('muldongi', '물동이'),
  thing('hamjibak', '함지박'),
  thing('dadeumi', '다듬잇돌·방망이'),
  thing('hwaro', '화로'),
  thing('chaeban', '채반'),
  // 선비 방
  thing('seoan', '서안과 책'),
  thing('mungap', '문갑'),
  thing('byeongpung', '병풍'),
  thing('deungjan', '등잔'),
];
