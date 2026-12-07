// v0.9.0 가축 3묶음 10마리 ('가축' 탭). 모두 입체 모형(models/animals.js)이 있어 돌리기 GIF가 되고,
// 놓는 그림은 모형의 0번 장이다: animals-grids.js (node tools/draw-animals.mjs).
import { KEY, GRIDS } from './animals-grids.js';
import { partBuilder } from './build.js';

const { fixed } = partBuilder(GRIDS, KEY);
const animal = (id, name) => fixed(id, name, 'animal');

export const ANIMAL_PARTS = [
  // 외양간 짐승
  animal('hwangso', '황소'),
  animal('songaji', '송아지'),
  animal('jorangmal', '조랑말'),
  // 마당 짐승
  animal('dak', '수탉·암탉'),
  animal('byeongari', '병아리 무리'),
  animal('nureongi', '누렁이'),
  animal('goyangi', '고양이'),
  // 우리 짐승
  animal('heukdwaeji', '흑돼지'),
  animal('heukyeomso', '흑염소'),
  animal('geowi', '거위'),
];
