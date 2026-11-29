const assert = require('assert');
const Calc = require('../js/calc.js');
const Storage = require('../js/storage.js');

// 1. 10원 단위 올림 검증
assert.strictEqual(Calc.ceilTo10(12341), 12350);
assert.strictEqual(Calc.ceilTo10(12340), 12340);
assert.strictEqual(Calc.ceilTo10(1), 10);
assert.strictEqual(Calc.ceilTo10(0), 0);

// 2. 6개 품목 부피 및 중량 검증 (비중 7.93)
const d = 7.93;
// 판재: 3 * 1219 * 2438 = 8,915,766 mm³ -> * 7.93 / 1e6 = 70.70202438 kg
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('plate', { thickness: 3, width: 1219, length: 2438 }), d) - 70.70202438) < 1e-6);

// 환봉: 0.7854 * 20^2 * 1000 = 314,160 mm³ -> * 7.93 / 1e6 = 2.4912888 kg
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('round', { diameter: 20, length: 1000 }), d) - 2.4912888) < 1e-6);

// 사각봉: 25 * 25 * 1000 = 625,000 mm³ -> * 7.93 / 1e6 = 4.95625 kg
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('square', { side: 25, length: 1000 }), d) - 4.95625) < 1e-6);

// 평철: 6 * 50 * 1000 = 300,000 mm³ -> * 7.93 / 1e6 = 2.379 kg
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('flat', { thickness: 6, width: 50, length: 1000 }), d) - 2.379) < 1e-6);

// 파이프: 3.1416 * (50.8 - 2) * 2 * 1000 = 306,620.16 mm³ -> * 7.93 / 1e6 = 2.4314978688 kg
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('pipe', { outerDiameter: 50.8, thickness: 2, length: 1000 }), d) - 2.4314978688) < 1e-6);

// 앵글: (40 + 40 - 4) * 4 * 1000 = 304,000 mm³ -> * 7.93 / 1e6 = 2.41072 kg
assert(Math.abs(Calc.calculateWeightKg(Calc.calculateVolumeMm3('angle', { legA: 40, legB: 40, thickness: 4, length: 1000 }), d) - 2.41072) < 1e-6);

// 파이프 외경 <= 두께 가드
assert.strictEqual(Calc.calculateVolumeMm3('pipe', { outerDiameter: 10, thickness: 10, length: 1000 }), 0);

// 3. 전체 계산 (재료비 + 절단비 + 부가세)
const res = Calc.calculateAll({
  itemType: 'round',
  dims: { diameter: 30, length: 1000 },
  density: 7.93,
  quantity: 2,
  unitPrice: 5500,
  includeCutting: true,
  cuttingRule: { baseFee: 1000, thresholdMm: 20, perMmFee: 150 },
  includeVat: true
});
// 환봉 30mm * 1000mm: vol = 0.7854 * 900 * 1000 = 706,860 -> weight = 5.6053998 -> total = 11.2107996
// materialCost = ceilTo10(11.2107996 * 5500 = 61659.3978) = 61660
// cuttingCost = ceilTo10((1000 + (30 - 20) * 150) * 2 = 5000) = 5000
// subtotal = 66660, vat = ceilTo10(6666) = 6670, grandTotal = 73330
assert.strictEqual(res.materialCost, 61660);
assert.strictEqual(res.cuttingCost, 5000);
assert.strictEqual(res.subtotal, 66660);
assert.strictEqual(res.vatAmount, 6670);
assert.strictEqual(res.grandTotal, 73330);

// 4. 저장소, 재질 변경 및 기존 STS304->SUS304 마이그레이션 검증
const memStore = {
  _data: {},
  getItem(k) { return this._data[k] || null; },
  setItem(k, v) { this._data[k] = String(v); }
};
const defaults = Storage.loadSettings(memStore);
assert.strictEqual(defaults.materials.SUS304.density, 7.93);
assert.strictEqual(defaults.materials.SUS201.density, 7.80);
assert.strictEqual(defaults.materials.STL.density, 7.85);
assert.strictEqual(defaults.materials.STS303, undefined);

defaults.materials.SUS304.basePrice = 6200;
defaults.materials.STL.basePrice = 2400;
defaults.itemPrices.pipe.SUS304 = 7100;
const saved = Storage.saveSettings(defaults, memStore);
assert(saved.updatedAt);

const reloaded = Storage.loadSettings(memStore);
assert.strictEqual(Storage.getEffectiveUnitPrice(reloaded, 'plate', 'SUS304').price, 6200);
assert.strictEqual(Storage.getEffectiveUnitPrice(reloaded, 'plate', 'STL').price, 2400);
assert.strictEqual(Storage.getEffectiveUnitPrice(reloaded, 'pipe', 'SUS304').price, 7100);

// 구버전(STS304/STS303) 저장 데이터 마이그레이션 검증
const legacyNormalized = Storage.normalizeSettings({
  version: 1,
  materials: {
    STS304: { basePrice: 5900, density: 7.95 },
    STS303: { basePrice: 6500, density: 7.93 }
  },
  itemPrices: {
    plate: { STS304: 6100, STS303: 6800 }
  }
});
assert.strictEqual(legacyNormalized.materials.SUS304.basePrice, 5900);
assert.strictEqual(legacyNormalized.materials.SUS304.density, 7.95);
assert.strictEqual(legacyNormalized.materials.SUS201.density, 7.80);
assert.strictEqual(legacyNormalized.materials.STL.density, 7.85);
assert.strictEqual(legacyNormalized.materials.STS303, undefined);
assert.strictEqual(legacyNormalized.itemPrices.plate.SUS304, 6100);

// 판재 규격/두께 프리셋 검증
assert.strictEqual(Calc.PLATE_SIZE_PRESETS.length, 6);
assert.strictEqual(Calc.PLATE_THICKNESS_PRESETS.length, 8);

const jsonText = Storage.exportSettingsJson(reloaded);
const imported = Storage.parseImportedJson(jsonText);
assert.strictEqual(imported.itemPrices.pipe.SUS304, 7100);

console.log('ALL TESTS PASSED');
