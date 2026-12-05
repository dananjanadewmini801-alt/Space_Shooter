import './style.css'
import * as THREE from 'three';

// ==========================================
// 1. NOTIFICATIONS, SOUNDS & THREE.JS SETUP
// ==========================================

const gameNotification = document.getElementById('gameNotification');
const notifText = document.getElementById('notifText');

function showNotification(message) {
    notifText.innerHTML = message;
    gameNotification.classList.add('show');
    if (window.notifTimeout) clearTimeout(window.notifTimeout);
    window.notifTimeout = setTimeout(() => {
        gameNotification.classList.remove('show');
    }, 3000);
}

// --- SOUND & BGM SYSTEM ---
const AudioContext = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioContext();

const bgmAudio = new Audio('/public/bgm.mp3');
bgmAudio.loop = true;
bgmAudio.volume = 0.3;

function playSound(type) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    if (type === 'shoot') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        osc.start(); osc.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'explode') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(10, audioCtx.currentTime + 0.3);
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        osc.start(); osc.stop(audioCtx.currentTime + 0.3);
    } else if (type === 'powerup') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
        osc.frequency.setValueAtTime(1600, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.4);
        osc.start(); osc.stop(audioCtx.currentTime + 0.4);
    } else if (type === 'enemyShoot') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(600, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(200, audioCtx.currentTime + 0.15);
        gainNode.gain.setValueAtTime(0.03, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
        osc.start(); osc.stop(audioCtx.currentTime + 0.15);
    }
}

const canvas = document.querySelector('#gameCanvas');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
camera.position.z = 5;

let screenShake = 0;
function triggerShake() { screenShake = 15; }

// ==========================================
// *** 3D GAMEPLAY: BACKGROUND, SHIP & ENEMIES ***
// ==========================================

const ambientLight = new THREE.AmbientLight(0xffffff, 1);
scene.add(ambientLight);

const textureLoader = new THREE.TextureLoader();
const bgTexture = textureLoader.load('/public/background.jpg'); 
const bgGeo = new THREE.PlaneGeometry(80, 50); 
const bgMat = new THREE.MeshBasicMaterial({ map: bgTexture, depthWrite: false, transparent: true, color: 0x666666 });
window.bgMesh = new THREE.Mesh(bgGeo, bgMat);
window.bgMesh.position.z = -15; 
window.bgMesh.visible = false;  
scene.add(window.bgMesh);

window.playerShip = new THREE.Group();
scene.add(window.playerShip);
window.playerShip.position.set(0, -2, 0);
window.playerShip.visible = false; 

const shieldVisualGeo = new THREE.CircleGeometry(1.3, 32);
const shieldVisualMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.3, wireframe: true });
window.shieldVisual = new THREE.Mesh(shieldVisualGeo, shieldVisualMat);
window.playerShip.add(window.shieldVisual);
window.shieldVisual.visible = false;

window.shieldActive = false; window.shieldTimer = 0;
window.magnetActive = false; window.magnetTimer = 0;
window.isGamePlaying = false; 
window.levelCleared = false;

let activeShipSprite = null;

function loadPlayerShipSprite(imagePath) {
    if (activeShipSprite) window.playerShip.remove(activeShipSprite);
    textureLoader.load(imagePath, (texture) => {
        const spriteMaterial = new THREE.SpriteMaterial({ map: texture, transparent: true });
        activeShipSprite = new THREE.Sprite(spriteMaterial);
        activeShipSprite.scale.set(1.1, 1.1, 1); 
        window.playerShip.add(activeShipSprite);
        
        if (!window.isGamePlaying && activeShipSprite) {
            activeShipSprite.visible = false;
        }
    });
}
loadPlayerShipSprite('/public/Ship 1.png');

const enemies = [];
const enemyBullets = [];
const powerups = [];

const enemyTexture = textureLoader.load('/public/Drone10.png'); 
const enemyMaterial = new THREE.SpriteMaterial({ map: enemyTexture, transparent: true });
const gemEnemyMat = new THREE.SpriteMaterial({ map: enemyTexture, transparent: true, color: 0x38bdf8 });
const energyEnemyMat = new THREE.SpriteMaterial({ map: enemyTexture, transparent: true, color: 0x4ade80 });
const bossMat = new THREE.SpriteMaterial({ map: enemyTexture, transparent: true, color: 0xff0055 });

const enemyBulletGeo = new THREE.CapsuleGeometry(0.06, 0.3, 4, 8);
const enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });

function createEmojiTexture(emoji) {
    const canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.font = '48px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 32, 32);
    return new THREE.CanvasTexture(canvas);
}
const coinMat = new THREE.SpriteMaterial({ map: createEmojiTexture('🪙'), transparent: true });
const gemMat = new THREE.SpriteMaterial({ map: createEmojiTexture('💎'), transparent: true });
const energyMat = new THREE.SpriteMaterial({ map: createEmojiTexture('⚡'), transparent: true });
const magnetMat = new THREE.SpriteMaterial({ map: createEmojiTexture('🧲'), transparent: true });
const healthMat = new THREE.SpriteMaterial({ map: createEmojiTexture('❤️'), transparent: true });
const shieldMat = new THREE.SpriteMaterial({ map: createEmojiTexture('🛡️'), transparent: true });

function createDrop(x, y, type) {
    let mat = coinMat;
    if (type === 'gem') mat = gemMat;
    else if (type === 'energy') mat = energyMat;
    else if (type === 'health') mat = healthMat;
    else if (type === 'shield') mat = shieldMat;
    else if (type === 'magnet') mat = magnetMat;

    const mesh = new THREE.Sprite(mat);
    mesh.scale.set(0.6, 0.6, 1);
    mesh.position.set(x, y, 0);
    scene.add(mesh);
    powerups.push({ mesh: mesh, type: type });
}

function spawnEnemy() {
    if (!window.isGamePlaying || window.bossActive || window.levelCleared) return; 

    const levelElement = document.getElementById('selectedLevelNum');
    const currentLevel = levelElement ? parseInt(levelElement.innerText) : 1;

    const minEnemies = Math.floor(currentLevel / 5) + 1; 
    const maxEnemies = Math.floor(currentLevel / 3) + 2; 
    const enemyCount = Math.floor(Math.random() * (maxEnemies - minEnemies + 1)) + minEnemies; 

    for (let i = 0; i < enemyCount; i++) {
        let type = 'normal'; let mat = enemyMaterial;
        const rareChance = Math.random();
        if (rareChance > 0.95) { type = 'gem'; mat = gemEnemyMat; } 
        else if (rareChance > 0.90) { type = 'energy'; mat = energyEnemyMat; }

        const enemy = new THREE.Sprite(mat);
        const scale = (type === 'normal') ? 0.8 : 0.6; 
        enemy.scale.set(scale, scale, 1); 
        enemy.userData.type = type; 
        
        const randomX = (Math.random() - 0.5) * 10; 
        const randomY = 8 + (Math.random() * 2.5); 
        
        enemy.position.set(randomX, randomY, 0);
        scene.add(enemy);
        enemies.push(enemy);
    }
}
setInterval(spawnEnemy, 2000);

const starsGeometry = new THREE.BufferGeometry();
const starsCount = 1500;
const posArray = new Float32Array(starsCount * 3);
for(let i=0; i < starsCount * 3; i++) posArray[i] = (Math.random() - 0.5) * 60; 
starsGeometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
const starsMaterial = new THREE.PointsMaterial({ size: 0.05, color: 0xffffff });
window.starMesh = new THREE.Points(starsGeometry, starsMaterial);
scene.add(window.starMesh);

const explosions = [];
function createExplosion(x, y, colorCode) {
    playSound('explode');
    const particleCount = 25; 
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = [];

    for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = 0;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.05 + Math.random() * 0.1;
        velocities.push({ x: Math.cos(angle) * speed, y: Math.sin(angle) * speed });
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({ color: colorCode, size: 0.08, transparent: true, opacity: 1.0 });
    const points = new THREE.Points(geometry, material);
    scene.add(points);
    explosions.push({ mesh: points, velocities: velocities, life: 1.0 });
}

