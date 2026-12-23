// ==UserScript==
// @name         AMQ Custom Autocomplete
// @namespace    https://github.com/JJJJoe-Lin
// @version      0.6.0
// @author       JJJJoe
// @description  AMQ Custom Autocomplete
// @downloadURL  https://raw.githubusercontent.com/JJJJoe-Lin/AMQ-Toolbox-Vite/develop/plugins/custom-autocomplete/script/custom-autocomplete.user.js
// @updateURL    https://raw.githubusercontent.com/JJJJoe-Lin/AMQ-Toolbox-Vite/develop/plugins/custom-autocomplete/script/custom-autocomplete.user.js
// @include      /^https:\/\/animemusicquiz\.com\/(\?.*|#.*)?$/
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// ==/UserScript==

(function() {
	// \0./main-D6wEzNZt.js
	/*!
	* Third-Party Licenses
	*
	* 1. junegunn/fzf (https://github.com/junegunn/fzf) - MIT License
	* Copyright (c) 2013-2026 Junegunn Choi
	* Permission is hereby granted, free of charge, to any person obtaining a copy
	* of this software and associated documentation files (the "Software"), to deal
	* in the Software without restriction, including without limitation the rights
	* to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
	* copies of the Software, and to permit persons to whom the Software is
	* furnished to do so, subject to the following conditions:
	* The above copyright notice and this permission notice shall be included in
	* all copies or substantial portions of the Software.
	* THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
	* IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
	* FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
	* AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
	* LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
	* OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
	* THE SOFTWARE.
	*
	* 2. fzf (https://github.com/ajitid/fzf-for-js) - BSD 3-Clause License
	* Copyright (c) 2021, Ajit
	* All rights reserved.
	* Redistribution and use in source and binary forms, with or without
	* modification, are permitted provided that the following conditions are met:
	* 1. Redistributions of source code must retain the above copyright notice, this
	*    list of conditions and the following disclaimer.
	* 2. Redistributions in binary form must reproduce the above copyright notice,
	*    this list of conditions and the following disclaimer in the documentation
	*    and/or other materials provided with the distribution.
	* 3. Neither the name of the copyright holder nor the names of its
	*    contributors may be used to endorse or promote products derived from
	*    this software without specific prior written permission.
	* THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
	* AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
	* IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
	* DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
	* FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
	* DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
	* SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
	* CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
	* OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
	* OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
	*/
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
	/** @license
	* fzf v0.5.2
	* Copyright (c) 2021 Ajit
	* Licensed under BSD 3-Clause
	*/
	var normalized = {
		216: "O",
		223: "s",
		248: "o",
		273: "d",
		295: "h",
		305: "i",
		320: "l",
		322: "l",
		359: "t",
		383: "s",
		384: "b",
		385: "B",
		387: "b",
		390: "O",
		392: "c",
		393: "D",
		394: "D",
		396: "d",
		398: "E",
		400: "E",
		402: "f",
		403: "G",
		407: "I",
		409: "k",
		410: "l",
		412: "M",
		413: "N",
		414: "n",
		415: "O",
		421: "p",
		427: "t",
		429: "t",
		430: "T",
		434: "V",
		436: "y",
		438: "z",
		477: "e",
		485: "g",
		544: "N",
		545: "d",
		549: "z",
		564: "l",
		565: "n",
		566: "t",
		567: "j",
		570: "A",
		571: "C",
		572: "c",
		573: "L",
		574: "T",
		575: "s",
		576: "z",
		579: "B",
		580: "U",
		581: "V",
		582: "E",
		583: "e",
		584: "J",
		585: "j",
		586: "Q",
		587: "q",
		588: "R",
		589: "r",
		590: "Y",
		591: "y",
		592: "a",
		593: "a",
		595: "b",
		596: "o",
		597: "c",
		598: "d",
		599: "d",
		600: "e",
		603: "e",
		604: "e",
		605: "e",
		606: "e",
		607: "j",
		608: "g",
		609: "g",
		610: "G",
		613: "h",
		614: "h",
		616: "i",
		618: "I",
		619: "l",
		620: "l",
		621: "l",
		623: "m",
		624: "m",
		625: "m",
		626: "n",
		627: "n",
		628: "N",
		629: "o",
		633: "r",
		634: "r",
		635: "r",
		636: "r",
		637: "r",
		638: "r",
		639: "r",
		640: "R",
		641: "R",
		642: "s",
		647: "t",
		648: "t",
		649: "u",
		651: "v",
		652: "v",
		653: "w",
		654: "y",
		655: "Y",
		656: "z",
		657: "z",
		663: "c",
		665: "B",
		666: "e",
		667: "G",
		668: "H",
		669: "j",
		670: "k",
		671: "L",
		672: "q",
		686: "h",
		867: "a",
		868: "e",
		869: "i",
		870: "o",
		871: "u",
		872: "c",
		873: "d",
		874: "h",
		875: "m",
		876: "r",
		877: "t",
		878: "v",
		879: "x",
		7424: "A",
		7427: "B",
		7428: "C",
		7429: "D",
		7431: "E",
		7432: "e",
		7433: "i",
		7434: "J",
		7435: "K",
		7436: "L",
		7437: "M",
		7438: "N",
		7439: "O",
		7440: "O",
		7441: "o",
		7442: "o",
		7443: "o",
		7446: "o",
		7447: "o",
		7448: "P",
		7449: "R",
		7450: "R",
		7451: "T",
		7452: "U",
		7453: "u",
		7454: "u",
		7455: "m",
		7456: "V",
		7457: "W",
		7458: "Z",
		7522: "i",
		7523: "r",
		7524: "u",
		7525: "v",
		7834: "a",
		7835: "s",
		8305: "i",
		8341: "h",
		8342: "k",
		8343: "l",
		8344: "m",
		8345: "n",
		8346: "p",
		8347: "s",
		8348: "t",
		8580: "c"
	};
	for (let i = "̀".codePointAt(0); i <= "ͯ".codePointAt(0); ++i) {
		const diacritic = String.fromCodePoint(i);
		for (const asciiChar of "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz") {
			const withDiacriticCodePoint = (asciiChar + diacritic).normalize().codePointAt(0);
			if (withDiacriticCodePoint > 126) normalized[withDiacriticCodePoint] = asciiChar;
		}
	}
	var ranges = {
		a: [7844, 7863],
		e: [7870, 7879],
		o: [7888, 7907],
		u: [7912, 7921]
	};
	for (const lowerChar of Object.keys(ranges)) {
		const upperChar = lowerChar.toUpperCase();
		for (let i = ranges[lowerChar][0]; i <= ranges[lowerChar][1]; ++i) normalized[i] = i % 2 === 0 ? upperChar : lowerChar;
	}
	function normalizeRune$1(rune) {
		if (rune < 192 || rune > 8580) return rune;
		const normalizedChar = normalized[rune];
		if (normalizedChar !== void 0) return normalizedChar.codePointAt(0);
		return rune;
	}
	function toShort(number) {
		return number;
	}
	function toInt(number) {
		return number;
	}
	function maxInt16(num1, num2) {
		return num1 > num2 ? num1 : num2;
	}
	var strToRunes$1 = (str) => str.split("").map((s) => s.codePointAt(0));
	var whitespaceRunes = new Set(" \f\n\r	\v\xA0 \u2028\u2029  　﻿".split("").map((v) => v.codePointAt(0)));
	for (let codePoint = " ".codePointAt(0); codePoint <= " ".codePointAt(0); codePoint++) whitespaceRunes.add(codePoint);
	var MAX_ASCII$1 = "".codePointAt(0);
	var CAPITAL_A_RUNE = "A".codePointAt(0);
	var CAPITAL_Z_RUNE = "Z".codePointAt(0);
	var SMALL_A_RUNE = "a".codePointAt(0);
	var SMALL_Z_RUNE = "z".codePointAt(0);
	var NUMERAL_ZERO_RUNE = "0".codePointAt(0);
	var NUMERAL_NINE_RUNE = "9".codePointAt(0);
	function indexAt(index, max, forward) {
		if (forward) return index;
		return max - index - 1;
	}
	var SCORE_MATCH$1 = 16;
	var SCORE_GAP_START$1 = -3;
	var SCORE_GAP_EXTENTION = -1;
	var BONUS_BOUNDARY$1 = SCORE_MATCH$1 / 2;
	var BONUS_NON_WORD$1 = SCORE_MATCH$1 / 2;
	var BONUS_CAMEL_123$1 = 7;
	var BONUS_CONSECUTIVE$1 = 4;
	var BONUS_FIRST_CHAR_MULTIPLIER$1 = 2;
	function createPosSet(withPos) {
		if (withPos) return /* @__PURE__ */ new Set();
		return null;
	}
	function alloc16(offset, slab2, size) {
		if (slab2 !== null && slab2.i16.length > offset + size) {
			const subarray = slab2.i16.subarray(offset, offset + size);
			return [offset + size, subarray];
		}
		return [offset, new Int16Array(size)];
	}
	function alloc32(offset, slab2, size) {
		if (slab2 !== null && slab2.i32.length > offset + size) {
			const subarray = slab2.i32.subarray(offset, offset + size);
			return [offset + size, subarray];
		}
		return [offset, new Int32Array(size)];
	}
	function charClassOfAscii(rune) {
		if (rune >= SMALL_A_RUNE && rune <= SMALL_Z_RUNE) return 1;
		else if (rune >= CAPITAL_A_RUNE && rune <= CAPITAL_Z_RUNE) return 2;
		else if (rune >= NUMERAL_ZERO_RUNE && rune <= NUMERAL_NINE_RUNE) return 4;
		else return 0;
	}
	function charClassOfNonAscii$1(rune) {
		const char = String.fromCodePoint(rune);
		if (char !== char.toUpperCase()) return 1;
		else if (char !== char.toLowerCase()) return 2;
		else if (char.match(/\p{Number}/gu) !== null) return 4;
		else if (char.match(/\p{Letter}/gu) !== null) return 3;
		return 0;
	}
	function charClassOf$1(rune) {
		if (rune <= MAX_ASCII$1) return charClassOfAscii(rune);
		return charClassOfNonAscii$1(rune);
	}
	function bonusFor$1(prevClass, currClass) {
		if (prevClass === 0 && currClass !== 0) return BONUS_BOUNDARY$1;
		else if (prevClass === 1 && currClass === 2 || prevClass !== 4 && currClass === 4) return BONUS_CAMEL_123$1;
		else if (currClass === 0) return BONUS_NON_WORD$1;
		return 0;
	}
	function bonusAt(input, idx) {
		if (idx === 0) return BONUS_BOUNDARY$1;
		return bonusFor$1(charClassOf$1(input[idx - 1]), charClassOf$1(input[idx]));
	}
	function trySkip(input, caseSensitive, char, from) {
		let rest = input.slice(from);
		let idx = rest.indexOf(char);
		if (idx === 0) return from;
		if (!caseSensitive && char >= SMALL_A_RUNE && char <= SMALL_Z_RUNE) {
			if (idx > 0) rest = rest.slice(0, idx);
			const uidx = rest.indexOf(char - 32);
			if (uidx >= 0) idx = uidx;
		}
		if (idx < 0) return -1;
		return from + idx;
	}
	function isAscii(runes) {
		for (const rune of runes) if (rune >= 128) return false;
		return true;
	}
	function asciiFuzzyIndex$1(input, pattern, caseSensitive) {
		if (!isAscii(input)) return 0;
		if (!isAscii(pattern)) return -1;
		let firstIdx = 0, idx = 0;
		for (let pidx = 0; pidx < pattern.length; pidx++) {
			idx = trySkip(input, caseSensitive, pattern[pidx], idx);
			if (idx < 0) return -1;
			if (pidx === 0 && idx > 0) firstIdx = idx - 1;
			idx++;
		}
		return firstIdx;
	}
	var fuzzyMatchV2$1 = (caseSensitive, normalize, forward, input, pattern, withPos, slab2) => {
		const M = pattern.length;
		if (M === 0) return [{
			start: 0,
			end: 0,
			score: 0
		}, createPosSet(withPos)];
		const N = input.length;
		if (slab2 !== null && N * M > slab2.i16.length) return fuzzyMatchV1$1(caseSensitive, normalize, forward, input, pattern, withPos);
		const idx = asciiFuzzyIndex$1(input, pattern, caseSensitive);
		if (idx < 0) return [{
			start: -1,
			end: -1,
			score: 0
		}, null];
		let offset16 = 0, offset32 = 0, H0 = null, C0 = null, B = null, F = null;
		[offset16, H0] = alloc16(offset16, slab2, N);
		[offset16, C0] = alloc16(offset16, slab2, N);
		[offset16, B] = alloc16(offset16, slab2, N);
		[offset32, F] = alloc32(offset32, slab2, M);
		const [, T] = alloc32(offset32, slab2, N);
		for (let i = 0; i < T.length; i++) T[i] = input[i];
		let maxScore = toShort(0), maxScorePos = 0;
		let pidx = 0, lastIdx = 0;
		const pchar0 = pattern[0];
		let pchar = pattern[0], prevH0 = toShort(0), prevCharClass = 0, inGap = false;
		let Tsub = T.subarray(idx);
		let H0sub = H0.subarray(idx).subarray(0, Tsub.length), C0sub = C0.subarray(idx).subarray(0, Tsub.length), Bsub = B.subarray(idx).subarray(0, Tsub.length);
		for (let [off, char] of Tsub.entries()) {
			let charClass = null;
			if (char <= MAX_ASCII$1) {
				charClass = charClassOfAscii(char);
				if (!caseSensitive && charClass === 2) char += 32;
			} else {
				charClass = charClassOfNonAscii$1(char);
				if (!caseSensitive && charClass === 2) char = String.fromCodePoint(char).toLowerCase().codePointAt(0);
				if (normalize) char = normalizeRune$1(char);
			}
			Tsub[off] = char;
			const bonus = bonusFor$1(prevCharClass, charClass);
			Bsub[off] = bonus;
			prevCharClass = charClass;
			if (char === pchar) {
				if (pidx < M) {
					F[pidx] = toInt(idx + off);
					pidx++;
					pchar = pattern[Math.min(pidx, M - 1)];
				}
				lastIdx = idx + off;
			}
			if (char === pchar0) {
				const score = SCORE_MATCH$1 + bonus * BONUS_FIRST_CHAR_MULTIPLIER$1;
				H0sub[off] = score;
				C0sub[off] = 1;
				if (M === 1 && (forward && score > maxScore || !forward && score >= maxScore)) {
					maxScore = score;
					maxScorePos = idx + off;
					if (forward && bonus === BONUS_BOUNDARY$1) break;
				}
				inGap = false;
			} else {
				if (inGap) H0sub[off] = maxInt16(prevH0 + SCORE_GAP_EXTENTION, 0);
				else H0sub[off] = maxInt16(prevH0 + SCORE_GAP_START$1, 0);
				C0sub[off] = 0;
				inGap = true;
			}
			prevH0 = H0sub[off];
		}
		if (pidx !== M) return [{
			start: -1,
			end: -1,
			score: 0
		}, null];
		if (M === 1) {
			const result = {
				start: maxScorePos,
				end: maxScorePos + 1,
				score: maxScore
			};
			if (!withPos) return [result, null];
			const pos2 = /* @__PURE__ */ new Set();
			pos2.add(maxScorePos);
			return [result, pos2];
		}
		const f0 = F[0];
		const width = lastIdx - f0 + 1;
		let H = null;
		[offset16, H] = alloc16(offset16, slab2, width * M);
		{
			const toCopy = H0.subarray(f0, lastIdx + 1);
			for (const [i, v] of toCopy.entries()) H[i] = v;
		}
		let [, C] = alloc16(offset16, slab2, width * M);
		{
			const toCopy = C0.subarray(f0, lastIdx + 1);
			for (const [i, v] of toCopy.entries()) C[i] = v;
		}
		const Fsub = F.subarray(1);
		const Psub = pattern.slice(1).slice(0, Fsub.length);
		for (const [off, f] of Fsub.entries()) {
			let inGap2 = false;
			const pchar2 = Psub[off], pidx2 = off + 1, row = pidx2 * width, Tsub2 = T.subarray(f, lastIdx + 1), Bsub2 = B.subarray(f).subarray(0, Tsub2.length), Csub = C.subarray(row + f - f0).subarray(0, Tsub2.length), Cdiag = C.subarray(row + f - f0 - 1 - width).subarray(0, Tsub2.length), Hsub = H.subarray(row + f - f0).subarray(0, Tsub2.length), Hdiag = H.subarray(row + f - f0 - 1 - width).subarray(0, Tsub2.length), Hleft = H.subarray(row + f - f0 - 1).subarray(0, Tsub2.length);
			Hleft[0] = 0;
			for (const [off2, char] of Tsub2.entries()) {
				const col = off2 + f;
				let s1 = 0, s2 = 0, consecutive = 0;
				if (inGap2) s2 = Hleft[off2] + SCORE_GAP_EXTENTION;
				else s2 = Hleft[off2] + SCORE_GAP_START$1;
				if (pchar2 === char) {
					s1 = Hdiag[off2] + SCORE_MATCH$1;
					let b = Bsub2[off2];
					consecutive = Cdiag[off2] + 1;
					if (b === BONUS_BOUNDARY$1) consecutive = 1;
					else if (consecutive > 1) b = maxInt16(b, maxInt16(BONUS_CONSECUTIVE$1, B[col - consecutive + 1]));
					if (s1 + b < s2) {
						s1 += Bsub2[off2];
						consecutive = 0;
					} else s1 += b;
				}
				Csub[off2] = consecutive;
				inGap2 = s1 < s2;
				const score = maxInt16(maxInt16(s1, s2), 0);
				if (pidx2 === M - 1 && (forward && score > maxScore || !forward && score >= maxScore)) {
					maxScore = score;
					maxScorePos = col;
				}
				Hsub[off2] = score;
			}
		}
		const pos = createPosSet(withPos);
		let j = f0;
		if (withPos && pos !== null) {
			let i = M - 1;
			j = maxScorePos;
			let preferMatch = true;
			while (true) {
				const I = i * width, j0 = j - f0, s = H[I + j0];
				let s1 = 0, s2 = 0;
				if (i > 0 && j >= F[i]) s1 = H[I - width + j0 - 1];
				if (j > F[i]) s2 = H[I + j0 - 1];
				if (s > s1 && (s > s2 || s === s2 && preferMatch)) {
					pos.add(j);
					if (i === 0) break;
					i--;
				}
				preferMatch = C[I + j0] > 1 || I + width + j0 + 1 < C.length && C[I + width + j0 + 1] > 0;
				j--;
			}
		}
		return [{
			start: j,
			end: maxScorePos + 1,
			score: maxScore
		}, pos];
	};
	function calculateScore$1(caseSensitive, normalize, text, pattern, sidx, eidx, withPos) {
		let pidx = 0, score = 0, inGap = false, consecutive = 0, firstBonus = toShort(0);
		const pos = createPosSet(withPos);
		let prevCharClass = 0;
		if (sidx > 0) prevCharClass = charClassOf$1(text[sidx - 1]);
		for (let idx = sidx; idx < eidx; idx++) {
			let rune = text[idx];
			const charClass = charClassOf$1(rune);
			if (!caseSensitive) {
				if (rune >= CAPITAL_A_RUNE && rune <= CAPITAL_Z_RUNE) rune += 32;
				else if (rune > MAX_ASCII$1) rune = String.fromCodePoint(rune).toLowerCase().codePointAt(0);
			}
			if (normalize) rune = normalizeRune$1(rune);
			if (rune === pattern[pidx]) {
				if (withPos && pos !== null) pos.add(idx);
				score += SCORE_MATCH$1;
				let bonus = bonusFor$1(prevCharClass, charClass);
				if (consecutive === 0) firstBonus = bonus;
				else {
					if (bonus === BONUS_BOUNDARY$1) firstBonus = bonus;
					bonus = maxInt16(maxInt16(bonus, firstBonus), BONUS_CONSECUTIVE$1);
				}
				if (pidx === 0) score += bonus * BONUS_FIRST_CHAR_MULTIPLIER$1;
				else score += bonus;
				inGap = false;
				consecutive++;
				pidx++;
			} else {
				if (inGap) score += SCORE_GAP_EXTENTION;
				else score += SCORE_GAP_START$1;
				inGap = true;
				consecutive = 0;
				firstBonus = 0;
			}
			prevCharClass = charClass;
		}
		return [score, pos];
	}
	var fuzzyMatchV1$1 = (caseSensitive, normalize, forward, text, pattern, withPos, slab2) => {
		if (pattern.length === 0) return [{
			start: 0,
			end: 0,
			score: 0
		}, null];
		if (asciiFuzzyIndex$1(text, pattern, caseSensitive) < 0) return [{
			start: -1,
			end: -1,
			score: 0
		}, null];
		let pidx = 0, sidx = -1, eidx = -1;
		const lenRunes = text.length;
		const lenPattern = pattern.length;
		for (let index = 0; index < lenRunes; index++) {
			let rune = text[indexAt(index, lenRunes, forward)];
			if (!caseSensitive) {
				if (rune >= CAPITAL_A_RUNE && rune <= CAPITAL_Z_RUNE) rune += 32;
				else if (rune > MAX_ASCII$1) rune = String.fromCodePoint(rune).toLowerCase().codePointAt(0);
			}
			if (normalize) rune = normalizeRune$1(rune);
			const pchar = pattern[indexAt(pidx, lenPattern, forward)];
			if (rune === pchar) {
				if (sidx < 0) sidx = index;
				pidx++;
				if (pidx === lenPattern) {
					eidx = index + 1;
					break;
				}
			}
		}
		if (sidx >= 0 && eidx >= 0) {
			pidx--;
			for (let index = eidx - 1; index >= sidx; index--) {
				let rune = text[indexAt(index, lenRunes, forward)];
				if (!caseSensitive) {
					if (rune >= CAPITAL_A_RUNE && rune <= CAPITAL_Z_RUNE) rune += 32;
					else if (rune > MAX_ASCII$1) rune = String.fromCodePoint(rune).toLowerCase().codePointAt(0);
				}
				const pchar = pattern[indexAt(pidx, lenPattern, forward)];
				if (rune === pchar) {
					pidx--;
					if (pidx < 0) {
						sidx = index;
						break;
					}
				}
			}
			if (!forward) {
				const sidxTemp = sidx;
				sidx = lenRunes - eidx;
				eidx = lenRunes - sidxTemp;
			}
			const [score, pos] = calculateScore$1(caseSensitive, normalize, text, pattern, sidx, eidx, withPos);
			return [{
				start: sidx,
				end: eidx,
				score
			}, pos];
		}
		return [{
			start: -1,
			end: -1,
			score: 0
		}, null];
	};
	var exactMatchNaive = (caseSensitive, normalize, forward, text, pattern, withPos, slab2) => {
		if (pattern.length === 0) return [{
			start: 0,
			end: 0,
			score: 0
		}, null];
		const lenRunes = text.length;
		const lenPattern = pattern.length;
		if (lenRunes < lenPattern) return [{
			start: -1,
			end: -1,
			score: 0
		}, null];
		if (asciiFuzzyIndex$1(text, pattern, caseSensitive) < 0) return [{
			start: -1,
			end: -1,
			score: 0
		}, null];
		let pidx = 0;
		let bestPos = -1, bonus = toShort(0), bestBonus = toShort(-1);
		for (let index = 0; index < lenRunes; index++) {
			const index_ = indexAt(index, lenRunes, forward);
			let rune = text[index_];
			if (!caseSensitive) {
				if (rune >= CAPITAL_A_RUNE && rune <= CAPITAL_Z_RUNE) rune += 32;
				else if (rune > MAX_ASCII$1) rune = String.fromCodePoint(rune).toLowerCase().codePointAt(0);
			}
			if (normalize) rune = normalizeRune$1(rune);
			const pidx_ = indexAt(pidx, lenPattern, forward);
			if (pattern[pidx_] === rune) {
				if (pidx_ === 0) bonus = bonusAt(text, index_);
				pidx++;
				if (pidx === lenPattern) {
					if (bonus > bestBonus) {
						bestPos = index;
						bestBonus = bonus;
					}
					if (bonus === BONUS_BOUNDARY$1) break;
					index -= pidx - 1;
					pidx = 0;
					bonus = 0;
				}
			} else {
				index -= pidx;
				pidx = 0;
				bonus = 0;
			}
		}
		if (bestPos >= 0) {
			let sidx = 0, eidx = 0;
			if (forward) {
				sidx = bestPos - lenPattern + 1;
				eidx = bestPos + 1;
			} else {
				sidx = lenRunes - (bestPos + 1);
				eidx = lenRunes - (bestPos - lenPattern + 1);
			}
			const [score] = calculateScore$1(caseSensitive, normalize, text, pattern, sidx, eidx, false);
			return [{
				start: sidx,
				end: eidx,
				score
			}, null];
		}
		return [{
			start: -1,
			end: -1,
			score: 0
		}, null];
	};
	var SLAB_16_SIZE$1 = 102400;
	var SLAB_32_SIZE$1 = 2048;
	function makeSlab$1(size16, size32) {
		return {
			i16: new Int16Array(size16),
			i32: new Int32Array(size32)
		};
	}
	var slab = makeSlab$1(SLAB_16_SIZE$1, SLAB_32_SIZE$1);
	var buildPatternForBasicMatch = (query, casing, normalize) => {
		let caseSensitive = false;
		switch (casing) {
			case "smart-case":
				if (query.toLowerCase() !== query) caseSensitive = true;
				break;
			case "case-sensitive":
				caseSensitive = true;
				break;
			case "case-insensitive":
				query = query.toLowerCase();
				caseSensitive = false;
		}
		let queryRunes = strToRunes$1(query);
		if (normalize) queryRunes = queryRunes.map(normalizeRune$1);
		return {
			queryRunes,
			caseSensitive
		};
	};
	function getResultFromScoreMap(scoreMap, limit) {
		const scoresInDesc = Object.keys(scoreMap).map((v) => parseInt(v, 10)).sort((a, b) => b - a);
		let result = [];
		for (const score of scoresInDesc) {
			result = result.concat(scoreMap[score]);
			if (result.length >= limit) break;
		}
		return result;
	}
	function getBasicMatchIter(scoreMap, queryRunes, caseSensitive) {
		return (idx) => {
			const itemRunes = this.runesList[idx];
			if (queryRunes.length > itemRunes.length) return;
			let [match, positions] = this.algoFn(caseSensitive, this.opts.normalize, this.opts.forward, itemRunes, queryRunes, true, slab);
			if (match.start === -1) return;
			if (this.opts.fuzzy === false) {
				positions = /* @__PURE__ */ new Set();
				for (let position = match.start; position < match.end; ++position) positions.add(position);
			}
			const scoreKey = this.opts.sort ? match.score : 0;
			if (scoreMap[scoreKey] === void 0) scoreMap[scoreKey] = [];
			scoreMap[scoreKey].push({
				item: this.items[idx],
				...match,
				positions: positions != null ? positions : /* @__PURE__ */ new Set()
			});
		};
	}
	function basicMatch(query) {
		const { queryRunes, caseSensitive } = buildPatternForBasicMatch(query, this.opts.casing, this.opts.normalize);
		const scoreMap = {};
		const iter2 = getBasicMatchIter.bind(this)(scoreMap, queryRunes, caseSensitive);
		for (let i = 0, len = this.runesList.length; i < len; ++i) iter2(i);
		return getResultFromScoreMap(scoreMap, this.opts.limit);
	}
	var defaultOpts = {
		limit: 1e400,
		selector: (v) => v,
		casing: "smart-case",
		normalize: true,
		fuzzy: "v2",
		tiebreakers: [],
		sort: true,
		forward: true
	};
	var BaseFinder = class {
		constructor(list, ...optionsTuple) {
			this.opts = {
				...defaultOpts,
				...optionsTuple[0]
			};
			this.items = list;
			this.runesList = list.map((item) => strToRunes$1(this.opts.selector(item).normalize()));
			this.algoFn = exactMatchNaive;
			switch (this.opts.fuzzy) {
				case "v2":
					this.algoFn = fuzzyMatchV2$1;
					break;
				case "v1": this.algoFn = fuzzyMatchV1$1;
			}
		}
	};
	var syncDefaultOpts = {
		...defaultOpts,
		match: basicMatch
	};
	var SyncFinder = class extends BaseFinder {
		constructor(list, ...optionsTuple) {
			super(list, ...optionsTuple);
			this.opts = {
				...syncDefaultOpts,
				...optionsTuple[0]
			};
		}
		find(query) {
			if (query.length === 0 || this.items.length === 0) return this.items.slice(0, this.opts.limit).map(createResultItemWithEmptyPos);
			query = query.normalize();
			return postProcessResultItems(this.opts.match.bind(this)(query), this.opts);
		}
	};
	({ ...defaultOpts });
	var createResultItemWithEmptyPos = (item) => ({
		item,
		start: -1,
		end: -1,
		score: 0,
		positions: /* @__PURE__ */ new Set()
	});
	function postProcessResultItems(result, opts) {
		if (opts.sort) {
			const { selector } = opts;
			result.sort((a, b) => {
				if (a.score === b.score) for (const tiebreaker of opts.tiebreakers) {
					const diff = tiebreaker(a, b, selector);
					if (diff !== 0) return diff;
				}
				return 0;
			});
		}
		if (Number.isFinite(opts.limit)) result.splice(opts.limit);
		return result;
	}
	var Fzf = class {
		constructor(list, ...optionsTuple) {
			this.finder = new SyncFinder(list, ...optionsTuple);
			this.find = this.finder.find.bind(this.finder);
		}
	};
	var NORMALIZE_RULES = [
		{
			input: "ä@âàáạåā",
			output: "a"
		},
		{
			input: "ß",
			output: "b"
		},
		{
			input: "č",
			output: "c"
		},
		{
			input: "éêëèæē",
			output: "e"
		},
		{
			input: "í",
			output: "i"
		},
		{
			input: "ñ",
			output: "n"
		},
		{
			input: "ōóòöôøΦ",
			output: "o"
		},
		{
			input: "ūûúùüǖ",
			output: "u"
		},
		{
			input: "×",
			output: "x"
		},
		{
			input: "²",
			output: "2"
		},
		{
			input: "³",
			output: "3"
		},
		{
			input: "’",
			output: "'"
		},
		{
			input: "★☆·♥∽・〜†♪→␣",
			output: " "
		}
	];
	var RULE_MAP = /* @__PURE__ */ new Map();
	for (const rule of NORMALIZE_RULES) for (const c of rule.input) RULE_MAP.set(c, rule.output);
	function NormalizeNameWithMap(name) {
		let normalized = "";
		const indexMap = [];
		let prevWasSpace = false;
		for (let i = 0; i < name.length; ++i) {
			const mapped = RULE_MAP.get(name[i]) ?? name[i];
			if (/\s/.test(mapped)) {
				if (prevWasSpace) continue;
				normalized += " ";
				indexMap.push(i);
				prevWasSpace = true;
			} else {
				normalized += mapped;
				indexMap.push(i);
				prevWasSpace = false;
			}
		}
		return {
			normalized,
			indexMap: normalized.length === name.length ? null : indexMap
		};
	}
	function NormalizeName(name) {
		return NormalizeNameWithMap(name).normalized;
	}
	function BuildTerms(input) {
		input = input.trim();
		if (input.length === 0) return [];
		input = input.replace(/\\ /g, "	");
		const terms = input.split(/ +/);
		for (let i = 0; i < terms.length; ++i) terms[i] = terms[i].replace(/\t/g, " ");
		return terms;
	}
	function ToItemList(fzf_entries) {
		const items = [];
		for (const entry of fzf_entries) items.push(entry.item);
		return items;
	}
	var LegacyFinderResult = class {
		item;
		positions;
		start;
		end;
		matched;
		score;
		basic_score;
		touched;
		constructor(item) {
			this.item = item;
			this.positions = /* @__PURE__ */ new Set();
			this.start = item.name.length;
			this.end = 0;
			this.matched = 0;
			this.score = 0;
			this.basic_score = 0;
			this.touched = false;
		}
		reset() {
			this.positions.clear();
			this.start = this.item.name.length;
			this.end = 0;
			this.matched = 0;
			this.score = 0;
			this.basic_score = 0;
			this.touched = false;
		}
		merge(result) {
			const indexMap = this.item.indexMap;
			for (const pos of result.positions) this.positions.add(indexMap ? indexMap[pos] ?? pos : pos);
			this.start = this.start < result.start ? this.start : result.start;
			this.end = this.end > result.end ? this.end : result.end;
			this.score += result.score;
			if (result.score > 0) this.matched += 1;
		}
		getNormScore(value) {
			return this.#normScore(value, this.score);
		}
		#goodScore(terms) {
			const concat_value = terms.join("");
			const token_count = terms.length;
			const score_match = 16;
			const bonus_first = 8;
			const bonus_consecutive = 8;
			const len = concat_value.length;
			return score_match * len + bonus_consecutive * (len - 1) + bonus_first * (token_count + 1);
		}
		#badScore(terms) {
			const concat_value = terms.join("");
			const score_match = 16;
			const score_gap_start = -3;
			const len = concat_value.length;
			return score_match * len + score_gap_start * (len - 1);
		}
		#normScore(value, score) {
			const terms = BuildTerms(value);
			const good_score = this.#goodScore(terms);
			const bad_score = this.#badScore(terms);
			return (score - bad_score) / (good_score - bad_score);
		}
	};
	var LegacyFinder = class {
		items;
		selector;
		filter_opt;
		filter;
		constructor(items) {
			this.items = items;
			this.selector = (item) => item.normalized;
			this.filter_opt = {
				casing: "case-insensitive",
				selector: this.selector,
				sort: false
			};
			this.filter = new Fzf(items, this.filter_opt);
		}
		filt(value) {
			return this.filter.find(value);
		}
	};
	var CustomFzf = class {
		default_finder;
		finder_map;
		default_entries;
		_dirty = [];
		_indexTimer = null;
		_disposed = false;
		constructor(itemList) {
			const fzfList = [];
			for (const [idx, item] of itemList.entries()) {
				const { normalized, indexMap } = NormalizeNameWithMap(item);
				fzfList.push({
					index: idx,
					name: item,
					normalized,
					indexMap
				});
			}
			this.default_finder = new LegacyFinder(fzfList);
			this.finder_map = /* @__PURE__ */ new Map();
			const alphabet = [..."qxzjvwfpbycldgkmhutrsnoiea"];
			let nextIdx = 0;
			const buildNext = () => {
				if (this._disposed || nextIdx >= alphabet.length) {
					this._indexTimer = null;
					return;
				}
				const a = alphabet[nextIdx++];
				const items = ToItemList(this.default_finder.filt(a));
				this.finder_map.set(a, new LegacyFinder(items));
				if (nextIdx < alphabet.length) this._indexTimer = setTimeout(buildNext, 0);
				else this._indexTimer = null;
			};
			this._indexTimer = setTimeout(buildNext, 0);
			this.default_entries = fzfList.map((item) => new LegacyFinderResult(item));
		}
		dispose() {
			this._disposed = true;
			if (this._indexTimer !== null) {
				clearTimeout(this._indexTimer);
				this._indexTimer = null;
			}
		}
		getFinder(input) {
			const lowerInput = input.toLowerCase();
			for (const [k, finder] of this.finder_map) if (lowerInput.includes(k)) return finder;
			return this.default_finder;
		}
		extendedFind(input, limit = 1e3) {
			const finder = this.getFinder(input);
			const terms = BuildTerms(input);
			if (terms.length == 0) return [];
			const entries = this.default_entries;
			for (const entry of this._dirty) entry.reset();
			this._dirty.length = 0;
			for (const term of terms) {
				const term_entries = finder.filt(term);
				for (const entry of term_entries) {
					const target = entries[entry.item.index];
					if (!target.touched) {
						target.touched = true;
						this._dirty.push(target);
					}
					target.merge(entry);
				}
			}
			const filtered_entries = this._dirty.filter((e) => e.matched == terms.length);
			filtered_entries.sort((a, b) => {
				if (a.score != b.score) return b.score - a.score;
				if (a.item.normalized.length != b.item.normalized.length) return a.item.normalized.length - b.item.normalized.length;
				return a.start - b.start;
			});
			return filtered_entries.slice(0, limit);
		}
		find(value) {
			const terms = BuildTerms(value);
			const entries = this.extendedFind(value);
			if (!entries || entries.length === 0) return [];
			if (terms.length === 1) {
				for (const entry of entries) entry.basic_score = entry.score;
				return entries;
			}
			const basic_fzf = new Fzf(ToItemList(entries), {
				casing: "case-insensitive",
				selector: (item) => item.normalized,
				match: basicMatch,
				sort: false
			});
			const concat_value = terms.join("");
			const basic_entries = basic_fzf.find(concat_value);
			let e = 0, b = 0;
			for (; e < entries.length && b < basic_entries.length; ++e) {
				const entry = entries[e];
				const basic_entry = basic_entries[b];
				if (entry.item.name == basic_entry.item.name) {
					entry.basic_score = basic_entry.score;
					b += 1;
				} else entry.basic_score = 0;
			}
			if (b != basic_entries.length) console.log("unmatched basic entries item");
			entries.sort((a, b) => {
				if (a.score != b.score) return b.score - a.score;
				if (a.basic_score != b.basic_score) return b.basic_score - a.basic_score;
				if (a.item.normalized.length != b.item.normalized.length) return a.item.normalized.length - b.item.normalized.length;
				return a.start - b.start;
			});
			return entries;
		}
	};
	/*!
	* Portions of this file are a TypeScript port of junegunn/fzf
	* (https://github.com/junegunn/fzf, src/algo/algo.go & normalize.go),
	* extended with custom scoring rules (next-word/CamelCase/delimiter jumps,
	* multi-term positional bonuses, target-start bonus, and extra-char tolerance).
	*
	* The MIT License (MIT)
	*
	* Copyright (c) 2013-2026 Junegunn Choi
	*
	* Permission is hereby granted, free of charge, to any person obtaining a copy
	* of this software and associated documentation files (the "Software"), to deal
	* in the Software without restriction, including without limitation the rights
	* to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
	* copies of the Software, and to permit persons to whom the Software is
	* furnished to do so, subject to the following conditions:
	*
	* The above copyright notice and this permission notice shall be included in
	* all copies or substantial portions of the Software.
	*
	* THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
	* IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
	* FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
	* AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
	* LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
	* OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
	* THE SOFTWARE.
	*/
	var DEFAULT_ALGO_SCORING = {
		bonusTargetStart: 1,
		bonusAfterPrevStart: 2,
		bonusAfterPrevEnd: 4,
		scoreNextWordJump: -1,
		scoreNextWordJumpConsecutive: -3,
		scoreNextWordJumpConsecutiveExt: -1,
		scoreConsecutiveAfterJump: -2,
		scoreExtraChar: -16
	};
	var CHAR_CLASS_COUNT = 7;
	var DELIMITER_CHARS = "/,:;|";
	var MAX_ASCII = 127;
	var CAPITAL_A = 65;
	var CAPITAL_Z = 90;
	var SMALL_A = 97;
	var SMALL_Z = 122;
	var DIGIT_0 = 48;
	var DIGIT_9 = 57;
	var ASCII_CHAR_CLASSES = /* @__PURE__ */ new Uint8Array(128);
	for (let c = 0; c <= MAX_ASCII; c++) {
		let cls = 1;
		if (c >= SMALL_A && c <= SMALL_Z) cls = 3;
		else if (c >= CAPITAL_A && c <= CAPITAL_Z) cls = 4;
		else if (c >= DIGIT_0 && c <= DIGIT_9) cls = 6;
		else if (c === 32 || c >= 9 && c <= 13) cls = 0;
		else if (DELIMITER_CHARS.includes(String.fromCharCode(c))) cls = 2;
		ASCII_CHAR_CLASSES[c] = cls;
	}
	var SPECIAL_NORMALIZED_RUNES = {
		216: 79,
		223: 115,
		248: 111,
		272: 68,
		273: 100,
		294: 72,
		295: 104,
		305: 105,
		321: 76,
		322: 108,
		358: 84,
		359: 116,
		383: 115
	};
	var normalizedRuneCache = /* @__PURE__ */ new Map();
	/**
	* Normalize Latin diacritics (e.g. É -> E, Ō -> O, ç -> c, ł -> l, ø -> o) while
	* leaving non-Latin scripts (such as Japanese kana/kanji including dakuten) intact.
	*/
	function normalizeRune(rune) {
		if (rune <= MAX_ASCII) return rune;
		const cached = normalizedRuneCache.get(rune);
		if (cached !== void 0) return cached;
		let result = SPECIAL_NORMALIZED_RUNES[rune];
		if (result === void 0) {
			const stripped = String.fromCharCode(rune).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
			if (stripped.length === 1 && stripped.charCodeAt(0) <= MAX_ASCII) result = stripped.charCodeAt(0);
			else result = rune;
		}
		normalizedRuneCache.set(rune, result);
		return result;
	}
	function computeBonus(prevClass, currClass) {
		if (currClass > 2) switch (prevClass) {
			case 0: return 10;
			case 2: return 9;
			case 1: return 8;
		}
		if (prevClass === 3 && currClass === 4 || prevClass !== 6 && currClass === 6) return 7;
		if (currClass === 1 || currClass === 2) return 8;
		if (currClass === 0) return 10;
		return 0;
	}
	var BONUS_MATRIX = /* @__PURE__ */ new Int16Array(49);
	for (let prev = 0; prev < CHAR_CLASS_COUNT; prev++) for (let curr = 0; curr < CHAR_CLASS_COUNT; curr++) BONUS_MATRIX[prev * CHAR_CLASS_COUNT + curr] = computeBonus(prev, curr);
	function bonusFor(prevClass, currClass) {
		return BONUS_MATRIX[prevClass * CHAR_CLASS_COUNT + currClass];
	}
	function charClassOfNonAscii(rune) {
		const ch = String.fromCodePoint(rune);
		if (/\s/.test(ch)) return 0;
		if (ch !== ch.toUpperCase()) return 3;
		if (ch !== ch.toLowerCase()) return 4;
		if (/\p{Number}/u.test(ch)) return 6;
		if (/\p{Letter}/u.test(ch)) return 5;
		return 1;
	}
	function charClassOf(rune) {
		if (rune <= MAX_ASCII) return ASCII_CHAR_CLASSES[rune];
		return charClassOfNonAscii(rune);
	}
	function strToRunes(str) {
		const len = str.length;
		const runes = new Int32Array(len);
		for (let i = 0; i < len; i++) runes[i] = str.charCodeAt(i);
		return runes;
	}
	function normalizePatternRunes(pattern, caseSensitive, normalize) {
		if (!normalize && caseSensitive) return pattern;
		let needsCopy = false;
		for (let i = 0; i < pattern.length; i++) {
			const r = pattern[i];
			if (normalize && r > MAX_ASCII || !caseSensitive && r >= CAPITAL_A && r <= CAPITAL_Z) {
				needsCopy = true;
				break;
			}
		}
		if (!needsCopy) return pattern;
		const out = new Int32Array(pattern.length);
		for (let i = 0; i < pattern.length; i++) {
			let r = pattern[i];
			if (!caseSensitive) r = toLowerRune(r);
			if (normalize) {
				r = normalizeRune(r);
				if (!caseSensitive && r >= CAPITAL_A && r <= CAPITAL_Z) r += 32;
			}
			out[i] = r;
		}
		return out;
	}
	var SLAB_16_SIZE = 102400;
	var SLAB_32_SIZE = 2048;
	function makeSlab(size16 = SLAB_16_SIZE, size32 = SLAB_32_SIZE) {
		return {
			i16: new Int16Array(size16),
			i32: new Int32Array(size32)
		};
	}
	var NO_MATCH = {
		start: -1,
		end: -1,
		score: 0,
		positions: null,
		skipped: null
	};
	function trySkipAscii(input, caseSensitive, pchar, from) {
		const n = input.length;
		if (!caseSensitive && pchar >= SMALL_A && pchar <= SMALL_Z) {
			const upper = pchar - 32;
			for (let i = from; i < n; i++) {
				const c = input[i];
				if (c === pchar || c === upper) return i;
			}
			return -1;
		}
		for (let i = from; i < n; i++) if (input[i] === pchar) return i;
		return -1;
	}
	function asciiFuzzyIndex(input, pattern, caseSensitive) {
		const n = input.length;
		for (let i = 0; i < n; i++) if (input[i] > MAX_ASCII) return 0;
		const m = pattern.length;
		for (let i = 0; i < m; i++) if (pattern[i] > MAX_ASCII) return -1;
		let firstIdx = 0;
		let idx = 0;
		for (let pidx = 0; pidx < m; pidx++) {
			idx = trySkipAscii(input, caseSensitive, pattern[pidx], idx);
			if (idx < 0) return -1;
			if (pidx === 0 && idx > 0) firstIdx = idx - 1;
			idx++;
		}
		return firstIdx;
	}
	function toLowerRune(rune) {
		if (rune <= MAX_ASCII) return rune >= CAPITAL_A && rune <= CAPITAL_Z ? rune + 32 : rune;
		return String.fromCharCode(rune).toLowerCase().charCodeAt(0);
	}
	function transformRune(rune, caseSensitive, normalize) {
		if (!caseSensitive) rune = toLowerRune(rune);
		if (normalize && rune > MAX_ASCII) {
			rune = normalizeRune(rune);
			if (!caseSensitive && rune >= CAPITAL_A && rune <= CAPITAL_Z) rune += 32;
		}
		return rune;
	}
	function calculateScore(caseSensitive, normalize, input, pattern, sidx, eidx, withPos, prevStart = -1, prevEnd = -1, scoring = DEFAULT_ALGO_SCORING) {
		let pidx = 0;
		let score = 0;
		let inGap = false;
		let consecutive = 0;
		let firstBonus = 0;
		const positions = withPos ? /* @__PURE__ */ new Set() : null;
		let prevClass = sidx > 0 ? charClassOf(input[sidx - 1]) : 0;
		for (let idx = sidx; idx < eidx; idx++) {
			let rune = input[idx];
			const currClass = charClassOf(rune);
			rune = transformRune(rune, caseSensitive, normalize);
			if (rune === pattern[pidx]) {
				if (positions !== null) positions.add(idx);
				score += 16;
				let bonus = bonusFor(prevClass, currClass);
				if (consecutive === 0) firstBonus = bonus;
				else {
					if (bonus >= 8 && bonus > firstBonus) firstBonus = bonus;
					bonus = Math.max(bonus, firstBonus, 4);
				}
				if (pidx === 0) {
					score += bonus * 2;
					if (idx === 0) score += scoring.bonusTargetStart;
					if (prevStart >= 0 && idx > prevStart) score += scoring.bonusAfterPrevStart;
					if (prevEnd >= 0 && idx >= prevEnd) score += scoring.bonusAfterPrevEnd;
				} else score += bonus;
				inGap = false;
				consecutive++;
				pidx++;
			} else {
				score += inGap ? -1 : -3;
				inGap = true;
				consecutive = 0;
				firstBonus = 0;
			}
			prevClass = currClass;
		}
		return {
			start: sidx,
			end: eidx,
			score,
			positions
		};
	}
	/**
	* Fallback linear-space fuzzy matcher (FuzzyMatchV1) used when N * M exceeds slab capacity.
	*/
	function fuzzyMatchV1(caseSensitive, normalize, forward, input, pattern, withPos, prevStart = -1, prevEnd = -1, scoring = DEFAULT_ALGO_SCORING) {
		const M = pattern.length;
		if (M === 0) return {
			start: 0,
			end: 0,
			score: 0,
			positions: withPos ? /* @__PURE__ */ new Set() : null
		};
		const normPattern = normalizePatternRunes(pattern, caseSensitive, normalize);
		if (asciiFuzzyIndex(input, normPattern, caseSensitive) < 0) return NO_MATCH;
		const N = input.length;
		let pidx = 0;
		let sidx = -1;
		let eidx = -1;
		for (let index = 0; index < N; index++) if (transformRune(input[forward ? index : N - index - 1], caseSensitive, normalize) === normPattern[forward ? pidx : M - pidx - 1]) {
			if (sidx < 0) sidx = index;
			pidx++;
			if (pidx === M) {
				eidx = index + 1;
				break;
			}
		}
		if (sidx >= 0 && eidx >= 0) {
			pidx--;
			for (let index = eidx - 1; index >= sidx; index--) if (transformRune(input[forward ? index : N - index - 1], caseSensitive, normalize) === normPattern[forward ? pidx : M - pidx - 1]) {
				pidx--;
				if (pidx < 0) {
					sidx = index;
					break;
				}
			}
			if (!forward) {
				const tmp = sidx;
				sidx = N - eidx;
				eidx = N - tmp;
			}
			return calculateScore(caseSensitive, normalize, input, normPattern, sidx, eidx, withPos, prevStart, prevEnd, scoring);
		}
		return NO_MATCH;
	}
	function asciiFuzzyCheckWithSkips(input, pattern, caseSensitive, maxSkips) {
		const N = input.length;
		for (let i = 0; i < N; i++) if (input[i] > MAX_ASCII) return true;
		const M = pattern.length;
		for (let i = 0; i < M; i++) if (pattern[i] > MAX_ASCII) return false;
		if (maxSkips === 1) {
			let p0 = 0;
			let p1 = 1;
			for (let i = 0; i < N; i++) {
				let c = input[i];
				if (!caseSensitive && c >= CAPITAL_A && c <= CAPITAL_Z) c += 32;
				if (p1 < M && c === pattern[p1]) p1++;
				if (p0 < M && c === pattern[p0]) {
					p0++;
					if (p0 + 1 > p1) p1 = p0 + 1;
				}
				if (p1 >= M) return true;
			}
			return p1 >= M;
		}
		const p = new Int32Array(maxSkips + 1);
		for (let s = 0; s <= maxSkips; s++) p[s] = s;
		for (let i = 0; i < N; i++) {
			let c = input[i];
			if (!caseSensitive && c >= CAPITAL_A && c <= CAPITAL_Z) c += 32;
			for (let s = maxSkips; s >= 0; s--) if (p[s] < M && c === pattern[p[s]]) p[s]++;
			for (let s = 0; s < maxSkips; s++) if (p[s] + 1 > p[s + 1]) p[s + 1] = p[s] + 1;
			if (p[maxSkips] >= M) return true;
		}
		return p[maxSkips] >= M;
	}
	var SKIP_NEG_INF = -32e3;
	var ACT_NONE = 0;
	var ACT_LEFT = 1;
	var ACT_DIAG = 2;
	var ACT_SKIP = 3;
	function fuzzyMatchV2WithSkips(caseSensitive, normalize, forward, input, normPattern, withPos, slab, prevStart, prevEnd, maxSkips, scoring) {
		const M = normPattern.length;
		const N = input.length;
		const K = Math.min(maxSkips, M - 1);
		if (K <= 0 || N < M - K) return NO_MATCH;
		if (!asciiFuzzyCheckWithSkips(input, normPattern, caseSensitive, K)) return NO_MATCH;
		const layers = K + 1;
		const layerSize = M * N;
		const totalMatrix = layers * layerSize;
		const needed16 = 3 * N + 3 * totalMatrix + 4 * layers * N;
		let B;
		let W;
		let WS;
		let H;
		let C;
		let P;
		let prevWordScore;
		let prevWordCol;
		let curWordScore;
		let curWordCol;
		let T;
		if (slab !== null && slab.i16.length >= needed16 && slab.i32.length >= N) {
			let off = 0;
			B = slab.i16.subarray(off, off += N);
			W = slab.i16.subarray(off, off += N);
			WS = slab.i16.subarray(off, off += N);
			H = slab.i16.subarray(off, off += totalMatrix);
			C = slab.i16.subarray(off, off += totalMatrix);
			P = slab.i16.subarray(off, off += totalMatrix);
			prevWordScore = slab.i16.subarray(off, off += layers * N);
			prevWordCol = slab.i16.subarray(off, off += layers * N);
			curWordScore = slab.i16.subarray(off, off += layers * N);
			curWordCol = slab.i16.subarray(off, off += layers * N);
			T = slab.i32.subarray(0, N);
		} else {
			B = new Int16Array(N);
			W = new Int16Array(N);
			WS = new Int16Array(N);
			H = new Int16Array(totalMatrix);
			C = new Int16Array(totalMatrix);
			P = new Int16Array(totalMatrix);
			prevWordScore = new Int16Array(layers * N);
			prevWordCol = new Int16Array(layers * N);
			curWordScore = new Int16Array(layers * N);
			curWordCol = new Int16Array(layers * N);
			T = new Int32Array(N);
		}
		let prevClass = 0;
		let wordCount = 0;
		let curWordId = -1;
		let p0 = 0;
		let p1 = 1;
		for (let pos = 0; pos < N; pos++) {
			let ch = input[pos];
			let currClass;
			if (ch <= MAX_ASCII) {
				currClass = ASCII_CHAR_CLASSES[ch];
				if (!caseSensitive && currClass === 4) ch += 32;
			} else {
				currClass = charClassOfNonAscii(ch);
				if (!caseSensitive && currClass === 4) ch = String.fromCharCode(ch).toLowerCase().charCodeAt(0);
				if (normalize) {
					ch = normalizeRune(ch);
					if (!caseSensitive && ch >= CAPITAL_A && ch <= CAPITAL_Z) ch += 32;
				}
			}
			T[pos] = ch;
			B[pos] = BONUS_MATRIX[prevClass * CHAR_CLASS_COUNT + currClass];
			if (currClass > 2) {
				if (prevClass <= 2 || currClass === 4 && prevClass !== 4) {
					curWordId = wordCount++;
					WS[pos] = 1;
				} else WS[pos] = 0;
				W[pos] = curWordId;
			} else if (currClass === 2 && curWordId >= 0) {
				WS[pos] = 2;
				W[pos] = curWordId;
			} else {
				WS[pos] = 0;
				W[pos] = -1;
			}
			prevClass = currClass;
			if (K === 1) {
				if (p1 < M && ch === normPattern[p1]) p1++;
				if (p0 < M && ch === normPattern[p0]) {
					p0++;
					if (p0 + 1 > p1) p1 = p0 + 1;
				}
			}
		}
		if (K === 1 && p1 < M) return NO_MATCH;
		for (let s = 0; s < layers; s++) {
			const wOff = s * N;
			for (let w = 0; w < wordCount; w++) prevWordScore[wOff + w] = SKIP_NEG_INF;
		}
		for (let i = 0; i < M; i++) {
			const pchar = normPattern[i];
			const maxLayer = i < K ? i : K;
			for (let s = 0; s <= maxLayer; s++) {
				const wOff = s * N;
				for (let w = 0; w < wordCount; w++) curWordScore[wOff + w] = SKIP_NEG_INF;
				const rowOff = s * layerSize + i * N;
				const prevRowOff = rowOff - N;
				const prevLayerPrevRowOff = (s - 1) * layerSize + (i - 1) * N;
				let inGap = false;
				if (i === s) {
					const skipBase = s * scoring.scoreExtraChar;
					let prevH = SKIP_NEG_INF;
					for (let col = 0; col < N; col++) {
						const cell = rowOff + col;
						const gapScore = prevH !== SKIP_NEG_INF ? Math.max(0, prevH + (inGap ? -1 : -3)) : SKIP_NEG_INF;
						if (T[col] === pchar) {
							let score = 16 + B[col] * 2 + skipBase;
							if (col === 0) score += scoring.bonusTargetStart;
							if (prevStart >= 0 && col > prevStart) score += scoring.bonusAfterPrevStart;
							if (prevEnd >= 0 && col >= prevEnd) score += scoring.bonusAfterPrevEnd;
							if (gapScore === SKIP_NEG_INF || score >= gapScore) {
								H[cell] = score;
								C[cell] = 1;
								P[cell] = ACT_DIAG;
								inGap = false;
								const w = W[col];
								if (w >= 0 && score > curWordScore[wOff + w]) {
									curWordScore[wOff + w] = score;
									curWordCol[wOff + w] = col;
								}
							} else {
								H[cell] = gapScore;
								C[cell] = 0;
								P[cell] = ACT_LEFT;
								inGap = true;
							}
						} else if (gapScore !== SKIP_NEG_INF) {
							H[cell] = gapScore;
							C[cell] = 0;
							P[cell] = ACT_LEFT;
							inGap = true;
						} else {
							H[cell] = SKIP_NEG_INF;
							C[cell] = 0;
							P[cell] = ACT_NONE;
							inGap = false;
						}
						prevH = H[cell];
					}
				} else {
					let prevH = SKIP_NEG_INF;
					for (let col = 0; col < N; col++) {
						const cell = rowOff + col;
						let bestScore = SKIP_NEG_INF;
						let bestConsec = 0;
						let bestAct = ACT_NONE;
						if (prevH !== SKIP_NEG_INF) {
							bestScore = Math.max(0, prevH + (inGap ? -1 : -3));
							bestConsec = 0;
							bestAct = ACT_LEFT;
						}
						if (s > 0) {
							const prevLayerCell = prevLayerPrevRowOff + col;
							const prevLayerH = H[prevLayerCell];
							if (prevLayerH !== SKIP_NEG_INF) {
								const skipScore = prevLayerH + scoring.scoreExtraChar;
								if (skipScore > bestScore || skipScore === bestScore && bestAct === ACT_LEFT) {
									bestScore = skipScore;
									bestConsec = 0;
									bestAct = ACT_SKIP;
								}
							}
						}
						if (T[col] === pchar) {
							let matchScore = SKIP_NEG_INF;
							let matchConsec = 1;
							let matchAct = ACT_DIAG;
							if (col > 0) {
								const diagCell = prevRowOff + col - 1;
								const diagH = H[diagCell];
								if (diagH !== SKIP_NEG_INF) {
									let b = B[col];
									const fromJump = P[diagCell] < 0;
									let consec = C[diagCell] + 1;
									if (consec > 1) {
										const fb = B[col - consec + 1];
										if (b >= 8 && b > fb) consec = 1;
										else {
											if (4 > b) b = 4;
											if (fb > b) b = fb;
										}
									}
									matchScore = diagH + 16 + b + (fromJump && WS[col] === 0 ? scoring.scoreConsecutiveAfterJump : 0);
									matchConsec = consec;
									matchAct = ACT_DIAG;
								}
							}
							const w = W[col];
							const ws = WS[col];
							if (ws !== 0) {
								const jumpWord = ws === 1 ? w - 1 : w;
								if (jumpWord >= 0) {
									const prevBest = prevWordScore[wOff + jumpWord];
									const prevCol = prevWordCol[wOff + jumpWord];
									if (prevBest !== SKIP_NEG_INF && prevCol < col) {
										const prevC = C[prevRowOff + prevCol];
										const jumpPenalty = prevC > 1 ? scoring.scoreNextWordJumpConsecutive + (prevC - 2) * scoring.scoreNextWordJumpConsecutiveExt : scoring.scoreNextWordJump;
										const jumpScore = prevBest + 16 + B[col] + jumpPenalty;
										if (jumpScore > matchScore) {
											matchScore = jumpScore;
											matchConsec = 1;
											matchAct = -(prevCol + 1);
										}
									}
								}
							}
							if (matchScore !== SKIP_NEG_INF && matchScore >= bestScore) {
								bestScore = matchScore;
								bestConsec = matchConsec;
								bestAct = matchAct;
							}
						}
						H[cell] = bestScore;
						C[cell] = bestConsec;
						P[cell] = bestAct;
						inGap = bestAct === ACT_LEFT;
						prevH = bestScore;
						const w = W[col];
						if (w >= 0 && bestScore > curWordScore[wOff + w]) {
							if (bestAct === ACT_DIAG || bestAct < 0 || bestAct === ACT_SKIP && P[prevLayerPrevRowOff + col] !== ACT_LEFT) {
								curWordScore[wOff + w] = bestScore;
								curWordCol[wOff + w] = col;
							}
						}
					}
				}
			}
			const tmpScore = prevWordScore;
			prevWordScore = curWordScore;
			curWordScore = tmpScore;
			const tmpCol = prevWordCol;
			prevWordCol = curWordCol;
			curWordCol = tmpCol;
		}
		let bestScore = 0;
		let bestLayer = -1;
		let bestCol = -1;
		for (let s = 0; s < layers; s++) {
			const lastRowOff = s * layerSize + (M - 1) * N;
			for (let col = 0; col < N; col++) {
				const score = H[lastRowOff + col];
				if (score <= 0) continue;
				if (forward && score > bestScore || !forward && score >= bestScore) {
					bestScore = score;
					bestLayer = s;
					bestCol = col;
				}
			}
		}
		if (bestLayer < 0) return NO_MATCH;
		const positions = withPos ? /* @__PURE__ */ new Set() : null;
		const skipped = withPos && bestLayer > 0 ? [] : null;
		let s = bestLayer;
		let i = M - 1;
		let j = bestCol;
		let firstMatched = bestCol;
		let lastMatched = -1;
		while (i >= 0 && j >= 0) {
			const act = P[s * layerSize + i * N + j];
			if (act === ACT_LEFT) j--;
			else if (act === ACT_SKIP) {
				if (skipped !== null) skipped.push(i);
				s--;
				i--;
			} else if (act === ACT_DIAG) {
				if (positions !== null) positions.add(j);
				if (lastMatched < 0) lastMatched = j;
				firstMatched = j;
				if (i === s) {
					if (skipped !== null) for (let k = i - 1; k >= 0; k--) skipped.push(k);
					break;
				}
				i--;
				j--;
			} else if (act < 0) {
				if (positions !== null) positions.add(j);
				if (lastMatched < 0) lastMatched = j;
				firstMatched = j;
				i--;
				j = -act - 1;
			} else break;
		}
		if (lastMatched < 0) return NO_MATCH;
		if (skipped !== null) skipped.reverse();
		return {
			start: firstMatched,
			end: lastMatched + 1,
			score: bestScore,
			positions,
			skipped
		};
	}
	/**
	* Optimal Smith-Waterman fuzzy matcher (FuzzyMatchV2) ported from junegunn/fzf.
	*/
	function fuzzyMatchV2(caseSensitive, normalize, forward, input, pattern, withPos, slab, prevStart = -1, prevEnd = -1, maxSkips = 0, scoring = DEFAULT_ALGO_SCORING) {
		const M = pattern.length;
		if (M === 0) return {
			start: 0,
			end: 0,
			score: 0,
			positions: withPos ? /* @__PURE__ */ new Set() : null,
			skipped: null
		};
		const N = input.length;
		const normPattern = normalizePatternRunes(pattern, caseSensitive, normalize);
		if (maxSkips > 0 && M > 1) return fuzzyMatchV2WithSkips(caseSensitive, normalize, forward, input, normPattern, withPos, slab, prevStart, prevEnd, maxSkips, scoring);
		if (N < M) return NO_MATCH;
		const needed16 = 9 * N + 2 * N * M;
		if (slab !== null && needed16 > slab.i16.length) return fuzzyMatchV1(caseSensitive, normalize, forward, input, normPattern, withPos, prevStart, prevEnd, scoring);
		const idx = asciiFuzzyIndex(input, normPattern, caseSensitive);
		if (idx < 0) return NO_MATCH;
		let H0;
		let C0;
		let B;
		let W;
		let WS;
		let prevWordScore;
		let prevWordCol;
		let curWordScore;
		let curWordCol;
		let F;
		let T;
		let offset16 = 0;
		if (slab !== null && slab.i16.length >= 9 * N && slab.i32.length >= M + N) {
			H0 = slab.i16.subarray(0, N);
			C0 = slab.i16.subarray(N, 2 * N);
			B = slab.i16.subarray(2 * N, 3 * N);
			W = slab.i16.subarray(3 * N, 4 * N);
			WS = slab.i16.subarray(4 * N, 5 * N);
			prevWordScore = slab.i16.subarray(5 * N, 6 * N);
			prevWordCol = slab.i16.subarray(6 * N, 7 * N);
			curWordScore = slab.i16.subarray(7 * N, 8 * N);
			curWordCol = slab.i16.subarray(8 * N, 9 * N);
			offset16 = 9 * N;
			F = slab.i32.subarray(0, M);
			T = slab.i32.subarray(M, M + N);
		} else {
			H0 = new Int16Array(N);
			C0 = new Int16Array(N);
			B = new Int16Array(N);
			W = new Int16Array(N);
			WS = new Int16Array(N);
			prevWordScore = new Int16Array(N);
			prevWordCol = new Int16Array(N);
			curWordScore = new Int16Array(N);
			curWordCol = new Int16Array(N);
			F = new Int32Array(M);
			T = new Int32Array(N);
		}
		let maxScore = 0;
		let maxScorePos = 0;
		let pidx = 0;
		let lastIdx = 0;
		const pchar0 = normPattern[0];
		let pchar = pchar0;
		let prevH0 = 0;
		let prevClass = 0;
		let inGap = false;
		let wordCount = 0;
		let curWordId = -1;
		for (let pos = idx; pos < N; pos++) {
			let ch = input[pos];
			let currClass;
			if (ch <= MAX_ASCII) {
				currClass = ASCII_CHAR_CLASSES[ch];
				if (!caseSensitive && currClass === 4) ch += 32;
			} else {
				currClass = charClassOfNonAscii(ch);
				if (!caseSensitive && currClass === 4) ch = String.fromCharCode(ch).toLowerCase().charCodeAt(0);
				if (normalize) {
					ch = normalizeRune(ch);
					if (!caseSensitive && ch >= CAPITAL_A && ch <= CAPITAL_Z) ch += 32;
				}
			}
			T[pos] = ch;
			const bonus = BONUS_MATRIX[prevClass * CHAR_CLASS_COUNT + currClass];
			B[pos] = bonus;
			if (currClass > 2) {
				if (prevClass <= 2 || currClass === 4 && prevClass !== 4) {
					curWordId = wordCount++;
					WS[pos] = 1;
					prevWordScore[curWordId] = 0;
				} else WS[pos] = 0;
				W[pos] = curWordId;
			} else if (currClass === 2 && curWordId >= 0) {
				WS[pos] = 2;
				W[pos] = curWordId;
			} else {
				WS[pos] = 0;
				W[pos] = -1;
			}
			prevClass = currClass;
			if (ch === pchar) {
				if (pidx < M) {
					F[pidx] = pos;
					pidx++;
					pchar = normPattern[pidx < M ? pidx : M - 1];
				}
				lastIdx = pos;
			}
			const gapH0 = prevH0 + (inGap ? -1 : -3);
			const gapScore = gapH0 > 0 ? gapH0 : 0;
			if (ch === pchar0) {
				let score = 16 + bonus * 2;
				if (pos === 0) score += scoring.bonusTargetStart;
				if (prevStart >= 0 && pos > prevStart) score += scoring.bonusAfterPrevStart;
				if (prevEnd >= 0 && pos >= prevEnd) score += scoring.bonusAfterPrevEnd;
				if (M === 1 && (forward && score > maxScore || !forward && score >= maxScore)) {
					maxScore = score;
					maxScorePos = pos;
					if (forward && bonus === 10 && (prevStart < 0 || pos > prevStart) && (prevEnd < 0 || pos >= prevEnd)) break;
				}
				if (score >= gapScore) {
					H0[pos] = score;
					C0[pos] = 1;
					inGap = false;
					const w = W[pos];
					if (w >= 0 && score > prevWordScore[w]) {
						prevWordScore[w] = score;
						prevWordCol[w] = pos;
					}
				} else {
					H0[pos] = gapScore;
					C0[pos] = 0;
					inGap = true;
				}
			} else {
				H0[pos] = gapScore;
				C0[pos] = 0;
				inGap = true;
			}
			prevH0 = H0[pos];
		}
		if (pidx !== M) return NO_MATCH;
		if (M === 1) {
			const positions = withPos ? /* @__PURE__ */ new Set([maxScorePos]) : null;
			return {
				start: maxScorePos,
				end: maxScorePos + 1,
				score: maxScore,
				positions
			};
		}
		const f0 = F[0];
		const width = lastIdx - f0 + 1;
		const matrixSize = width * M;
		let H;
		let C;
		if (slab !== null && offset16 + 2 * matrixSize <= slab.i16.length) {
			H = slab.i16.subarray(offset16, offset16 + matrixSize);
			C = slab.i16.subarray(offset16 + matrixSize, offset16 + 2 * matrixSize);
		} else {
			H = new Int16Array(matrixSize);
			C = new Int16Array(matrixSize);
		}
		for (let i = 0; i < width; i++) {
			H[i] = H0[f0 + i];
			C[i] = C0[f0 + i];
		}
		for (let rowIdx = 1; rowIdx < M; rowIdx++) {
			const f = F[rowIdx];
			const pcharRow = normPattern[rowIdx];
			const rowOffset = rowIdx * width;
			const prevRowOffset = rowOffset - width;
			let inGapRow = false;
			for (let w = 0; w < wordCount; w++) curWordScore[w] = 0;
			H[rowOffset + f - f0 - 1] = 0;
			for (let col = f; col <= lastIdx; col++) {
				const j0 = col - f0;
				const curCell = rowOffset + j0;
				const diagCell = prevRowOffset + j0 - 1;
				let s1 = 0;
				let consecutive = 0;
				const s2 = H[curCell - 1] + (inGapRow ? -1 : -3);
				if (T[col] === pcharRow) {
					s1 = H[diagCell] + 16;
					let b = B[col];
					const fromJump = C[diagCell] < 0;
					consecutive = (fromJump ? 1 : C[diagCell]) + 1;
					if (consecutive > 1) {
						const fb = B[col - consecutive + 1];
						if (b >= 8 && b > fb) consecutive = 1;
						else {
							if (4 > b) b = 4;
							if (fb > b) b = fb;
						}
					}
					let matchScore = s1 + b + (fromJump && WS[col] === 0 ? scoring.scoreConsecutiveAfterJump : 0);
					let jumpedFrom = -1;
					const w = W[col];
					const ws = WS[col];
					if (ws !== 0) {
						const jumpWord = ws === 1 ? w - 1 : w;
						if (jumpWord >= 0) {
							const prevBest = prevWordScore[jumpWord];
							const prevCol = prevWordCol[jumpWord];
							if (prevBest > 0 && prevCol < col) {
								const prevC = C[prevRowOffset + prevCol - f0];
								const jumpPenalty = prevC > 1 ? scoring.scoreNextWordJumpConsecutive + (prevC - 2) * scoring.scoreNextWordJumpConsecutiveExt : scoring.scoreNextWordJump;
								const jumpScore = prevBest + 16 + B[col] + jumpPenalty;
								if (jumpScore > matchScore) {
									matchScore = jumpScore;
									jumpedFrom = prevCol;
								}
							}
						}
					}
					if (matchScore < s2) {
						s1 = matchScore;
						consecutive = 0;
					} else {
						s1 = matchScore;
						if (jumpedFrom >= 0) consecutive = -(jumpedFrom + 1);
						if (w >= 0 && matchScore > curWordScore[w]) {
							curWordScore[w] = matchScore;
							curWordCol[w] = col;
						}
					}
				}
				C[curCell] = consecutive;
				inGapRow = s1 < s2;
				const best = s1 > s2 ? s1 : s2;
				const score = best > 0 ? best : 0;
				H[curCell] = score;
				if (rowIdx === M - 1 && (forward && score > maxScore || !forward && score >= maxScore)) {
					maxScore = score;
					maxScorePos = col;
				}
			}
			const tmpScore = prevWordScore;
			prevWordScore = curWordScore;
			curWordScore = tmpScore;
			const tmpCol = prevWordCol;
			prevWordCol = curWordCol;
			curWordCol = tmpCol;
		}
		const positions = withPos ? /* @__PURE__ */ new Set() : null;
		let i = M - 1;
		let j = maxScorePos;
		let preferMatch = true;
		while (true) {
			const I = i * width;
			const j0 = j - f0;
			const s = H[I + j0];
			const s1 = i > 0 && j >= F[i] ? H[I - width + j0 - 1] : 0;
			const s2 = j > F[i] ? H[I + j0 - 1] : 0;
			if (s > s1 && (s > s2 || s === s2 && preferMatch)) {
				if (positions !== null) positions.add(j);
				if (i === 0) break;
				const cVal = C[I + j0];
				if (cVal < 0) {
					i--;
					j = -cVal - 1;
					preferMatch = true;
					continue;
				}
				i--;
			}
			const nextRowIdx = I + width + j0 + 1;
			preferMatch = C[I + j0] > 1 || nextRowIdx < matrixSize && C[nextRowIdx] > 0;
			j--;
		}
		return {
			start: j,
			end: maxScorePos + 1,
			score: maxScore,
			positions
		};
	}
	function createChunkBitmap() {
		return /* @__PURE__ */ new Uint32Array(4);
	}
	function setBitmapBit(bitmap, index) {
		bitmap[index >>> 5] |= 1 << (index & 31);
	}
	function isBitmapEmpty(bitmap) {
		return (bitmap[0] | bitmap[1] | bitmap[2] | bitmap[3]) === 0;
	}
	var ChunkCache = class {
		chunks = /* @__PURE__ */ new Map();
		maxKeysPerChunk;
		constructor(maxKeysPerChunk = 128) {
			this.maxKeysPerChunk = maxKeysPerChunk;
		}
		lookup(chunkIdx, key) {
			return this.chunks.get(chunkIdx)?.get(key);
		}
		/**
		* Find the cached bitmap for the longest prefix or suffix of `key`.
		* Because fuzzy matching is monotonic under substring extension, any item matching
		* `key` is guaranteed to match every prefix and suffix of `key`.
		*/
		search(chunkIdx, key) {
			const chunkMap = this.chunks.get(chunkIdx);
			if (!chunkMap || key.length <= 1) return;
			for (let len = key.length - 1; len >= 1; len--) {
				const prefix = chunkMap.get(key.slice(0, len));
				if (prefix !== void 0) return prefix;
				const suffix = chunkMap.get(key.slice(key.length - len));
				if (suffix !== void 0) return suffix;
			}
		}
		add(chunkIdx, key, bitmap) {
			if (key.length === 0) return;
			let chunkMap = this.chunks.get(chunkIdx);
			if (!chunkMap) {
				chunkMap = /* @__PURE__ */ new Map();
				this.chunks.set(chunkIdx, chunkMap);
			}
			if (chunkMap.has(key)) chunkMap.delete(key);
			else if (chunkMap.size >= this.maxKeysPerChunk) {
				const oldestKey = chunkMap.keys().next().value;
				if (oldestKey !== void 0) chunkMap.delete(oldestKey);
			}
			chunkMap.set(key, bitmap);
		}
		clear() {
			this.chunks.clear();
		}
		get size() {
			let total = 0;
			for (const chunkMap of this.chunks.values()) total += chunkMap.size;
			return total;
		}
	};
	var SCORE_UNMATCHED_CHAR = -.2;
	var LAZY_SKIP_NORM_THRESHOLD = .5;
	var DEFAULT_V2_SCORING = {
		...DEFAULT_ALGO_SCORING,
		scoreUnmatchedChar: SCORE_UNMATCHED_CHAR,
		minTermLenForSkip: 5,
		lazySkipNormThreshold: LAZY_SKIP_NORM_THRESHOLD
	};
	function maxSkipsForTerm(termLen, minLen = 5) {
		return termLen >= minLen ? 1 : 0;
	}
	var FinderResult = class {
		item;
		positions;
		start;
		end;
		lastStart;
		lastEnd;
		matched;
		score;
		basic_score;
		touched;
		scoring;
		constructor(item, scoring = DEFAULT_V2_SCORING) {
			this.item = item;
			this.scoring = scoring;
			this.positions = /* @__PURE__ */ new Set();
			this.start = item.name.length;
			this.end = 0;
			this.lastStart = -1;
			this.lastEnd = -1;
			this.matched = 0;
			this.score = 0;
			this.basic_score = 0;
			this.touched = false;
		}
		reset() {
			this.positions.clear();
			this.start = this.item.name.length;
			this.end = 0;
			this.lastStart = -1;
			this.lastEnd = -1;
			this.matched = 0;
			this.score = 0;
			this.basic_score = 0;
			this.touched = false;
		}
		merge(result) {
			const indexMap = this.item.indexMap;
			if (result.positions !== null) for (const pos of result.positions) this.positions.add(indexMap ? indexMap[pos] ?? pos : pos);
			this.start = this.start < result.start ? this.start : result.start;
			this.end = this.end > result.end ? this.end : result.end;
			this.lastStart = result.start;
			this.lastEnd = result.end;
			this.score += result.score;
			if (result.score > 0) this.matched += 1;
		}
		getNormScore(value) {
			return this.#normScore(value, this.score);
		}
		#goodScore(terms) {
			const concat_value = terms.join("");
			const token_count = terms.length;
			const len = concat_value.length;
			const orderBonus = (token_count - 1) * (this.scoring.bonusAfterPrevStart + this.scoring.bonusAfterPrevEnd);
			return (16 * len + 10 * (len - 1) + 10 * (token_count + 1) + this.scoring.bonusTargetStart + orderBonus) * 10;
		}
		#badScore(terms) {
			const len = terms.join("").length;
			return (16 * len + -3 * (len - 1)) * 10;
		}
		#normScore(value, score) {
			const terms = BuildTerms(value);
			const good_score = this.#goodScore(terms);
			const bad_score = this.#badScore(terms);
			return (score - bad_score) / (good_score - bad_score);
		}
	};
	var CustomFzfV2 = class {
		items;
		default_entries;
		cache = new ChunkCache();
		skipCache = new ChunkCache();
		scoring;
		lastUsedSkipFallback = false;
		chunkCount;
		slab = makeSlab();
		_dirty = [];
		constructor(itemList, scoring) {
			this.scoring = {
				...DEFAULT_V2_SCORING,
				...scoring
			};
			const items = new Array(itemList.length);
			const entries = new Array(itemList.length);
			for (let idx = 0; idx < itemList.length; idx++) {
				const name = itemList[idx];
				const { normalized, indexMap } = NormalizeNameWithMap(name);
				const item = {
					index: idx,
					name,
					normalized,
					indexMap,
					runes: strToRunes(normalized)
				};
				items[idx] = item;
				entries[idx] = new FinderResult(item, this.scoring);
			}
			this.items = items;
			this.default_entries = entries;
			this.chunkCount = Math.ceil(items.length / 128);
		}
		setScoringConfig(update) {
			const prevMinLen = this.scoring.minTermLenForSkip;
			Object.assign(this.scoring, update);
			if (this.scoring.minTermLenForSkip !== prevMinLen) this.skipCache.clear();
		}
		dispose() {
			this.cache.clear();
			this.skipCache.clear();
		}
		clearCache() {
			this.cache.clear();
			this.skipCache.clear();
		}
		matchTermInChunk(chunkIdx, termKey, pattern, candidateMask, saveToCache, usePrevPos, maxSkips, targetCache, outMask) {
			outMask[0] = 0;
			outMask[1] = 0;
			outMask[2] = 0;
			outMask[3] = 0;
			const base = chunkIdx * 128;
			const chunkLen = Math.min(128, this.items.length - base);
			let anyMatched = false;
			if (candidateMask !== null) for (let w = 0; w < 4; w++) {
				let word = candidateMask[w];
				while (word !== 0) {
					const lowBit = word & -word;
					const bit = 31 - Math.clz32(lowBit);
					const localIdx = w << 5 | bit;
					word ^= lowBit;
					if (localIdx >= chunkLen) continue;
					const itemIdx = base + localIdx;
					let prevStart = -1;
					let prevEnd = -1;
					if (usePrevPos) {
						const prev = this.default_entries[itemIdx];
						prevStart = prev.lastStart;
						prevEnd = prev.lastEnd;
					}
					const match = fuzzyMatchV2(false, true, true, this.items[itemIdx].runes, pattern, true, this.slab, prevStart, prevEnd, maxSkips, this.scoring);
					if (match.start >= 0) {
						setBitmapBit(outMask, localIdx);
						anyMatched = true;
						this.recordMatch(itemIdx, match);
					}
				}
			}
			else for (let localIdx = 0; localIdx < chunkLen; localIdx++) {
				const itemIdx = base + localIdx;
				const match = fuzzyMatchV2(false, true, true, this.items[itemIdx].runes, pattern, true, this.slab, -1, -1, maxSkips, this.scoring);
				if (match.start >= 0) {
					setBitmapBit(outMask, localIdx);
					anyMatched = true;
					this.recordMatch(itemIdx, match);
				}
			}
			if (saveToCache) targetCache.add(chunkIdx, termKey, new Uint32Array(outMask));
			return anyMatched;
		}
		recordMatch(itemIdx, match) {
			const target = this.default_entries[itemIdx];
			if (!target.touched) {
				target.touched = true;
				this._dirty.push(target);
			}
			target.merge(match);
		}
		runSearchPass(terms, patterns, cacheKeys, useSkips) {
			for (const entry of this._dirty) entry.reset();
			this._dirty.length = 0;
			const activeMask = createChunkBitmap();
			const nextMask = createChunkBitmap();
			const intersectMask = createChunkBitmap();
			for (let chunkIdx = 0; chunkIdx < this.chunkCount; chunkIdx++) {
				const term0 = cacheKeys[0];
				const skips0 = useSkips ? maxSkipsForTerm(patterns[0].length, this.scoring.minTermLenForSkip) : 0;
				const cache0 = skips0 > 0 ? this.skipCache : this.cache;
				const exact0 = cache0.lookup(chunkIdx, term0);
				const candidate0 = exact0 ?? cache0.search(chunkIdx, term0) ?? null;
				if (candidate0 !== null && isBitmapEmpty(candidate0)) {
					if (exact0 === void 0) cache0.add(chunkIdx, term0, createChunkBitmap());
					continue;
				}
				if (!this.matchTermInChunk(chunkIdx, term0, patterns[0], candidate0, exact0 === void 0, false, skips0, cache0, activeMask)) continue;
				for (let t = 1; t < cacheKeys.length; t++) {
					const termKey = cacheKeys[t];
					const skipsT = useSkips ? maxSkipsForTerm(patterns[t].length, this.scoring.minTermLenForSkip) : 0;
					const cacheT = skipsT > 0 ? this.skipCache : this.cache;
					const cachedMask = cacheT.lookup(chunkIdx, termKey) ?? cacheT.search(chunkIdx, termKey);
					let maskToUse = activeMask;
					if (cachedMask !== void 0) {
						intersectMask[0] = activeMask[0] & cachedMask[0];
						intersectMask[1] = activeMask[1] & cachedMask[1];
						intersectMask[2] = activeMask[2] & cachedMask[2];
						intersectMask[3] = activeMask[3] & cachedMask[3];
						if (isBitmapEmpty(intersectMask)) break;
						maskToUse = intersectMask;
					}
					if (!this.matchTermInChunk(chunkIdx, termKey, patterns[t], maskToUse, false, true, skipsT, cacheT, nextMask)) break;
					activeMask[0] = nextMask[0];
					activeMask[1] = nextMask[1];
					activeMask[2] = nextMask[2];
					activeMask[3] = nextMask[3];
				}
			}
			const filtered_entries = this._dirty.filter((e) => e.matched === terms.length);
			let queryLen = 0;
			for (const term of terms) queryLen += term.length;
			const penaltyFactor = -this.scoring.scoreUnmatchedChar * 10;
			for (const entry of filtered_entries) {
				const scaled = entry.score * 10;
				const unmatched = entry.item.normalized.length - queryLen;
				const penalty = unmatched > 0 && penaltyFactor > 0 ? Math.round(unmatched * penaltyFactor) : 0;
				entry.score = scaled > penalty ? scaled - penalty : 1;
			}
			filtered_entries.sort((a, b) => {
				if (a.score !== b.score) return b.score - a.score;
				if (a.item.normalized.length !== b.item.normalized.length) return a.item.normalized.length - b.item.normalized.length;
				return a.start - b.start;
			});
			return filtered_entries;
		}
		/**
		* Multi-term fuzzy search using per-chunk bitmap caching (inspired by junegunn/fzf).
		* Runs a fast 0-skip pass first, and lazily falls back to 1-skip typo tolerance only when
		* no exact match exists or the top exact match's normalized score is below LAZY_SKIP_NORM_THRESHOLD.
		*/
		extendedFind(input, limit = 1e3) {
			this.lastUsedSkipFallback = false;
			const terms = BuildTerms(input);
			if (terms.length === 0) return [];
			const patterns = terms.map((t) => normalizePatternRunes(strToRunes(t), false, true));
			const cacheKeys = patterns.map((p) => String.fromCharCode(...p));
			const exactEntries = this.runSearchPass(terms, patterns, cacheKeys, false);
			let hasSkipEligibleTerm = false;
			for (const p of patterns) if (maxSkipsForTerm(p.length, this.scoring.minTermLenForSkip) > 0) {
				hasSkipEligibleTerm = true;
				break;
			}
			if (hasSkipEligibleTerm && (exactEntries.length === 0 || exactEntries[0].getNormScore(input) < this.scoring.lazySkipNormThreshold)) {
				this.lastUsedSkipFallback = true;
				return this.runSearchPass(terms, patterns, cacheKeys, true).slice(0, limit);
			}
			return exactEntries.slice(0, limit);
		}
		/**
		* Full search: runs multi-term matching with positional order bonuses applied
		* directly inside fuzzyMatchV2 (no secondary concatenated pass required).
		*/
		find(value) {
			const entries = this.extendedFind(value);
			for (const entry of entries) entry.basic_score = entry.score;
			return entries;
		}
	};
	function EscapeHtml(str) {
		return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
	}
	function HighlightName(name, positions) {
		let label = "";
		let inMark = false;
		for (let j = 0; j < name.length; ++j) {
			const matched = positions.has(j);
			if (matched && !inMark) {
				label += "<mark>";
				inMark = true;
			} else if (!matched && inMark) {
				label += "</mark>";
				inMark = false;
			}
			label += EscapeHtml(name[j]);
		}
		if (inMark) label += "</mark>";
		return label;
	}
	function FzfAmqAwesomplete(input, o, scrollable) {
		console.log("AmqAwesomeplete init");
		o.autoFirst = true;
		o.filter = (text, input) => {
			const escaped = input.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
			return RegExp(escaped, "i").test(text);
		};
		Awesomplete.call(this, input, o);
		this.searchId = 0;
		this.currentSubList = null;
		this.o = o;
		this.customFzf = o.customFzf ?? new CustomFzfV2(this.o.list);
		this.currentQuery = "";
		this.$ul = $(this.ul);
		if (scrollable) {
			const $input = $(input);
			const $awesompleteList = $input.parent().find("ul");
			$awesompleteList.perfectScrollbar({ suppressScrollX: true });
			const onOpen = () => {
				$awesompleteList.perfectScrollbar("update");
				$awesompleteList[0].scrollTop = 0;
			};
			this._onAwesompleteOpen = onOpen;
			$input.on("awesomplete-open", onOpen);
		}
		const create = function(tag, attrs) {
			const element = document.createElement(tag);
			for (const i in attrs) {
				const val = attrs[i];
				if (i in element) element[i] = val;
				else element.setAttribute(i, val);
			}
			return element;
		};
		this.item = function(text, item_id) {
			return create("li", {
				innerHTML: text,
				"role": "option",
				"aria-selected": "false",
				"id": "awesomplete_list_" + this.count + "_item_" + item_id
			});
		};
	}
	function FzfEvaluate() {
		if (this.once_disable_evaluate) {
			this.once_disable_evaluate = false;
			return;
		}
		const me = this;
		const value = this.input.value;
		if (value.length < this.minChars) {
			this.close({ reason: "nomatches" });
			this.status.textContent = "No results found";
			return;
		}
		this.searchId++;
		$("#qpAnswerInputLoadingContainer").removeClass("hide");
		this.index = -1;
		this.$ul.children("li").remove();
		const handlePassedSuggestions = (me) => {
			this.suggestions = this.suggestions.slice(0, this.maxItems);
			for (let i = this.suggestions.length - 1; i >= 0; i--) {
				const suggestion = this.suggestions[i].label;
				me.ul.insertBefore(me.item(suggestion, i), me.ul.firstChild);
			}
			if (this.ul.children.length === 0) {
				this.status.textContent = "No results found";
				this.close({ reason: "nomatches" });
			} else {
				this.open();
				this.status.textContent = this.ul.children.length + " results found";
			}
			$("#qpAnswerInputLoadingContainer").addClass("hide");
		};
		const normalizedValue = NormalizeName(value);
		const startTime = Date.now();
		const entries = this.customFzf.find(normalizedValue);
		const timeTaken = Date.now() - startTime;
		if (timeTaken > 100) console.log("fzf search took long time:", timeTaken, "ms");
		const fzf_suggestions = [];
		for (let i = 0; i < entries.length && i < this.maxItems; ++i) {
			const entry = entries[i];
			const name = entry.item.name;
			const label = HighlightName(name, entry.positions);
			let norm_score = entry.getNormScore(normalizedValue);
			norm_score = Math.min(1, norm_score);
			norm_score = Math.max(0, norm_score);
			const html = "<span style=\"color:hsl(" + 120 * (norm_score * norm_score) + ", 60%, 80%);\">" + label + "</span>";
			const suggestion = new Suggestion([html, name]);
			fzf_suggestions.push(suggestion);
		}
		this.suggestions = fzf_suggestions;
		handlePassedSuggestions(me);
	}
	function cleanupFzfAwesompleteListeners(instance) {
		if (instance._onAwesompleteOpen) {
			$(instance.input).off("awesomplete-open", instance._onAwesompleteOpen);
			instance._onAwesompleteOpen = void 0;
		}
	}
	var CustomAutocomplete = class {
		name = "Custom Autocomplete";
		options;
		_enabled = false;
		_FZFAwesomeplete;
		_originEvaluate;
		_originCreateNewInstance;
		_customCreateNewInstance;
		_cachedList = null;
		_cachedListLength = -1;
		_cachedMatchMethod = null;
		_cachedFzf = null;
		constructor() {
			this.options = new Options({ title: this.name });
			this.options.push(new CheckboxOption({
				name: "autoFirst",
				inputId: "amqtbCustomAutocompleteAutoFirst",
				label: "Auto select the first matched answer",
				offset: 0,
				saveIn: "Script",
				defaultValue: false
			}));
			this.options.push(new CheckboxOption({
				name: "redo",
				inputId: "amqtbCustomAutocompleteRedo",
				label: "Can redo after select a answer",
				offset: 0,
				saveIn: "Script",
				defaultValue: false,
				description: "Can use Ctrl-Z to return to the last input even if a answer was selected.(Disable this if any Compatibility issues)"
			}));
			this.options.push(new RadioOption({
				name: "matchMethod",
				inputId: "amqtbCustomAutocompleteMatchMethod",
				label: "Match Algorithm",
				saveIn: "Script",
				offset: 0,
				choices: [
					{
						label: "Origin(AMQ)",
						value: "Origin"
					},
					{
						label: "FZF (Original)",
						value: "FZF"
					},
					{
						label: "FZF (Custom)",
						value: "FZF_V2"
					}
				],
				defaultValue: "Origin"
			}));
			this._FZFAwesomeplete = FzfAmqAwesomplete;
			this._FZFAwesomeplete.prototype = Object.create(AmqAwesomeplete.prototype);
			this._FZFAwesomeplete.prototype.constructor = FzfAmqAwesomplete;
			this._FZFAwesomeplete.prototype.evaluate = FzfEvaluate;
			this._FZFAwesomeplete.prototype.destroy = function() {
				cleanupFzfAwesompleteListeners(this);
				if (typeof AmqAwesomeplete.prototype.destroy === "function") AmqAwesomeplete.prototype.destroy.call(this);
			};
			this._originEvaluate = AmqAwesomeplete.prototype.evaluate;
			this._originCreateNewInstance = autoCompleteController.createNewInstance;
			this._customCreateNewInstance = (...args) => {
				const acc = autoCompleteController;
				const $input = args[0];
				const autoFirst = this.options.get("autoFirst").getValue();
				const redoOpt = this.options.get("redo").getValue();
				const matchMethod = this.options.get("matchMethod").getValue();
				console.log("[Custom Autocomplete] Do custom createNewInstance()");
				let instance;
				let returnValue;
				if (matchMethod === "Origin") {
					const prevLen = acc.awesomepleteInstances.length;
					returnValue = this._originCreateNewInstance.apply(acc, args);
					instance = returnValue ?? (acc.awesomepleteInstances.length > prevLen ? acc.awesomepleteInstances[acc.awesomepleteInstances.length - 1] : void 0);
				} else if (matchMethod === "FZF" || matchMethod === "FZF_V2") {
					instance = new this._FZFAwesomeplete($input[0], {
						list: acc.list,
						minChars: 1,
						maxItems: 25,
						customFzf: this.getCustomFzf(acc.list, matchMethod)
					}, true);
					acc.awesomepleteInstances.push(instance);
					returnValue = instance;
				}
				if (!instance) return returnValue;
				if (redoOpt) {
					instance.once_disable_evaluate = false;
					instance.replace = function(suggestion) {
						this.input.focus();
						this.input.select();
						this.once_disable_evaluate = true;
						if (typeof this.searchId === "number") this.searchId++;
						document.execCommand("insertText", false, suggestion.value);
						setTimeout(() => {
							this.once_disable_evaluate = false;
						}, 0);
					};
				}
				instance.autoFirst = autoFirst;
				return returnValue;
			};
			this.options.get("autoFirst").input.on("click", () => {
				let opt = this.options.get("autoFirst").getValue();
				for (let instance of autoCompleteController.awesomepleteInstances) instance.autoFirst = opt;
			});
			this.options.get("redo").input.on("click", () => {
				this.updateAutoComplete();
			});
			this.options.get("matchMethod").input.on("change", () => {
				this.updateAutoComplete();
			});
		}
		enable() {
			this._enabled = true;
			const originEvaluate = this._originEvaluate;
			AmqAwesomeplete.prototype.evaluate = function(...evalArgs) {
				if (this.once_disable_evaluate) {
					this.once_disable_evaluate = false;
					return;
				}
				return originEvaluate.apply(this, evalArgs);
			};
			autoCompleteController.createNewInstance = this._customCreateNewInstance;
			this.updateAutoComplete();
		}
		disable() {
			this._enabled = false;
			AmqAwesomeplete.prototype.evaluate = this._originEvaluate;
			autoCompleteController.createNewInstance = this._originCreateNewInstance;
			this.updateAutoComplete();
		}
		enabled() {
			return this._enabled;
		}
		getCustomFzf(list, matchMethod) {
			if (!this._cachedFzf || this._cachedList !== list || this._cachedListLength !== list.length || this._cachedMatchMethod !== matchMethod) {
				this._cachedFzf?.dispose();
				this._cachedList = list;
				this._cachedListLength = list.length;
				this._cachedMatchMethod = matchMethod;
				this._cachedFzf = matchMethod === "FZF" ? new CustomFzf(list) : new CustomFzfV2(list);
			}
			return this._cachedFzf;
		}
		updateAutoComplete() {
			if (autoCompleteController.version !== null || autoCompleteController.awesomepleteInstances.length > 0) autoCompleteController.newList();
		}
	};
	function main() {
		onStartPageLoaded(() => {
			registerPlugin(new CustomAutocomplete());
		});
	}
	$(main);
})();
