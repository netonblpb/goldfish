// ============ КОНСТАНТЫ И НАСТРОЙКИ ============
const TILE = 32;
const DIRS = [{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}];
const DIR_NAMES = { up: 0, right: 1, down: 2, left: 3 };
const turnCW  = d => (d + 1) % 4;
const turnCCW = d => (d + 3) % 4;
const turn180 = d => (d + 2) % 4;
const FISH_ANIM_SPEED = 0.15;
const ENEMY_STEP_DUR  = 0.1;
const PLAYER_STEP_DUR = 0.1;
const STONE_ANIM_DUR  = 0.15;
const STONE_SPIN_TURNS = 1;
const TURN_ANIM_DUR   = 0.1;
const EXPLOSION_DUR   = 0.35;
const AUTO_NEXT_DELAY = 1.5;
const CRAB_TILT_MAX = 0.15;
const CRAB_IDLE_BOB_SPEED = 2.0;
const JELLY_FRAME_DUR = 0.4;
const WEED_FRAME_DUR  = 0.5;
const WEED_PHASE_STEP = 0.15;
const CHAIN_DELAY = 0.12;
const JELLY_PULSE_SPEED = 3.0;
const JELLY_SCALE_MIN = 0.9;
const JELLY_SCALE_MAX = 1.1;
const MINE_TILT_MAX = 0.1;
const MINE_WOBBLE_SPEED = 4.0;
const TP_ANIM_DUR = 0.4;
const TP_ANIM_TURNS = 2;
const TP_ANIM_SPIN = TP_ANIM_TURNS * Math.PI * 2;

// ============ ЦВЕТА ============
const COLOR_FLOOR     = '#1a7a8a';
const COLOR_WALL      = '#2a4a55';
const COLOR_WEED      = '#3fbf5f';
const COLOR_JELLY_FB  = '#4fd1ff';
const COLOR_MINE      = '#e04a4a';
const COLOR_STONE_FB  = '#8a7a5a';
const COLOR_CRAB_FB   = '#e040fb';
const COLOR_BTN       = '#ffd24a';
const COLOR_DOOR_CL   = '#c46a2a';
const COLOR_DOOR_OP   = '#8b4513';

// ============ СПРАЙТЫ ============
const ASSET_DIR = './assets/';
const SPRITE_PATHS = {
    fishNeutral:   ASSET_DIR + 'fish.png',
    canvasFish:    ASSET_DIR + 'canvas-fish.png',
    fishLeft:      ASSET_DIR + 'fish-left.png',
    fishRight:     ASSET_DIR + 'fish-right.png',
    crab:          ASSET_DIR + 'crab.png',
    crabLeft:      ASSET_DIR + 'crab-left.png',
    crabRight:     ASSET_DIR + 'crab-right.png',
    stone:         ASSET_DIR + 'rock.png',
    stoneOnButton: ASSET_DIR + 'rock-on-button.png',
    stoneOnPortal: ASSET_DIR + 'rock-on-portal.png',
    jellyfish1:    ASSET_DIR + 'jellyfish-1.png',
    jellyfish2:    ASSET_DIR + 'jellyfish-2.png',
    weed1:         ASSET_DIR + 'weed-1.png',
    weed2:         ASSET_DIR + 'weed-2.png',
    bomb:          ASSET_DIR + 'bomb.png',
    bigBomb1:      ASSET_DIR + 'big-bomb-1.png',
    bigBomb2:      ASSET_DIR + 'big-bomb-2.png',
    wall:          ASSET_DIR + 'wall.png',
    button:        ASSET_DIR + 'button.png',
    doorClosed:    ASSET_DIR + 'door-closed.png',
    doorOpen:      ASSET_DIR + 'door-open.png',
    doorBroken:    ASSET_DIR + 'door-broken.png',
    portal:        ASSET_DIR + 'portal.png',
    exit:          ASSET_DIR + 'exit.png',
};
const CRAB_SPRITE_FACING = 'up';
const CRAB_PATROL_FACING = 'up';
const FISH_SPRITE_FACING = 'up';

const SPRITES = {};
function loadSprites() {
    for (const name of Object.keys(SPRITE_PATHS)) {
        const img = new Image();
        img.onload = () => { SPRITES[name] = img; };
        img.onerror = () => { console.warn('Спрайт не загружен:', SPRITE_PATHS[name]); SPRITES[name] = null; };
        img.src = SPRITE_PATHS[name];
    }
}

