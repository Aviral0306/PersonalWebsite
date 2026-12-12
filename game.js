
const {
    Engine,
    Runner,
    Bodies,
    Body,
    Composite,
    Events
} = Matter;

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const playButton = document.getElementById("playButton");
const gameControls = document.getElementById("gameControls");

const PLAYER_WIDTH = 64;
const PLAYER_HEIGHT = 64;

const MOVE_SPEED = 7;
const SPRINT_SPEED = 12;
const ACCELERATION = 0.2;
const DECELERATION = 0.35;
const JUMP_SPEED = 14;

const DEBUG = false;

const playerSprite = new Image();
playerSprite.src = "assets/PlayerAnimation.png";

const COLUMNS = 2;
const ROWS = 2;
const FRAME_WIDTH = 32;
const FRAME_HEIGHT = 32;
const WALK_FRAMES = 4;
const ANIM_SPEED = 100;

let currentFrame = 0;
let lastFrameTime = 0;

let facing = 1;

const engine = Engine.create();
const world = engine.world;
const runner = Runner.create();

const DEFAULT_CATEGORY = 0x0001; // Ground and walls
const ONE_WAY_CATEGORY = 0x0002; // One-way HTML platforms

engine.gravity.y = 1;

let playing = false;
let platforms = [];
let walls = [];
let worldHeight = 0;
let animationFrame;

const keys = {};

const player = Bodies.rectangle(100, 100, PLAYER_WIDTH, PLAYER_HEIGHT, {
    restitution: 0,
    inertia: Infinity,
    friction: 0,
    frictionStatic: 0,
    frictionAir: 0.01,
    collisionFilter: {
        category: DEFAULT_CATEGORY,
        mask: DEFAULT_CATEGORY | ONE_WAY_CATEGORY
    }
});

Composite.add(world, player);

function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;

    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function getDocumentRect(element) {
    const rect = element.getBoundingClientRect();

    return {
        x: rect.left + window.scrollX,
        y: rect.top + window.scrollY,
        width: rect.width,
        height: rect.height
    };
}

function addPlatform(rect) {
    if (rect.width < 1 || rect.height < 1) return;

    const platform = Bodies.rectangle(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
        rect.width,
        Math.max(rect.height, 4),
        {
            isStatic: true,
            friction: 0,
            frictionStatic: 0,
            restitution: 0,
            collisionFilter: {
                category: ONE_WAY_CATEGORY
            }
        }
    );


    Composite.add(world, platform);
    platforms.push(platform);
}

function createTextPlatform(element) {
    const range = document.createRange();

    range.selectNodeContents(element);

    const rectangles = Array.from(range.getClientRects());

    rectangles.forEach(rect => {
        addPlatform({
            x: rect.left + window.scrollX,
            y: rect.top + window.scrollY,
            width: rect.width,
            height: rect.height
        });
    });
}

function createPlatforms() {
    platforms.forEach(platform => {
        Composite.remove(world, platform);
    });

    walls.forEach(wall => {
        Composite.remove(world, wall);
    });

    platforms = [];
    walls = [];

    const elements = document.querySelectorAll(".platform");

    elements.forEach(element => {
        if (element.matches(".text-platform")) {
            createTextPlatform(element);
        } else {
            addPlatform(getDocumentRect(element));
        }
    });


    worldHeight = document.documentElement.scrollHeight;

    const ground = Bodies.rectangle(
        window.innerWidth / 2,
        worldHeight - 5,
        window.innerWidth,
        10,
        { isStatic: true }
    );

    Composite.add(world, ground);
    platforms.push(ground);

    const leftWall = Bodies.rectangle(
        -25,
        worldHeight / 2,
        50,
        worldHeight + 1000,
        { isStatic: true }
    );

    const rightWall = Bodies.rectangle(
        window.innerWidth + 25,
        worldHeight / 2,
        50,
        worldHeight + 1000,
        { isStatic: true }
    );

    walls.push(leftWall, rightWall);
    Composite.add(world, walls);
}

