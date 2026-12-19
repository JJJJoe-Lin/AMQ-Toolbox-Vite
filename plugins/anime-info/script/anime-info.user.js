// ==UserScript==
// @name         AMQ Anime Info
// @namespace    https://github.com/JJJJoe-Lin
// @version      0.1.0
// @author       JJJJoe
// @description  Display alternative anime titles (JP/TW) and cover art from Anime News Network
// @downloadURL  https://raw.githubusercontent.com/JJJJoe-Lin/AMQ-Toolbox-Vite/develop/plugins/anime-info/script/anime-info.user.js
// @updateURL    https://raw.githubusercontent.com/JJJJoe-Lin/AMQ-Toolbox-Vite/develop/plugins/anime-info/script/anime-info.user.js
// @include      /^https:\/\/animemusicquiz\.com\/(\?.*|#.*)?$/
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// ==/UserScript==

(function() {
	// \0./main-CqnLrI7c.js
	var Container = class {
		self;
		name;
		container;
		constructor(opt) {
			const id = opt.id === void 0 ? "" : opt.id;
			const cls = opt.class === void 0 ? "" : opt.class;
			this.name = opt.name;
			this.self = $(`<div></div>`).attr("id", id).addClass(cls);
			this.container = [];
		}
		push(...components) {
			this.splice(this.length, 0, ...components);
		}
		pop() {
			const ret = this.splice(-1, 1);
			return ret.length === 0 ? void 0 : ret[0];
		}
		at(idx) {
			return this.container.at(idx);
		}
		find(callbackFn) {
			return this.container.find(callbackFn);
		}
		get(name) {
			return this.find((elem) => elem.name === name);
		}
		splice(start, deleteCount, ...components) {
			for (let component of this.container) this.detachComponent(component);
			let deleted;
			if (deleteCount === void 0) deleted = this.container.splice(start);
			else deleted = this.container.splice(start, deleteCount, ...components);
			for (let component of this.container) this.appendComponent(component);
			return deleted;
		}
		clear() {
			return this.splice(0);
		}
		get length() {
			return this.container.length;
		}
		[Symbol.iterator]() {
			return this.container.values();
		}
		show() {
			this.self.show();
		}
		hide() {
			this.self.hide();
		}
		isVisible() {
			return this.self.is(":visible");
		}
		appendComponent(component) {
			this.self.append(component.self);
		}
		detachComponent(component) {
			component.self.detach();
		}
	};
	var Buttons = class extends Container {
		constructor(opt) {
			super(opt);
			this.self.addClass("amqtbButtonContainer");
		}
	};
	var SIZE_MAP$2 = {
		"large": "btn-lg",
		"normal": "",
		"small": "btn-sm"
	};
	var Modal = class extends Container {
		contentBlock;
		components = this.container;
		constructor(opt) {
			super(opt);
			const dialog = $(`<div class="modal-dialog" role="document"></div>`).addClass(SIZE_MAP$2[opt.size]);
			const content = $(`<div class="modal-content"></div>`);
			const header = $(`<div class="modal-header"></div>`);
			const title = $(`<h2 class="modal-title">${opt.title}</h2>`);
			const closeIcon = $(`<button type="button" class="close" data-dismiss="modal" aria-label="Close"></button>`).append($(`<span aria-hidden="true">×</span>`));
			this.contentBlock = $(`<div class="modal-body"></div>`);
			this.self.addClass("modal fade").attr("tabindex", "-1").attr("role", "dialog").append(dialog.append(content.append(header.append(closeIcon, title)).append(this.contentBlock)));
			$("#gameContainer").append(this.self);
		}
		appendComponent(component) {
			this.contentBlock.append(component.self);
		}
		show() {
			this.self.modal("show");
		}
		hide() {
			this.self.modal("hide");
		}
	};
	var _GM_addStyle = /* @__PURE__ */ (() => typeof GM_addStyle != "undefined" ? GM_addStyle : void 0)();
	var _GM_getValue = /* @__PURE__ */ (() => typeof GM_getValue != "undefined" ? GM_getValue : void 0)();
	var _GM_setValue = /* @__PURE__ */ (() => typeof GM_setValue != "undefined" ? GM_setValue : void 0)();
	var _unsafeWindow = /* @__PURE__ */ (() => typeof unsafeWindow != "undefined" ? unsafeWindow : void 0)();
	var attr = {
		expires: 365,
		Domain: "animemusicquiz.com",
		secure: true
	};
	function saveToCookie(key, entry) {
		Cookies.set(key, JSON.stringify(entry), attr);
	}
	function loadFromCookie(key, defaultVal) {
		let val = Cookies.get(key);
		if (val === void 0) return defaultVal;
		else return JSON.parse(val);
	}
	function saveToLocalStorage(key, entry) {
		localStorage.setItem(key, JSON.stringify(entry));
	}
	function loadFromLocalStorage(key, defaultVal) {
		const val = localStorage.getItem(key);
		if (val === null) return defaultVal;
		else return JSON.parse(val);
	}
	function saveStorable(comp, type) {
		switch (type) {
			case "Script":
				_GM_setValue(comp.name, comp.getValue());
				break;
			case "LocalStorage":
				saveToLocalStorage(comp.name, comp.getValue());
				break;
			case "Cookie": saveToCookie(comp.name, comp.getValue());
		}
	}
	function loadStorable(comp, type) {
		let val;
		switch (type) {
			case "Script":
				val = _GM_getValue(comp.name);
				break;
			case "LocalStorage":
				val = loadFromLocalStorage(comp.name);
				break;
			case "Cookie": val = loadFromCookie(comp.name);
		}
		if (val !== void 0) comp.setValue(val);
	}
	var RadioOption = class {
		name;
		self;
		input;
		enables;
		saveIn;
		choices;
		constructor(opt) {
			const id = opt.id === void 0 ? "" : opt.id;
			const cls = opt.class === void 0 ? "" : opt.class;
			this.saveIn = opt.saveIn;
			this.enables = opt.enables;
			this.name = opt.name;
			if (opt.choices.length > 10) this.choices = opt.choices.slice(0, 10);
			else this.choices = opt.choices;
			this.self = $(`<div class='amqtbRadio'></div>`).attr("id", id).addClass(cls).addClass(opt.offset !== 0 ? `offset${opt.offset}` : "");
			if (opt.label) {
				const label = $(`<label></label>`).text(opt.label).css("width", "100%");
				if (opt.description) label.popover({
					content: opt.description,
					trigger: "hover",
					placement: "top"
				});
				this.self.append(label);
			}
			this.input = $(`<input class='sliderInput' type='text'>`);
			this.self.append(this.input);
			this.input.bootstrapSlider({
				id: opt.inputId,
				ticks: this.choices.map((_, idx) => idx),
				ticks_labels: this.choices.map((ch) => ch.label),
				value: 0,
				formatter: (idx) => this.choices[idx].label,
				selection: "none"
			});
			this.input.on("change", () => {
				this.save();
				this.input.trigger("amqtoolbox.option.enables", this.getValue());
			});
			const val = opt.defaultValue === void 0 ? this.choices[0].value : opt.defaultValue;
			this.setValue(val);
			this.load();
			this.input.trigger("amqtoolbox.option.enables", this.getValue());
		}
		getValue() {
			const idx = this.input.bootstrapSlider("getValue");
			return this.choices[idx].value;
		}
		setValue(val) {
			const idx = this.choices.findIndex((c) => c.value === val);
			if (idx !== -1) this.input.bootstrapSlider("setValue", idx);
		}
		enabled() {
			return this.input.bootstrapSlider("isEnabled");
		}
		enable() {
			this.self.show();
			this.relayout();
		}
		disable() {
			this.self.hide();
		}
		save() {
			saveStorable(this, this.saveIn);
		}
		load() {
			loadStorable(this, this.saveIn);
		}
		relayout() {
			this.input.bootstrapSlider("relayout");
		}
	};
	var Options = class extends Container {
		options = this.container;
		constructor(opt) {
			super(opt);
			this.self.addClass("col-xs-6");
			this.self.append($(`<h4>${opt.title}</h4>`).css("text-align", "center"));
		}
		refresh() {
			for (let option of this.options) option.input.trigger("amqtoolbox.option.enables", String(option.getValue()));
		}
		splice(start, deleteCount, ...opts) {
			let ret;
			if (deleteCount === void 0) ret = super.splice(start);
			else ret = super.splice(start, deleteCount, ...opts);
			if (!checkEnables(this.options)) throw new Error("Duplicated optionName in enables with other options");
			return ret;
		}
		appendComponent(opt) {
			this.self.append(opt.self);
			opt.input.on("amqtoolbox.option.enables", (_, optEnableKey) => {
				this.updateEnabled(opt, optEnableKey);
			});
		}
		detachComponent(opt) {
			opt.self.detach();
			opt.input.off("amqtoolbox.option.enables");
		}
		updateEnabled(opt, optEnableKey) {
			if (opt.enables) {
				const { enabledOptNames: enables, disabledOptNames: disables } = getEnables(opt, optEnableKey);
				for (let option of this.options) if (enables.includes(option.name)) option.enable();
				else if (disables.includes(option.name)) option.disable();
			}
			if (opt instanceof RadioOption) opt.relayout();
		}
	};
	function getEnables(opt, optEnableKey) {
		const enabledOptNames = /* @__PURE__ */ new Set();
		const disabledOptNames = /* @__PURE__ */ new Set();
		if (opt.enables !== void 0) for (let [key, optNames] of Object.entries(opt.enables)) for (let optName of optNames) if (optEnableKey === void 0 || optEnableKey === key) enabledOptNames.add(optName);
		else disabledOptNames.add(optName);
		if (optEnableKey === void 0) return [...enabledOptNames];
		else return {
			enabledOptNames: [...enabledOptNames],
			disabledOptNames: [...disabledOptNames]
		};
	}
	function checkEnables(options) {
		const optNames = /* @__PURE__ */ new Set();
		for (let option of options) {
			const enables = getEnables(option);
			for (let enable of enables) {
				if (optNames.has(enable)) return false;
				optNames.add(enable);
			}
		}
		return true;
	}
	var Tab = class extends Container {
		content;
		components = this.container;
		constructor(opt) {
			super(opt);
			const contentId = opt.contentId === void 0 ? "" : opt.contentId;
			const contentClass = opt.contentClass === void 0 ? "" : opt.contentClass;
			this.self.addClass("tab clickAble").append($(`<h5></h5>`).text(opt.tabName));
			this.content = $(`<div></div>`).attr("id", contentId).addClass(contentClass);
			this.content.hide();
		}
		appendComponent(component) {
			this.content.append(component.self);
		}
		hide() {
			super.hide();
			this.content.hide();
		}
	};
	var SIZE_MAP$1 = {
		"large": "btn-lg",
		"normal": "",
		"small": "btn-sm"
	};
	var TabModal = class extends Container {
		contentBlock;
		tabBlock;
		tabs = this.container;
		curTab;
		constructor(opt) {
			super(opt);
			const dialog = $(`<div class="modal-dialog" role="document"></div>`).addClass(SIZE_MAP$1[opt.size]);
			const content = $(`<div class="modal-content"></div>`);
			const header = $(`<div class="modal-header"></div>`);
			const title = $(`<h4 class="modal-title">${opt.title}</h4>`);
			const closeIcon = $(`<button type="button" class="close" data-dismiss="modal" aria-label="Close"></button>`).append($(`<span aria-hidden="true">×</span>`));
			this.tabBlock = $(`<div class="tabContainer"></div>`);
			this.contentBlock = $(`<div class="modal-body"></div>`);
			this.self.addClass("modal fade tab-modal").attr("tabindex", "-1").attr("role", "dialog").append(dialog.append(content.append(header.append(closeIcon, title)).append(this.tabBlock).append(this.contentBlock)));
			this.curTab = null;
			$("#gameContainer").append(this.self);
		}
		push(...tabs) {
			super.push(...tabs);
			if (this.curTab === null && this.tabs.length > 0) this.select(this.tabs[0]);
		}
		pop() {
			const tab = super.pop();
			if (this.curTab === tab && this.tabs.length > 0) this.select(this.tabs[0]);
			return tab;
		}
		clear() {
			if (this.curTab) {
				this.curTab.self.removeClass("selected");
				this.curTab.content.hide();
			}
			this.curTab = null;
			return super.clear();
		}
		show() {
			this.self.modal("show");
		}
		hide() {
			this.self.modal("hide");
		}
		select(tab) {
			if (this.curTab) {
				this.curTab.self.removeClass("selected");
				this.curTab.content.hide();
			}
			tab.self.addClass("selected");
			tab.content.show();
			this.curTab = tab;
		}
		appendComponent(tab) {
			tab.self.on("click", () => {
				this.select(tab);
			});
			this.tabBlock.append(tab.self);
			this.contentBlock.append(tab.content);
		}
		detachComponent(tab) {
			tab.self.off("click");
			tab.self.detach();
			tab.content.detach();
		}
	};
	var CheckboxOption = class {
		name;
		self;
		input;
		enables;
		saveIn;
		constructor(opt) {
			const id = opt.id === void 0 ? "" : opt.id;
			const cls = opt.class === void 0 ? "" : opt.class;
			this.saveIn = opt.saveIn;
			this.name = opt.name;
			this.enables = opt.enables;
			this.input = $(`<input id="${opt.inputId}" type="checkbox">`);
			this.input.on("click", () => {
				this.save();
				this.input.trigger("amqtoolbox.option.enables", this.getValue() ? "true" : "false");
			});
			const checkLabel = $(`<label for="${opt.inputId}"></label>`).append($(`<i class='fa fa-check' aria-hidden='true'></i>`));
			const textLabel = $(`<label for="${opt.inputId}"></label>`).addClass("customCheckboxContainerLabel").text(opt.label);
			if (opt.description) textLabel.popover({
				content: opt.description,
				trigger: "hover",
				placement: "top"
			});
			this.self = $(`<div class='customCheckboxContainer'></div>`).attr("id", id).addClass(cls).addClass(opt.offset !== 0 ? `offset${opt.offset}` : "").append($(`<div class='customCheckbox'></div>`).append(this.input).append(checkLabel)).append(textLabel);
			const checked = opt.defaultValue ? true : false;
			this.setValue(checked);
			this.load();
			this.input.trigger("amqtoolbox.option.enables", this.getValue());
		}
		getValue() {
			return this.input.prop("checked");
		}
		setValue(val) {
			this.input.prop("checked", val);
		}
		enabled() {
			return !this.self.hasClass("disabled");
		}
		enable() {
			this.self.removeClass("disabled");
		}
		disable() {
			this.self.addClass("disabled");
		}
		save() {
			saveStorable(this, this.saveIn);
		}
		load() {
			loadStorable(this, this.saveIn);
		}
	};
	function toTitle(str) {
		let ret = str.replace(/[_].?/g, (letter) => letter.slice(1).toUpperCase());
		ret = ret.replace(/[A-Z]/g, (letter) => ` ${letter}`);
		ret = ret.charAt(0).toUpperCase() + ret.slice(1);
		return ret;
	}
	var SIZE_MAP = {
		"large": "btn-lg",
		"default": "",
		"normal": "btn",
		"small": "btn-sm",
		"extra-small": "btn-xs"
	};
	var STYLE_MAP = {
		"default": "btn-default",
		"primary": "btn-primary",
		"success": "btn-success",
		"info": "btn-info",
		"warning": "btn-warning",
		"danger": "btn-danger",
		"link": "btn-link"
	};
	var Button = class {
		self;
		name;
		_size;
		_style;
		constructor(opt) {
			const id = opt.id === void 0 ? "" : opt.id;
			const cls = opt.class === void 0 ? "" : opt.class;
			this.self = $(`<button></button>`).attr("id", id).attr("type", "button").addClass(cls).addClass(SIZE_MAP[opt.size]).addClass(STYLE_MAP[opt.style]).text(opt.label);
			this.name = opt.name;
			this._size = SIZE_MAP[opt.size];
			this._style = STYLE_MAP[opt.style];
		}
		set size(size) {
			this.self.removeClass(this._size);
			this._size = SIZE_MAP[size];
			this.self.addClass(this._size);
		}
		set style(style) {
			this.self.removeClass(this._style);
			this._style = STYLE_MAP[style];
			this.self.addClass(this._style);
		}
		set label(text) {
			this.self.text(text);
		}
	};
	var Table = class {
		self;
		table;
		name;
		buttonBlock;
		saveIn;
		body;
		newRow;
		addOrDeletable;
		movable;
		savable;
		rows;
		constructor(opt) {
			const id = opt.id === void 0 ? "" : opt.id;
			const cls = opt.class === void 0 ? "" : opt.class;
			this.name = opt.name;
			this.saveIn = opt.saveIn;
			this.newRow = opt.newRow;
			this.addOrDeletable = opt.addOrDeletable;
			this.movable = opt.movable;
			this.savable = opt.saveIn === void 0 ? false : true;
			this.rows = [];
			this.self = $(`<div class="row"></div>`).attr("id", id).addClass(cls);
			if (opt.title) this.self.append($(`<h4 style="text-align: center;"><b>${opt.title}</b></h4>`));
			const header = $(`<thead></thead>`);
			const headerRow = $(`<tr></tr>`);
			for (let fieldName of Object.keys(this.newRow())) headerRow.append(`<th>${toTitle(fieldName)}</th>`);
			if (opt.addOrDeletable || opt.movable) headerRow.append(`<th></th>`);
			header.append(headerRow);
			this.body = $(`<tbody></tbody>`);
			this.table = $(`<table class="table amqtbTable"></table>`).append(header).append(this.body);
			this.self.append($(`<div></div>`).append(this.table));
			const btns = [];
			if (this.addOrDeletable) {
				const btn = new Button({
					name: "add",
					label: "Add New",
					size: "small",
					style: "success"
				});
				btn.self.on("click", () => {
					this.append(this.createRow());
				});
				btns.push(btn);
			}
			if (this.savable) {
				const saveBtn = new Button({
					name: "save",
					label: "Save",
					size: "small",
					style: "success"
				});
				saveBtn.self.on("click", () => {
					this.save();
				});
				const resetBtn = new Button({
					name: "reset",
					label: "Reset",
					size: "small",
					style: "danger"
				});
				resetBtn.self.on("click", () => {
					this.load();
				});
				btns.push(saveBtn, resetBtn);
			}
			if (btns.length > 0) {
				this.buttonBlock = new Buttons({ name: "tableButtons" });
				this.buttonBlock.push(...btns);
				this.self.append(this.buttonBlock.self);
			} else this.buttonBlock = null;
			if (opt.defaultValue !== void 0) this.setValue(opt.defaultValue);
			this.load();
		}
		createRow(data) {
			const newFields = this.newRow();
			const rowElem = $(`<tr></tr>`);
			for (let field of Object.keys(newFields)) {
				if (data) newFields[field].setValue(data[field]);
				rowElem.append($(`<td></td>`).append(newFields[field].self));
			}
			const row = {
				elem: rowElem,
				fields: newFields
			};
			const buttons = [];
			if (this.addOrDeletable) {
				const delBtn = new Button({
					label: "",
					name: "delBtn",
					size: "small",
					style: "danger"
				});
				delBtn.self.append($(`<i class="fa fa-trash" style="font-size: 15px;"></i>`)).on("click", () => {
					const idx = this.rows.findIndex((r) => r === row);
					if (idx !== -1) this.splice(idx, 1);
				});
				buttons.push(delBtn);
			}
			if (this.movable) {
				const upBtn = new Button({
					label: "",
					name: "upBtn",
					size: "small",
					style: "primary"
				});
				upBtn.self.append($(`<i class="fa fa-arrow-up" style="font-size: 15px;"></i>`)).on("click", () => {
					this.moveUp(row);
				});
				const downBtn = new Button({
					label: "",
					name: "downBtn",
					size: "small",
					style: "primary"
				});
				downBtn.self.append($(`<i class="fa fa-arrow-down" style="font-size: 15px;"></i>`)).on("click", () => {
					this.moveDown(row);
				});
				buttons.push(upBtn, downBtn);
			}
			if (buttons.length > 0) {
				const td = $(`<td></td>`).append(buttons.map((btn) => btn.self));
				rowElem.append(td);
			}
			return row;
		}
		append(row) {
			this.body.append(row.elem);
			this.rows.push(row);
		}
		splice(start, deleteCount, ...rows) {
			for (let row of this.rows) row.elem.detach();
			let deleted;
			if (deleteCount === void 0) deleted = this.rows.splice(start);
			else deleted = this.rows.splice(start, deleteCount, ...rows);
			for (let row of this.rows) this.body.append(row.elem);
			return deleted;
		}
		getButton(name) {
			if (this.buttonBlock) return this.buttonBlock.find((btn) => btn.name === name);
			else return;
		}
		getValue() {
			let datas = [];
			for (let row of this.rows) {
				const data = Object.fromEntries(Object.entries(row.fields).map(([field, cp]) => {
					return [field, cp.getValue()];
				}));
				datas.push(data);
			}
			return datas;
		}
		setValue(datas) {
			this.splice(0);
			for (let data of datas) this.splice(this.rows.length, 0, this.createRow(data));
		}
		save() {
			switch (this.saveIn) {
				case "Script":
					_GM_setValue(this.name, this.getValue());
					break;
				case "LocalStorage":
					saveToLocalStorage(this.name, this.getValue());
					break;
				case "Cookie": saveToCookie(this.name, this.getValue());
			}
		}
		load() {
			let val;
			switch (this.saveIn) {
				case "Script":
					val = _GM_getValue(this.name);
					break;
				case "LocalStorage":
					val = loadFromLocalStorage(this.name);
					break;
				case "Cookie": val = loadFromCookie(this.name);
			}
			if (val !== void 0) this.setValue(val);
		}
		moveUp(row) {
			const idx = this.rows.findIndex((r) => r === row);
			if (idx > 0) {
				row.elem.detach();
				row.elem.insertBefore(this.rows[idx - 1].elem);
				[this.rows[idx], this.rows[idx - 1]] = [this.rows[idx - 1], this.rows[idx]];
			}
		}
		moveDown(row) {
			const idx = this.rows.findIndex((r) => r === row);
			if (idx > -1 && idx < this.rows.length - 1) {
				row.elem.detach();
				row.elem.insertAfter(this.rows[idx + 1].elem);
				[this.rows[idx], this.rows[idx + 1]] = [this.rows[idx + 1], this.rows[idx]];
			}
		}
	};
	var style_default = ".amqtbButtonContainer {\n    display: flex;\n    flex-flow: row wrap;\n    justify-content: space-around;\n    align-content: space-around;\n    margin: 5px 0;\n}\n.amqtbButtonContainer button {\n    margin: 5px 0;\n}\n.amqtbWindow {\n    overflow-y: hidden;\n    top: 0px;\n    left: 0px;\n    margin: 0px;\n    background-color: #424242;\n    border: 1px solid rgba(27, 27, 27, 0.2);\n    box-shadow: 0 5px 15px rgba(0, 0, 0, 0.5);\n    user-select: text;\n    display: none;\n}\n\n.draggableWindow {\n    cursor: move;\n}\n\n.amqtbWindowBody {\n    width: 100%;\n    overflow-y: auto;\n}\n\n.amqtbWindowContent {\n    width: 100%;\n    position: absolute;\n    top: 0px;\n}\n\n.amqtbWindow .close {\n    font-size: 32px;\n}\n\n.windowResizers {\n    width: 100%;\n    height: 100%;\n}\n\n.windowResizer {\n    width: 10px;\n    height: 10px;\n    position: absolute;\n    z-index: 100;\n}\n\n.windowResizer.top-left {\n    top: 0px;\n    left: 0px;\n    cursor: nwse-resize;\n}\n\n.windowResizer.top-right {\n    top: 0px;\n    right: 0px;\n    cursor: nesw-resize;\n}\n\n.windowResizer.bottom-left {\n    bottom: 0px;\n    left: 0px;\n    cursor: nesw-resize;\n}\n\n.windowResizer.bottom-right {\n    bottom: 0px;\n    right: 0px;\n    cursor: nwse-resize;\n}\n\n.customCheckboxContainer {\n    display: flex;\n}\n.customCheckboxContainer>div {\n    display: inline-block;\n    margin: 5px 0px;\n}\n.customCheckboxContainer>.customCheckboxContainerLabel {\n    margin-left: 5px;\n    margin-top: 5px;\n    font-weight: normal;\n}\n.amqtbRadio {\n    text-align: center;\n}\n.offset1 {\n    margin-left: 20px;\n}\n.offset2 {\n    margin-left: 40px;\n}\n.amqtbMultiSelect a.selected {\n    background-color: #4497ea;\n    color: #fff;\n}\n.amqtbTable {\n    border-collapse: separate;\n    padding: 0 15px;\n}\n.amqtbTable th, .amqtbTable td {\n    text-align: center;\n    vertical-align: middle !important;\n}\n.amqtbTable thead {\n    background-color: #000;\n}\n.amqtbTable tbody tr {\n    background-color: #424242 !important;\n}\n#qpToolboxContainer {\n  /* box size */\n  max-width: 215px;\n  min-width: 208px;\n  width: calc(100% + 30px);\n  border-radius: 5px;\n  padding-top: 5px;\n  padding-bottom: 5px;\n  /* position */\n  margin-top: 10px;\n  position: absolute;\n  left: 0px;\n  right: 0px;\n}\n#gameChatPage.nexusView #qpToolboxContainer {\n  position: relative; /* overwrite */\n  float: right;\n  pointer-events: initial;\n  clear: both;\n}\n#qpToolboxContainer h5 {\n  margin-top: 5px;\n  margin-bottom: 5px;\n}\n#amqtbSettingButton {\n  width: 30px;\n  height: 100%;\n}\n#qpAvatarRow {\n  width: 80%;\n}\n#gameChatPage.nexusView #qpAvatarRow {\n  width: 70%;  /* overwrite */\n  margin-left: 25%;\n  margin-right: 5%;\n}\n.collapsible:hover {\n  background-color: #555;\n}\n.amqtbPluginManageTableEnabledCell {\n  position: relative;\n  top: -10px;\n  left: -25px;\n  display: inline-block;\n}";
	var View = class {
		self;
		constructor(opt) {
			this.self = $(`<div class="row"></div>`);
			const header = $(`<h5 class="collapsible"></h5>`).text(opt.title);
			header.on("click", function() {
				this.classList.toggle("active");
				const content = this.nextElementSibling;
				if (content.style.display === "") content.style.display = "none";
				else content.style.display = "";
			});
			this.self.append(header, opt.content);
		}
	};
	var ViewBlock = class extends Container {
		constructor(opt) {
			super(opt);
			this.self.attr("id", "qpToolboxContainer").addClass("container floatingContainer");
		}
	};
	var Text = class {
		self;
		constructor() {
			this.self = $(`<p></p>`);
		}
		setValue(val) {
			this.self.text(val);
		}
		getValue() {
			return this.self.text();
		}
	};
	var Switch = class {
		self;
		switch;
		switchOn;
		switchOff;
		constructor() {
			this.switchOff = $(`<div class="switchOff slider-tick round"></div>`);
			this.switchOn = $(`<div class="switchOn slider-tick round"></div>`);
			this.switch = $(`<div class="switchContainer slider-track"></div>`).append($(`<div class="slider-tick-container"></div>`).append(this.switchOff).append(this.switchOn));
			this.self = $(`<div></div>`).addClass(`amqtbPluginManageTableEnabledCell`).append(this.switch);
			this.switch.on("click", () => {
				this.setValue(!this.getValue());
			});
		}
		setValue(val) {
			if (val) {
				this.switchOn.show();
				this.switchOff.hide();
				this.switch.addClass("active");
			} else {
				this.switchOn.hide();
				this.switchOff.show();
				this.switch.removeClass("active");
			}
		}
		getValue() {
			return this.switch.hasClass("active");
		}
	};
	var Toolbox = class {
		viewBlock;
		settingModal;
		optionTab;
		manageModal;
		pluginTable;
		prevPluginsInfo;
		plugins;
		constructor() {
			this.plugins = /* @__PURE__ */ new Map();
			this.viewBlock = new ViewBlock({});
			this.viewBlock.self.insertBefore(`#qpCheatTestCommands`);
			this.optionTab = new Tab({
				tabName: "Option",
				contentClass: "row"
			});
			this.settingModal = new TabModal({
				title: "Toolbox Setting",
				id: "amqtbSettingModal",
				size: "normal"
			});
			this.settingModal.self.on("shown.bs.modal", () => {
				for (let plugin of this.plugins.values()) if (plugin.enabled() && plugin.options) plugin.options.refresh();
			});
			$("#gameContainer").append(this.settingModal.self);
			this.settingModal.push(this.optionTab);
			const settingBtn = { self: $(`<div></div>`).attr("id", "amqtbSettingButton").addClass("clickAble qpOption").append($(`<i></i>`).addClass("fa fa-wrench").addClass("qpMenuItem").attr("aria-hidden", "true")).on("click", () => {
				this.settingModal.self.modal("show");
			}).popover({
				placement: "bottom",
				content: "Toolbox Setting",
				trigger: "hover"
			}) };
			$("#qpOptionContainer > div").append(settingBtn.self);
			this.manageModal = new Modal({
				title: "Toolbox Management",
				id: "amqtbManageModal",
				size: "normal"
			});
			this.pluginTable = new Table({
				name: "amqtbPluginManageTable",
				addOrDeletable: false,
				movable: true,
				saveIn: "LocalStorage",
				newRow: () => ({
					pluginName: new Text(),
					enabled: new Switch()
				})
			});
			this.manageModal.push(this.pluginTable);
			this.pluginTable.getButton("save").self.on("click", () => {
				console.log("[Toolbox] Reload plugins");
				this.reload();
				this.manageModal.hide();
			});
			this.prevPluginsInfo = this.pluginTable.getValue();
			this.pluginTable.splice(0);
			this.pluginTable.save();
			$("#optionsContainer > ul").prepend($(`<li class="clickAble" data-toggle="modal" data-target="#amqtbManageModal"></li>`).text("Plugins"));
			$("#optionsContainer > ul").prepend($(`<li class="clickAble" data-toggle="modal" data-target="#amqtbSettingModal"></li>`).text("Toolbox Setting"));
			_GM_addStyle(style_default);
			console.log("New AMQ Toolbox created");
		}
		addPlugin(plugin) {
			if (plugin.dependencies && !this.checkDependency(plugin.dependencies)) throw new Error("Dependencies has not loaded");
			this.plugins.set(plugin.name, plugin);
			const prevOrder = this.prevPluginsInfo.findIndex((info) => info.pluginName === plugin.name);
			if (prevOrder !== -1) {
				if (this.prevPluginsInfo[prevOrder].enabled) {
					if (!plugin.enabled()) plugin.enable();
				} else if (plugin.enabled()) plugin.disable();
			} else if (!plugin.enabled()) plugin.enable();
			const pluginInfos = this.pluginTable.getValue();
			const newRow = this.pluginTable.createRow({
				pluginName: plugin.name,
				enabled: plugin.enabled()
			});
			let insertIdx = pluginInfos.length;
			if (prevOrder !== -1) for (let [idx, pluginInfo] of pluginInfos.entries()) {
				const order = this.prevPluginsInfo.findIndex((info) => info.pluginName === pluginInfo.pluginName);
				if (order === -1 || prevOrder < order) {
					insertIdx = idx;
					break;
				}
			}
			if (insertIdx === pluginInfos.length) this.pluginTable.append(newRow);
			else this.pluginTable.splice(insertIdx, 0, newRow);
			this.pluginTable.save();
			this.reload();
			console.log(`[Toolbox] Register plugin: ${plugin.name}`);
		}
		reload() {
			this.viewBlock.clear();
			this.optionTab.clear();
			this.settingModal.clear();
			this.settingModal.push(this.optionTab);
			const pluginInfos = this.pluginTable.getValue();
			for (let pluginInfo of pluginInfos) {
				const plugin = this.plugins.get(pluginInfo.pluginName);
				if (plugin === void 0) {
					console.error(`plugins:`, this.plugins, `table:`, pluginInfos);
					throw new Error(`Reload Error`);
				}
				if (pluginInfo.enabled) {
					if (!plugin.enabled()) plugin.enable();
					if (plugin.view) this.viewBlock.push(new View({
						title: plugin.name,
						content: plugin.view.self
					}));
					if (plugin.options) this.optionTab.push(plugin.options);
					if (plugin.settingTab) this.settingModal.push(plugin.settingTab);
				} else if (plugin.enabled()) plugin.disable();
			}
		}
		checkDependency(dps) {
			let pluginNames = [...this.plugins.keys()];
			dps.forEach((dp) => {
				if (!pluginNames.includes(dp)) return false;
			});
			return true;
		}
	};
	function onStartPageLoaded(callback) {
		if (document.getElementById("startPage")) return;
		const loadInterval = setInterval(() => {
			if ($("#loadingScreen").hasClass("hidden")) {
				clearInterval(loadInterval);
				callback();
			}
		}, 500);
	}
	function registerPlugin(plugin) {
		try {
			onStartPageLoaded(() => {
				if (_unsafeWindow.amqToolbox === void 0) _unsafeWindow.amqToolbox = new Toolbox();
				_unsafeWindow.amqToolbox.addPlugin(plugin);
			});
		} catch (err) {
			console.error(`[registerPlugin] Failed to register ${plugin.name}`, err);
		}
	}
	function isValidAnnAnimeInfo(value) {
		if (!value || typeof value !== "object") return false;
		const obj = value;
		return typeof obj.jpTitle === "string" && typeof obj.twTitle === "string" && typeof obj.imageUrl === "string";
	}
	var ANN_API_PREFIX = "https://cdn.animenewsnetwork.com/encyclopedia/api.xml?anime=";
	var ANN_IMAGE_PREFIX = "https://cdn.animenewsnetwork.com/images/encyc/";
	var FETCH_TIMEOUT_MS = 5e3;
	var JAPANESE_SCRIPT_REGEX = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF65-\uFF9F]/;
	var CJK_REGEX = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
	function parseAnnDocument(doc) {
		let jpTitle = "";
		let twTitle = "";
		let imageUrl = "";
		const infoElements = doc.getElementsByTagName("info");
		for (let i = 0; i < infoElements.length; ++i) {
			const info = infoElements[i];
			const type = info.getAttribute("type");
			if (type === "Picture" && !imageUrl) {
				const src = info.getAttribute("src");
				if (src) {
					const filename = src.split("/").pop();
					if (filename) imageUrl = ANN_IMAGE_PREFIX + filename;
				} else {
					const imgs = info.getElementsByTagName("img");
					if (imgs.length > 0) {
						const lastSrc = imgs[imgs.length - 1].getAttribute("src");
						if (lastSrc) imageUrl = lastSrc;
					}
				}
			} else if (type === "Alternative title") {
				const lang = info.getAttribute("lang");
				const text = info.textContent?.trim() ?? "";
				if (!text) continue;
				if (lang === "JA" && !jpTitle && JAPANESE_SCRIPT_REGEX.test(text)) jpTitle = text;
				else if (lang === "ZH-TW" && !twTitle && CJK_REGEX.test(text)) twTitle = text;
			}
		}
		return {
			jpTitle,
			twTitle,
			imageUrl
		};
	}
	function parseAnnXml(xmlText) {
		return parseAnnDocument(new DOMParser().parseFromString(xmlText, "text/xml"));
	}
	var AnnClient = class {
		storage;
		constructor(storage = /* @__PURE__ */ new Map()) {
			this.storage = storage;
		}
		async getAnimeInfo(annId, signal) {
			const cached = this.storage.get(annId);
			if (isValidAnnAnimeInfo(cached)) return cached;
			const controller = new AbortController();
			const onExternalAbort = () => controller.abort();
			if (signal) {
				if (signal.aborted) return null;
				signal.addEventListener("abort", onExternalAbort, { once: true });
			}
			const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
			try {
				const res = await fetch(ANN_API_PREFIX + annId, { signal: controller.signal });
				if (!res.ok) {
					console.warn(`[Anime Info] ANN API returned ${res.status} for annId=${annId}`);
					return null;
				}
				const info = parseAnnXml(await res.text());
				this.storage.set(annId, info);
				return info;
			} catch (err) {
				if (err?.name !== "AbortError") console.warn(`[Anime Info] Failed to fetch ANN data for annId=${annId}`, err);
				return null;
			} finally {
				clearTimeout(timeoutId);
				signal?.removeEventListener("abort", onExternalAbort);
			}
		}
	};
	var COVER_IMAGE_ID = "annImage";
	var COVER_BLUR_IMAGE_ID = "annBlurImage";
	var EXTRA_TITLE_CLASS = "amqtb-ann-title";
	var ANN_CACHE_KEY_PREFIX = "annCache:";
	var gmAnnCache = {
		get: (annId) => _GM_getValue(ANN_CACHE_KEY_PREFIX + annId, void 0),
		set: (annId, info) => _GM_setValue(ANN_CACHE_KEY_PREFIX + annId, info)
	};
	var AnimeInfo = class {
		name = "Anime Info";
		options;
		_enabled = false;
		annClient = new AnnClient(gmAnnCache);
		pendingController = null;
		answerResultListener;
		playNextSongListener;
		quizOverListener;
		constructor() {
			this.options = new Options({ title: this.name });
			this.options.push(new CheckboxOption({
				name: "showJpTitle",
				inputId: "amqtbAnimeInfoShowJpTitle",
				label: "Show Japanese title (JP)",
				offset: 0,
				saveIn: "Script",
				defaultValue: true
			}));
			this.options.push(new CheckboxOption({
				name: "showTwTitle",
				inputId: "amqtbAnimeInfoShowTwTitle",
				label: "Show Traditional Chinese title (TW)",
				offset: 0,
				saveIn: "Script",
				defaultValue: false
			}));
			this.options.push(new CheckboxOption({
				name: "showCover",
				inputId: "amqtbAnimeInfoShowCover",
				label: "Show anime cover in sound-only mode",
				offset: 0,
				saveIn: "Script",
				defaultValue: true
			}));
			this.answerResultListener = new Listener("answer results", (result) => {
				this.onAnswerResults(result);
			});
			this.playNextSongListener = new Listener("play next song", () => {
				this.resetRound();
			});
			this.quizOverListener = new Listener("quiz over", () => {
				this.resetRound();
			});
		}
		enable() {
			if (this._enabled) return;
			this._enabled = true;
			this.answerResultListener.bindListener();
			this.playNextSongListener.bindListener();
			this.quizOverListener.bindListener();
		}
		disable() {
			if (!this._enabled) return;
			this._enabled = false;
			this.answerResultListener.unbindListener();
			this.playNextSongListener.unbindListener();
			this.quizOverListener.unbindListener();
			this.resetRound();
		}
		enabled() {
			return this._enabled;
		}
		getOptionValue(name) {
			return this.options.get(name).getValue();
		}
		resetRound() {
			this.pendingController?.abort();
			this.pendingController = null;
			cleanupCoverImages();
			cleanupExtraTitles();
		}
		async onAnswerResults(result) {
			this.resetRound();
			const showJp = this.getOptionValue("showJpTitle");
			const showTw = this.getOptionValue("showTwTitle");
			const showCover = this.getOptionValue("showCover");
			if (!showJp && !showTw && !showCover) return;
			const annId = Number(result?.songInfo?.annId);
			if (!Number.isFinite(annId) || annId <= 0) return;
			const controller = new AbortController();
			this.pendingController = controller;
			const info = await this.annClient.getAnimeInfo(annId, controller.signal);
			if (!info || controller.signal.aborted || !this._enabled) return;
			renderTitles(info, showJp, showTw);
			if (showCover && info.imageUrl) renderCoverImages(info.imageUrl);
		}
	};
	function cleanupExtraTitles() {
		document.querySelectorAll(`.${EXTRA_TITLE_CLASS}`).forEach((el) => el.remove());
	}
	function renderTitles(info, showJp, showTw) {
		const titleNode = document.getElementById("qpAnimeName");
		if (!titleNode) return;
		cleanupExtraTitles();
		const extraTitles = [];
		if (showJp && info.jpTitle) extraTitles.push(info.jpTitle);
		if (showTw && info.twTitle) extraTitles.push(info.twTitle);
		if (extraTitles.length === 0) return;
		for (const title of extraTitles) {
			const span = document.createElement("span");
			span.className = EXTRA_TITLE_CLASS;
			span.appendChild(document.createElement("br"));
			span.appendChild(document.createTextNode(title));
			titleNode.appendChild(span);
		}
		quiz.infoContainer.fitTextToContainer();
	}
	function cleanupCoverImages() {
		document.getElementById(COVER_IMAGE_ID)?.remove();
		document.getElementById(COVER_BLUR_IMAGE_ID)?.remove();
	}
	function renderCoverImages(imageUrl) {
		const soundOnlyNode = document.getElementById("qpVideoSoundOnly");
		if (!soundOnlyNode?.parentNode) return;
		cleanupCoverImages();
		const imageNode = document.createElement("img");
		imageNode.id = COVER_IMAGE_ID;
		imageNode.src = imageUrl;
		imageNode.setAttribute("height", "100%");
		imageNode.setAttribute("style", "z-index: -1; position: relative;");
		const blurImageNode = document.createElement("img");
		blurImageNode.id = COVER_BLUR_IMAGE_ID;
		blurImageNode.src = imageUrl;
		blurImageNode.setAttribute("width", "120%");
		blurImageNode.setAttribute("style", "z-index: -1; position: absolute; left: -10%; top: -30%; -webkit-filter: blur(4px); filter: blur(4px);");
		soundOnlyNode.parentNode.insertBefore(blurImageNode, soundOnlyNode);
		soundOnlyNode.parentNode.insertBefore(imageNode, soundOnlyNode);
	}
	function main() {
		onStartPageLoaded(() => {
			registerPlugin(new AnimeInfo());
		});
	}
	$(main);
})();