// ============ УГЛЫ И АНИМАЦИЯ ============
const FACING_DIR = {right:1, down:2, left:3, up:0};
function dirToAngle(dir, facing) {
    const base = FACING_DIR[facing] ?? 0;
    return ((dir - base + 4) % 4) * Math.PI / 2;
}
function shortestAngleDiff(from, to) {
    let d = to - from;
    while (d >  Math.PI) d -= 2*Math.PI;
    while (d < -Math.PI) d += 2*Math.PI;
    return d;
}
function setTargetAngle(obj, dir, facing, turnDir) {
    const newTarget = dirToAngle(dir, facing);
    let delta;
    if (!turnDir) delta = shortestAngleDiff(obj.angle, newTarget);
    else if (turnDir > 0) delta = ((newTarget - obj.angle) % (2*Math.PI) + 2*Math.PI) % (2*Math.PI);
    else delta = -(((obj.angle - newTarget) % (2*Math.PI) + 2*Math.PI) % (2*Math.PI));
    if (Math.abs(delta) < 0.001) return;
    if (Math.abs(Math.abs(delta) - 2*Math.PI) < 0.001) return;
    obj.angleStart = obj.angle;
    obj.angleTargetDelta = delta;
    obj.angleT = 0;
    // ⚠️ Поворот любой величины длится одинаково — нет двойной паузы на 180°
    obj.angleDur = TURN_ANIM_DUR;
}
function initAngle(obj, dir, facing) {
    obj.angle = dirToAngle(dir, facing);
    obj.angleStart = obj.angle;
    obj.angleTargetDelta = 0;
    obj.angleT = 1;
    obj.angleDur = TURN_ANIM_DUR;
}
function updateAngle(obj, dt) {
    if (obj.angleT < 1) {
        obj.angleT = Math.min(1, obj.angleT + dt / Math.max(0.0001, obj.angleDur));
        obj.angle = obj.angleStart + obj.angleTargetDelta * obj.angleT;
        if (obj.angleT >= 1) obj.angle = obj.angleStart + obj.angleTargetDelta;
    }
}

// ============ ПАРСЕР УРОВНЕЙ ============
function parseLevel(levelDef) {
    const lines = levelDef.ascii.split('\n');
    const w = Math.max(...lines.map(l => l.length));
    const h = lines.length;
    const tiles = [];
    const stones = [], mines = [], portals = [];
    const jellyfish = new Set();
    let player = null;
    let totalJelly = 0;
    let exit = null;

    for (let y = 0; y < h; y++) {
        tiles[y] = [];
        const line = lines[y] || '';
        for (let x = 0; x < w; x++) {
            const ch = (x < line.length) ? line[x] : ' ';
            let t = '.';

            switch (ch) {
                case ' ':
                case '=':
                    t = ' ';
                    break;

                case '#': t = '#'; break;
                case '.': t = '.'; break;
                case '*': t = '*'; jellyfish.add(x+','+y); totalJelly++; break;
                case '~': t = '~'; break;

                case 'x': t = '.'; mines.push({x, y, radius:0, exploded:false, pendingExplode:false}); break;
                case 'X': t = '.'; mines.push({x, y, radius:1, exploded:false, pendingExplode:false}); break;

                case 'O': stones.push({x, y, tpLock: false, tpAnimPhase: null, tpAnimT: 0, tpAnimTarget: null}); break;

                case '@':
                    player = {x, y, dir:0, tpLock: false, tpAnimPhase: null, tpAnimT: 0, tpAnimTarget: null};
                    t = '.';
                    break;

                case 'E':
                    exit = { x, y, active: false, justOpened: false };
                    t = '.';
                    break;
                case 'P':
                    portals.push({
                        x, y,
                        pairId: 1,
                        btnId: -1,
                        disabled: false,
                        isActive: true
                    });
                    t = '.';
                    break;
                default:
                    t = '.';
            }

            tiles[y][x] = t;
        }
    }

    const enemies = [];
    for (const e of (levelDef.enemies || [])) {
        enemies.push({
            x: e.x, y: e.y,
            dir: DIR_NAMES[e.dir] ?? 0,
            clawSide: e.clawSide ?? null,
            alive: true,
            kind: e.kind,
            tpLock: false,
            tpAnimPhase: null,
            tpAnimT: 0,
            tpAnimTarget: null
        });
    }

    const buttons = (levelDef.buttons || []).map(b => ({ x: b.x, y: b.y, doorId: b.doorId, pressed: false }));
    const doors = (levelDef.doors || []).map(d => {
        const init = d.open ?? false;
        return { x: d.x, y: d.y, doorId: d.doorId, initialState: init, open: init, broken: false };
    });

    // === НОВОЕ: Обработка Порталов ===
    if (levelDef.portals && Array.isArray(levelDef.portals) && levelDef.portals.length > 0) {

        portals.length = 0;

        for (const p of levelDef.portals) {
            if (p.x >= 0 && p.x < w && p.y >= 0 && p.y < h) {
                portals.push({
                    x: Number(p.x),
                    y: Number(p.y),
                    pairId: Number(p.pairId ?? 0),
                    btnId: Number(p.btnId ?? -1),
                    disabled: !!p.disabled,
                    isActive: false,
                    wasActiveAtStart: !p.disabled
                });
            }
        }
    }

    return {
        w, h, tiles, stones, enemies, player, mines, jellyfish, totalJelly,
        collected: 0, effects: [], buttons, doors,
        exit: exit,
        portals: portals
    };
}

