const assert = require('assert');
const Calc = require('../js/calc.js');
const Storage = require('../js/storage.js');

// 1. 10원 단위 올림 검증
assert.strictEqual(Calc.ceilTo10(12341), 12350);
assert.strictEqual(Calc.ceilTo10(12340), 12340);
assert.strictEqual(Calc.ceilTo10(1), 10);
assert.strictEqual(Calc.ceilTo10(0), 0);

// 2. 품목 순서, 기본 길이, 철파이프 기본 재질 검증
assert.deepStrictEqual(Calc.ITEM_ORDER, [
  'plate',
  'round_pipe',
  'square_pipe',
  'round',
  'angle',
  'flat',
  'square',
  'steel_pipe'
]);
assert.strictEqual(Calc.ITEMS.round_pipe.defaultLength, 6000);
assert.strictEqual(Calc.ITEMS.square_pipe.defaultLength, 6000);
assert.strictEqual(Calc.ITEMS.steel_pipe.defaultLength, 6000);
assert.strictEqual(Calc.ITEMS.round.defaultLength, 4000);
assert.strictEqual(Calc.ITEMS.angle.defaultLength, 4000);
assert.strictEqual(Calc.ITEMS.flat.defaultLength, 4000);
assert.strictEqual(Calc.ITEMS.square.defaultLength, 4000);
assert.strictEqual(Calc.ITEMS.plate.defaultLength, null);
assert.strictEqual(Calc.ITEMS.steel_pipe.defaultMaterial, 'STL');

// 3. 품목별 부피 및 중량 검증 (SUS304 비중 7.93, STL 비중 7.85)
const d304 = 7.93;
const dStl = 7.85;

// 판재
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('plate', { thickness: 3, width: 1219, length: 2438 }), d304) - 70.70202438) < 1e-6);

// 원형파이프: 3.1416 * (50.8 - 2) * 2 * 1000 = 306,620.16 mm³
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('round_pipe', { outerDiameter: 50.8, thickness: 2, length: 1000 }), d304) - 2.4314978688) < 1e-6);

// 사각파이프: 2 * (50 + 50 - 2*2) * 2 * 6000 = 2 * 96 * 2 * 6000 = 2,304,000 mm³ -> * 7.93 / 1e6 = 18.27072 kg
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('square_pipe', { width: 50, height: 50, thickness: 2, length: 6000 }), d304) - 18.27072) < 1e-6);

// 철파이프: 3.1416 * (48.6 - 2.3) * 2.3 * 6000 = 2,007,293.904 mm³ -> * 7.85 / 1e6 = 15.7572571464 kg
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('steel_pipe', { outerDiameter: 48.6, thickness: 2.3, length: 6000 }), dStl) - 15.7572571464) < 1e-6);

// 환봉, 사각봉, 평철, 앵글
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('round', { diameter: 20, length: 1000 }), d304) - 2.4912888) < 1e-6);
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('square', { side: 25, length: 1000 }), d304) - 4.95625) < 1e-6);
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('flat', { thickness: 6, width: 50, length: 1000 }), d304) - 2.379) < 1e-6);
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('angle', { legA: 40, legB: 40, thickness: 4, length: 1000 }), d304) - 2.41072) < 1e-6);

// 4. 단가 적용 우선순위 (품목+표면 -> 품목 -> 재질 기본단가) 및 마이그레이션 검증
const settings = Storage.createDefaultSettings();
settings.materials.SUS304.basePrice = 5500;
settings.itemPrices.round_pipe.SUS304 = 6000;
settings.surfacePrices.round_pipe.HL.SUS304 = 6500;

assert.deepStrictEqual(Storage.getEffectiveUnitPrice(settings, 'round_pipe', 'SUS304', 'HL'), { price: 6500, source: 'surface' });
assert.deepStrictEqual(Storage.getEffectiveUnitPrice(settings, 'round_pipe', 'SUS304', '2B'), { price: 6000, source: 'item' });
assert.deepStrictEqual(Storage.getEffectiveUnitPrice(settings, 'plate', 'SUS304', null), { price: 5500, source: 'material' });

// 구버전(pipe, STS304) 마이그레이션 검증
const migrated = Storage.normalizeSettings({
  version: 2,
  materials: {
    STS304: { basePrice: 5900, density: 7.93 }
  },
  itemPrices: {
    pipe: { STS304: 6300 }
  }
});
assert.strictEqual(migrated.materials.SUS304.basePrice, 5900);
assert.strictEqual(migrated.itemPrices.round_pipe.SUS304, 6300);

console.log('ALL TESTS PASSED');
