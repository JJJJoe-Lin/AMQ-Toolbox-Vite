import {
    CheckboxOption,
    IPlugin,
    Options,
    onStartPageLoaded,
    registerPlugin,
} from 'amq-toolbox';
import { GM_getValue, GM_setValue } from '$';
import { AnnAnimeInfo, AnnCacheStorage, AnnClient } from './ann';

declare var Listener: any;
declare var quiz: any;

const COVER_IMAGE_ID = 'annImage';
const COVER_BLUR_IMAGE_ID = 'annBlurImage';
const EXTRA_TITLE_CLASS = 'amqtb-ann-title';
const ANN_CACHE_KEY_PREFIX = 'annCache:';

const gmAnnCache: AnnCacheStorage = {
    get: (annId) => GM_getValue<AnnAnimeInfo | undefined>(ANN_CACHE_KEY_PREFIX + annId, undefined),
    set: (annId, info) => GM_setValue(ANN_CACHE_KEY_PREFIX + annId, info),
};

class AnimeInfo implements IPlugin {
    public readonly name = 'Anime Info';
    public readonly options: Options;
    private _enabled = false;
    private readonly annClient = new AnnClient(gmAnnCache);
    private pendingController: AbortController | null = null;
    private readonly answerResultListener: any;
    private readonly playNextSongListener: any;
    private readonly quizOverListener: any;

    constructor() {
        this.options = new Options({
            title: this.name,
        });
        this.options.push(new CheckboxOption({
            name: 'showJpTitle',
            inputId: 'amqtbAnimeInfoShowJpTitle',
            label: 'Show Japanese title (JP)',
            offset: 0,
            saveIn: 'Script',
            defaultValue: true,
        }));
        this.options.push(new CheckboxOption({
            name: 'showTwTitle',
            inputId: 'amqtbAnimeInfoShowTwTitle',
            label: 'Show Traditional Chinese title (TW)',
            offset: 0,
            saveIn: 'Script',
            defaultValue: false,
        }));
        this.options.push(new CheckboxOption({
            name: 'showCover',
            inputId: 'amqtbAnimeInfoShowCover',
            label: 'Show anime cover in sound-only mode',
            offset: 0,
            saveIn: 'Script',
            defaultValue: true,
        }));

        this.answerResultListener = new Listener('answer results', (result: any) => {
            void this.onAnswerResults(result);
        });
        this.playNextSongListener = new Listener('play next song', () => {
            this.resetRound();
        });
        this.quizOverListener = new Listener('quiz over', () => {
            this.resetRound();
        });
    }

    enable(): void {
        if (this._enabled) {
            return;
        }
        this._enabled = true;
        this.answerResultListener.bindListener();
        this.playNextSongListener.bindListener();
        this.quizOverListener.bindListener();
    }

    disable(): void {
        if (!this._enabled) {
            return;
        }
        this._enabled = false;
        this.answerResultListener.unbindListener();
        this.playNextSongListener.unbindListener();
        this.quizOverListener.unbindListener();
        this.resetRound();
    }

    enabled(): boolean {
        return this._enabled;
    }

    private getOptionValue(name: string): boolean {
        return (this.options.get(name) as CheckboxOption).getValue();
    }

    private resetRound(): void {
        this.pendingController?.abort();
        this.pendingController = null;
        cleanupCoverImages();
        cleanupExtraTitles();
    }

    private async onAnswerResults(result: any): Promise<void> {
        this.resetRound();

        const showJp = this.getOptionValue('showJpTitle');
        const showTw = this.getOptionValue('showTwTitle');
        const showCover = this.getOptionValue('showCover');
        if (!showJp && !showTw && !showCover) {
            return;
        }

        const annId = Number(result?.songInfo?.annId);
        if (!Number.isFinite(annId) || annId <= 0) {
            return;
        }

        const controller = new AbortController();
        this.pendingController = controller;

        const info = await this.annClient.getAnimeInfo(annId, controller.signal);
        if (!info || controller.signal.aborted || !this._enabled) {
            return;
        }

        renderTitles(info, showJp, showTw);
        if (showCover && info.imageUrl) {
            renderCoverImages(info.imageUrl);
        }
    }
}

function cleanupExtraTitles(): void {
    document.querySelectorAll(`.${EXTRA_TITLE_CLASS}`).forEach((el) => el.remove());
}

function renderTitles(info: AnnAnimeInfo, showJp: boolean, showTw: boolean): void {
    const titleNode = document.getElementById('qpAnimeName');
    if (!titleNode) {
        return;
    }
    cleanupExtraTitles();

    const extraTitles: string[] = [];
    if (showJp && info.jpTitle) {
        extraTitles.push(info.jpTitle);
    }
    if (showTw && info.twTitle) {
        extraTitles.push(info.twTitle);
    }
    if (extraTitles.length === 0) {
        return;
    }

    for (const title of extraTitles) {
        const span = document.createElement('span');
        span.className = EXTRA_TITLE_CLASS;
        span.appendChild(document.createElement('br'));
        span.appendChild(document.createTextNode(title));
        titleNode.appendChild(span);
    }
    quiz.infoContainer.fitTextToContainer();
}

function cleanupCoverImages(): void {
    document.getElementById(COVER_IMAGE_ID)?.remove();
    document.getElementById(COVER_BLUR_IMAGE_ID)?.remove();
}

function renderCoverImages(imageUrl: string): void {
    const soundOnlyNode = document.getElementById('qpVideoSoundOnly');
    if (!soundOnlyNode?.parentNode) {
        return;
    }
    cleanupCoverImages();

    const imageNode = document.createElement('img');
    imageNode.id = COVER_IMAGE_ID;
    imageNode.src = imageUrl;
    imageNode.setAttribute('height', '100%');
    imageNode.setAttribute('style', 'z-index: -1; position: relative;');

    const blurImageNode = document.createElement('img');
    blurImageNode.id = COVER_BLUR_IMAGE_ID;
    blurImageNode.src = imageUrl;
    blurImageNode.setAttribute('width', '120%');
    blurImageNode.setAttribute(
        'style',
        'z-index: -1; position: absolute; left: -10%; top: -30%; -webkit-filter: blur(4px); filter: blur(4px);'
    );

    soundOnlyNode.parentNode.insertBefore(blurImageNode, soundOnlyNode);
    soundOnlyNode.parentNode.insertBefore(imageNode, soundOnlyNode);
}

function main() {
    onStartPageLoaded(() => {
        registerPlugin(new AnimeInfo());
    });
}

$(main);