function initVisual(obj) {
    obj.vx = obj.x; obj.vy = obj.y;
    obj.fromX = obj.x; obj.fromY = obj.y;
    obj.moveT = 1;
    obj.moveDur = 0;
    obj.pending = null;
    if (obj.spinAngle === undefined) obj.spinAngle = 0;
}

// ============ ЛОГИКА МИРА ============
function updateButtonsAndDoors(world) {
    // Проверяем наличие мира и хотя бы одного типа объектов
    if (!world) return;
    if (!world.buttons && !world.doors && !world.portals) return;

    const activeDoorIds = new Set();

    // Обработка кнопок (для дверей и порталов)
    if (world.buttons) {
        world.buttons.forEach(b => {
            const hasStone = world.stones.some(s => s.x === b.x && s.y === b.y);
            const id = Number(b.doorId ?? 0);
            if (hasStone) activeDoorIds.add(id);
        });
    }

    // Обработка дверей (если они есть)
    if (world.doors) {
        world.doors.forEach(d => {
            if (d.broken) return;
            const dId = Number(d.doorId ?? 0);
            const pressed = activeDoorIds.has(dId);
            const shouldBeOpen = d.initialState ? !pressed : pressed;
            if (d.open !== shouldBeOpen) {
                d.open = shouldBeOpen;
                SoundEngine.play('door_open', 0.6);
                initVisual(d);
            }
        });
    }

    // Обработка порталов
    if (world.portals) {
        world.portals.forEach(portal => {
            const wasActive = portal.isActive;

            if (portal.btnId === -1) {
                portal.isActive = !portal.disabled;
            } else {
                const btn = world.buttons
                ? world.buttons.find(b => Number(b.doorId) === Number(portal.btnId))
                : null;

                if (!btn) {
                    portal.isActive = !portal.disabled;
                } else {
                    const hasStoneOnButton = world.stones.some(s => s.x === btn.x && s.y === btn.y);

                    if (hasStoneOnButton) {
                        portal.isActive = true;
                    } else if (wasActive) {
                        portal.isActive = false;
                    } else {
                        portal.isActive = !portal.disabled;
                    }
                }
            }

            // Детект включения: false → true
            if (!wasActive && portal.isActive) {
                const st = world.stones.find(s => s.x === portal.x && s.y === portal.y);
                if (st && !st.tpLock) {
                    doTeleport(world, st, portal);
                }
            }

            // Детект выключения: true → false
            if (wasActive && !portal.isActive) {
                const st = world.stones.find(s => s.x === portal.x && s.y === portal.y);
                if (st) {
                    st.tpLock = false;
                }
            }
        });
    }
}

function doorAt(world, x, y) { return world.doors.find(d => d.x === x && d.y === y); }
function isClosedDoorAt(world, x, y) {
    const d = doorAt(world, x, y);
    return d && !d.open;
}

function inBounds(world, x, y) { return x>=0 && y>=0 && x<world.w && y<world.h; }
function tileAt(world, x, y)   { return world.tiles[y][x]; }
function stoneAt(world, x, y)  { return world.stones.find(s => s.x===x && s.y===y); }
function mineAt(world, x, y)   { return world.mines.find(m => m.x===x && m.y===y); }
function enemyAt(world, x, y)  { return world.enemies.find(e => e.alive && e.x===x && e.y===y); }
function isPlayerAt(world, x,y){ return world.player.x===x && world.player.y===y; }
function portalAt(world, x, y) {
    if (!world.portals) return null;
    return world.portals.find(p => p.x === x && p.y === y) || null;
}

function doTeleport(world, obj, fromPortal) {
    if (!world.portals) return;

    const pair = world.portals.find(p => p.pairId === fromPortal.pairId && p !== fromPortal);
    if (!pair) return;

    const isCrab = !!obj.kind;

    const occupied =
    world.stones.some(s => s.x === pair.x && s.y === pair.y) ||
    world.enemies.some(e => e.alive && e.x === pair.x && e.y === pair.y && e !== obj) ||
    (!isCrab && world.player && world.player !== obj && world.player.x === pair.x && world.player.y === pair.y);

    if (!occupied) {
        obj.tpAnimPhase = 'in';
        obj.tpAnimT = 0;
        obj.tpAnimTarget = { x: pair.x, y: pair.y };
        obj.tpAnimReverse = false;
        obj.tpLock = true;
    } else {
        obj.tpAnimPhase = 'in';
        obj.tpAnimT = 0;
        obj.tpAnimTarget = null;
        obj.tpAnimReverse = true;
        obj.tpLock = true;
    }
}

