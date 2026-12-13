// sound.js
const SoundEngine = {
    ctx: null,
    buffers: {},
    enabled: true,
    loadedCount: 0,
    totalFiles: 4,

    init() {
        if (this.ctx) return;
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();

        console.log("SoundEngine: Инициализация...");

        const files = [
            'sounds/door_open.ogg',
            'sounds/stone_move.ogg',
            'sounds/exit.ogg',
            'sounds/mine_explode.ogg'
        ];

        files.forEach(url => {
            fetch(url)
            .then(res => {
                if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
                return res.arrayBuffer();
            })
            .then(data => {
                // Проверяем, пришли ли данные вообще
                if (data.byteLength === 0) {
                    throw new Error("Файл пустой!");
                }
                return this.ctx.decodeAudioData(data);
            })
            .then(buffer => {
                const name = url.split('/').pop().replace('.ogg', '');

                // КРИТИЧЕСКАЯ ПРОВЕРКА: buffer должен быть объектом AudioBuffer
                if (!(buffer instanceof AudioBuffer)) {
                    console.error(`SoundEngine: Декодирование "${name}" вернуло НЕ AudioBuffer! Тип:`, typeof buffer);
                    return; // Не сохраняем битый буфер
                }

                this.buffers[name] = buffer;
                this.loadedCount++;
                console.log(`SoundEngine: Загружен "${name}" (${this.loadedCount}/${this.totalFiles})`);

                if (this.loadedCount === this.totalFiles) {
                    console.log("SoundEngine: Все звуки загружены!");
                }
            })
            .catch(err => {
                console.error(`SoundEngine: Ошибка полной цепочки для ${url}:`, err);
            });
        });
    },

    play(name, volume = 1.0) {
        if (!this.enabled) {
            // console.log(`SoundEngine: Звук выключен, пропуск ${name}`);
            return;
        }

        if (!this.ctx) {
            console.warn("SoundEngine: Контекст еще не создан.");
            return;
        }

        // Разблокировка при первом вызове
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().then(() => {
                console.log("SoundEngine: Контекст возобновлен.");
                this._doPlay(name, volume);
            });
        } else {
            this._doPlay(name, volume);
        }
    },

    _doPlay(name, volume) {
        if (!this.buffers[name]) {
            console.warn(`SoundEngine: Буфер "${name}" не найден! Доступные: `, Object.keys(this.buffers));
            return;
        }

        const source = this.ctx.createBufferSource();
        source.buffer = this.buffers[name];

        const gainNode = this.ctx.createGain();
        gainNode.gain.value = volume;

        source.connect(gainNode);
        gainNode.connect(this.ctx.destination);

        source.start(0);
        // console.log(`SoundEngine: Воспроизведение "${name}"`);
    },

    toggle() {
        this.enabled = !this.enabled;
        console.log(`SoundEngine: Звук ${this.enabled ? 'ВКЛ' : 'ВЫКЛ'}`);
        return this.enabled;
    }
};

window.addEventListener('load', () => {
    SoundEngine.init();
});
