(function () {
  'use strict';

  var Calc = window.STSCalc;
  var Storage = window.STSStorage;

  var state = {
    activeTab: 'calculator',
    material: 'STS304',
    itemType: 'plate',
    dims: {},
    quantity: 1,
    unitPriceOverride: null,
    includeCutting: false,
    includeVat: false,
    settings: Storage.loadSettings()
  };

  var els = {};

  function cacheElements() {
    els.navButtons = document.querySelectorAll('.nav-btn');
    els.tabPanels = document.querySelectorAll('.tab-panel');

    els.materialButtons = document.querySelectorAll('#material-group .seg-btn');
    els.itemButtons = document.querySelectorAll('#item-group .item-btn');
    els.formulaHint = document.getElementById('formula-hint');
    els.dimInputs = document.getElementById('dim-inputs');
    els.inputQty = document.getElementById('input-qty');
    els.inputUnitPrice = document.getElementById('input-unit-price');
    els.btnResetPrice = document.getElementById('btn-reset-price');
    els.unitPriceNote = document.getElementById('unit-price-note');
    els.inputCutting = document.getElementById('input-cutting');
    els.cuttingRuleNote = document.getElementById('cutting-rule-note');
    els.btnResetCalc = document.getElementById('btn-reset-calc');

    els.outUnitWeight = document.getElementById('out-unit-weight');
    els.outTotalWeight = document.getElementById('out-total-weight');
    els.outMaterialCost = document.getElementById('out-material-cost');
    els.outCuttingCost = document.getElementById('out-cutting-cost');
    els.outSubtotal = document.getElementById('out-subtotal');
    els.inputVat = document.getElementById('input-vat');
    els.vatDetails = document.getElementById('vat-details');
    els.outVatAmount = document.getElementById('out-vat-amount');
    els.outGrandTotal = document.getElementById('out-grand-total');

    els.settingsUpdatedAt = document.getElementById('settings-updated-at');
    els.settingsForm = document.getElementById('settings-form');
    els.setBase304 = document.getElementById('set-base-304');
    els.setDensity304 = document.getElementById('set-density-304');
    els.setBase303 = document.getElementById('set-base-303');
    els.setDensity303 = document.getElementById('set-density-303');
    els.itemPriceTbody = document.getElementById('item-price-tbody');
    els.cuttingTableTbody = document.getElementById('cutting-table-tbody');
    els.btnResetDefaults = document.getElementById('btn-reset-defaults');
    els.saveStatus = document.getElementById('save-status');
    els.btnExportJson = document.getElementById('btn-export-json');
    els.inputImportJson = document.getElementById('input-import-json');
  }

  function formatNumber(num, decimals) {
    return Number(num || 0).toLocaleString('ko-KR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function formatWon(amount) {
    return Math.round(amount || 0).toLocaleString('ko-KR') + '원';
  }

  function formatDateTime(isoString) {
    if (!isoString) {
      return '기본값 사용 중 (저장 이력 없음)';
    }
    var date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return '-';
    }
    var y = date.getFullYear();
    var m = String(date.getMonth() + 1).padStart(2, '0');
    var d = String(date.getDate()).padStart(2, '0');
    var hh = String(date.getHours()).padStart(2, '0');
    var mm = String(date.getMinutes()).padStart(2, '0');
    return y + '-' + m + '-' + d + ' ' + hh + ':' + mm;
  }

  function switchTab(tabId) {
    state.activeTab = tabId;
    els.navButtons.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.tab === tabId);
    });
    els.tabPanels.forEach(function (panel) {
      var active = panel.id === 'tab-' + tabId;
      panel.classList.toggle('is-active', active);
      panel.hidden = !active;
    });
  }

  function renderDimensionInputs() {
    var itemDef = Calc.ITEMS[state.itemType];
    els.formulaHint.textContent = itemDef.formulaText;
    els.dimInputs.innerHTML = '';

    itemDef.fields.forEach(function (field) {
      var wrap = document.createElement('div');
      wrap.className = 'dim-field';

      var label = document.createElement('label');
      label.className = 'sub-label';
      label.setAttribute('for', 'dim-' + field.key);
      label.textContent = field.label;

      var input = document.createElement('input');
      input.type = 'number';
      input.id = 'dim-' + field.key;
      input.className = 'text-input';
      input.min = '0';
      input.step = 'any';
      input.inputMode = 'decimal';
      input.placeholder = field.placeholder;
      input.value = state.dims[field.key] !== undefined ? state.dims[field.key] : '';
      input.dataset.dimKey = field.key;

      input.addEventListener('input', function (e) {
        state.dims[field.key] = e.target.value;
        updateCalculation();
      });

      wrap.appendChild(label);
      wrap.appendChild(input);
      els.dimInputs.appendChild(wrap);
    });
  }

  function syncUnitPriceInput() {
    var resolved = Storage.getEffectiveUnitPrice(
      state.settings,
      state.itemType,
      state.material
    );
    var isOverridden = state.unitPriceOverride !== null;
    var activePrice = isOverridden ? state.unitPriceOverride : resolved.price;

    els.inputUnitPrice.value = activePrice;
    els.btnResetPrice.hidden = !isOverridden;

    if (isOverridden) {
      els.unitPriceNote.textContent = '임시 수정됨 (기본: ' + formatWon(resolved.price) + '/kg)';
    } else if (resolved.isItemOverride) {
      els.unitPriceNote.textContent = '품목별 지정 단가 적용';
    } else {
      els.unitPriceNote.textContent = state.material + ' 기본 단가 적용';
    }
  }

  function syncCuttingRuleNote() {
    var itemDef = Calc.ITEMS[state.itemType];
    var rule = state.settings.cuttingRules[state.itemType];
    if (!rule) {
      els.cuttingRuleNote.textContent = '';
      return;
    }
    els.cuttingRuleNote.textContent =
      itemDef.repDimLabel +
      ' ' +
      rule.thresholdMm +
      'mm까지 ' +
      formatWon(rule.baseFee) +
      ' (초과 mm당 +' +
      formatWon(rule.perMmFee) +
      ')';
  }

  function updateCalculation() {
    var resolved = Storage.getEffectiveUnitPrice(
      state.settings,
      state.itemType,
      state.material
    );
    var unitPrice =
      state.unitPriceOverride !== null ? state.unitPriceOverride : resolved.price;
    var density = state.settings.materials[state.material].density;
    var cuttingRule = state.settings.cuttingRules[state.itemType];

    var result = Calc.calculateAll({
      itemType: state.itemType,
      dims: state.dims,
      density: density,
      quantity: state.quantity,
      unitPrice: unitPrice,
      includeCutting: state.includeCutting,
      cuttingRule: cuttingRule,
      includeVat: state.includeVat
    });

    els.outUnitWeight.textContent = formatNumber(result.unitWeightKg, 3) + ' kg';
    els.outTotalWeight.textContent = formatNumber(result.totalWeightKg, 3) + ' kg';
    els.outMaterialCost.textContent = formatWon(result.materialCost);
    els.outCuttingCost.textContent = formatWon(result.cuttingCost);
    els.outSubtotal.textContent = formatWon(result.subtotal);

    els.vatDetails.hidden = !state.includeVat;
    if (state.includeVat) {
      els.outVatAmount.textContent = formatWon(result.vatAmount);
      els.outGrandTotal.textContent = formatWon(result.grandTotal);
    }
  }

  function renderSettingsForm() {
    var s = state.settings;
    els.settingsUpdatedAt.textContent = formatDateTime(s.updatedAt);

    els.setBase304.value = s.materials.STS304.basePrice;
    els.setDensity304.value = s.materials.STS304.density;
    els.setBase303.value = s.materials.STS303.basePrice;
    els.setDensity303.value = s.materials.STS303.density;

    els.itemPriceTbody.innerHTML = '';
    Calc.ITEM_ORDER.forEach(function (itemKey) {
      var itemDef = Calc.ITEMS[itemKey];
      var prices = s.itemPrices[itemKey] || {};
      var tr = document.createElement('tr');

      tr.innerHTML =
        '<td>' + itemDef.label + '</td>' +
        '<td><input type="number" class="text-input" data-item-price="' + itemKey + '" data-mat="STS304" min="0" step="10" inputmode="numeric" placeholder="기본단가" value="' + (prices.STS304 !== null && prices.STS304 !== undefined ? prices.STS304 : '') + '" /></td>' +
        '<td><input type="number" class="text-input" data-item-price="' + itemKey + '" data-mat="STS303" min="0" step="10" inputmode="numeric" placeholder="기본단가" value="' + (prices.STS303 !== null && prices.STS303 !== undefined ? prices.STS303 : '') + '" /></td>';

      els.itemPriceTbody.appendChild(tr);
    });

    els.cuttingTableTbody.innerHTML = '';
    Calc.ITEM_ORDER.forEach(function (itemKey) {
      var itemDef = Calc.ITEMS[itemKey];
      var rule = s.cuttingRules[itemKey];
      var tr = document.createElement('tr');

      tr.innerHTML =
        '<td>' + itemDef.label + ' <span class="muted">(' + itemDef.repDimLabel + ')</span></td>' +
        '<td><input type="number" class="text-input" data-cut-item="' + itemKey + '" data-cut-field="baseFee" min="0" step="100" inputmode="numeric" value="' + rule.baseFee + '" /></td>' +
        '<td><input type="number" class="text-input" data-cut-item="' + itemKey + '" data-cut-field="thresholdMm" min="0" step="1" inputmode="decimal" value="' + rule.thresholdMm + '" /></td>' +
        '<td><input type="number" class="text-input" data-cut-item="' + itemKey + '" data-cut-field="perMmFee" min="0" step="10" inputmode="numeric" value="' + rule.perMmFee + '" /></td>';

      els.cuttingTableTbody.appendChild(tr);
    });
  }

  function showSaveStatus(message, isError) {
    els.saveStatus.textContent = message;
    els.saveStatus.classList.toggle('is-error', Boolean(isError));
    clearTimeout(showSaveStatus._timer);
    showSaveStatus._timer = setTimeout(function () {
      els.saveStatus.textContent = '';
      els.saveStatus.classList.remove('is-error');
    }, 3000);
  }

  function handleSettingsSubmit(e) {
    e.preventDefault();

    var next = Storage.createDefaultSettings();
    next.materials.STS304.basePrice = Number(els.setBase304.value);
    next.materials.STS304.density = Number(els.setDensity304.value);
    next.materials.STS303.basePrice = Number(els.setBase303.value);
    next.materials.STS303.density = Number(els.setDensity303.value);

    els.itemPriceTbody.querySelectorAll('input[data-item-price]').forEach(function (input) {
      var itemKey = input.dataset.itemPrice;
      var mat = input.dataset.mat;
      var val = input.value.trim();
      next.itemPrices[itemKey][mat] = val === '' ? null : Number(val);
    });

    els.cuttingTableTbody.querySelectorAll('input[data-cut-item]').forEach(function (input) {
      var itemKey = input.dataset.cutItem;
      var field = input.dataset.cutField;
      next.cuttingRules[itemKey][field] = Number(input.value);
    });

    state.settings = Storage.saveSettings(next);
    renderSettingsForm();
    syncUnitPriceInput();
    syncCuttingRuleNote();
    updateCalculation();
    showSaveStatus('설정이 저장되었습니다.');
  }

  function handleExportJson() {
    var jsonText = Storage.exportSettingsJson(state.settings);
    var blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var now = new Date();
    var stamp =
      now.getFullYear() +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0');

    var a = document.createElement('a');
    a.href = url;
    a.download = 'sts-price-settings-' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handleImportJson(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) {
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var imported = Storage.parseImportedJson(String(reader.result || ''));
        state.settings = Storage.saveSettings(imported);
        state.unitPriceOverride = null;
        renderSettingsForm();
        syncUnitPriceInput();
        syncCuttingRuleNote();
        updateCalculation();
        showSaveStatus('JSON 단가 데이터를 가져와 저장했습니다.');
      } catch (err) {
        showSaveStatus(err.message || 'JSON 파일을 읽을 수 없습니다.', true);
      } finally {
        els.inputImportJson.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function bindEvents() {
    els.navButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(btn.dataset.tab);
      });
    });

    els.materialButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.material = btn.dataset.material;
        state.unitPriceOverride = null;
        els.materialButtons.forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        syncUnitPriceInput();
        updateCalculation();
      });
    });

    els.itemButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.itemType = btn.dataset.item;
        state.unitPriceOverride = null;
        els.itemButtons.forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        renderDimensionInputs();
        syncUnitPriceInput();
        syncCuttingRuleNote();
        updateCalculation();
      });
    });

    els.inputQty.addEventListener('input', function (e) {
      var val = parseInt(e.target.value, 10);
      state.quantity = Number.isFinite(val) && val > 0 ? val : 1;
      updateCalculation();
    });

    els.inputUnitPrice.addEventListener('input', function (e) {
      var val = e.target.value.trim();
      state.unitPriceOverride = val === '' ? 0 : Math.max(0, Number(val) || 0);
      syncUnitPriceInput();
      updateCalculation();
    });

    els.btnResetPrice.addEventListener('click', function () {
      state.unitPriceOverride = null;
      syncUnitPriceInput();
      updateCalculation();
    });

    els.inputCutting.addEventListener('change', function (e) {
      state.includeCutting = e.target.checked;
      updateCalculation();
    });

    els.inputVat.addEventListener('change', function (e) {
      state.includeVat = e.target.checked;
      updateCalculation();
    });

    els.btnResetCalc.addEventListener('click', function () {
      state.dims = {};
      state.quantity = 1;
      state.unitPriceOverride = null;
      state.includeCutting = false;
      els.inputQty.value = '1';
      els.inputCutting.checked = false;
      renderDimensionInputs();
      syncUnitPriceInput();
      updateCalculation();
    });

    els.settingsForm.addEventListener('submit', handleSettingsSubmit);

    els.btnResetDefaults.addEventListener('click', function () {
      if (!window.confirm('모든 단가, 비중, 절단가공비 설정을 초기값으로 되돌리시겠습니까?')) {
        return;
      }
      state.settings = Storage.resetSettings();
      state.unitPriceOverride = null;
      renderSettingsForm();
      syncUnitPriceInput();
      syncCuttingRuleNote();
      updateCalculation();
      showSaveStatus('초기값으로 복원되었습니다.');
    });

    els.btnExportJson.addEventListener('click', handleExportJson);
    els.inputImportJson.addEventListener('change', handleImportJson);
  }

  function init() {
    cacheElements();
    bindEvents();
    renderDimensionInputs();
    syncUnitPriceInput();
    syncCuttingRuleNote();
    updateCalculation();
    renderSettingsForm();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
