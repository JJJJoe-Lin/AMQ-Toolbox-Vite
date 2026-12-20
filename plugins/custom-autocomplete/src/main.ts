import {
    CheckboxOption,
    IPlugin,
    Options,
    RadioOption,
    onStartPageLoaded,
    registerPlugin
} from 'amq-toolbox';
import { CustomFzf } from './fzf';
import { CustomFzfV2 } from './fzf_v2';
import type { IFzfMatcher } from './fzf/common';
import {
    FzfAmqAwesomplete,
    FzfEvaluate,
    cleanupFzfAwesompleteListeners,
} from './FZF_AmqAwesomeplete';

// Fake AMQ object type define
interface AmqAwesomepleteConstructor {
    new (input: any, o: any, scrollable: any): any;
    prototype: any;
}
declare var AmqAwesomeplete: AmqAwesomepleteConstructor;
declare var autoCompleteController: any;

type MatchMethod = 'Origin' | 'FZF' | 'FZF_V2';

class CustomAutocomplete implements IPlugin {
    public name = 'Custom Autocomplete';
    public options;
    private _enabled = false;
    private _FZFAwesomeplete: AmqAwesomepleteConstructor;
    private _originEvaluate: (...args: any[]) => any;
    private _originCreateNewInstance: (...args: any[]) => any;
    private _customCreateNewInstance: (...args: any[]) => any;
    private _cachedList: string[] | null = null;
    private _cachedListLength = -1;
    private _cachedMatchMethod: 'FZF' | 'FZF_V2' | null = null;
    private _cachedFzf: IFzfMatcher | null = null;
    
