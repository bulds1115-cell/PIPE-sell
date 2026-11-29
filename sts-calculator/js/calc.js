(function (global) {
  'use strict';

  var MATERIALS = {
    SUS304: { id: 'SUS304', label: 'SUS304', defaultDensity: 7.93 },
    SUS201: { id: 'SUS201', label: 'SUS201', defaultDensity: 7.80 },
    STL: { id: 'STL', label: 'STL', defaultDensity: 7.85 }
  };

  var MATERIAL_ORDER = ['SUS304', 'SUS201', 'STL'];

  var PLATE_SIZE_PRESETS = [
    { id: '3x6', label: '3×6', width: 914, length: 1829 },
    { id: '4x8', label: '4×8', width: 1219, length: 2438 },
    { id: '4x10', label: '4×10', width: 1219, length: 3048 },
    { id: '5x10', label: '5×10', width: 1524, length: 3048 },
    { id: '1000x2000', label: '메다', width: 1000, length: 2000 },
    { id: '1250x2500', label: '1250×2500', width: 1250, length: 2500 }
  ];

  var PLATE_THICKNESS_PRESETS = [1.0, 1.2, 1.5, 2.0, 3.0, 4.0, 5.0, 6.0];

  var ITEMS = {
    plate: {
      id: 'plate',
      label: '판재',
      formulaText: '두께 × 폭 × 길이',
      repDimKey: 'thickness',
      repDimLabel: '두께',
      fields: [
        { key: 'thickness', label: '두께 (mm)', placeholder: '예: 3' },
        { key: 'width', label: '폭 (mm)', placeholder: '예: 1219' },
        { key: 'length', label: '길이 (mm)', placeholder: '예: 2438' }
      ]
    },
    round: {
      id: 'round',
      label: '환봉',
      formulaText: '0.7854 × 직경² × 길이',
      repDimKey: 'diameter',
      repDimLabel: '직경',
      fields: [
        { key: 'diameter', label: '직경 (mm)', placeholder: '예: 20' },
        { key: 'length', label: '길이 (mm)', placeholder: '예: 1000' }
      ]
    },
    square: {
      id: 'square',
      label: '사각봉',
      formulaText: '변 × 변 × 길이',
      repDimKey: 'side',
      repDimLabel: '변',
      fields: [
        { key: 'side', label: '변 (mm)', placeholder: '예: 25' },
        { key: 'length', label: '길이 (mm)', placeholder: '예: 1000' }
      ]
    },
    flat: {
      id: 'flat',
      label: '평철(플랫바)',
      formulaText: '두께 × 폭 × 길이',
      repDimKey: 'thickness',
      repDimLabel: '두께',
      fields: [
        { key: 'thickness', label: '두께 (mm)', placeholder: '예: 6' },
        { key: 'width', label: '폭 (mm)', placeholder: '예: 50' },
        { key: 'length', label: '길이 (mm)', placeholder: '예: 1000' }
      ]
    },
    pipe: {
      id: 'pipe',
      label: '파이프',
      formulaText: '3.1416 × (외경 − 두께) × 두께 × 길이',
      repDimKey: 'outerDiameter',
      repDimLabel: '외경',
      fields: [
        { key: 'outerDiameter', label: '외경 (mm)', placeholder: '예: 50.8' },
        { key: 'thickness', label: '두께 (mm)', placeholder: '예: 2' },
        { key: 'length', label: '길이 (mm)', placeholder: '예: 1000' }
      ]
    },
    angle: {
      id: 'angle',
      label: '앵글',
      formulaText: '(A변 + B변 − 두께) × 두께 × 길이',
      repDimKey: 'legA',
      repDimLabel: 'A변',
      fields: [
        { key: 'legA', label: 'A변 (mm)', placeholder: '예: 40' },
        { key: 'legB', label: 'B변 (mm)', placeholder: '예: 40' },
        { key: 'thickness', label: '두께 (mm)', placeholder: '예: 4' },
        { key: 'length', label: '길이 (mm)', placeholder: '예: 1000' }
      ]
    }
  };

  var ITEM_ORDER = ['plate', 'round', 'square', 'flat', 'pipe', 'angle'];

  function toPositiveNumber(value) {
    var num = Number(value);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }

  function toNonNegativeNumber(value) {
    var num = Number(value);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  }

  /**
   * 1원 단위를 올림하여 10원 단위로 반환 (예: 12341 -> 12350)
   */
  function ceilTo10(amount) {
    if (!Number.isFinite(amount) || amount <= 0) {
      return 0;
    }
    var clean = Math.round(amount * 1000) / 1000;
    return Math.ceil(clean / 10) * 10;
  }

  /**
   * 품목별 부피(mm³) 계산
   */
  function calculateVolumeMm3(itemType, dims) {
    if (!dims || typeof dims !== 'object') {
      return 0;
    }

    switch (itemType) {
      case 'plate':
      case 'flat': {
        var t = toPositiveNumber(dims.thickness);
        var w = toPositiveNumber(dims.width);
        var l = toPositiveNumber(dims.length);
        return t && w && l ? t * w * l : 0;
      }
      case 'round': {
        var d = toPositiveNumber(dims.diameter);
        var len = toPositiveNumber(dims.length);
        return d && len ? 0.7854 * d * d * len : 0;
      }
      case 'square': {
        var s = toPositiveNumber(dims.side);
        var sl = toPositiveNumber(dims.length);
        return s && sl ? s * s * sl : 0;
      }
      case 'pipe': {
        var od = toPositiveNumber(dims.outerDiameter);
        var pt = toPositiveNumber(dims.thickness);
        var pl = toPositiveNumber(dims.length);
        if (!od || !pt || !pl || od <= pt) {
          return 0;
        }
        return 3.1416 * (od - pt) * pt * pl;
      }
      case 'angle': {
        var a = toPositiveNumber(dims.legA);
        var b = toPositiveNumber(dims.legB);
        var at = toPositiveNumber(dims.thickness);
        var al = toPositiveNumber(dims.length);
        if (!a || !b || !at || !al || a + b <= at) {
          return 0;
        }
        return (a + b - at) * at * al;
      }
      default:
        return 0;
    }
  }

  /**
   * 중량(kg) = 부피(mm³) × 비중 ÷ 1,000,000
   */
  function calculateWeightKg(volumeMm3, density) {
    var vol = toPositiveNumber(volumeMm3);
    var den = toPositiveNumber(density);
    if (!vol || !den) {
      return 0;
    }
    return (vol * den) / 1000000;
  }

  /**
   * 절단가공비 계산 (10원 단위 올림)
   */
  function calculateCuttingCost(itemType, dims, quantity, cuttingRule) {
    var qty = Math.floor(toPositiveNumber(quantity));
    if (!qty || !cuttingRule) {
      return 0;
    }
    var itemDef = ITEMS[itemType];
    if (!itemDef) {
      return 0;
    }

    var repDim = toNonNegativeNumber(dims && dims[itemDef.repDimKey]);
    var baseFee = toNonNegativeNumber(cuttingRule.baseFee);
    var thresholdMm = toNonNegativeNumber(cuttingRule.thresholdMm);
    var perMmFee = toNonNegativeNumber(cuttingRule.perMmFee);

    var extraMm = Math.max(0, repDim - thresholdMm);
    var perUnitCutting = baseFee + extraMm * perMmFee;
    return ceilTo10(perUnitCutting * qty);
  }

  /**
   * 전체 계산 실행 (단위 중량, 총 중량, 재료비, 절단가공비, 합계, 부가세)
   */
  function calculateAll(params) {
    var itemType = params.itemType;
    var dims = params.dims || {};
    var density = toPositiveNumber(params.density);
    var qty = Math.max(1, Math.floor(toPositiveNumber(params.quantity) || 1));
    var unitPrice = toNonNegativeNumber(params.unitPrice);
    var includeCutting = Boolean(params.includeCutting);
    var cuttingRule = params.cuttingRule;
    var includeVat = Boolean(params.includeVat);

    var volumeMm3 = calculateVolumeMm3(itemType, dims);
    var unitWeightKg = calculateWeightKg(volumeMm3, density);
    var totalWeightKg = unitWeightKg * qty;

    var materialCost = ceilTo10(totalWeightKg * unitPrice);
    var cuttingCost =
      includeCutting && volumeMm3 > 0
        ? calculateCuttingCost(itemType, dims, qty, cuttingRule)
        : 0;
    var subtotal = ceilTo10(materialCost + cuttingCost);
    var vatAmount = includeVat ? ceilTo10(subtotal * 0.1) : 0;
    var grandTotal = subtotal + vatAmount;

    return {
      volumeMm3: volumeMm3,
      unitWeightKg: unitWeightKg,
      totalWeightKg: totalWeightKg,
      materialCost: materialCost,
      cuttingCost: cuttingCost,
      subtotal: subtotal,
      vatAmount: vatAmount,
      grandTotal: grandTotal
    };
  }

  var api = {
    MATERIALS: MATERIALS,
    MATERIAL_ORDER: MATERIAL_ORDER,
    PLATE_SIZE_PRESETS: PLATE_SIZE_PRESETS,
    PLATE_THICKNESS_PRESETS: PLATE_THICKNESS_PRESETS,
    ITEMS: ITEMS,
    ITEM_ORDER: ITEM_ORDER,
    ceilTo10: ceilTo10,
    calculateVolumeMm3: calculateVolumeMm3,
    calculateWeightKg: calculateWeightKg,
    calculateCuttingCost: calculateCuttingCost,
    calculateAll: calculateAll
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.STSCalc = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
