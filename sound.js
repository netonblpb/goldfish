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

        // Список файлов для предзагрузки
        const files = [
            'sounds/door_open.ogg',
            'sounds/stone_move.ogg',
            'sounds/exit.ogg',
            'sounds/mine_explode.ogg',
            'sounds/water_step.ogg'
        ];

        files.forEach(url => {
            fetch(url)
            .then(res => {
                if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
                return res.arrayBuffer();
            })
            .then(data => {
                if (data.byteLength === 0) {
                    throw new Error("Файл пустой!");
                }
                return this.ctx.decodeAudioData(data);
            })
            .then(buffer => {
                const name = url.split('/').pop().replace('.ogg', '');

                if (!(buffer instanceof AudioBuffer)) {
                    return;
                }

                this.buffers[name] = buffer;
                // Лог загрузки убран
            })
            .catch(err => {
                console.error(`SoundEngine: Ошибка загрузки ${url}:`, err);
            });
        });
    },

    play(name, volume = 1.0) {
        if (!this.enabled) {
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
        return this.enabled;
    }
};

window.addEventListener('load', () => {
    SoundEngine.init();
});