const keys = { ArrowLeft: false, ArrowRight: false, Space: false };
window.addEventListener('keydown', (e) => {
    if(e.code === 'ArrowLeft') keys.ArrowLeft = true;
    if(e.code === 'ArrowRight') keys.ArrowRight = true;
    if(e.code === 'Space') keys.Space = true; 
});
window.addEventListener('keyup', (e) => {
    if(e.code === 'ArrowLeft') keys.ArrowLeft = false;
    if(e.code === 'ArrowRight') keys.ArrowRight = false;
    if(e.code === 'Space') keys.Space = false; 
});

const bullets = [];
const bulletGeo = new THREE.CapsuleGeometry(0.08, 0.4, 4, 8);
const bulletMat = new THREE.MeshBasicMaterial({ color: 0x22c55e }); 
let lastShotTime = 0;

function shootBullet() {
    const data = vehicleData[currentVehicle]; 
    if(!data) return;

    const fireCooldown = 600 - (data.fireLv * 50); 
    if (Date.now() - lastShotTime < fireCooldown) return;
    lastShotTime = Date.now();

    playSound('shoot');
    let bulletCount = 1;
    if(data.bulletLv >= 4) bulletCount = 2; 
    if(data.bulletLv >= 8) bulletCount = 3; 

    for (let i = 0; i < bulletCount; i++) {
        const bullet = new THREE.Mesh(bulletGeo, bulletMat);
        let offsetX = 0;
        if(bulletCount === 2) offsetX = (i === 0) ? -0.2 : 0.2;
        if(bulletCount === 3) offsetX = (i === 0) ? -0.3 : (i === 1 ? 0 : 0.3);
        bullet.position.set(window.playerShip.position.x + offsetX, window.playerShip.position.y + 0.8, 0);
        scene.add(bullet);
        bullets.push(bullet);
    }
}

// ==========================================
// 2. UI NAVIGATION & MENUS
// ==========================================

const uiContainer = document.getElementById('uiContainer');
const hangarMenu = document.getElementById('hangarMenu');
const startBtn = document.getElementById('startBtn');

if (startBtn) {
    startBtn.addEventListener('click', () => {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        uiContainer.style.opacity = '0';
        setTimeout(() => {
            uiContainer.style.display = 'none';
            hangarMenu.style.display = 'block';
            setTimeout(() => hangarMenu.style.opacity = '1', 50);
        }, 500);
    });
}

const navItems = document.querySelectorAll('.main-nav-bar .nav-item');
const screenSections = document.querySelectorAll('.screen-section');

navItems.forEach(item => {
    item.addEventListener('click', function(e) {
        e.stopPropagation();
        const targetItem = this.closest('.nav-item');
        if (!targetItem) return;
        navItems.forEach(nav => nav.classList.remove('active'));
        targetItem.classList.add('active');
        const targetId = targetItem.getAttribute('data-target');
        screenSections.forEach(screen => { screen.style.display = (screen.id === targetId) ? 'block' : 'none'; });
        
        const actionGrid = document.querySelector('.right-action-grid');
        if (actionGrid) {
            if (targetId === 'screen-player') {
                actionGrid.style.removeProperty('display');
                actionGrid.style.display = 'grid';
            } else {
                actionGrid.style.display = 'none';
            }
        }
    });
});

const backBtn = document.getElementById('backBtn');
const exitPopup = document.getElementById('exitPopup');
const btnYes = document.getElementById('btnYes');
const btnNo = document.getElementById('btnNo');

if(backBtn) backBtn.addEventListener('click', () => exitPopup.style.display = 'flex');
if(btnNo) btnNo.addEventListener('click', () => exitPopup.style.display = 'none');
if(btnYes) {
    btnYes.addEventListener('click', () => {
        hangarMenu.style.opacity = '0';
        setTimeout(() => {
            hangarMenu.style.display = 'none'; exitPopup.style.display = 'none';
            uiContainer.style.display = 'flex'; setTimeout(() => uiContainer.style.opacity = '1', 50);
        }, 500);
    });
}

// ==========================================
// 3. SHIP SELECTION & UPGRADES
// ==========================================

const tabShips = document.getElementById('tabShips');
const tabDrones = document.getElementById('tabDrones');
const shipsContainer = document.getElementById('shipsContainer');
const dronesContainer = document.getElementById('dronesContainer');

if (tabShips && tabDrones) {
    tabShips.addEventListener('click', () => {
        tabShips.classList.add('active'); tabDrones.classList.remove('active');
        shipsContainer.style.display = 'flex'; dronesContainer.style.display = 'none';
    });
    tabDrones.addEventListener('click', () => {
        tabDrones.classList.add('active'); tabShips.classList.remove('active');
        dronesContainer.style.display = 'flex'; shipsContainer.style.display = 'none';
    });
}

const shipCards = document.querySelectorAll('.ship-card');
const previewShipName = document.getElementById('previewShipName');
const previewShipImg = document.getElementById('previewShipImg');

const powerBar = document.querySelectorAll('.right-stats-container .stat-bar > div')[0];
const speedBar = document.querySelectorAll('.right-stats-container .stat-bar > div')[1];
const titleBullet = document.getElementById('title-bullet');
const titleFire = document.getElementById('title-fire');
const titleArmor = document.getElementById('title-armor');
const barBullet = document.getElementById('bar-bullet');
const barFire = document.getElementById('bar-fire');
const barArmor = document.getElementById('bar-armor');
const btnBullet = document.getElementById('btn-bullet');
const btnFire = document.getElementById('btn-fire');
const btnArmor = document.getElementById('btn-armor');
const costBullet = document.getElementById('cost-bullet');
const costFire = document.getElementById('cost-fire');
const costArmor = document.getElementById('cost-armor');

let currentVehicle = 'SHIP 1';
let totalCoins = localStorage.getItem('spaceShooter_coins') ? parseInt(localStorage.getItem('spaceShooter_coins')) : 9000; 
let totalGems = localStorage.getItem('spaceShooter_gems') ? parseInt(localStorage.getItem('spaceShooter_gems')) : 20;

const totalCoinsDisplay = document.querySelector('.coins .res-value');
const totalGemsDisplay = document.querySelector('.diamonds .res-value') || document.querySelector('.gems .res-value');

if(totalCoinsDisplay) totalCoinsDisplay.innerText = totalCoins.toLocaleString();
if(totalGemsDisplay) totalGemsDisplay.innerText = totalGems.toLocaleString();

const vehicleData = {
    'SHIP 1': { power: '85%', speed: '60%', bulletLv: 5, fireLv: 3, armorLv: 7, bulletCost: 1000, fireCost: 2500, armorCost: 5000 },
    'SHIP 2': { power: '65%', speed: '80%', bulletLv: 4, fireLv: 5, armorLv: 5, bulletCost: 1200, fireCost: 2800, armorCost: 5200 },
    'SHIP 3': { power: '95%', speed: '45%', bulletLv: 7, fireLv: 2, armorLv: 8, bulletCost: 2000, fireCost: 2000, armorCost: 6000 },
    'SHIP 4': { power: '55%', speed: '90%', bulletLv: 3, fireLv: 7, armorLv: 4, bulletCost: 800,  fireCost: 3500, armorCost: 4000 },
    'SHIP 5': { power: '100%', speed: '70%', bulletLv: 8, fireLv: 6, armorLv: 9, bulletCost: 3000, fireCost: 4000, armorCost: 8000 },
    'DRONE 1': { power: '40%', speed: '95%', bulletLv: 2, fireLv: 8, armorLv: 3, bulletCost: 500,  fireCost: 4000, armorCost: 3000 },
    'DRONE 2': { power: '60%', speed: '85%', bulletLv: 3, fireLv: 6, armorLv: 4, bulletCost: 800,  fireCost: 3000, armorCost: 3500 },
    'DRONE 3': { power: '75%', speed: '70%', bulletLv: 5, fireLv: 5, armorLv: 5, bulletCost: 1500, fireCost: 2500, armorCost: 4500 },
    'DRONE 4': { power: '85%', speed: '55%', bulletLv: 6, fireLv: 4, armorLv: 7, bulletCost: 1800, fireCost: 2000, armorCost: 5500 },
    'DRONE 5': { power: '95%', speed: '40%', bulletLv: 8, fireLv: 3, armorLv: 8, bulletCost: 2500, fireCost: 1500, armorCost: 7000 }
};

