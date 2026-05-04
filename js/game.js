// ========== 贪吃蛇游戏逻辑 ==========

(function () {
    // === DOM 元素 ===
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const scoreEl = document.getElementById('score');
    const highScoreEl = document.getElementById('highScore');
    const gameOverlay = document.getElementById('gameOverlay');
    const overlayTitle = document.getElementById('overlayTitle');
    const overlaySubtitle = document.getElementById('overlaySubtitle');
    const overlayBtn = document.getElementById('overlayBtn');
    const difficultyFill = document.getElementById('difficultyFill');
    const difficultyLabel = document.getElementById('difficultyLabel');
    const mobileControls = document.getElementById('mobileControls');
    const btnUp = document.getElementById('btnUp');
    const btnDown = document.getElementById('btnDown');
    const btnLeft = document.getElementById('btnLeft');
    const btnRight = document.getElementById('btnRight');
    const btnCenter = document.getElementById('btnCenter');

    // === 常量 ===
    const GRID_SIZE = 20;
    const BASE_SPEED = 150;    // 基础速度 (ms/帧) - 值越小越快
    const SPEED_STEP = 12;     // 每升一级减少的毫秒数
    const MIN_SPEED = 50;      // 最快速度上限
    const LEVEL_UP_SCORE = 5;  // 每吃几个食物升一级

    // === Canvas 尺寸计算 ===
    function resizeCanvas() {
        const wrapper = document.getElementById('canvasWrapper');
        const maxWidth = Math.min(wrapper.clientWidth - 24, 500);
        const size = Math.floor(maxWidth / GRID_SIZE) * GRID_SIZE;
        canvas.width = size;
        canvas.height = size;
    }

    // === 游戏状态 ===
    const STATE = { IDLE: 'idle', PLAYING: 'playing', GAMEOVER: 'gameover' };
    let gameState = STATE.IDLE;
    let snake = [];
    let food = { x: 0, y: 0 };
    let direction = { x: 1, y: 0 };
    let nextDirection = { x: 1, y: 0 };
    let score = 0;
    let highScore = 0;
    let speed = BASE_SPEED;
    let level = 1;
    let lastUpdate = 0;
    let animFrameId = null;
    let particles = [];
    let frameCount = 0;
    let gridPulse = 0;

    // === 本地存储 ===
    function loadHighScore() {
        try {
            const saved = localStorage.getItem('snake_game_high_score');
            return saved ? parseInt(saved, 10) : 0;
        } catch (e) {
            return 0;
        }
    }

    function saveHighScore(val) {
        try {
            localStorage.setItem('snake_game_high_score', val.toString());
        } catch (e) {
            // 存储不可用
        }
    }

    // === 初始化 / 重置 ===
    function initGame() {
        const cols = Math.floor(canvas.width / GRID_SIZE);
        const rows = Math.floor(canvas.height / GRID_SIZE);
        const midX = Math.floor(cols / 2);
        const midY = Math.floor(rows / 2);

        snake = [
            { x: midX, y: midY },
            { x: midX - 1, y: midY },
            { x: midX - 2, y: midY },
        ];
        direction = { x: 1, y: 0 };
        nextDirection = { x: 1, y: 0 };
        score = 0;
        speed = BASE_SPEED;
        level = 1;
        particles = [];
        frameCount = 0;
        gridPulse = 0;

        spawnFood();
        updateUI();
    }

    function spawnFood() {
        const cols = Math.floor(canvas.width / GRID_SIZE);
        const rows = Math.floor(canvas.height / GRID_SIZE);
        const snakeSet = new Set(snake.map(s => `${s.x},${s.y}`));

        // 如果蛇占满了整个棋盘
        if (snakeSet.size >= cols * rows) {
            food = { x: -1, y: -1 };
            return;
        }

        let pos;
        do {
            pos = {
                x: Math.floor(Math.random() * cols),
                y: Math.floor(Math.random() * rows),
            };
        } while (snakeSet.has(`${pos.x},${pos.y}`));

        food = pos;
    }

    // === 游戏流程 ===
    function startGame() {
        initGame();
        gameState = STATE.PLAYING;
        hideOverlay();
        lastUpdate = performance.now();
        if (!animFrameId) {
            animFrameId = requestAnimationFrame(gameLoop);
        }
    }

    function endGame() {
        gameState = STATE.GAMEOVER;
        if (score > highScore) {
            highScore = score;
            saveHighScore(highScore);
        }
        showOverlay('游戏结束', `最终得分: ${score} 分`, '再来一局');
        updateUI();
        // 继续渲染以显示最终画面
    }

    function togglePause() {
        if (gameState === STATE.PLAYING) {
            gameState = STATE.IDLE;
            showOverlay('已暂停', '按空格键继续', '继续游戏');
        }
    }

    function resumeGame() {
        gameState = STATE.PLAYING;
        hideOverlay();
        lastUpdate = performance.now();
        if (!animFrameId) {
            animFrameId = requestAnimationFrame(gameLoop);
        }
    }

    // === 覆盖层 ===
    function showOverlay(title, subtitle, btnText) {
        overlayTitle.textContent = title;
        overlaySubtitle.textContent = subtitle;
        overlayBtn.textContent = btnText;
        gameOverlay.classList.remove('hidden');
    }

    function hideOverlay() {
        gameOverlay.classList.add('hidden');
    }

    function showInitialOverlay() {
        showOverlay('🐍 贪吃蛇', '经典休闲小游戏', '开始游戏');
    }

    // === UI 更新 ===
    function updateUI() {
        scoreEl.textContent = score;
        highScoreEl.textContent = highScore;
        difficultyLabel.textContent = `Lv.${level}`;
        const pct = Math.min(((level - 1) * 20), 100);
        difficultyFill.style.width = pct + '%';

        // 分数弹跳动画
        scoreEl.classList.remove('score-pop');
        void scoreEl.offsetWidth;
        scoreEl.classList.add('score-pop');
    }

    // === 碰撞检测 ===
    function checkCollision(head) {
        const cols = Math.floor(canvas.width / GRID_SIZE);
        const rows = Math.floor(canvas.height / GRID_SIZE);

        // 墙壁碰撞
        if (head.x < 0 || head.x >= cols || head.y < 0 || head.y >= rows) {
            return true;
        }

        // 自身碰撞 (跳过头部自身)
        for (let i = 1; i < snake.length; i++) {
            if (snake[i].x === head.x && snake[i].y === head.y) {
                return true;
            }
        }

        return false;
    }

    // === 粒子系统 ===
    function spawnParticles(x, y) {
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.5;
            const speed = 1 + Math.random() * 3;
            particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 1,
                decay: 0.02 + Math.random() * 0.04,
                size: 2 + Math.random() * 3,
            });
        }
    }

    function updateParticles() {
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= p.decay;
            if (p.life <= 0) {
                particles.splice(i, 1);
            }
        }
    }

    // === 游戏更新 ===
    function update() {
        direction = { ...nextDirection };

        const head = {
            x: snake[0].x + direction.x,
            y: snake[0].y + direction.y,
        };

        // 碰撞检测
        if (checkCollision(head)) {
            endGame();
            return;
        }

        snake.unshift(head);

        // 吃食物判定
        if (head.x === food.x && head.y === food.y) {
            score++;
            spawnParticles(food.x * GRID_SIZE + GRID_SIZE / 2, food.y * GRID_SIZE + GRID_SIZE / 2);
            spawnFood();

            // 难度递增
            const newLevel = Math.floor(score / LEVEL_UP_SCORE) + 1;
            if (newLevel > level) {
                level = newLevel;
                speed = Math.max(MIN_SPEED, BASE_SPEED - (level - 1) * SPEED_STEP);
            }
        } else {
            snake.pop();
        }

        updateUI();
        gridPulse = (gridPulse + 0.1) % (Math.PI * 2);
    }

    // === 渲染 ===
    function drawGrid() {
        const w = canvas.width;
        const h = canvas.height;
        const cols = Math.floor(w / GRID_SIZE);
        const rows = Math.floor(h / GRID_SIZE);

        // 网格线
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
        ctx.lineWidth = 0.5;
        for (let x = 0; x <= cols; x++) {
            ctx.beginPath();
            ctx.moveTo(x * GRID_SIZE, 0);
            ctx.lineTo(x * GRID_SIZE, h);
            ctx.stroke();
        }
        for (let y = 0; y <= rows; y++) {
            ctx.beginPath();
            ctx.moveTo(0, y * GRID_SIZE);
            ctx.lineTo(w, y * GRID_SIZE);
            ctx.stroke();
        }
    }

    function drawSnake() {
        if (snake.length === 0) return;

        const pad = 1.5;

        // 身体 (从尾到头绘制，头部在最上面)
        for (let i = snake.length - 1; i >= 0; i--) {
            const seg = snake[i];
            const x = seg.x * GRID_SIZE + pad;
            const y = seg.y * GRID_SIZE + pad;
            const size = GRID_SIZE - pad * 2;
            const radius = 4;

            // 颜色渐变：头部亮绿 → 尾部深绿
            const t = i / Math.max(snake.length - 1, 1);
            const r = Math.floor(0 + t * 0);
            const g = Math.floor(220 + t * 35);
            const b = Math.floor(50 + t * 30);
            const alpha = 1 - t * 0.4;

            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
            ctx.shadowColor = i === 0
                ? 'rgba(0, 255, 136, 0.8)'
                : 'rgba(0, 255, 136, 0.15)';
            ctx.shadowBlur = i === 0 ? 10 : 3;

            roundRect(x, y, size, size, radius);
            ctx.fill();

            // 头部亮光
            if (i === 0) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
                ctx.shadowColor = 'transparent';
                ctx.shadowBlur = 0;
                roundRect(x + 2, y + 2, size * 0.4, size * 0.4, 2);
                ctx.fill();
            }

            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
        }
    }

    function drawFood() {
        if (food.x < 0) return;

        const cx = food.x * GRID_SIZE + GRID_SIZE / 2;
        const cy = food.y * GRID_SIZE + GRID_SIZE / 2;
        const baseSize = GRID_SIZE / 2 - 2;
        const pulse = Math.sin(gridPulse * 3 + frameCount * 0.1) * 2;
        const size = baseSize + pulse;

        // 外发光
        ctx.fillStyle = 'rgba(255, 71, 87, 0.3)';
        ctx.shadowColor = 'rgba(255, 71, 87, 0.8)';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(cx, cy, size + 2, 0, Math.PI * 2);
        ctx.fill();

        // 主体
        ctx.fillStyle = '#ff4757';
        ctx.shadowColor = 'rgba(255, 71, 87, 1)';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(cx, cy, size, 0, Math.PI * 2);
        ctx.fill();

        // 高光
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(cx - size * 0.25, cy - size * 0.25, size * 0.35, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
    }

    function drawParticles() {
        for (const p of particles) {
            ctx.fillStyle = `rgba(255, 215, 0, ${p.life})`;
            ctx.shadowColor = `rgba(255, 215, 0, ${p.life})`;
            ctx.shadowBlur = 4;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
    }

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 背景
        ctx.fillStyle = '#0a0a1a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        drawGrid();
        drawFood();
        drawSnake();
        drawParticles();
    }

    function roundRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    // === 游戏循环 ===
    function gameLoop(timestamp) {
        if (gameState === STATE.PLAYING) {
            if (timestamp - lastUpdate >= speed) {
                update();
                lastUpdate = timestamp;
                frameCount++;
            }
            updateParticles();
        }

        render();

        if (gameState === STATE.GAMEOVER || gameState === STATE.IDLE) {
            // 继续渲染但停止更新逻辑
            updateParticles();
            if (particles.length > 0) {
                render();
            }
        }

        animFrameId = requestAnimationFrame(gameLoop);
    }

    // === 输入处理 ===
    function changeDirection(dx, dy) {
        if (gameState !== STATE.PLAYING) return;

        // 防止反向
        if (dx === -direction.x && dy === -direction.y && snake.length > 1) return;
        // 防止原地不动 (同方向)
        if (dx === direction.x && dy === direction.y) return;

        nextDirection = { x: dx, y: dy };
    }

    // 键盘事件
    document.addEventListener('keydown', function (e) {
        // 防止方向键滚动页面
        const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' ',
            'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyP'];
        if (keys.includes(e.code)) {
            e.preventDefault();
        }

        switch (e.code) {
            case 'ArrowUp': case 'KeyW':
                changeDirection(0, -1);
                break;
            case 'ArrowDown': case 'KeyS':
                changeDirection(0, 1);
                break;
            case 'ArrowLeft': case 'KeyA':
                changeDirection(-1, 0);
                break;
            case 'ArrowRight': case 'KeyD':
                changeDirection(1, 0);
                break;
            case 'Space':
                if (gameState === STATE.IDLE) {
                    if (score === 0 && snake.length <= 3) {
                        startGame();
                    } else {
                        resumeGame();
                    }
                } else if (gameState === STATE.PLAYING) {
                    togglePause();
                } else if (gameState === STATE.GAMEOVER) {
                    initGame();
                    startGame();
                }
                break;
        }
    });

    // 触摸滑动
    let touchStartX = 0;
    let touchStartY = 0;
    let touchHandled = false;

    canvas.addEventListener('touchstart', function (e) {
        if (e.touches.length === 1) {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            touchHandled = false;
        }
    }, { passive: true });

    canvas.addEventListener('touchmove', function (e) {
        if (touchHandled || gameState !== STATE.PLAYING) return;

        const dx = e.touches[0].clientX - touchStartX;
        const dy = e.touches[0].clientY - touchStartY;
        const threshold = 30;

        if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
            if (Math.abs(dx) > Math.abs(dy)) {
                changeDirection(dx > 0 ? 1 : -1, 0);
            } else {
                changeDirection(0, dy > 0 ? 1 : -1);
            }
            touchHandled = true;
        }
    }, { passive: true });

    // 手机端虚拟按键
    btnUp.addEventListener('pointerdown', function (e) { e.preventDefault(); changeDirection(0, -1); });
    btnDown.addEventListener('pointerdown', function (e) { e.preventDefault(); changeDirection(0, 1); });
    btnLeft.addEventListener('pointerdown', function (e) { e.preventDefault(); changeDirection(-1, 0); });
    btnRight.addEventListener('pointerdown', function (e) { e.preventDefault(); changeDirection(1, 0); });
    btnCenter.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (gameState === STATE.PLAYING) {
            togglePause();
        } else {
            if (gameState === STATE.GAMEOVER) initGame();
            startGame();
        }
    });

    // 覆盖层按钮
    overlayBtn.addEventListener('click', function () {
        if (gameState === STATE.GAMEOVER) initGame();
        else if (gameState === STATE.IDLE && score === 0 && snake.length <= 3) initGame();
        startGame();
    });

    // 窗口大小变化
    window.addEventListener('resize', function () {
        const prevW = canvas.width;
        const prevH = canvas.height;
        resizeCanvas();
        // 如果画布大小变化了，重新计算蛇的位置以避免出界
        if (canvas.width !== prevW || canvas.height !== prevH) {
            const maxCols = Math.floor(canvas.width / GRID_SIZE);
            const maxRows = Math.floor(canvas.height / GRID_SIZE);
            let needReset = false;
            for (const seg of snake) {
                if (seg.x >= maxCols || seg.y >= maxRows) {
                    needReset = true;
                    break;
                }
            }
            if (needReset && gameState === STATE.PLAYING) {
                endGame();
            }
        }
    });

    // 检测是否为触摸设备，显示/隐藏虚拟按键
    function checkTouchDevice() {
        const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        mobileControls.classList.toggle('sm:hidden', !isTouch);
    }

    // === 启动 ===
    function boot() {
        highScore = loadHighScore();
        resizeCanvas();
        initGame();
        checkTouchDevice();
        showInitialOverlay();
        gameState = STATE.IDLE;
        animFrameId = requestAnimationFrame(gameLoop);
        updateUI();
    }

    boot();
})();
