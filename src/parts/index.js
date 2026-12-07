// 앱이 처음부터 가진 모든 부품 세트
import { GIWA_HOUSE_PARTS } from './giwa-house.js';
import { THING_PARTS } from './things.js';
import { MORE_THING_PARTS } from './more-things.js';
import { ANIMAL_PARTS } from './animals.js';
import { CHOGA_PARTS } from './choga-house.js';
import { VILLAGE_PARTS } from './village.js';
import { MORE_BUILDING_PARTS } from './more-buildings.js';
import { FOOD_PARTS } from './food.js';
import { CLOTH_PARTS, CLOTH_BACK_PARTS, CLOTH_SWING_PARTS, CLOTH_SWING_BACK_PARTS } from './clothing.js';

export const ALL_PARTS = [...GIWA_HOUSE_PARTS, ...CHOGA_PARTS, ...VILLAGE_PARTS, ...MORE_BUILDING_PARTS, ...THING_PARTS, ...MORE_THING_PARTS, ...ANIMAL_PARTS, ...FOOD_PARTS, ...CLOTH_PARTS, ...CLOTH_BACK_PARTS, ...CLOTH_SWING_PARTS, ...CLOTH_SWING_BACK_PARTS];