function initPlayerStats() {
    const data = vehicleData[currentVehicle];
    window.playerMaxHealth = 50 + (data.armorLv * 20); 
    window.playerHealth = window.playerMaxHealth;
    window.shieldActive = false; window.shieldTimer = 0; window.shieldVisual.visible = false;
    window.magnetActive = false; window.magnetTimer = 0;
    
    const hpDisplay = document.getElementById('playerHealth');
    if (hpDisplay) { hpDisplay.innerText = window.playerHealth; hpDisplay.style.color = '#22c55e'; }
}

function updateHealthUI() {
    const hpDisplay = document.getElementById('playerHealth');
    if (hpDisplay) {
        hpDisplay.innerText = window.playerHealth;
        if (window.playerHealth <= (window.playerMaxHealth * 0.3)) hpDisplay.style.color = '#ef4444';
        else hpDisplay.style.color = '#22c55e';
    }
}

function takeDamage(amount) {
    if (window.shieldActive || window.levelCleared || !window.isGamePlaying) return; 
    window.playerHealth -= amount;
    triggerShake();
    playSound('explode');
    updateHealthUI();

    if (window.playerHealth <= 0) {
        window.isGamePlaying = false; 
        const title = document.getElementById('gameOverTitle');
        const reason = document.getElementById('gameOverReason');
        if (title) title.innerText = "GAME OVER";
        if (reason) reason.innerText = "Your ship was destroyed!";
        const gameOverPanel = document.getElementById('gameOverPanel');
        if (gameOverPanel) gameOverPanel.style.display = 'flex';
    }
}

function setupButtonState(btn, costElement, level, cost) {
    if(!btn) return;
    if (level >= 10) {
        btn.innerHTML = `<span style="font-size: 0.8rem;">MAX LEVEL</span>`;
        btn.style.background = "linear-gradient(180deg, #475569, #1e293b)"; btn.style.borderColor = "#64748b"; btn.style.color = "#cbd5e1"; btn.style.cursor = "not-allowed";
    } else {
        btn.innerHTML = `<span class="coin-icon">C</span> <span id="${costElement.id}">${cost.toLocaleString()}</span>`;
        btn.style.background = "linear-gradient(180deg, #22c55e, #166534)"; btn.style.borderColor = "#4ade80"; btn.style.color = "white"; btn.style.cursor = "pointer";
    }
}

function updateUI() {
    const data = vehicleData[currentVehicle];
    if (!data) return;
    if(powerBar) { powerBar.style.transition = "width 0.5s ease"; powerBar.style.width = data.power; }
    if(speedBar) { speedBar.style.transition = "width 0.5s ease"; speedBar.style.width = data.speed; }
    if(titleBullet) titleBullet.innerText = `BULLET LIMIT - ${data.bulletLv >= 10 ? 'MAX' : 'LV ' + data.bulletLv}`;
    if(titleFire) titleFire.innerText = `FIRE RATE - ${data.fireLv >= 10 ? 'MAX' : 'LV ' + data.fireLv}`;
    if(titleArmor) titleArmor.innerText = `ARMOR - ${data.armorLv >= 10 ? 'MAX' : 'LV ' + data.armorLv}`;
    if(barBullet) { barBullet.style.transition = "width 0.4s ease-out"; barBullet.style.width = (data.bulletLv * 10) + '%'; }
    if(barFire) { barFire.style.transition = "width 0.4s ease-out"; barFire.style.width = (data.fireLv * 10) + '%'; }
    if(barArmor) { barArmor.style.transition = "width 0.4s ease-out"; barArmor.style.width = (data.armorLv * 10) + '%'; }
    setupButtonState(btnBullet, costBullet, data.bulletLv, data.bulletCost);
    setupButtonState(btnFire, costFire, data.fireLv, data.fireCost);
    setupButtonState(btnArmor, costArmor, data.armorLv, data.armorCost);
}

shipCards.forEach(card => {
    card.addEventListener('click', () => {
        shipCards.forEach(c => c.classList.remove('active')); card.classList.add('active');
        const isDrone = card.closest('#dronesContainer') !== null;
        const cardIndex = Array.from(card.parentElement.children).indexOf(card) + 1;
        currentVehicle = isDrone ? `DRONE ${cardIndex}` : `SHIP ${cardIndex}`;
        const imgSrc = card.querySelector('img').src;
        if(previewShipName) previewShipName.innerText = currentVehicle;
        if(previewShipImg) previewShipImg.src = imgSrc;
        loadPlayerShipSprite(imgSrc); updateUI(); 
    });
});

function handleUpgrade(type) {
    const data = vehicleData[currentVehicle];
    let currentLv = type === 'bullet' ? data.bulletLv : type === 'fire' ? data.fireLv : data.armorLv;
    let currentCost = type === 'bullet' ? data.bulletCost : type === 'fire' ? data.fireCost : data.armorCost;
    if (currentLv >= 10) { showNotification("✨ MAXIMUM LEVEL REACHED!"); return; }
    if (totalCoins < currentCost) { showNotification("❌ NOT ENOUGH COINS!"); return; }
    totalCoins -= currentCost; localStorage.setItem('spaceShooter_coins', totalCoins);
    if(totalCoinsDisplay) totalCoinsDisplay.innerText = totalCoins.toLocaleString();
    if (type === 'bullet') { data.bulletLv++; data.bulletCost += 500; } 
    else if (type === 'fire') { data.fireLv++; data.fireCost += 1000; } 
    else if (type === 'armor') { data.armorLv++; data.armorCost += 1500; }
    updateUI(); 
}

if(btnBullet) btnBullet.addEventListener('click', () => handleUpgrade('bullet'));
if(btnFire) btnFire.addEventListener('click', () => handleUpgrade('fire'));
if(btnArmor) btnArmor.addEventListener('click', () => handleUpgrade('armor'));
updateUI();

// ==========================================
// 4. ACTION GRID, DAILY REWARDS & HELP
// ==========================================

const actionItems = document.querySelectorAll('.right-action-grid .action-item');
const actionPopup = document.getElementById('actionPopup');
const actionPopupTitle = document.getElementById('actionPopupTitle');
const actionPopupBody = document.getElementById('actionPopupBody');
const actionPopupClose = document.getElementById('actionPopupClose');
const actionPopupAction = document.getElementById('actionPopupAction');

let currentRewardDay = 1; let todayRewardClaimed = false; let currentPopupType = '';
const dailyRewards = [
    { day: 1, coins: 500, gems: 10, icon: '🪙' }, { day: 2, coins: 1000, gems: 20, icon: '💰' },
    { day: 3, coins: 1500, gems: 30, icon: '📦' }, { day: 4, coins: 2000, gems: 40, icon: '🪙' },
    { day: 5, coins: 2500, gems: 50, icon: '💰' }, { day: 6, coins: 3000, gems: 75, icon: '💎' },
    { day: 7, coins: 10000, gems: 150, icon: '🏆' }
];