function updateTpAnim(obj, dt, world) {
    if (!obj.tpAnimPhase) return;

    obj.tpAnimT += dt / TP_ANIM_DUR;

    if (obj.tpAnimT >= 1) {
        if (obj.tpAnimPhase === 'in') {
            if (obj.tpAnimReverse) {
                // Разворот на 180° и выброс из того же портала
                if (obj.dir !== undefined) obj.dir = (obj.dir + 2) % 4;

                // Визуальный разворот
                if (world && obj === world.player) {
                    setTargetAngle(obj, obj.dir, FISH_SPRITE_FACING, 0);
                } else if (obj.kind) {
                    const facing = (obj.kind === 'patrol') ? CRAB_PATROL_FACING : CRAB_SPRITE_FACING;
                    const turnDir = (obj.kind === 'patrol') ? +1 : (obj.clawSide === 'right' ? +1 : -1);
                    setTargetAngle(obj, obj.dir, facing, turnDir);
                }

                obj.tpAnimReverse = false;
                obj.tpAnimPhase = 'out';
                obj.tpAnimT = 0;
            } else if (obj.tpAnimTarget) {
                // Перенос в парный портал
                obj.x = obj.tpAnimTarget.x;
                obj.y = obj.tpAnimTarget.y;
                obj.fromX = obj.x; obj.fromY = obj.y;
                obj.vx = obj.x; obj.vy = obj.y;
                obj.tpAnimPhase = 'out';
                obj.tpAnimT = 0;
            } else {
                obj.tpAnimPhase = null;
                obj.tpAnimT = 0;
            }
        } else {
            // Фаза 'out' завершена
            obj.tpAnimPhase = null;
            obj.tpAnimT = 0;
            obj.tpAnimTarget = null;
            obj.tpAnimReverse = false;
        }
    }
}

function isFreeForStone(world, x, y) {
    if (!inBounds(world, x, y)) return false;
    const t = tileAt(world, x, y);
    if (t === '#' || t === '~') return false;
    if (isClosedDoorAt(world, x, y)) return false;
    if (stoneAt(world, x, y)) return false;
    if (enemyAt(world, x, y)) return false;
    if (isPlayerAt(world, x, y)) return false;
    if (mineAt(world, x, y)) {
        return false;
    }
    return true;
}
function canPlayerEnter(world, x, y) {
    if (!inBounds(world, x, y)) return false;

    const t = tileAt(world, x, y);
    const exit = world.exit;

    // 2. Стандартные препятствия
    if (t === '#' || t === '~') return false; // Стены и водоросли
    if (isClosedDoorAt(world, x, y)) return false; // Закрытая дверь
    if (stoneAt(world, x, y)) return false; // Камень (его нельзя пройти, только толкнуть)
    if (enemyAt(world, x, y)) return false; // Враг

    return true;
}
function canPlayerEnterIgnoringStone(world, x, y) {
    if (!inBounds(world, x, y)) return false;
    const t = tileAt(world, x, y);
    if (t === '#' || t === '~') return false;
    if (isClosedDoorAt(world, x, y)) return false;
    if (enemyAt(world, x, y)) return false;
    return true;
}
function canEnemyEnter(world, x, y) {
    if (!inBounds(world, x, y)) return false;
    const t = tileAt(world, x, y);
    if (t === '#') return false;
    if (isClosedDoorAt(world, x, y)) return false;
    if (stoneAt(world, x, y)) return false;
    if (enemyAt(world, x, y)) return false;
    return true;
}

function collectJelly(world, x, y) {
    const key = x + ',' + y;
    if (!world.jellyfish.has(key)) return false;
    world.jellyfish.delete(key);
    world.tiles[y][x] = '.';
    return true;
}
function canStillReachGoal(world) {
    return (world.collected + world.jellyfish.size) >= world.goal;
}

