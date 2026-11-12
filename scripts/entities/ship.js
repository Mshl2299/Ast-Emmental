// Represents a Player Ship, including movement and rendering logic

// TODO: decouple more
import { canvas, ctx } from "../dom.js";
import { UI_DEFAULTS } from "../ui/ui.js";
import { AUDIO } from "../audio.js";
import { keys } from "../game/input.js"
import { drawCircle } from "../utils.js";
import { SPRITES_PATH, SKINS_MAP } from "../ui/skins.js";
import { STATE } from "../game/state.js";
import { storeShipSkin, retrieveUnlocks } from "../persistence.js";

const EXPLOSION_PATH = "assets/sprites/BlueExplosionSS.png";

const SHIP_CONFIG = {
    baseWidth: 64,
    baseHeight: 64,
    ssWidth: 67,
    ssHeight: 66,
}

class Ship {
    // Construct a Ship object given parameters as JSON, centered on the canvas.
    // Requires valid skinId (key of SKINS_MAP) and speed
    constructor({
        skinId, speed,
        width = SHIP_CONFIG.baseWidth, height = SHIP_CONFIG.baseHeight,
        spriteWidth = SHIP_CONFIG.ssWidth, spriteHeight = SHIP_CONFIG.ssHeight,
        showHitbox = false, allSkinsUnlocked = false,
    } = {}) {
        this.currentSkin = skinId;
        this.image = new Image();
        this.image.src = SPRITES_PATH + SKINS_MAP[skinId].spriteSheet;

        this.width = width;
        this.height = height;
        this.spriteWidth = spriteWidth;
        this.spriteHeight = spriteHeight;

        this.x = canvas.width / 2 - this.width / 2;
        this.y = canvas.height / 2 - this.height / 2;
        this.radius = this.width / 2;

        this.speed = speed;
        this.vx = 0;
        this.vy = 0;
        this.showHitbox = showHitbox;
        this.allSkinsUnlocked = allSkinsUnlocked;

        this.frameX = 0;
        this.frameY = 0;
        this.immunity = false;
        this.exploding = false;
        this.explosionInterval = null;
        this.explosionFrame = 1;
    }

    // Sets current skin given string (key of SKINS_MAP, ie 'alpha') if unlocked or config allows
    // and updates actual ship image TODO: refactor out of ship
    changeSkin(skinId) {
        retrieveUnlocks();

        if (STATE.unlocks.includes(skinId) || this.allSkinsUnlocked) {
            this.currentSkin = skinId;
            this.image.src = SPRITES_PATH + SKINS_MAP[this.currentSkin].spriteSheet;
            storeShipSkin(this.currentSkin);
            AUDIO.playSFX('click');
        }
    }

    // Prevents ship from triggering collisions with anything for duration ms
    setImmune(duration) {
        this.immunity = true;
        setTimeout(() => { this.immunity = false; }, duration);
    }

    // Renders the ship on the canvas, given source and destination parameters.
    draw(sX, sY, sW, sH, dX, dY, dW, dH) {
        if (this.showHitbox) drawCircle('rgb(255,255,255,0.5)', this);
        ctx.drawImage(this.image, sX, sY, sW, sH, dX, dY, dW, dH);
    }

    updateSpriteDirection(up, down, left, right) {
        if (up) {
            if (left) { this.frameX = 3; this.frameY = 1; }
            else if (right) { this.frameX = 0; this.frameY = 1; }
            else { this.frameX = 0; this.frameY = 0; }
        } else if (down) {
            if (left) { this.frameX = 2; this.frameY = 1; }
            else if (right) { this.frameX = 1; this.frameY = 1; }
            else { this.frameX = 2; this.frameY = 0; }
        } else if (left) {
            this.frameX = 3; this.frameY = 0;
        } else if (right) {
            this.frameX = 1; this.frameY = 0;
        }
    }

    resetDimensions() {
        this.width = 64;
        this.height = 64;
        this.spriteWidth = 67;
        this.spriteHeight = 66;
        this.frameX = 0;
        this.frameY = 0;
    }

    resetExplosion() {
        if (this.explosionInterval) {
            clearInterval(this.explosionInterval);
            this.explosionInterval = null;
        }
    }

    reset() {
        this.resetDimensions();
        this.x = canvas.width / 2 - this.width / 2;
        this.y = canvas.height / 2 - this.height / 2;
        this.vx = 0;
        this.vy = 0;
        this.resetExplosion();
    }

    resetSkin() {
        this.changeSkin('alpha');
    }

    // Moves the ship to the left of the canvas to see skin changes real-time
    displayOnSide() {
        this.resetDimensions();
        this.x = 100;
        this.y = canvas.height / 2 - this.height / 2;
        this.vx = 0;
        this.vy = 0;
        this.resetExplosion();
    }

    // Moves (x,y) position of ship and changes sprite to rotate
    move() {
        const up = Boolean(keys["w"] || keys["arrowup"]);
        const down = Boolean(keys["s"] || keys["arrowdown"]);
        const left = Boolean(keys["a"] || keys["arrowleft"]);
        const right = Boolean(keys["d"] || keys["arrowright"]);
        const swapLayer = (Boolean(keys[" "]) && !Boolean(STATE.previousKeys[" "]));

        if (swapLayer) {
            STATE.layer = (STATE.layer + 1) % 2;
        }

        let inputX = Number(right) - Number(left);
        let inputY = Number(down) - Number(up);
        const inputLength = Math.hypot(inputX, inputY);

        if (inputLength > 0) {
            inputX /= inputLength;
            inputY /= inputLength;

            this.updateSpriteDirection(up, down, left, right);

            const acceleration = this.speed * 0.18;
            this.vx += inputX * acceleration;
            this.vy += inputY * acceleration;
        }

        // Slow down gradually when no longer accelerating.
        const friction = 0.96;
        this.vx *= friction;
        this.vy *= friction;

        // Cap total speed, including diagonal drift.
        const currentSpeed = Math.hypot(this.vx, this.vy);
        if (currentSpeed > this.speed) {
            const scale = this.speed / currentSpeed;
            this.vx *= scale;
            this.vy *= scale;
        }

        this.x += this.vx;
        this.y += this.vy;

        // Keep the ship inside the playable area and stop drift into a boundary.
        const minY = UI_DEFAULTS.SCOREBOARD_HEIGHT;
        const maxX = canvas.width - this.width;
        const maxY = canvas.height - this.height;

        if (this.x < 0) {
            this.x = 0;
            this.vx = 0;
        } else if (this.x > maxX) {
            this.x = maxX;
            this.vx = 0;
        }

        if (this.y < minY) {
            this.y = minY;
            this.vy = 0;
        } else if (this.y > maxY) {
            this.y = maxY;
            this.vy = 0;
        }

        STATE.previousKeys = { ...keys };
    }

    // Changes ship sprite to an explosion and sets interval to auto cycle frames.
    startExplosion() {
        this.image.src = EXPLOSION_PATH;
        this.width = 256;
        this.height = 256;
        this.spriteWidth = 259;
        this.spriteHeight = 258;

        this.frameX = 0;
        this.frameY = 0;
        this.exploding = true;

        if (!this.explosionInterval) {
            this.explosionInterval = setInterval(() => {
                this.explosionFrame++;
                if (this.explosionFrame >= 10) this.explosionFrame = 0;

                this.frameX = this.explosionFrame % 5;
                this.frameY = Math.floor(this.explosionFrame / 5);
            }, 100);
        }
    }
}

export { Ship };