actionItems.forEach(item => {
    const spanText = item.querySelector('span');
    if (!spanText) return;
    item.addEventListener('click', function(e) {
        e.stopPropagation();
        const title = spanText.innerText.trim(); 
        currentPopupType = title;
        if(actionPopupTitle) actionPopupTitle.innerText = title;
        if(actionPopupAction) { actionPopupAction.style.display = 'none'; actionPopupAction.className = 'popup-btn btn-red'; actionPopupAction.disabled = false; }

        if (title === 'DAILY GIFT') {
            let gridHtml = '<div class="daily-reward-container">';
            dailyRewards.forEach((req, index) => {
                let stateClass = ''; let extClass = index === 6 ? ' day-7' : ''; let overlay = '';
                if (req.day < currentRewardDay) { stateClass = 'claimed'; overlay = '<div class="claim-check">✔️</div>'; } 
                else if (req.day === currentRewardDay && !todayRewardClaimed) { stateClass = 'active'; } 
                else if (req.day === currentRewardDay && todayRewardClaimed) { stateClass = 'claimed'; overlay = '<div class="claim-check">✔️</div>'; } 
                else { stateClass = 'locked'; overlay = '<div class="lock-icon">🔒</div>'; }
                gridHtml += `<div class="reward-day ${stateClass}${extClass}">${overlay}<div class="day-label">DAY ${req.day}</div><div class="reward-icon">${req.icon}</div><div class="reward-amt">${req.coins.toLocaleString()}C<br>+${req.gems}G</div></div>`;
            });
            gridHtml += '</div>';
            if(actionPopupBody) actionPopupBody.innerHTML = `🎁 <b>Log in 7 days to unlock the ULTIMATE REWARD!</b><br>` + gridHtml;
            if (todayRewardClaimed && actionPopupAction) {
                actionPopupAction.innerText = 'COME BACK TOMORROW'; actionPopupAction.className = 'popup-btn btn-gray'; actionPopupAction.style.display = 'block'; actionPopupAction.disabled = true;
            } else if (actionPopupAction) {
                actionPopupAction.innerText = 'CLAIM GIFT'; actionPopupAction.style.display = 'block';
            }
            if(actionPopup) actionPopup.style.display = 'flex';
        } 
        else if (title === 'SHOP') {
            const storeModal = document.getElementById('storeModal');
            if(storeModal) storeModal.style.display = 'flex';
        } 
        else if (title === 'FREE COINS') {
            if(actionPopupBody) actionPopupBody.innerHTML = `🎁 Watch a short video or complete a task to claim free rewards!`;
            if(actionPopupAction) { actionPopupAction.innerText = 'WATCH & CLAIM'; actionPopupAction.style.display = 'block'; }
            if(actionPopup) actionPopup.style.display = 'flex';
        }
        else if (title === 'SHARE' || title === 'RATE US' || title === 'NO ADS' || title === 'REWARDS' || title === 'VIP PACKS') {
            if(actionPopupBody) actionPopupBody.innerHTML = `⭐ <b>${title}</b> feature is ready for your integration! Enjoy playing Space Shooter.`;
            if(actionPopupAction) { actionPopupAction.innerText = 'OK'; actionPopupAction.style.display = 'block'; }
            if(actionPopup) actionPopup.style.display = 'flex';
        }
    });
});

if (actionPopupClose) actionPopupClose.addEventListener('click', () => actionPopup.style.display = 'none');

if (actionPopupAction) {
    actionPopupAction.addEventListener('click', function() {
        if (currentPopupType === 'DAILY GIFT' && !todayRewardClaimed) {
            let reward = dailyRewards[currentRewardDay - 1];
            totalCoins += reward.coins; totalGems += reward.gems;
            localStorage.setItem('spaceShooter_coins', totalCoins); localStorage.setItem('spaceShooter_gems', totalGems);
            if(totalCoinsDisplay) totalCoinsDisplay.innerText = totalCoins.toLocaleString();
            if(totalGemsDisplay) totalGemsDisplay.innerText = totalGems.toLocaleString();
            todayRewardClaimed = true; playSound('powerup');
            showNotification(`🎉 You received ${reward.coins.toLocaleString()} Coins & ${reward.gems} Gems!`);
            if(actionPopup) actionPopup.style.display = 'none';
        } else {
            if(actionPopup) actionPopup.style.display = 'none';
        }
    });
}

const closeStoreBtn = document.getElementById('closeStoreBtn');
const storeModal = document.getElementById('storeModal');
if (closeStoreBtn) closeStoreBtn.addEventListener('click', () => storeModal.style.display = 'none');

const helpBtn = document.createElement('button');
helpBtn.id = 'btnHowToPlay'; helpBtn.innerHTML = '❓ HELP';
helpBtn.style.cssText = `display: none; position: fixed; bottom: 25px; left: 25px; background: linear-gradient(180deg, #0ea5e9, #0369a1); border: 2px solid #38bdf8; color: white; padding: 10px 20px; border-radius: 8px; font-family: 'Orbitron', sans-serif; font-weight: bold; font-size: 0.95rem; cursor: pointer; z-index: 10000; box-shadow: 0 0 15px rgba(2, 132, 199, 0.6); transition: transform 0.2s ease;`;
document.body.appendChild(helpBtn);
helpBtn.addEventListener('mouseenter', () => helpBtn.style.transform = 'scale(1.05)');
helpBtn.addEventListener('mouseleave', () => helpBtn.style.transform = 'scale(1)');

// --- අලුත් කරපු HOW TO PLAY පැනල් එක ---
helpBtn.addEventListener('click', () => {
    currentPopupType = 'HOW TO PLAY';
    if(actionPopupTitle) actionPopupTitle.innerText = 'HOW TO PLAY';
    if(actionPopupBody) {
        actionPopupBody.innerHTML = `
            <div style="text-align: left; line-height: 1.6; color: #cbd5e1; font-size: 0.9rem; background: rgba(15, 23, 42, 0.6); padding: 15px; border-radius: 10px; border: 1px solid #334155; display: flex; flex-direction: column; gap: 15px;">
                
                <div>
                    <div style="color: #38bdf8; font-size: 1rem; font-weight: bold; margin-bottom: 5px; text-transform: uppercase;">🎮 Controls</div>
                    <div style="padding-left: 10px; border-left: 2px solid #38bdf8;">
                        • Move Ship: <span style="color: white; white-space: nowrap;">Left / Right Arrows (◀ ▶)</span><br>
                        • Shoot Laser: <span style="color: white;">Hold SPACEBAR</span>
                    </div>
                </div>

                <div>
                    <div style="color: #4ade80; font-size: 1rem; font-weight: bold; margin-bottom: 5px; text-transform: uppercase;">🎯 Goals & Power-ups</div>
                    <div style="padding-left: 10px; border-left: 2px solid #4ade80;">
                        • Clear levels by reaching the target, or defeat the <b style="color: #ef4444;">BOSS</b>!<br>
                        • 🪙 <span style="color: white;">Coins/Gems:</span> Defeat enemies.<br>
                        • ❤️ <span style="color: white;">Health:</span> Restores 30 HP.<br>
                        • 🛡️ <span style="color: white;">Shield:</span> Invincible 5 sec.<br>
                        • 🧲 <span style="color: white;">Magnet:</span> Attracts all drops.
                    </div>
                </div>

                <div>
                    <div style="color: #ef4444; font-size: 1rem; font-weight: bold; margin-bottom: 5px; text-transform: uppercase;">⚠️ Warning</div>
                    <div style="padding-left: 10px; border-left: 2px solid #ef4444;">
                        • Avoid Enemy Lasers <span style="color: #fca5a5;">(-15 HP)</span><br>
                        • Avoid Crashing <span style="color: #fca5a5;">(-15 HP)</span>
                    </div>
                </div>

            </div>
        `;
    }
    if(actionPopupAction) {
        actionPopupAction.style.display = 'block'; 
        actionPopupAction.innerText = 'GOT IT!';
        // GOT IT බටන් එකේ ස්ටයිල් එක පැහැදිලි කොළ පාටට හැදුවා
        actionPopupAction.style.background = 'linear-gradient(180deg, #22c55e, #166534)';
        actionPopupAction.style.border = '2px solid #4ade80';
        actionPopupAction.style.color = 'white';
        actionPopupAction.style.padding = '10px 20px';
        actionPopupAction.style.borderRadius = '8px';
        actionPopupAction.style.fontWeight = 'bold';
        actionPopupAction.disabled = false;
    }
    if(actionPopup) actionPopup.style.display = 'flex';
});

// ==========================================
// 7. HOURLY ENERGY SYSTEM, STARS & CAMPAIGN MAP
// ==========================================

const fightBtn = document.getElementById('fightBtn');
const screenPlayer = document.getElementById('screen-player');
const screenCampaign = document.getElementById('screen-campaign');
const levelPopup = document.getElementById('levelPopup');
const closeLevelBtn = document.getElementById('closeLevelBtn');
const levelNodes = document.querySelectorAll('.level-node');
const selectedLevelNum = document.getElementById('selectedLevelNum');
const playGameBtn = document.getElementById('playGameBtn');