// ============ ДВИЖЕНИЕ И ВЗАИМОДЕЙСТВИЕ ============
function tryMovePlayer(world, dx, dy, state) {
    if (state !== 'playing') return false;

    const p = world.player;
    if (p.tpAnimPhase) return false;
    const nx = p.x + dx, ny = p.y + dy;

    const st = stoneAt(world, nx, ny);
    const portal = portalAt(world, nx, ny);

    updateButtonsAndDoors(world);

    // --- 2. Если в клетке всё ещё камень — обычное толкание ---
    if (st && st.x === nx && st.y === ny) {
        if (!canPlayerEnterIgnoringStone(world, nx, ny)) return false;
        const stoneTargetX = nx + dx;
        const stoneTargetY = ny + dy;

        // Нельзя толкать камень на медузу
        const jellyKey = stoneTargetX + ',' + stoneTargetY;
        if (world.jellyfish.has(jellyKey)) {
            return false;
        }

        if (!isFreeForStone(world, stoneTargetX, stoneTargetY)) return false;

        st.fromX = st.x; st.fromY = st.y;
        st.x = stoneTargetX; st.y = stoneTargetY;
        const portalAtStone = portalAt(world, st.x, st.y);
        if (portalAtStone && portalAtStone.isActive && !st.tpLock) {
            doTeleport(world, st, portalAtStone);
        }
        st.moveT = 0; st.moveDur = STONE_ANIM_DUR;
        st.spinStart = 0;
        st.spinTarget = STONE_SPIN_TURNS * Math.PI * 2;
        st.tpLock = false;
        SoundEngine.play('stone_move', 0.5);

        // Движение игрока
        p.fromX = p.x; p.fromY = p.y;
        p.x = nx; p.y = ny;
        p.moveT = 0; p.moveDur = PLAYER_STEP_DUR;
        p.dir = DIRS.findIndex(d => d.x === dx && d.y === dy);
        setTargetAngle(p, p.dir, FISH_SPRITE_FACING, 0);
        SoundEngine.play('water_step', 0.3);

    } else {
        // Нет камня (или он уже улетел) — обычная проверка проходимости
        if (!canPlayerEnter(world, nx, ny)) return false;

        p.fromX = p.x; p.fromY = p.y;
        p.x = nx; p.y = ny;
        p.moveT = 0; p.moveDur = PLAYER_STEP_DUR;
        p.dir = DIRS.findIndex(d => d.x === dx && d.y === dy);
        setTargetAngle(p, p.dir, FISH_SPRITE_FACING, 0);
        SoundEngine.play('water_step', 0.3);
    }

    // --- 3. Рыбка вошла в клетку активного портала — пробуем телепорт ---
    if (portal && portal.isActive && p.x === nx && p.y === ny && !p.tpLock) {
        p.portalEntryDx = dx;
        p.portalEntryDy = dy;
        doTeleport(world, p, portal);
        //setTargetAngle(p, p.dir, FISH_SPRITE_FACING, 0);
    } else {
        p.tpLock = false; // обычный шаг — сброс флага
    }

    // --- 4. Общие проверки: мины, медузы, выход ---
    const m = mineAt(world, p.x, p.y);
    if (m) {
        explode(world, m, state);
        if (!world.player.alive) {
            return { moved: true, newState: 'dead' };
        }
        return { moved: true, newState: state };
    }

    if (collectJelly(world, p.x, p.y)) {
        world.collected++;
        if (!world.exit) {
            if (world.collected >= world.goal) {
                return { moved: true, newState: 'won' };
            }
        }
    }

    const exit = world.exit;
    if (exit && exit.x === p.x && exit.y === p.y && exit.active) {
        return { moved: true, newState: 'won' };
    }

    if (!canStillReachGoal(world)) {
        return { moved: true, newState: 'lost_goal' };
    }

    updateButtonsAndDoors(world);

    return { moved: true, newState: state };
}

function stepEnemy(world, e) {
    if (e.tpAnimPhase) return false;
    if (e.kind === 'patrol') stepPatrol(world, e);
    else stepClaw(world, e);
}
function stepPatrol(world, e) {
    if (e.tpAnimPhase) return false;
    const fwd = e.dir;
    const nx = e.x + DIRS[fwd].x, ny = e.y + DIRS[fwd].y;
    if (canEnemyEnter(world, nx, ny)) startEnemyMove(e, nx, ny);
    else {
        e.dir = turn180(fwd);
        e.moveT = 1;
        setTargetAngle(e, e.dir, CRAB_PATROL_FACING, +1);
    }
}
function stepClaw(world, e) {
    if (e.tpAnimPhase) return false;
    const fwd      = e.dir;
    const clawDir  = (e.clawSide === 'right') ? turnCW(fwd)  : turnCCW(fwd);
    const otherDir = (e.clawSide === 'right') ? turnCCW(fwd) : turnCW(fwd);
    const backDir  = turn180(fwd);
    const order = [fwd, clawDir, otherDir, backDir];
    const clawTurnDir = (e.clawSide === 'right') ? +1 : -1;

    for (const d of order) {
        const nx = e.x + DIRS[d].x, ny = e.y + DIRS[d].y;
        if (!canEnemyEnter(world, nx, ny)) continue;
        if (d === fwd) startEnemyMove(e, nx, ny);
        else {
            e.dir = d;
            e.moveT = 1;
            setTargetAngle(e, e.dir, CRAB_SPRITE_FACING, clawTurnDir);
        }
        return;
    }
    e.moveT = 1;
}

function startEnemyMove(e, x, y) {
    e.fromX = e.x; e.fromY = e.y;
    e.pending = { x, y };
    e.moveT = 0; e.moveDur = ENEMY_STEP_DUR;
}