function spawnPlayer() {
    const spawn = document.getElementById("spawn");
    const rect = getDocumentRect(spawn);

    Body.setPosition(player, {
        x: rect.x + rect.width / 2,
        y: rect.y - PLAYER_HEIGHT / 2 - 5
    });

    Body.setVelocity(player, {
        x: 0,
        y: 0
    });

    facing = 1;

    window.scrollTo(0, 0);
}

function isGrounded() {
    if (player.velocity.y < -0.5) {
        return false;
    }

    for (const platform of platforms) {
        const feet = player.bounds.max.y;
        const platformTop = platform.bounds.min.y;

        const horizontalOverlap =
            player.bounds.max.x > platform.bounds.min.x &&
            player.bounds.min.x < platform.bounds.max.x;

        const touchingGround =
            Math.abs(feet - platformTop) < 5;

        if (horizontalOverlap && touchingGround) {
            return true;
        }
    }

    return false;
}

document.addEventListener("keydown", event => {
    if (!playing) return;

    if (event.code === "Escape") {
        stopGame();
        return;
    }

    if (document.activeElement.matches(
        "input, textarea, button, a, select, video"
    )) {
        return;
    }

    keys[event.code] = true;

    if ([
        "Space",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight"
    ].includes(event.code)) {
        event.preventDefault();
    }

    if (
        (
            event.code === "Space" ||
            event.code === "KeyW" ||
            event.code === "ArrowUp"
        ) &&
        !event.repeat &&
        isGrounded()
    ) {
        Body.setVelocity(player, {
            x: player.velocity.x,
            y: -JUMP_SPEED
        });
    }

    if (event.code === "KeyR") {
        spawnPlayer();
    }
});

document.addEventListener("keyup", event => {
    keys[event.code] = false;
});

function clearKeys() {
    Object.keys(keys).forEach(key => {
        keys[key] = false;
    });
}

window.addEventListener("blur", clearKeys);

Events.on(engine, "beforeUpdate", () => {
    const feet = player.bounds.max.y;
    const prevFeet = feet - player.velocity.y;

    for (const platform of platforms) {
        if (platform.collisionFilter.category !== ONE_WAY_CATEGORY) continue;

        const platformTop = platform.bounds.min.y;

        if (player.velocity.y >= 0 && prevFeet <= platformTop + 6) {
            platform.collisionFilter.mask = DEFAULT_CATEGORY;
        } else {
            platform.collisionFilter.mask = 0;
        }
    }

    if (!playing) return;

    let direction = 0;

    if (keys.KeyD || keys.ArrowRight) {
        direction += 1;
    }

    if (keys.KeyA || keys.ArrowLeft) {
        direction -= 1;
    }

    if (direction !== 0) {
        facing = direction;
    }

    const speed = keys.ShiftLeft || keys.ShiftRight
        ? SPRINT_SPEED
        : MOVE_SPEED;

    const targetVelocity = direction * speed;

    const smoothing = direction === 0
        ? DECELERATION
        : ACCELERATION;

    const newVelocity = player.velocity.x +
        (targetVelocity - player.velocity.x) * smoothing;

    Body.setVelocity(player, {
        x: newVelocity,
        y: Math.min(player.velocity.y, 20)
    });
});



function updateCamera() {
    const playerScreenY = player.position.y - window.scrollY;

    const upperLimit = window.innerHeight * 0.25;
    const lowerLimit = window.innerHeight * 0.75;

    if (
        playerScreenY > lowerLimit ||
        playerScreenY < upperLimit
    ) {
        const targetScroll =
            player.position.y - window.innerHeight / 2;

        const difference = targetScroll - window.scrollY;

        window.scrollTo(
            0,
            window.scrollY + difference * 0.12
        );
    }
}