const MAX_ENERGY = 150; const ENERGY_PER_HOUR = 20; const MS_PER_HOUR = 3600 * 1000;  
let totalEnergy = localStorage.getItem('spaceShooter_energy') !== null ? parseInt(localStorage.getItem('spaceShooter_energy')) : MAX_ENERGY;
let lastEnergyUpdate = localStorage.getItem('spaceShooter_lastTime') !== null ? parseInt(localStorage.getItem('spaceShooter_lastTime')) : Date.now();
const energyDisplay = document.querySelector('.energy .res-value');

window.currentMaxLevel = localStorage.getItem('spaceShooter_maxLevel') !== null 
    ? parseInt(localStorage.getItem('spaceShooter_maxLevel')) 
    : 1;
if (isNaN(window.currentMaxLevel) || window.currentMaxLevel < 1) window.currentMaxLevel = 1;

try {
    window.levelStars = JSON.parse(localStorage.getItem('spaceShooter_stars')) || {};
} catch(e) {
    window.levelStars = {};
}

function updateEnergyData() {
    if (energyDisplay) energyDisplay.innerText = totalEnergy.toLocaleString();
    localStorage.setItem('spaceShooter_energy', totalEnergy);
    localStorage.setItem('spaceShooter_lastTime', lastEnergyUpdate);
}

function regenerateEnergy() {
    if (totalEnergy >= MAX_ENERGY) {
        lastEnergyUpdate = Date.now(); localStorage.setItem('spaceShooter_lastTime', lastEnergyUpdate); return; 
    }
    const now = Date.now();
    const timePassedMs = now - lastEnergyUpdate;
    const hoursPassed = Math.floor(timePassedMs / MS_PER_HOUR);

    if (hoursPassed > 0) {
        const energyToAdd = hoursPassed * ENERGY_PER_HOUR;
        totalEnergy = Math.min(MAX_ENERGY, totalEnergy + energyToAdd);
        lastEnergyUpdate = now - (timePassedMs % MS_PER_HOUR);
        updateEnergyData();
        showNotification(`⚡ RECHARGED! +${energyToAdd} ENERGY ADDED.`);
    }
}
regenerateEnergy(); updateEnergyData(); setInterval(regenerateEnergy, 1000);

window.updateMapLevels = function() {
    localStorage.setItem('spaceShooter_maxLevel', window.currentMaxLevel);
    levelNodes.forEach(node => {
        const lvl = parseInt(node.getAttribute('data-level'));
        const circle = node.querySelector('.node-circle'); const stars = node.querySelector('.node-stars');
        if(circle) circle.classList.remove('cleared', 'active-level', 'locked');
        if (lvl < window.currentMaxLevel) {
            if(circle) {
                circle.classList.add('cleared'); circle.style.background = 'linear-gradient(180deg, #ef4444, #991b1b)';
                circle.style.boxShadow = '0 0 15px rgba(239, 68, 68, 0.6)'; circle.style.border = '2px solid #f87171';
            }
            if(stars) { let sCount = window.levelStars[lvl] || 3; stars.innerHTML = (sCount === 2) ? '⭐⭐' : '⭐⭐⭐'; }
        } else if (lvl === window.currentMaxLevel) {
            if(circle) {
                circle.classList.add('active-level'); circle.style.background = 'linear-gradient(180deg, #3b82f6, #1d4ed8)';
                circle.style.boxShadow = '0 0 25px rgba(59, 130, 246, 0.9)'; circle.style.border = '2px solid #93c5fd';
            }
            if(stars) stars.innerHTML = '☆☆☆';
        } else {
            if(circle) {
                circle.classList.add('locked'); circle.style.background = 'linear-gradient(180deg, #334155, #0f172a)';
                circle.style.boxShadow = 'none'; circle.style.border = '2px solid #475569';
            }
            if(stars) stars.innerHTML = '';
        }
    });
};

if (fightBtn) {
    fightBtn.addEventListener('click', () => {
        if(screenPlayer) screenPlayer.style.display = 'none'; if(screenCampaign) screenCampaign.style.display = 'block';
        const mainNav = document.querySelector('.main-nav-bar'); if(mainNav) mainNav.style.setProperty('display', 'none', 'important');
        const actionGrid = document.querySelector('.right-action-grid'); if (actionGrid) actionGrid.style.display = 'none';
        if (helpBtn) helpBtn.style.display = 'block'; window.updateMapLevels(); 
    });
}

const mapBackBtn = document.getElementById('mapBackBtn');
if (mapBackBtn) {
    mapBackBtn.addEventListener('click', () => {
        if(screenCampaign) screenCampaign.style.display = 'none'; if(screenPlayer) screenPlayer.style.display = 'block';
        const mainNav = document.querySelector('.main-nav-bar'); if(mainNav) mainNav.style.setProperty('display', 'flex', 'important');
        const actionGrid = document.querySelector('.right-action-grid'); if(actionGrid) actionGrid.style.display = 'grid';
        if (helpBtn) helpBtn.style.display = 'none';
    });
}

levelNodes.forEach(node => {
    node.addEventListener('click', () => {
        const level = parseInt(node.getAttribute('data-level'));
        if (level > window.currentMaxLevel) { showNotification(`🔒 LEVEL ${level} IS LOCKED! Complete Level ${level - 1} first.`); return; }
        if(selectedLevelNum) selectedLevelNum.innerText = level; if(levelPopup) levelPopup.style.display = 'flex';
    });
});
if (closeLevelBtn) closeLevelBtn.addEventListener('click', () => { if(levelPopup) levelPopup.style.display = 'none'; });

// ==========================================
// 8. GAME OVER & VICTORY MODAL PANELS
// ==========================================

const gameOverPanel = document.createElement('div');
gameOverPanel.id = 'gameOverPanel';
gameOverPanel.style.cssText = `display: none; position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(15, 23, 42, 0.95); border: 2px solid #ef4444; padding: 25px; border-radius: 12px; text-align: center; color: white; flex-direction: column; gap: 15px; pointer-events: auto; z-index: 100000; font-family: 'Orbitron', sans-serif; box-shadow: 0 0 20px rgba(239, 68, 68, 0.5); min-width: 320px;`;
gameOverPanel.innerHTML = `
    <h2 id="gameOverTitle" style="color: #ef4444; margin: 0; font-size: 2rem; text-shadow: 0 0 10px #ef4444;">GAME OVER</h2>
    <p id="gameOverReason" style="font-size: 1rem; margin: 0 0 10px 0; color: #cbd5e1;">Your ship was destroyed!</p>
    <div style="display: flex; flex-direction: column; gap: 10px;">
        <button id="btnRetryGame" style="background: linear-gradient(180deg, #3b82f6, #1d4ed8); border: 2px solid #60a5fa; padding: 12px; color: white; font-weight: bold; cursor: pointer; border-radius: 8px; font-family: inherit; font-size: 1rem; transition: 0.2s;">🔄 RETRY LEVEL</button>
        <button id="btnSkipLevel" style="background: linear-gradient(180deg, #eab308, #a16207); border: 2px solid #fde047; padding: 12px; color: white; font-weight: bold; cursor: pointer; border-radius: 8px; font-family: inherit; font-size: 1rem; transition: 0.2s;">⏭️ NEXT LEVEL (⭐⭐)</button>
    </div>
    <button id="btnQuitFromFail" style="margin-top: 15px; background: transparent; border: none; text-decoration: underline; color: #94a3b8; cursor: pointer; font-family: inherit;">Quit to Map</button>
`;
document.body.appendChild(gameOverPanel);

