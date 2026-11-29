(function (global) {
  'use strict';

  var STORAGE_KEY = 'sts_calculator_settings_v1';
  var MATERIAL_KEYS = ['SUS304', 'SUS201', 'STL'];

  function createDefaultSettings() {
    return {
      version: 2,
      updatedAt: null,
      materials: {
        SUS304: { basePrice: 5500, density: 7.93 },
        SUS201: { basePrice: 3800, density: 7.80 },
        STL: { basePrice: 2000, density: 7.85 }
      },
      itemPrices: {
        plate: { SUS304: null, SUS201: null, STL: null },
        round: { SUS304: null, SUS201: null, STL: null },
        square: { SUS304: null, SUS201: null, STL: null },
        flat: { SUS304: null, SUS201: null, STL: null },
        pipe: { SUS304: null, SUS201: null, STL: null },
        angle: { SUS304: null, SUS201: null, STL: null }
      },
      cuttingRules: {
        plate: { baseFee: 2000, thresholdMm: 10, perMmFee: 300 },
        round: { baseFee: 1000, thresholdMm: 20, perMmFee: 150 },
        square: { baseFee: 1200, thresholdMm: 20, perMmFee: 150 },
        flat: { baseFee: 1000, thresholdMm: 10, perMmFee: 150 },
        pipe: { baseFee: 1500, thresholdMm: 30, perMmFee: 100 },
        angle: { baseFee: 1500, thresholdMm: 30, perMmFee: 100 }
      }
    };
  }

  function sanitizeNonNegative(val, fallback) {
    var num = Number(val);
    return Number.isFinite(num) && num >= 0 ? num : fallback;
  }

  function sanitizePositive(val, fallback) {
    var num = Number(val);
    return Number.isFinite(num) && num > 0 ? num : fallback;
  }

  function sanitizeNullablePrice(val) {
    if (val === null || val === undefined || val === '') {
      return null;
    }
    var num = Number(val);
    return Number.isFinite(num) && num >= 0 ? num : null;
  }

  function normalizeSettings(raw) {
    var defaults = createDefaultSettings();
    if (!raw || typeof raw !== 'object') {
      return defaults;
    }

    var next = createDefaultSettings();
    next.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : null;

    MATERIAL_KEYS.forEach(function (mat) {
      var srcMat = raw.materials && raw.materials[mat];
      if (!srcMat && mat === 'SUS304' && raw.materials && raw.materials.STS304) {
        srcMat = raw.materials.STS304;
      }
      if (srcMat && typeof srcMat === 'object') {
        next.materials[mat].basePrice = sanitizeNonNegative(
          srcMat.basePrice,
          defaults.materials[mat].basePrice
        );
        next.materials[mat].density = sanitizePositive(
          srcMat.density,
          defaults.materials[mat].density
        );
      }
    });

    Object.keys(defaults.itemPrices).forEach(function (itemKey) {
      var srcItem = raw.itemPrices && raw.itemPrices[itemKey];
      if (srcItem && typeof srcItem === 'object') {
        MATERIAL_KEYS.forEach(function (mat) {
          var val = srcItem[mat];
          if (val === undefined && mat === 'SUS304' && srcItem.STS304 !== undefined) {
            val = srcItem.STS304;
          }
          next.itemPrices[itemKey][mat] = sanitizeNullablePrice(val);
        });
      }
    });

    Object.keys(defaults.cuttingRules).forEach(function (itemKey) {
      var srcRule = raw.cuttingRules && raw.cuttingRules[itemKey];
      if (srcRule && typeof srcRule === 'object') {
        next.cuttingRules[itemKey].baseFee = sanitizeNonNegative(
          srcRule.baseFee,
          defaults.cuttingRules[itemKey].baseFee
        );
        next.cuttingRules[itemKey].thresholdMm = sanitizeNonNegative(
          srcRule.thresholdMm,
          defaults.cuttingRules[itemKey].thresholdMm
        );
        next.cuttingRules[itemKey].perMmFee = sanitizeNonNegative(
          srcRule.perMmFee,
          defaults.cuttingRules[itemKey].perMmFee
        );
      }
    });

    return next;
  }

  function loadSettings(storage) {
    var store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) {
      return createDefaultSettings();
    }
    try {
      var raw = store.getItem(STORAGE_KEY);
      if (!raw) {
        return createDefaultSettings();
      }
      return normalizeSettings(JSON.parse(raw));
    } catch (e) {
      return createDefaultSettings();
    }
  }

  function saveSettings(settings, storage) {
    var store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    var normalized = normalizeSettings(settings);
    normalized.updatedAt = new Date().toISOString();
    if (store) {
      store.setItem(STORAGE_KEY, JSON.stringify(normalized));
    }
    return normalized;
  }

  function resetSettings(storage) {
    var defaults = createDefaultSettings();
    return saveSettings(defaults, storage);
  }

  /**
   * 현재 재질/품목에 적용될 단가 조회 (품목별 단가 우선, 없으면 재질 기본단가)
   */
  function getEffectiveUnitPrice(settings, itemType, material) {
    var itemEntry = settings.itemPrices && settings.itemPrices[itemType];
    if (itemEntry && itemEntry[material] !== null && itemEntry[material] !== undefined) {
      return { price: itemEntry[material], isItemOverride: true };
    }
    var matEntry = settings.materials && settings.materials[material];
    return {
      price: matEntry ? matEntry.basePrice : 0,
      isItemOverride: false
    };
  }

  function exportSettingsJson(settings) {
    return JSON.stringify(normalizeSettings(settings), null, 2);
  }

  function parseImportedJson(jsonText) {
    var parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || !parsed.materials) {
      throw new Error('올바른 단가 설정 JSON 파일이 아닙니다.');
    }
    return normalizeSettings(parsed);
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    createDefaultSettings: createDefaultSettings,
    normalizeSettings: normalizeSettings,
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    resetSettings: resetSettings,
    getEffectiveUnitPrice: getEffectiveUnitPrice,
    exportSettingsJson: exportSettingsJson,
    parseImportedJson: parseImportedJson
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.STSStorage = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