function finishEnemyMove(world, e, state) {
    if (!e.pending) return state;
    const { x, y } = e.pending;
    e.pending = null;
    e.x = x; e.y = y;

    const portal = portalAt(world, e.x, e.y);
    if (portal && portal.isActive && !e.tpLock) {
        doTeleport(world, e, portal);

        // Если краб переносится на клетку игрока — убить сразу
        if (e.tpAnimTarget && isPlayerAt(world, e.tpAnimTarget.x, e.tpAnimTarget.y)) {
            return 'dead';
        }

        const facing = (e.kind === 'patrol') ? CRAB_PATROL_FACING : CRAB_SPRITE_FACING;
        const turnDir = (e.kind === 'patrol') ? +1 : (e.clawSide === 'right' ? +1 : -1);
        setTargetAngle(e, e.dir, facing, turnDir);
    } else {
        e.tpLock = false;
    }

    if (isPlayerAt(world, e.x, e.y)) return 'dead';
    if (tileAt(world, e.x, e.y) === '~') world.tiles[e.y][e.x] = '.';
    if (collectJelly(world, e.x, e.y)) {
        if (!canStillReachGoal(world)) return 'lost_goal';
    }
    const m = mineAt(world, e.x, e.y);
    if (m) { explode(world, m, state); e.alive = false; }
    updateButtonsAndDoors(world);
    return state;
}

function explode(world, mine, state) {
    if (mine.exploded) return; // Уже взорвана

    mine.exploded = true;
    world.mines = world.mines.filter(m => m !== mine);

    world.effects.push({ x: mine.x, y: mine.y, t: 0, dur: EXPLOSION_DUR });
    SoundEngine.play('mine_explode', 0.8);
    const r = mine.radius;

    for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
            const x = mine.x + dx, y = mine.y + dy;
            if (!inBounds(world, x, y)) continue;

            // === ПРОВЕРКА ИГРОКА ===
            if (world.player.x === x && world.player.y === y) {
                world.player.alive = false;
            }

            // Враги
            for (const e of world.enemies) {
                if (e.alive && e.x === x && e.y === y) e.alive = false;
            }

            // Водоросли
            if (tileAt(world, x, y) === '~') world.tiles[y][x] = '.';

            // Медузы
            const key = x + ',' + y;
            if (world.jellyfish.has(key)) {
                world.jellyfish.delete(key);
                world.tiles[y][x] = '.';
            }

            // Кнопки
            world.buttons = world.buttons.filter(b => !(b.x === x && b.y === y));

            // Двери
            for (const d of world.doors) {
                if (d.x === x && d.y === y && !d.broken) {
                    d.broken = true;
                    d.open = true;
                }
            }

            // Цепная реакция мин
            for (const m of world.mines) {
                if (m === mine) continue;
                if (m.exploded || m.pendingExplode) continue;
                if (m.x === x && m.y === y) {
                    m.pendingExplode = true;
                    m.explodeAt = (window.animTime || 0) + CHAIN_DELAY;
                }
            }
        }
    }

    updateButtonsAndDoors(world);

    return state;
}

function killPlayer(state) { return 'dead'; }

// ============ ОТРИСОВКА ============
function drawAgent(ctx, px, py, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(px, py, radius, 0, Math.PI*2); ctx.fill();
}
function drawSprite(ctx, name, cellX, cellY, angle, fallbackColor, fallbackRadius, extraSpin, scale) {
    const img = SPRITES[name];
    const cx = cellX*TILE + TILE/2;
    const cy = cellY*TILE + TILE/2;
    const sc = (scale === undefined) ? 1 : scale;

    if (!img) { drawAgent(ctx, cx, cy, fallbackRadius * sc, fallbackColor); return; }

    const a = (angle || 0) + (extraSpin || 0);
    ctx.save();
    ctx.translate(cx, cy);
    if (a) ctx.rotate(a);
    if (sc !== 1) ctx.scale(sc, sc);
    ctx.drawImage(img, -TILE/2, -TILE/2, TILE, TILE);
    ctx.restore();
}