const victoryModal = document.createElement('div');
victoryModal.id = 'victoryModal';
victoryModal.style.cssText = `
    display: none;
    position: fixed;
    top: 0; left: 0; width: 100vw; height: 100vh;
    background: rgba(0, 0, 0, 0.85);
    z-index: 9999999;
    align-items: center;
    justify-content: center;
    font-family: 'Orbitron', sans-serif;
`;
victoryModal.innerHTML = `
    <div style="
        background: linear-gradient(180deg, #0f172a, #1e293b);
        border: 2px solid #22c55e;
        box-shadow: 0 0 30px rgba(34, 197, 94, 0.6);
        border-radius: 16px;
        padding: 35px 40px;
        text-align: center;
        color: white;
        max-width: 420px;
        width: 90%;
    ">
        <h2 style="color: #4ade80; font-size: 2.2rem; margin: 0 0 10px 0; text-shadow: 0 0 15px rgba(74, 222, 128, 0.8);">MISSION COMPLETE!</h2>
        <div style="font-size: 2.5rem; margin: 15px 0; letter-spacing: 8px;">⭐⭐⭐</div>
        <div id="victoryRewardText" style="color: #cbd5e1; font-size: 1.1rem; line-height: 1.8; margin-bottom: 25px;">
            🎁 Rewards calculating...
        </div>
        <button id="btnVictoryContinue" style="
            background: linear-gradient(180deg, #22c55e, #166534);
            border: 2px solid #4ade80;
            color: white;
            font-size: 1.1rem;
            font-weight: bold;
            font-family: 'Orbitron', sans-serif;
            padding: 14px 28px;
            border-radius: 10px;
            cursor: pointer;
            box-shadow: 0 0 20px rgba(34, 197, 94, 0.5);
            width: 100%;
            transition: 0.2s;
        ">CONTINUE TO MAP ➔</button>
    </div>
`;
document.body.appendChild(victoryModal);

let energyRequired = 5; 

function cleanUpLevel() {
    enemies.forEach(enemy => scene.remove(enemy)); enemies.length = 0;
    bullets.forEach(bullet => scene.remove(bullet)); bullets.length = 0;
    enemyBullets.forEach(eb => scene.remove(eb)); enemyBullets.length = 0;
    powerups.forEach(p => scene.remove(p.mesh)); powerups.length = 0;
    explosions.forEach(exp => scene.remove(exp.mesh)); explosions.length = 0;
    if (window.bossMesh) { scene.remove(window.bossMesh); window.bossMesh = null; }
    if(window.playerShip) window.playerShip.position.set(0, -2, 0); 
    window.levelCleared = false; window.bossActive = false; window.magnetActive = false;
}

function triggerVictory() {
    if (window.levelCleared) return;
    window.levelCleared = true;
    window.isGamePlaying = false;
    playSound('powerup');

    const levelElement = document.getElementById('selectedLevelNum');
    const currentLevel = levelElement ? parseInt(levelElement.innerText) : 1;
    
    const levelCoinReward = currentLevel * 1000;
    const levelGemReward = currentLevel * 5;
    
    totalCoins += levelCoinReward;
    totalGems += levelGemReward;
    localStorage.setItem('spaceShooter_coins', totalCoins);
    localStorage.setItem('spaceShooter_gems', totalGems);
    if (totalCoinsDisplay) totalCoinsDisplay.innerText = totalCoins.toLocaleString();
    if (totalGemsDisplay) totalGemsDisplay.innerText = totalGems.toLocaleString();

    if (!window.levelStars) window.levelStars = {};
    window.levelStars[currentLevel] = 3;
    localStorage.setItem('spaceShooter_stars', JSON.stringify(window.levelStars));

    if (currentLevel >= window.currentMaxLevel && window.currentMaxLevel < 20) {
        window.currentMaxLevel = currentLevel + 1;
        localStorage.setItem('spaceShooter_maxLevel', window.currentMaxLevel);
    }

    const rewardTextElem = document.getElementById('victoryRewardText');
    if (rewardTextElem) {
        rewardTextElem.innerHTML = `
            Level ${currentLevel} Accomplished!<br>
            <span style="color:#facc15;">🪙 +${levelCoinReward.toLocaleString()} Coins</span><br>
            <span style="color:#38bdf8;">💎 +${levelGemReward} Gems</span>
        `;
    }

    victoryModal.style.display = 'flex';
}

function returnToCampaignMap() {
    window.isGamePlaying = false;
    bgmAudio.pause();
    
    if (window.bgMesh) window.bgMesh.visible = false;
    if (window.playerShip) window.playerShip.visible = false;
    if (activeShipSprite) activeShipSprite.visible = false;
    if (gameOverPanel) gameOverPanel.style.display = 'none';
    victoryModal.style.display = 'none';

    cleanUpLevel();

    if (gamePlayHud) gamePlayHud.style.display = 'none';
    if (canvas) canvas.classList.remove('game-active');

    const mainNavBar = document.querySelector('.main-nav-bar');
    const resourceBar = document.querySelector('.resource-bar-container');
    const backBtnElem = document.getElementById('backBtn');
    const actionGrid = document.querySelector('.right-action-grid');

    if (mainNavBar) mainNavBar.style.setProperty('display', 'none', 'important');
    if (backBtnElem) backBtnElem.style.display = 'none';
    if (resourceBar) resourceBar.style.display = 'flex';
    if (actionGrid) actionGrid.style.display = 'none';

    if (helpBtn) helpBtn.style.display = 'block';
    
    const hangarMenu = document.getElementById('hangarMenu');
    if (hangarMenu) hangarMenu.style.display = 'block';

    if (screenPlayer) screenPlayer.style.display = 'none';
    if (screenCampaign) screenCampaign.style.display = 'block';

    window.updateMapLevels();
}

document.getElementById('btnVictoryContinue').addEventListener('click', () => {
    returnToCampaignMap();
});

document.getElementById('btnRetryGame').addEventListener('click', () => {
    if (totalEnergy >= energyRequired) {
        totalEnergy -= energyRequired; 
        if (totalEnergy + energyRequired >= MAX_ENERGY) lastEnergyUpdate = Date.now();
        updateEnergyData();
        gameOverPanel.style.display = 'none'; 
        
        initPlayerStats(); cleanUpLevel();
        
        const levelElement = document.getElementById('selectedLevelNum');
        const currentLevel = levelElement ? parseInt(levelElement.innerText) : 1;
        
        window.isBossLevel = (currentLevel % 5 === 0);
        if (window.isBossLevel) {
            window.bossActive = true; window.bossMaxHp = currentLevel * 500; window.bossHp = window.bossMaxHp;
            window.bossMesh = new THREE.Sprite(bossMat); window.bossMesh.scale.set(3, 3, 1);
            window.bossMesh.position.set(0, 6, 0); scene.add(window.bossMesh);
            window.targetKills = 1; window.enemiesKilled = 0;
            if (window.killCounterDisplay) window.killCounterDisplay.innerText = `👾 BOSS HP: ${window.bossHp} / ${window.bossMaxHp}`;
            showNotification(`🚨 WARNING! BOSS APPROACHING! 🚨`);
        } else {
            window.targetKills = 10 + (currentLevel * 5); 
            window.enemiesKilled = 0;
            if (window.killCounterDisplay) window.killCounterDisplay.innerText = `⚔️ KILLS: 0 / ${window.targetKills}`;
            showNotification(`🚀 DESTROY ${window.targetKills} ENEMIES!`);
        }

        window.surviveTimeRemaining = 30 + ((currentLevel - 1) * 10); window.lastTimerUpdate = Date.now();
        const timerDisplay = document.getElementById('levelTimer');
        if (timerDisplay) timerDisplay.innerText = `⏳ 00:${window.surviveTimeRemaining}`;

        window.isGamePlaying = true;
        bgmAudio.currentTime = 0; bgmAudio.play().catch(e => console.log('BGM missing'));
    } else { showNotification("❌ NOT ENOUGH ENERGY TO RETRY!"); }
});

document.getElementById('btnSkipLevel').addEventListener('click', () => {
    const levelElement = document.getElementById('selectedLevelNum');
    const currentLevel = levelElement ? parseInt(levelElement.innerText) : 1;
    window.levelStars[currentLevel] = 2; localStorage.setItem('spaceShooter_stars', JSON.stringify(window.levelStars));
    if (currentLevel >= window.currentMaxLevel && window.currentMaxLevel < 20) {
        window.currentMaxLevel = currentLevel + 1; localStorage.setItem('spaceShooter_maxLevel', window.currentMaxLevel);
    }
    gameOverPanel.style.display = 'none'; showNotification(`⏭️ SKIPPED TO NEXT LEVEL! (⭐⭐ EARNED)`);
    returnToCampaignMap();
});