function drawPlayer() {
    const x = player.position.x - window.scrollX;
    const y = player.position.y - window.scrollY;

    const isWalking = Math.abs(player.velocity.x) > 0.5 && isGrounded();

    if (isWalking) {
        const now = performance.now();
        const currentAnimSpeed = (keys.ShiftLeft || keys.ShiftRight) ? ANIM_SPEED * 0.65 : ANIM_SPEED;

        if (now - lastFrameTime > currentAnimSpeed) {
            // Fixed: Uses WALK_FRAMES to match your variable at the top
            currentFrame = (currentFrame + 1) % WALK_FRAMES;
            lastFrameTime = now;
        }
    } else {
        currentFrame = 0;
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.imageSmoothingEnabled = false;

    if (playerSprite.complete && playerSprite.naturalWidth > 0) {
        // Automatically calculates exact frame size from PlayerAnimation.png
        const frameWidth = playerSprite.naturalWidth / COLUMNS;
        const frameHeight = playerSprite.naturalHeight / ROWS;

        const col = currentFrame % COLUMNS;
        const row = Math.floor(currentFrame / COLUMNS);

        const sourceX = col * frameWidth;
        const sourceY = row * frameHeight;

        const scale = Math.min(
            PLAYER_WIDTH / frameWidth,
            PLAYER_HEIGHT / frameHeight
        );
        const spriteWidth = frameWidth * scale;
        const spriteHeight = frameHeight * scale;

        ctx.drawImage(
            playerSprite,
            sourceX, sourceY, frameWidth, frameHeight,
            -spriteWidth / 2, PLAYER_HEIGHT / 2 - spriteHeight, spriteWidth, spriteHeight
        );
    } else {
        ctx.fillStyle = "#7ebdff";
        ctx.fillRect(
            -PLAYER_WIDTH / 2,
            -PLAYER_HEIGHT / 2,
            PLAYER_WIDTH,
            PLAYER_HEIGHT
        );
    }

    ctx.restore();
}




function drawPlatforms() {
    ctx.strokeStyle = "#ff4444";
    ctx.lineWidth = 1;
    ctx.fillStyle = "rgba(255, 68, 68, 0.08)";

    platforms.forEach(platform => {
        const x = platform.bounds.min.x - window.scrollX;
        const y = platform.bounds.min.y - window.scrollY;

        const width =
            platform.bounds.max.x - platform.bounds.min.x;

        const height =
            platform.bounds.max.y - platform.bounds.min.y;

        ctx.fillRect(x, y, width, height);
        ctx.strokeRect(x, y, width, height);
    });
}

function renderGame() {
    if (!playing) return;

    ctx.clearRect(
        0,
        0,
        window.innerWidth,
        window.innerHeight
    );

    if (player.position.y > worldHeight + 100) {
        spawnPlayer();
    }

    updateCamera();

    if (DEBUG) {
        drawPlatforms();
    }

    drawPlayer();

    animationFrame = requestAnimationFrame(renderGame);
}

function startGame() {
    if (playing) return;

    playing = true;

    document.body.classList.add("playing");
    document.documentElement.classList.add("playing");

    playButton.textContent = "Exit game";
    gameControls.hidden = false;

    playButton.blur();

    clearKeys();
    resizeCanvas();
    createPlatforms();
    spawnPlayer();

    Runner.run(runner, engine);

    renderGame();
}

function stopGame() {
    if (!playing) return;

    playing = false;

    Runner.stop(runner);
    cancelAnimationFrame(animationFrame);

    document.body.classList.remove("playing");
    document.documentElement.classList.remove("playing");

    playButton.textContent = "Play mode";
    gameControls.hidden = true;

    clearKeys();
}

playButton.addEventListener("click", () => {
    if (playing) {
        stopGame();
    } else {
        startGame();
    }
});

window.addEventListener("resize", () => {
    if (!playing) return;

    resizeCanvas();
    createPlatforms();
    spawnPlayer();
});

const observer = new ResizeObserver(() => {
    if (!playing) return;

    createPlatforms();
});

observer.observe(document.querySelector("main"));