function pickCrabSprite(e) {
    if (e.clawSide === 'right') return 'crabRight';
    if (e.clawSide === 'left')  return 'crabLeft';
    return 'crab';
}
function pickWeedSprite(x, y, animTime) {
    const phase = (x + y) * WEED_PHASE_STEP;
    const frame = Math.floor((animTime + phase) / WEED_FRAME_DUR) % 2;
    const name = frame === 0 ? 'weed1' : 'weed2';
    if (SPRITES[name]) return name;
    if (SPRITES[frame === 0 ? 'weed2' : 'weed1']) return frame === 0 ? 'weed2' : 'weed1';
    return name;
}
function pickJellySprite(animTime) {
    const frame = Math.floor(animTime / JELLY_FRAME_DUR) % 2;
    const name = frame === 0 ? 'jellyfish1' : 'jellyfish2';
    if (SPRITES[name]) return name;
    if (SPRITES[frame === 0 ? 'jellyfish2' : 'jellyfish1']) return frame === 0 ? 'jellyfish2' : 'jellyfish1';
    return name;
}
function getJellyScale(animTime, x, y) {
    // Смещение фазы по координатам, чтобы медузы на поле не пульсировали синхронно как солдаты
    const offset = (x + y) * 0.5;
    const wave = Math.sin((animTime + offset) * JELLY_PULSE_SPEED);

    // Преобразуем волну [-1..1] в масштаб [MIN..MAX]
    return JELLY_SCALE_MIN + (wave + 1) / 2 * (JELLY_SCALE_MAX - JELLY_SCALE_MIN);
}
function pickBigBombSprite() {
    // Всегда возвращаем первый кадр. Анимация убрана.
    return 'bigBomb1';
}
function getMineTiltAngle(animTime, x, y) {
    const offset = (x + y) * 0.7; // Смещение фазы для разных мин
    return Math.sin((animTime + offset) * MINE_WOBBLE_SPEED) * MINE_TILT_MAX;
}

function pickFishFrame(obj, animTime) {
    // покой рыбки
    if (obj.moveT >= 1) {
        const idlePhase = Math.floor(animTime / 0.6) % 2;
        return idlePhase === 0 ? 'fishLeft' : 'fishRight';
    }

    // движение рыбки
    const swimPhase = Math.floor(animTime / 0.15) % 2;
    return swimPhase === 0 ? 'fishLeft' : 'fishRight';
}

function getCrabTiltAngle(enemy, animTime) {
    if (enemy.moveT >= 1) return 0;

    const intensity = Math.sin(enemy.moveT * Math.PI);
    let direction = 0;

    if (enemy.dir === 1) direction = 1;   // право
    else if (enemy.dir === 3) direction = -1; // лево
    else if (enemy.dir === 2) direction = 1;  // вниз
    else if (enemy.dir === 0) direction = -1; // вверх

    return intensity * CRAB_TILT_MAX * direction;
}