document.getElementById('btnQuitFromFail').addEventListener('click', () => {
    gameOverPanel.style.display = 'none'; 
    returnToCampaignMap();
});

// ==========================================
// 9. PLAY & QUIT BUTTON LOGIC 
// ==========================================
const gamePlayHud = document.getElementById('gamePlayHud');
const quitGameBtn = document.getElementById('quitGameBtn');

let timerDisplay = document.getElementById('levelTimer');
if (!timerDisplay && gamePlayHud) {
    timerDisplay = document.createElement('div'); timerDisplay.id = 'levelTimer';
    timerDisplay.style.cssText = "position: absolute; top: 15px; left: 50%; transform: translateX(-50%); color: #facc15; font-size: 1.5rem; font-weight: bold; font-family: 'Orbitron', sans-serif; text-shadow: 0 0 10px #eab308; pointer-events: none;";
    gamePlayHud.appendChild(timerDisplay);
}
if (!window.killCounterDisplay && gamePlayHud) {
    window.killCounterDisplay = document.createElement('div'); window.killCounterDisplay.id = 'killCounterDisplay';
    window.killCounterDisplay.style.cssText = "position: absolute; top: 50px; left: 50%; transform: translateX(-50%); color: #ef4444; font-size: 1rem; font-weight: bold; font-family: 'Orbitron', sans-serif; text-shadow: 0 0 10px #b91c1c; pointer-events: none;";
    gamePlayHud.appendChild(window.killCounterDisplay);
}

if (playGameBtn) {
    playGameBtn.addEventListener('click', () => {
        if (totalEnergy >= energyRequired) {
            totalEnergy -= energyRequired; 
            if (totalEnergy + energyRequired >= MAX_ENERGY) lastEnergyUpdate = Date.now();
            updateEnergyData();
            
            if(levelPopup) levelPopup.style.display = 'none';
            const levelNum = selectedLevelNum ? parseInt(selectedLevelNum.innerText) : 1;
            showNotification(`⏳ LOADING LEVEL ${levelNum}...`);
            
            setTimeout(() => {
                const mainNavBar = document.querySelector('.main-nav-bar'); const rightActionGrid = document.querySelector('.right-action-grid');
                const resourceBar = document.querySelector('.resource-bar-container'); const backBtnElem = document.getElementById('backBtn');

                if(mainNavBar) mainNavBar.style.display = 'none'; if(rightActionGrid) rightActionGrid.style.display = 'none';
                if(resourceBar) resourceBar.style.display = 'none'; if(backBtnElem) backBtnElem.style.display = 'none';
                if(screenPlayer) screenPlayer.style.display = 'none'; if(screenCampaign) screenCampaign.style.display = 'none';
                if(helpBtn) helpBtn.style.display = 'none'; if(window.bgMesh) window.bgMesh.visible = true;

                if(canvas) canvas.classList.add('game-active'); if(gamePlayHud) gamePlayHud.style.display = 'block';
                
                window.isGamePlaying = true; 
                if(window.playerShip) {
                    window.playerShip.visible = true;
                    if(activeShipSprite) activeShipSprite.visible = true;
                }
                initPlayerStats(); cleanUpLevel();
                victoryModal.style.display = 'none';

                window.isBossLevel = (levelNum % 5 === 0);
                if (window.isBossLevel) {
                    window.bossActive = true; window.bossMaxHp = levelNum * 500; window.bossHp = window.bossMaxHp;
                    window.bossMesh = new THREE.Sprite(bossMat); window.bossMesh.scale.set(3, 3, 1);
                    window.bossMesh.position.set(0, 6, 0); scene.add(window.bossMesh);
                    window.targetKills = 1; window.enemiesKilled = 0;
                    if (window.killCounterDisplay) window.killCounterDisplay.innerText = `👾 BOSS HP: ${window.bossHp} / ${window.bossMaxHp}`;
                    showNotification(`🚨 WARNING! BOSS APPROACHING! 🚨`);
                } else {
                    window.targetKills = 10 + (levelNum * 5); 
                    window.enemiesKilled = 0;
                    if (window.killCounterDisplay) window.killCounterDisplay.innerText = `⚔️ KILLS: 0 / ${window.targetKills}`;
                    showNotification(`🚀 DESTROY ${window.targetKills} ENEMIES!`);
                }

                window.surviveTimeRemaining = 30 + ((levelNum - 1) * 10); window.lastTimerUpdate = Date.now();
                const mins = Math.floor(window.surviveTimeRemaining / 60); const secs = window.surviveTimeRemaining % 60;
                if (timerDisplay) timerDisplay.innerText = `⏳ 0${mins}:${secs < 10 ? '0' : ''}${secs}`;

                bgmAudio.currentTime = 0; bgmAudio.play().catch(e => console.log('BGM missing'));
            }, 1500); 
        } else { showNotification("❌ NOT ENOUGH ENERGY!"); }
    });
}

if (quitGameBtn) {
    quitGameBtn.addEventListener('click', () => {
        returnToCampaignMap();
    });
}

// ==========================================
// 10. ANIMATION LOOP 
// ==========================================

