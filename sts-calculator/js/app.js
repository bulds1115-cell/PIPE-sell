(function () {
  'use strict';

  var Calc = window.STSCalc;
  var Storage = window.STSStorage;

  var initialSettings = Storage.loadSettings();

  var state = {
    activeTab: 'calculator',
    material: 'SUS304',
    itemType: 'plate',
    surface: '2B',
    dims: {},
    quantity: 1,
    unitPriceOverride: null,
    includeCutting: false,
    includeVat: false,
    settings: initialSettings,
    settingsMaterial: 'SUS304',
    settingsDraft: Storage.normalizeSettings(initialSettings)
  };

  var els = {};

  function cacheElements() {
    els.navButtons = document.querySelectorAll('.nav-btn');
    els.tabPanels = document.querySelectorAll('.tab-panel');

    els.btnItemToggle = document.getElementById('btn-item-toggle');
    els.selectedItemLabel = document.getElementById('selected-item-label');
    els.itemGroup = document.getElementById('item-group');

    els.btnMaterialToggle = document.getElementById('btn-material-toggle');
    els.selectedMaterialLabel = document.getElementById('selected-material-label');
    els.materialGroup = document.getElementById('material-group');
    els.materialButtons = document.querySelectorAll('#material-group .seg-btn');

    els.surfaceSection = document.getElementById('surface-section');
    els.surfaceButtons = document.querySelectorAll('#surface-group .seg-btn');

    els.formulaHint = document.getElementById('formula-hint');
    els.platePresetArea = document.getElementById('plate-preset-area');
    els.btnPlatePresetToggle = document.getElementById('btn-plate-preset-toggle');
    els.platePresetGrid = document.getElementById('plate-preset-grid');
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
    els.settingsMatButtons = document.querySelectorAll('#settings-material-group .seg-btn');
    els.settingsMatTitle = document.getElementById('settings-mat-title');
    els.setMatBasePrice = document.getElementById('set-mat-base-price');
    els.setMatDensity = document.getElementById('set-mat-density');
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

  function setItemDropdownOpen(isOpen) {
    els.itemGroup.hidden = !isOpen;
    els.btnItemToggle.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) {
      setMaterialDropdownOpen(false);
    }
  }

  function setMaterialDropdownOpen(isOpen) {
    els.materialGroup.hidden = !isOpen;
    els.btnMaterialToggle.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) {
      setItemDropdownOpen(false);
    }
  }

  function setPlatePresetOpen(isOpen) {
    els.platePresetGrid.hidden = !isOpen;
    els.btnPlatePresetToggle.setAttribute('aria-expanded', String(isOpen));
  }

  function syncMaterialUI() {
    els.selectedMaterialLabel.textContent = state.material;
    els.materialButtons.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.material === state.material);
    });
  }

  function syncSurfaceUI() {
    var itemDef = Calc.ITEMS[state.itemType];
    els.surfaceSection.hidden = !itemDef.hasSurface;
    els.surfaceButtons.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.surface === state.surface);
    });
  }

  function renderItemButtons() {
    els.itemGroup.innerHTML = '';
    Calc.ITEM_ORDER.forEach(function (itemKey) {
      var itemDef = Calc.ITEMS[itemKey];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'item-btn' + (state.itemType === itemKey ? ' is-active' : '');
      btn.dataset.item = itemKey;
      btn.textContent = itemDef.label;

      btn.addEventListener('click', function () {
        selectItem(itemKey);
      });

      els.itemGroup.appendChild(btn);
    });
  }

  function selectItem(itemKey) {
    var itemDef = Calc.ITEMS[itemKey];
    state.itemType = itemKey;
    state.unitPriceOverride = null;
    state.dims = {};
    if (itemDef.defaultLength) {
      state.dims.length = String(itemDef.defaultLength);
    }
    if (itemDef.defaultMaterial) {
      state.material = itemDef.defaultMaterial;
      syncMaterialUI();
    }

    els.selectedItemLabel.textContent = itemDef.label;
    els.itemGroup.querySelectorAll('.item-btn').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.item === itemKey);
    });

    setItemDropdownOpen(false);
    syncSurfaceUI();
    renderDimensionInputs();
    syncUnitPriceInput();
    syncCuttingRuleNote();
    updateCalculation();
  }

  function renderPlatePresets() {
    var isPlate = state.itemType === 'plate';
    els.platePresetArea.hidden = !isPlate;
    if (!isPlate) {
      setPlatePresetOpen(false);
      return;
    }

    els.platePresetGrid.innerHTML = '';
    Calc.PLATE_SIZE_PRESETS.forEach(function (preset) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-btn';
      btn.dataset.presetId = preset.id;
      btn.innerHTML =
        '<span class="preset-name">' + preset.label + '</span>' +
        '<span class="preset-size">' + preset.width + ' × ' + preset.length + '</span>';

      btn.addEventListener('click', function () {
        state.dims.width = String(preset.width);
        state.dims.length = String(preset.length);
        var widthInput = document.getElementById('dim-width');
        var lengthInput = document.getElementById('dim-length');
        if (widthInput) {
          widthInput.value = state.dims.width;
        }
        if (lengthInput) {
          lengthInput.value = state.dims.length;
        }
        setPlatePresetOpen(false);
        syncPlateQuickHighlights();
        updateCalculation();
      });

      els.platePresetGrid.appendChild(btn);
    });

    syncPlateQuickHighlights();
  }

  function syncPlateQuickHighlights() {
    if (state.itemType !== 'plate') {
      return;
    }
    var curW = Number(state.dims.width);
    var curL = Number(state.dims.length);
    var curT = Number(state.dims.thickness);

    els.platePresetGrid.querySelectorAll('.preset-btn').forEach(function (btn) {
      var preset = Calc.PLATE_SIZE_PRESETS.find(function (p) {
        return p.id === btn.dataset.presetId;
      });
      var matched = Boolean(preset && curW === preset.width && curL === preset.length);
      btn.classList.toggle('is-active', matched);
    });

    els.dimInputs.querySelectorAll('.chip-btn').forEach(function (btn) {
      var val = Number(btn.dataset.thickness);
      btn.classList.toggle('is-active', curT > 0 && curT === val);
    });
  }

  function renderDimensionInputs() {
    var itemDef = Calc.ITEMS[state.itemType];
    els.formulaHint.textContent = itemDef.formulaText;
    els.dimInputs.innerHTML = '';

    itemDef.fields.forEach(function (field) {
      var wrap = document.createElement('div');
      wrap.className = 'dim-field';
      if (state.itemType === 'plate' && field.key === 'thickness') {
        wrap.classList.add('dim-field-full');
      }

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
        syncPlateQuickHighlights();
        updateCalculation();
      });

      wrap.appendChild(label);
      wrap.appendChild(input);

      if (state.itemType === 'plate' && field.key === 'thickness') {
        var chipRow = document.createElement('div');
        chipRow.className = 'chip-row';
        chipRow.setAttribute('aria-label', '두께 빠른 선택');

        Calc.PLATE_THICKNESS_PRESETS.forEach(function (thk) {
          var chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'chip-btn';
          chip.dataset.thickness = String(thk);
          chip.textContent = thk.toFixed(1);
          chip.addEventListener('click', function () {
            state.dims.thickness = String(thk);
            input.value = state.dims.thickness;
            syncPlateQuickHighlights();
            updateCalculation();
          });
          chipRow.appendChild(chip);
        });

        wrap.appendChild(chipRow);
      }

      els.dimInputs.appendChild(wrap);
    });

    renderPlatePresets();
  }

  function getActiveSurface() {
    return Calc.ITEMS[state.itemType].hasSurface ? state.surface : null;
  }

  function syncUnitPriceInput() {
    var activeSurface = getActiveSurface();
    var resolved = Storage.getEffectiveUnitPrice(
      state.settings,
      state.itemType,
      state.material,
      activeSurface
    );
    var isOverridden = state.unitPriceOverride !== null;
    var activePrice = isOverridden ? state.unitPriceOverride : resolved.price;

    els.inputUnitPrice.value = activePrice;
    els.btnResetPrice.hidden = !isOverridden;

    if (isOverridden) {
      els.unitPriceNote.textContent = '임시 수정됨 (기본: ' + formatWon(resolved.price) + '/kg)';
    } else if (resolved.source === 'surface') {
      els.unitPriceNote.textContent =
        Calc.ITEMS[state.itemType].label + ' ' + activeSurface + ' 단가 적용';
    } else if (resolved.source === 'item') {
      els.unitPriceNote.textContent = Calc.ITEMS[state.itemType].label + ' 품목 단가 적용';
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
      state.material,
      getActiveSurface()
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

  function renderSettingsMaterialFields() {
    var matKey = state.settingsMaterial;
    var draft = state.settingsDraft;
    var mat = draft.materials[matKey];

    els.settingsMatTitle.textContent = matKey;
    els.settingsMatButtons.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.settingsMat === matKey);
    });

    els.setMatBasePrice.value = mat.basePrice;
    els.setMatDensity.value = mat.density;

    els.itemPriceTbody.innerHTML = '';
    Calc.ITEM_ORDER.forEach(function (itemKey) {
      var itemDef = Calc.ITEMS[itemKey];
      var itemVal = draft.itemPrices[itemKey] && draft.itemPrices[itemKey][matKey];

      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + itemDef.label + (itemDef.hasSurface ? ' <span class="muted">(공통)</span>' : '') + '</td>' +
        '<td><input type="number" class="text-input" data-item-price="' + itemKey + '" min="0" step="10" inputmode="numeric" placeholder="재질 기본단가" value="' +
        (itemVal !== null && itemVal !== undefined ? itemVal : '') +
        '" /></td>';
      var itemInput = tr.querySelector('input');
      itemInput.addEventListener('input', function (e) {
        var val = e.target.value.trim();
        draft.itemPrices[itemKey][matKey] = val === '' ? null : Number(val);
      });
      els.itemPriceTbody.appendChild(tr);

      if (itemDef.hasSurface) {
        Calc.SURFACES.forEach(function (surf) {
          var surfVal =
            draft.surfacePrices[itemKey] &&
            draft.surfacePrices[itemKey][surf] &&
            draft.surfacePrices[itemKey][surf][matKey];
          var surfTr = document.createElement('tr');
          surfTr.className = 'surface-subrow';
          surfTr.innerHTML =
            '<td><span class="subrow-indent">└ ' + itemDef.label + ' (' + surf + ')</span></td>' +
            '<td><input type="number" class="text-input" data-surface-price="' + itemKey + '" data-surface="' + surf + '" min="0" step="10" inputmode="numeric" placeholder="품목/기본단가" value="' +
            (surfVal !== null && surfVal !== undefined ? surfVal : '') +
            '" /></td>';
          var surfInput = surfTr.querySelector('input');
          surfInput.addEventListener('input', function (e) {
            var val = e.target.value.trim();
            draft.surfacePrices[itemKey][surf][matKey] = val === '' ? null : Number(val);
          });
          els.itemPriceTbody.appendChild(surfTr);
        });
      }
    });
  }

  function renderSettingsForm() {
    var s = state.settings;
    state.settingsDraft = Storage.normalizeSettings(s);
    els.settingsUpdatedAt.textContent = formatDateTime(s.updatedAt);

    renderSettingsMaterialFields();

    els.cuttingTableTbody.innerHTML = '';
    Calc.ITEM_ORDER.forEach(function (itemKey) {
      var itemDef = Calc.ITEMS[itemKey];
      var rule = state.settingsDraft.cuttingRules[itemKey];
      var tr = document.createElement('tr');

      tr.innerHTML =
        '<td>' + itemDef.label + ' <span class="muted">(' + itemDef.repDimLabel + ')</span></td>' +
        '<td><input type="number" class="text-input" data-cut-item="' + itemKey + '" data-cut-field="baseFee" min="0" step="100" inputmode="numeric" value="' + rule.baseFee + '" /></td>' +
        '<td><input type="number" class="text-input" data-cut-item="' + itemKey + '" data-cut-field="thresholdMm" min="0" step="1" inputmode="decimal" value="' + rule.thresholdMm + '" /></td>' +
        '<td><input type="number" class="text-input" data-cut-item="' + itemKey + '" data-cut-field="perMmFee" min="0" step="10" inputmode="numeric" value="' + rule.perMmFee + '" /></td>';

      tr.querySelectorAll('input').forEach(function (input) {
        input.addEventListener('input', function (e) {
          state.settingsDraft.cuttingRules[itemKey][e.target.dataset.cutField] = Number(e.target.value);
        });
      });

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
    state.settings = Storage.saveSettings(state.settingsDraft);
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

    els.btnItemToggle.addEventListener('click', function () {
      setItemDropdownOpen(els.itemGroup.hidden);
    });

    els.btnMaterialToggle.addEventListener('click', function () {
      setMaterialDropdownOpen(els.materialGroup.hidden);
    });

    els.materialButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.material = btn.dataset.material;
        state.unitPriceOverride = null;
        syncMaterialUI();
        setMaterialDropdownOpen(false);
        syncUnitPriceInput();
        updateCalculation();
      });
    });

    els.surfaceButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.surface = btn.dataset.surface;
        state.unitPriceOverride = null;
        syncSurfaceUI();
        syncUnitPriceInput();
        updateCalculation();
      });
    });

    els.btnPlatePresetToggle.addEventListener('click', function () {
      setPlatePresetOpen(els.platePresetGrid.hidden);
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
      var itemDef = Calc.ITEMS[state.itemType];
      state.dims = {};
      if (itemDef.defaultLength) {
        state.dims.length = String(itemDef.defaultLength);
      }
      state.quantity = 1;
      state.unitPriceOverride = null;
      state.includeCutting = false;
      els.inputQty.value = '1';
      els.inputCutting.checked = false;
      setPlatePresetOpen(false);
      renderDimensionInputs();
      syncUnitPriceInput();
      updateCalculation();
    });

    els.settingsMatButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.settingsMaterial = btn.dataset.settingsMat;
        renderSettingsMaterialFields();
      });
    });

    els.setMatBasePrice.addEventListener('input', function (e) {
      state.settingsDraft.materials[state.settingsMaterial].basePrice = Number(e.target.value);
    });

    els.setMatDensity.addEventListener('input', function (e) {
      state.settingsDraft.materials[state.settingsMaterial].density = Number(e.target.value);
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
    renderItemButtons();
    bindEvents();
    syncMaterialUI();
    syncSurfaceUI();
    renderDimensionInputs();
    syncUnitPriceInput();
    syncCuttingRuleNote();
    updateCalculation();
    renderSettingsForm();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