function drawExplosion(ctx, fx) {
    const cx = fx.x * TILE + TILE/2;
    const cy = fx.y * TILE + TILE/2;
    const t = fx.t;
    const maxR = TILE * 0.95;
    const r = maxR * Math.sqrt(t);
    const alpha = 1 - t;

    ctx.strokeStyle = `rgba(255,200,80,${alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI*2);
    ctx.stroke();

    if (t < 0.5) {
        const flashAlpha = (0.5 - t) * 2;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.9);
        grad.addColorStop(0,   `rgba(255,255,220,${flashAlpha})`);
        grad.addColorStop(0.5, `rgba(255,200,80,${flashAlpha * 0.7})`);
        grad.addColorStop(1,   `rgba(255,80,40,0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.9, 0, Math.PI*2);
        ctx.fill();
    }

    if (t > 0.1 && t < 0.7) {
        const rayAlpha = (1 - Math.abs(t - 0.4) / 0.3) * alpha;
        ctx.strokeStyle = `rgba(255,150,50,${rayAlpha})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + t * 2;
            const r1 = r * 0.6;
            const r2 = r * 1.1;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
            ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
            ctx.stroke();
        }
    }
}

function renderWorld(ctx, world, animTime, state) {
    if (!world) return;

    const offsetX = (ctx.canvas.width - world.w * TILE) / 2;
    const offsetY = (ctx.canvas.height - world.h * TILE) / 2;

    ctx.save();
    ctx.translate(offsetX, offsetY);

    for (let y = 0; y < world.h; y++) {
        for (let x = 0; x < world.w; x++) {
            if (tileAt(world, x, y) === ' ') continue;
            ctx.fillStyle = COLOR_FLOOR;
            ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        }
    }

    for (let y = 0; y < world.h; y++) {
        for (let x = 0; x < world.w; x++) {
            const t = tileAt(world, x, y);
            if (t === '#')      drawSprite(ctx, 'wall', x, y, 0, COLOR_WALL, TILE*0.5);
            else if (t === '~') drawSprite(ctx, pickWeedSprite(x, y, animTime), x, y, 0, COLOR_WEED, TILE*0.4);
            else if (t === '*') {
                const scale = getJellyScale(animTime, x, y);
                const sprName = pickJellySprite(animTime);
                const img = SPRITES[sprName];

                if (img) {
                    const cx = x * TILE + TILE / 2;
                    const cy = y * TILE + TILE / 2;

                    ctx.save();
                    ctx.translate(cx, cy);
                    ctx.scale(scale, scale);
                    ctx.drawImage(img, -TILE/2, -TILE/2, TILE, TILE);
                    ctx.restore();
                } else {
                    // Заглушка, если спрайт не загрузился
                    drawAgent(ctx, cx, cy, TILE*0.26 * scale, COLOR_JELLY_FB);
                }
            }
        }
    }

    for (const b of world.buttons) drawSprite(ctx, 'button', b.x, b.y, 0, COLOR_BTN, TILE*0.3);
    for (const d of world.doors) {
        let spr, color;
        if (d.broken)      { spr = 'doorBroken'; color = COLOR_DOOR_OP; }
        else if (d.open)   { spr = 'doorOpen';   color = COLOR_DOOR_OP; }
        else               { spr = 'doorClosed'; color = COLOR_DOOR_CL; }
        if (spr === 'doorBroken' && !SPRITES['doorBroken']) spr = 'doorOpen';
        drawSprite(ctx, spr, d.x, d.y, 0, color, TILE*0.45);
    }

    // === ОТРИСОВКА ПОРТАЛОВ (Заглушка для дебага) ===
    if (world.portals && world.portals.length > 0) {
        const time = performance.now() / 1000;

        world.portals.forEach(p => {
            ctx.save();

            if (!p.isActive) {
                ctx.filter = 'grayscale(1) brightness(0.5)';
            }

            const spin = p.isActive ? time * 3.5 : 0;
            drawSprite(ctx, 'portal', p.x, p.y, 0, '#4fd1ff', TILE*0.45, spin);

            ctx.restore();
        });
    }

    // === ОТРИСОВКА ВЫХОДА ===
    if (world.exit && world.exit.active) {
        const ex = world.exit;
        let sprName = 'exit';

        // Если нет своего спрайта, берем открытую дверь
        if (!SPRITES[sprName]) {
            sprName = 'doorOpen';
        }

        drawSprite(ctx, sprName, ex.x, ex.y, 0, '#4fd1ff', TILE*0.45);
    }

    for (const m of world.mines) {
        const tilt = getMineTiltAngle(animTime, m.x, m.y);

        if (m.radius === 1) {
            // Большая мина
            drawSprite(ctx, pickBigBombSprite(), m.x, m.y, tilt, COLOR_MINE, TILE*0.4);
        } else {
            // Малая мина
            drawSprite(ctx, 'bomb', m.x, m.y, tilt, COLOR_MINE, TILE*0.3);
        }
    }

    for (const s of world.stones) {
        const vx = Math.round(s.vx);
        const vy = Math.round(s.vy);

        const onButton = world.buttons.some(b => b.x === vx && b.y === vy);
        const onPortal = world.portals
        ? world.portals.some(p => p.x === vx && p.y === vy && p.isActive)
        : false;

        let spr = 'stone';
        if (onPortal && SPRITES['stoneOnPortal']) spr = 'stoneOnPortal';
        else if (onButton && SPRITES['stoneOnButton']) spr = 'stoneOnButton';

        const baseAngleDeg = ((s.x * 7 + s.y * 13) % 4) * 90;
        const baseAngleRad = baseAngleDeg * Math.PI / 180;
        const finalAngle = baseAngleRad + (s.spinAngle || 0);

        // Анимация телепорта
        let scale = 1;
        let extraSpin = 0;
        if (s.tpAnimPhase) {
            scale = (s.tpAnimPhase === 'in') ? (1 - s.tpAnimT) : s.tpAnimT;
            extraSpin = s.tpAnimT * TP_ANIM_SPIN;
        }

        drawSprite(ctx, spr, s.vx, s.vy, finalAngle, COLOR_STONE_FB, TILE * 0.4, extraSpin, scale);
    }

    if (state !== 'dead') {
        const fishSprName = pickFishFrame(world.player, animTime);
        const p = world.player;

        let scale = 1;
        let extraSpin = 0;
        if (p.tpAnimPhase) {
            scale = (p.tpAnimPhase === 'in') ? (1 - p.tpAnimT) : p.tpAnimT;
            extraSpin = p.tpAnimT * TP_ANIM_SPIN;
        }

        drawSprite(ctx, fishSprName, p.vx, p.vy, p.angle || 0, '#ffd24a', TILE * 0.32, extraSpin, scale);
    }

    for (const e of world.enemies) {
        if (!e.alive) continue;
        const spr = pickCrabSprite(e);

        // Базовый угол поворота + угол наклона корпуса
        const baseAngle = e.angle || 0;
        const tiltAngle = getCrabTiltAngle(e, animTime);
        const finalAngle = baseAngle + tiltAngle;

        // Анимация телепорта
        let scale = 1;
        let extraSpin = 0;
        if (e.tpAnimPhase) {
            scale = (e.tpAnimPhase === 'in') ? (1 - e.tpAnimT) : e.tpAnimT;
            extraSpin = e.tpAnimT * TP_ANIM_SPIN;
        }

        drawSprite(ctx, spr, e.vx, e.vy, finalAngle, COLOR_CRAB_FB, TILE * 0.32, extraSpin, scale);
    }

    for (const fx of world.effects) drawExplosion(ctx, fx);
    ctx.restore();
}