function animate() {
    requestAnimationFrame(animate);

    if (screenShake > 0) {
        camera.position.x = (Math.random() - 0.5) * 0.3;
        camera.position.y = (Math.random() - 0.5) * 0.3;
        screenShake--;
    } else { camera.position.x = 0; camera.position.y = 0; }

    if(window.starMesh) {
        window.starMesh.position.z += (window.isGamePlaying ? 0.2 : 0.05); 
        if(window.starMesh.position.z > 25) window.starMesh.position.z = -25; 
    }

    if(window.bgMesh) {
        const time = Date.now() * 0.0005; 
        window.bgMesh.position.x = Math.sin(time) * 1.5; window.bgMesh.position.y = Math.cos(time * 0.7) * 1.0; 
    }

    if (window.isGamePlaying) {

        const now = Date.now();
        if (!window.levelCleared && now - window.lastTimerUpdate >= 1000) {
            window.surviveTimeRemaining--; window.lastTimerUpdate = now;
            if (timerDisplay) {
                const mins = Math.floor(window.surviveTimeRemaining / 60); const secs = window.surviveTimeRemaining % 60;
                timerDisplay.innerText = `⏳ 0${mins}:${secs < 10 ? '0' : ''}${secs}`;
                if(window.surviveTimeRemaining <= 5) timerDisplay.style.color = '#ef4444'; else timerDisplay.style.color = '#facc15';
            }
            if (window.surviveTimeRemaining <= 0) {
                window.isGamePlaying = false; 
                showNotification("💥 TIME'S UP! NOT ENOUGH KILLS! 💥");
                const title = document.getElementById('gameOverTitle'); const reason = document.getElementById('gameOverReason');
                if (title) title.innerText = "FAILED!"; if (reason) reason.innerText = `You failed to complete the mission!`;
                if (gameOverPanel) gameOverPanel.style.display = 'flex';
            }
        }

        if (window.shieldActive) {
            window.shieldVisual.rotation.z += 0.05;
            if (now > window.shieldTimer) { window.shieldActive = false; window.shieldVisual.visible = false; }
        }
        if (window.magnetActive && now > window.magnetTimer && !window.levelCleared) {
            window.magnetActive = false;
        }

        for (let i = explosions.length - 1; i >= 0; i--) {
            let explosion = explosions[i];
            const positions = explosion.mesh.geometry.attributes.position.array;
            for (let j = 0; j < explosion.velocities.length; j++) {
                positions[j * 3] += explosion.velocities[j].x; positions[j * 3 + 1] += explosion.velocities[j].y;
            }
            explosion.mesh.geometry.attributes.position.needsUpdate = true;
            explosion.life -= 0.04; explosion.mesh.material.opacity = explosion.life;
            if (explosion.life <= 0) { scene.remove(explosion.mesh); explosions.splice(i, 1); }
        }

        if (window.playerShip && !window.levelCleared) {
            const data = vehicleData[currentVehicle]; const speedPercent = data ? parseInt(data.speed) : 50; 
            const moveSpeed = 0.05 + (speedPercent / 100) * 0.15; 
            if (keys.ArrowLeft && window.playerShip.position.x > -4.5) window.playerShip.position.x -= moveSpeed;
            if (keys.ArrowRight && window.playerShip.position.x < 4.5) window.playerShip.position.x += moveSpeed;
            if (keys.Space) shootBullet();
        }

        for (let i = powerups.length - 1; i >= 0; i--) {
            let pu = powerups[i];
            if (window.magnetActive && window.playerShip) {
                const dx = window.playerShip.position.x - pu.mesh.position.x;
                const dy = window.playerShip.position.y - pu.mesh.position.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist > 0) { pu.mesh.position.x += (dx / dist) * 0.15; pu.mesh.position.y += (dy / dist) * 0.15; }
            } else { pu.mesh.position.y -= 0.05; }
            pu.mesh.rotation.z += 0.02;

            if(pu.mesh.position.y < -6) { scene.remove(pu.mesh); powerups.splice(i, 1); continue; }
            
            if (window.playerShip) {
                const dx = pu.mesh.position.x - window.playerShip.position.x;
                const dy = pu.mesh.position.y - window.playerShip.position.y;
                if (Math.sqrt(dx*dx + dy*dy) < 0.8) {
                    playSound('powerup');
                    if (pu.type === 'health') {
                        window.playerHealth = Math.min(window.playerMaxHealth, window.playerHealth + 30);
                        updateHealthUI(); showNotification("❤️ +30 HEALTH!");
                    } else if (pu.type === 'shield') {
                        window.shieldActive = true; window.shieldVisual.visible = true; window.shieldTimer = Date.now() + 5000;
                        showNotification("🛡️ SHIELD ACTIVE!");
                    } else if (pu.type === 'magnet') {
                        window.magnetActive = true; window.magnetTimer = Date.now() + 8000;
                        showNotification("🧲 MAGNET ACTIVE!");
                    } else if (pu.type === 'coin') {
                        totalCoins += 50; localStorage.setItem('spaceShooter_coins', totalCoins);
                        if (totalCoinsDisplay) totalCoinsDisplay.innerText = totalCoins.toLocaleString();
                    } else if (pu.type === 'gem') {
                        totalGems += 1; localStorage.setItem('spaceShooter_gems', totalGems);
                        if (totalGemsDisplay) totalGemsDisplay.innerText = totalGems.toLocaleString();
                    } else if (pu.type === 'energy') {
                        totalEnergy = Math.min(MAX_ENERGY, totalEnergy + 5); updateEnergyData();
                    }
                    scene.remove(pu.mesh); powerups.splice(i, 1);
                }
            }
        }

        if (window.bossActive && window.bossMesh && !window.levelCleared) {
            if (window.bossMesh.position.y > 3.5) { window.bossMesh.position.y -= 0.02; } 
            else {
                window.bossMesh.position.x = Math.sin(Date.now() * 0.002) * 3.5;
                if (Math.random() < 0.06) { 
                    playSound('enemyShoot');
                    const eb = new THREE.Mesh(enemyBulletGeo, enemyBulletMat);
                    eb.position.set(window.bossMesh.position.x + (Math.random()-0.5)*2, window.bossMesh.position.y - 1.0, 0);
                    scene.add(eb); enemyBullets.push(eb);
                }
            }
            if (window.playerShip) {
                const dx = window.bossMesh.position.x - window.playerShip.position.x;
                const dy = window.bossMesh.position.y - window.playerShip.position.y;
                if (Math.sqrt(dx*dx + dy*dy) < 2.0) takeDamage(5); 
            }
        }

        for (let i = enemies.length - 1; i >= 0; i--) {
            let enemy = enemies[i];
            let fallSpeed = 0.012; if (enemy.userData.type === 'gem' || enemy.userData.type === 'energy') fallSpeed = 0.020; 
            enemy.position.y -= fallSpeed; 
            
            if (Math.random() < 0.005) { 
                playSound('enemyShoot');
                const eb = new THREE.Mesh(enemyBulletGeo, enemyBulletMat);
                eb.position.set(enemy.position.x, enemy.position.y - 0.5, 0);
                scene.add(eb); enemyBullets.push(eb);
            }

            if (window.playerShip && !window.levelCleared) {
                const dx = enemy.position.x - window.playerShip.position.x;
                const dy = enemy.position.y - window.playerShip.position.y;
                if (Math.sqrt(dx*dx + dy*dy) < 0.7) { 
                    createExplosion(enemy.position.x, enemy.position.y, 0xef4444);
                    scene.remove(enemy); enemies.splice(i, 1);
                    takeDamage(15); continue; 
                }
            }
            if(enemy.position.y < -6) { scene.remove(enemy); enemies.splice(i, 1); }
        }

        for (let i = enemyBullets.length - 1; i >= 0; i--) {
            let eb = enemyBullets[i];
            eb.position.y -= 0.15;
            if(eb.position.y < -6) { scene.remove(eb); enemyBullets.splice(i, 1); continue; }
            if (window.playerShip && !window.levelCleared) {
                const dx = eb.position.x - window.playerShip.position.x;
                const dy = eb.position.y - window.playerShip.position.y;
                if (Math.sqrt(dx*dx + dy*dy) < 0.6) {
                    createExplosion(eb.position.x, eb.position.y, 0xff0000);
                    scene.remove(eb); enemyBullets.splice(i, 1);
                    takeDamage(15);
                }
            }
        }

        for (let bIndex = bullets.length - 1; bIndex >= 0; bIndex--) {
            let bullet = bullets[bIndex];
            bullet.position.y += 0.3; 
            if(bullet.position.y > 10) { scene.remove(bullet); bullets.splice(bIndex, 1); continue; }
            let hitRegistered = false;

            if (window.bossActive && window.bossMesh) {
                const dx = bullet.position.x - window.bossMesh.position.x;
                const dy = bullet.position.y - window.bossMesh.position.y;
                if (Math.sqrt(dx*dx + dy*dy) < 1.8) {
                    window.bossHp -= 20; 
                    createExplosion(bullet.position.x, bullet.position.y, 0xff00ff);
                    scene.remove(bullet); bullets.splice(bIndex, 1); hitRegistered = true;
                    if (window.killCounterDisplay) window.killCounterDisplay.innerText = `👾 BOSS HP: ${Math.max(0, window.bossHp)} / ${window.bossMaxHp}`;

                    if (window.bossHp <= 0) { 
                        window.bossActive = false; window.enemiesKilled = window.targetKills;
                        const bx = window.bossMesh.position.x; const by = window.bossMesh.position.y;
                        scene.remove(window.bossMesh); window.bossMesh = null;
                        createExplosion(bx, by, 0xffffff);
                        triggerVictory();
                    }
                }
            }
            if(hitRegistered) continue;

            for (let eIndex = enemies.length - 1; eIndex >= 0; eIndex--) {
                let enemy = enemies[eIndex];
                const dx = bullet.position.x - enemy.position.x;
                const dy = bullet.position.y - enemy.position.y;
                if (Math.sqrt(dx*dx + dy*dy) < 0.6) {
                    let dropType = 'coin'; let expColor = 0xff6b00; 
                    if (enemy.userData.type === 'gem') { expColor = 0x38bdf8; dropType = 'gem'; } 
                    else if (enemy.userData.type === 'energy') { expColor = 0x4ade80; dropType = 'energy'; }
                    
                    if (Math.random() < 0.15) { 
                        const r = Math.random();
                        if (r < 0.33) dropType = 'health'; else if (r < 0.66) dropType = 'shield'; else dropType = 'magnet';
                    }

                    createDrop(enemy.position.x, enemy.position.y, dropType);
                    createExplosion(enemy.position.x, enemy.position.y, expColor);
                    
                    scene.remove(bullet); bullets.splice(bIndex, 1); 
                    scene.remove(enemy); enemies.splice(eIndex, 1);
                    
                    if(!window.bossActive) {
                        window.enemiesKilled++;
                        if (window.killCounterDisplay) window.killCounterDisplay.innerText = `⚔️ KILLS: ${window.enemiesKilled} / ${window.targetKills}`;

                        if (window.enemiesKilled >= window.targetKills && !window.levelCleared) {
                            triggerVictory();
                        }
                    }
                    break; 
                }
            }
        }
    }
    renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight);
});