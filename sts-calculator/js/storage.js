(function (global) {
  'use strict';

  var STORAGE_KEY = 'sts_calculator_settings_v1';
  var MATERIAL_KEYS = ['SUS304', 'SUS201', 'STL'];
  var SURFACE_KEYS = ['2B', 'HL', 'PL'];
  var SURFACE_ITEMS = ['round_pipe', 'square_pipe'];

  function emptyMaterialPriceMap() {
    return { SUS304: null, SUS201: null, STL: null };
  }

  function createDefaultSettings() {
    return {
      version: 3,
      updatedAt: null,
      materials: {
        SUS304: { basePrice: 5500, density: 7.93 },
        SUS201: { basePrice: 3800, density: 7.80 },
        STL: { basePrice: 2000, density: 7.85 }
      },
      itemPrices: {
        plate: emptyMaterialPriceMap(),
        round_pipe: emptyMaterialPriceMap(),
        square_pipe: emptyMaterialPriceMap(),
        round: emptyMaterialPriceMap(),
        angle: emptyMaterialPriceMap(),
        flat: emptyMaterialPriceMap(),
        square: emptyMaterialPriceMap(),
        steel_pipe: emptyMaterialPriceMap()
      },
      surfacePrices: {
        round_pipe: {
          '2B': emptyMaterialPriceMap(),
          HL: emptyMaterialPriceMap(),
          PL: emptyMaterialPriceMap()
        },
        square_pipe: {
          '2B': emptyMaterialPriceMap(),
          HL: emptyMaterialPriceMap(),
          PL: emptyMaterialPriceMap()
        }
      },
      cuttingRules: {
        plate: { baseFee: 2000, thresholdMm: 10, perMmFee: 300 },
        round_pipe: { baseFee: 1500, thresholdMm: 30, perMmFee: 100 },
        square_pipe: { baseFee: 1500, thresholdMm: 30, perMmFee: 100 },
        round: { baseFee: 1000, thresholdMm: 20, perMmFee: 150 },
        angle: { baseFee: 1500, thresholdMm: 30, perMmFee: 100 },
        flat: { baseFee: 1000, thresholdMm: 10, perMmFee: 150 },
        square: { baseFee: 1200, thresholdMm: 20, perMmFee: 150 },
        steel_pipe: { baseFee: 1500, thresholdMm: 30, perMmFee: 100 }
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
      if (!srcItem && itemKey === 'round_pipe' && raw.itemPrices && raw.itemPrices.pipe) {
        srcItem = raw.itemPrices.pipe;
      }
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

    SURFACE_ITEMS.forEach(function (itemKey) {
      var srcSurfItem = raw.surfacePrices && raw.surfacePrices[itemKey];
      if (srcSurfItem && typeof srcSurfItem === 'object') {
        SURFACE_KEYS.forEach(function (surf) {
          var srcSurf = srcSurfItem[surf];
          if (srcSurf && typeof srcSurf === 'object') {
            MATERIAL_KEYS.forEach(function (mat) {
              next.surfacePrices[itemKey][surf][mat] = sanitizeNullablePrice(srcSurf[mat]);
            });
          }
        });
      }
    });

    Object.keys(defaults.cuttingRules).forEach(function (itemKey) {
      var srcRule = raw.cuttingRules && raw.cuttingRules[itemKey];
      if (!srcRule && itemKey === 'round_pipe' && raw.cuttingRules && raw.cuttingRules.pipe) {
        srcRule = raw.cuttingRules.pipe;
      }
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
   * 단가 적용 우선순위: 품목+표면 단가 -> 품목 단가 -> 재질 기본단가
   */
  function getEffectiveUnitPrice(settings, itemType, material, surface) {
    if (
      surface &&
      settings.surfacePrices &&
      settings.surfacePrices[itemType] &&
      settings.surfacePrices[itemType][surface]
    ) {
      var surfVal = settings.surfacePrices[itemType][surface][material];
      if (surfVal !== null && surfVal !== undefined) {
        return { price: surfVal, source: 'surface' };
      }
    }

    var itemEntry = settings.itemPrices && settings.itemPrices[itemType];
    if (itemEntry && itemEntry[material] !== null && itemEntry[material] !== undefined) {
      return { price: itemEntry[material], source: 'item' };
    }

    var matEntry = settings.materials && settings.materials[material];
    return {
      price: matEntry ? matEntry.basePrice : 0,
      source: 'material'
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