    constructor() {
        // create options
        this.options = new Options({
            title: this.name,
        });
        this.options.push(new CheckboxOption({
            name: 'autoFirst',
            inputId: 'amqtbCustomAutocompleteAutoFirst',
            label: 'Auto select the first matched answer',
            offset: 0,
            saveIn: 'Script',
            defaultValue: false,
        }));
        this.options.push(new CheckboxOption({
            name: 'redo',
            inputId: 'amqtbCustomAutocompleteRedo',
            label: 'Can redo after select a answer',
            offset: 0,
            saveIn: 'Script',
            defaultValue: false,
            description: 'Can use Ctrl-Z to return to the last input even if a answer was selected.(Disable this if any Compatibility issues)'
        }));
        this.options.push(new RadioOption<MatchMethod>({
            name: 'matchMethod',
            inputId: 'amqtbCustomAutocompleteMatchMethod',
            label: 'Match Algorithm',
            saveIn: 'Script',
            offset: 0,
            choices: [
                {
                    label: 'Origin(AMQ)',
                    value: 'Origin',
                },
                {
                    label: 'FZF (Original)',
                    value: 'FZF',
                },
                {
                    label: 'FZF (Custom)',
                    value: 'FZF_V2',
                },
            ],
            defaultValue: 'Origin',
        }));

        // setup FZF Awesomeplete
        this._FZFAwesomeplete = FzfAmqAwesomplete as unknown as AmqAwesomepleteConstructor;
        this._FZFAwesomeplete.prototype = Object.create(AmqAwesomeplete.prototype);
        this._FZFAwesomeplete.prototype.constructor = FzfAmqAwesomplete;
        this._FZFAwesomeplete.prototype.evaluate = FzfEvaluate;
        this._FZFAwesomeplete.prototype.destroy = function (this: any) {
            cleanupFzfAwesompleteListeners(this);
            if (typeof AmqAwesomeplete.prototype.destroy === 'function') {
                AmqAwesomeplete.prototype.destroy.call(this);
            }
        };

        // backup origin evaluate & createNewInstance functions
        this._originEvaluate = AmqAwesomeplete.prototype.evaluate;
        this._originCreateNewInstance = autoCompleteController.createNewInstance;
        // setup custom createNewInstance function
        this._customCreateNewInstance = (...args: any[]) => {
            const acc = autoCompleteController;
            const $input = args[0];
            const autoFirst: boolean = this.options.get('autoFirst')!.getValue();
            const redoOpt: boolean = this.options.get('redo')!.getValue();
            const matchMethod: MatchMethod = this.options.get('matchMethod')!.getValue();

            console.log('[Custom Autocomplete] Do custom createNewInstance()');
            let instance: any;
            let returnValue: any;

            if (matchMethod === 'Origin') {
                const prevLen = acc.awesomepleteInstances.length;
                returnValue = this._originCreateNewInstance.apply(acc, args);
                instance =
                    returnValue ??
                    (acc.awesomepleteInstances.length > prevLen
                        ? acc.awesomepleteInstances[acc.awesomepleteInstances.length - 1]
                        : undefined);
            } else if (matchMethod === 'FZF' || matchMethod === 'FZF_V2') {
                instance = new this._FZFAwesomeplete($input[0],
                    {
                        list: acc.list,
                        minChars: 1,
                        maxItems: 25,
                        customFzf: this.getCustomFzf(acc.list, matchMethod),
                    },
                    true);
                acc.awesomepleteInstances.push(instance);
                returnValue = instance;
            }
            if (!instance) {
                return returnValue;
            }
            // setup replace method
            if (redoOpt) {
                instance.once_disable_evaluate = false;
                instance.replace = function (suggestion: any) {
                    (this as any).input.focus();
                    (this as any).input.select();
                    (this as any).once_disable_evaluate = true;
                    if (typeof (this as any).searchId === 'number') {
                        (this as any).searchId++;
                    }
                    document.execCommand('insertText', false, suggestion.value);
                    // Safety reset in case insertText did not trigger an input event
                    setTimeout(() => {
                        (this as any).once_disable_evaluate = false;
                    }, 0);
                };
            }
            // setup autoFirst
            instance.autoFirst = autoFirst;
            return returnValue;
        };

        // option callback
        this.options.get('autoFirst')!.input.on('click', () => {
            let opt = this.options.get('autoFirst')!.getValue();
            for (let instance of autoCompleteController.awesomepleteInstances) {
                instance.autoFirst = opt;
            }
        });
        this.options.get('redo')!.input.on('click', () => {this.updateAutoComplete()});
        this.options.get('matchMethod')!.input.on('change', () => {this.updateAutoComplete()});
    }
    enable(): void {
        this._enabled = true;
        const originEvaluate = this._originEvaluate;
        // Wrap prototype.evaluate before Awesomplete constructor binds `this.evaluate.bind(this)`
        AmqAwesomeplete.prototype.evaluate = function (this: any, ...evalArgs: any[]) {
            if (this.once_disable_evaluate) {
                this.once_disable_evaluate = false;
                return;
            }
            return originEvaluate.apply(this, evalArgs);
        };
        autoCompleteController.createNewInstance = this._customCreateNewInstance;
        this.updateAutoComplete();
    }
    disable(): void {
        this._enabled = false;
        AmqAwesomeplete.prototype.evaluate = this._originEvaluate;
        autoCompleteController.createNewInstance = this._originCreateNewInstance;
        this.updateAutoComplete();
    }
    enabled(): boolean {
        return this._enabled;
    }
    private getCustomFzf(list: string[], matchMethod: 'FZF' | 'FZF_V2'): IFzfMatcher {
        if (
            !this._cachedFzf ||
            this._cachedList !== list ||
            this._cachedListLength !== list.length ||
            this._cachedMatchMethod !== matchMethod
        ) {
            this._cachedFzf?.dispose();
            this._cachedList = list;
            this._cachedListLength = list.length;
            this._cachedMatchMethod = matchMethod;
            this._cachedFzf = matchMethod === 'FZF' ? new CustomFzf(list) : new CustomFzfV2(list);
        }
        return this._cachedFzf;
    }
    private updateAutoComplete() {
        if (autoCompleteController.version !== null || autoCompleteController.awesomepleteInstances.length > 0) {
            autoCompleteController.newList();
        }
    }
}

function main() {
    onStartPageLoaded(() => {
        registerPlugin(new CustomAutocomplete());
    });
}

$(main);
