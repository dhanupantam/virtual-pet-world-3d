/**
 * Main Controller & Simulation Loop for Virtual Pet World 3D.
 * Coordinates puppy AI/navigation, care actions, visible 3D food,
 * bath bubbles, Garden mini-games, customization shop, and localStorage persistence.
 */
(function (global) {
  const { PUPPY_BREEDS, FOOD_ITEMS, ACCESSORIES, ROOMS } = global.PetSimData;
  const Puppy3D = global.PetSimPuppy;
  const PetHouse3D = global.PetSimHouse;
  const Audio = global.PetSimAudio;

  const SAVE_KEY = 'virtual_pet_world_simulator_v1';

  class VirtualPetWorldApp {
    constructor() {
      this.initDefaultState();
      this.loadState();

      this.initThree();
      this.house = new PetHouse3D(this.scene);

      const initialBreed = PUPPY_BREEDS.find((b) => b.id === this.save.breedId) || PUPPY_BREEDS[0];
      this.puppy = new Puppy3D(initialBreed);
      this.puppy.applyAccessories(this.save.equipped);
      this.puppy.setDirtiness(this.save.stats.cleanliness);
      this.scene.add(this.puppy.root);

      // Runtime choreography & state
      this.pupX = ROOMS[this.save.room].standPos.x;
      this.pupY = 0;
      this.pupZ = ROOMS[this.save.room].standPos.z;
      this.pupYaw = 0;
      this.targetPos = null;
      this.onArriveCallback = null;
      this.walkSpeed = 4.6;
      this.pupState = 'idle'; // 'idle'|'walk'|'run'|'jump'|'eat'|'sleep'|'bath'|'play'
      this.actionTimer = 0;
      this.activeAction = null; // null | 'eat' | 'bath' | 'sleep' | 'ball' | 'toy' | 'pet'
      this.activeFood = null;
      this.foodTotalDuration = 2.6;
      this.eatSoundTick = 0;
      this.bubbleTick = 0;
      this.sleepSoundTick = 0;
      this.jumpTimer = 0;
      this.jumpHeight = 0;

      // Ball physics in garden
      this.ballPos = new THREE.Vector3(ROOMS.garden.ballHome.x, 0.32, ROOMS.garden.ballHome.z);
      this.ballVel = new THREE.Vector3(0, 0, 0);
      this.ballActive = false;

      // Mini-game state ('none' | 'fetch' | 'catch')
      this.minigame = {
        mode: 'none',
        timeLeft: 0,
        score: 0,
        combo: 0,
        fetchTarget: null,
        fetchTargetMesh: null,
        catchLane: 1, // 0, 1, 2
        spawnTimer: 0,
        fallingTreats: []
      };

      // Camera smoothing & pointer tilt
      const startRoom = ROOMS[this.save.room];
      this.camCurrentPos = new THREE.Vector3(startRoom.camPos.x, startRoom.camPos.y, startRoom.camPos.z);
      this.camCurrentLook = new THREE.Vector3(startRoom.camLook.x, startRoom.camLook.y, startRoom.camLook.z);
      this.pointerOffsetX = 0;
      this.pointerOffsetY = 0;

      // UI state
      this.activeDrawer = null; // null | 'feed' | 'play' | 'shop'
      this.shopCategory = 'collars';
      this.selectedAdoptBreed = this.save.breedId;

      this.cacheDOM();
      this.renderAdoptionModal();
      this.renderFoodTray();
      this.renderShopItems();
      this.bindEvents();

      this.puppy.root.position.set(this.pupX, 0, this.pupZ);
      this.updateAllUI();

      if (!this.save.adopted) {
        this.openAdoptionModal(true);
      } else {
        this.el.adoptModal.classList.add('hidden');
      }

      this.lastTime = performance.now();
      this.saveTimer = 0;
      this.animate = this.animate.bind(this);
      requestAnimationFrame(this.animate);
    }

    initDefaultState() {
      this.save = {
        adopted: false,
        breedId: 'sunny',
        petName: 'Sunny',
        room: 'kitchen',
        stats: {
          happiness: 85,
          hunger: 75,
          energy: 90,
          cleanliness: 88
        },
        points: 40,
        unlocked: {
          collars: ['none', 'red_classic'],
          clothes: ['none', 'bandana'],
          hats: ['none']
        },
        equipped: {
          collar: 'red_classic',
          clothes: 'none',
          hat: 'none'
        },
        muted: false
      };
    }

    loadState() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this.save = {
            ...this.save,
            ...parsed,
            stats: { ...this.save.stats, ...(parsed.stats || {}) },
            unlocked: { ...this.save.unlocked, ...(parsed.unlocked || {}) },
            equipped: { ...this.save.equipped, ...(parsed.equipped || {}) }
          };
          if (!ROOMS[this.save.room]) this.save.room = 'kitchen';
          Audio.setMuted(Boolean(this.save.muted));
        }
      } catch (_) {
        // ignore corrupted storage
      }
    }

    persistState() {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
      } catch (_) {
        // ignore private mode errors
      }
    }

    initThree() {
      this.canvasWrap = document.getElementById('canvas-wrap');
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x9ce2ff);
      this.scene.fog = new THREE.Fog(0x9ce2ff, 34, 85);

      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 140);
      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;

      this.canvasWrap.appendChild(this.renderer.domElement);

      const hemi = new THREE.HemisphereLight(0xf6fbff, 0x86c97f, 0.9);
      this.scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xfff6e0, 0.95);
      sun.position.set(14, 24, 18);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 2048;
      sun.shadow.mapSize.height = 2048;
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 75;
      sun.shadow.camera.left = -28;
      sun.shadow.camera.right = 34;
      sun.shadow.camera.top = 18;
      sun.shadow.camera.bottom = -16;
      sun.shadow.bias = -0.0005;
      this.scene.add(sun);

      this.raycaster = new THREE.Raycaster();
      this.pointerNDC = new THREE.Vector2();
    }

    cacheDOM() {
      this.el = {
        petName: document.getElementById('hud-pet-name'),
        petBreed: document.getElementById('hud-pet-breed'),
        emotionBadge: document.getElementById('hud-emotion'),
        pointsVal: document.getElementById('hud-points'),
        muteBtn: document.getElementById('btn-mute'),
        adoptOpenBtn: document.getElementById('btn-open-adopt'),
        shopOpenBtn: document.getElementById('btn-open-shop'),

        barHappy: document.getElementById('bar-happiness'),
        valHappy: document.getElementById('val-happiness'),
        barHunger: document.getElementById('bar-hunger'),
        valHunger: document.getElementById('val-hunger'),
        barEnergy: document.getElementById('bar-energy'),
        valEnergy: document.getElementById('val-energy'),
        barClean: document.getElementById('bar-cleanliness'),
        valClean: document.getElementById('val-cleanliness'),

        roomBtns: Array.from(document.querySelectorAll('.room-btn')),

        btnFeed: document.getElementById('action-feed'),
        btnPlay: document.getElementById('action-play'),
        btnBath: document.getElementById('action-bath'),
        btnSleep: document.getElementById('action-sleep'),
        btnPet: document.getElementById('action-pet'),

        feedTray: document.getElementById('feed-tray'),
        feedGrid: document.getElementById('food-grid'),
        playTray: document.getElementById('play-tray'),
        btnTossBall: document.getElementById('play-ball'),
        btnSqueakToy: document.getElementById('play-toy'),
        btnMiniFetch: document.getElementById('play-minigame-fetch'),
        btnMiniCatch: document.getElementById('play-minigame-catch'),

        reactionBubble: document.getElementById('pet-reaction-bubble'),

        // Mini-game HUD
        mgBanner: document.getElementById('minigame-hud'),
        mgTitle: document.getElementById('mg-title'),
        mgDesc: document.getElementById('mg-desc'),
        mgTimer: document.getElementById('mg-timer'),
        mgScore: document.getElementById('mg-score'),
        mgStopBtn: document.getElementById('mg-stop'),
        mgCatchControls: document.getElementById('mg-catch-controls'),
        mgLeft: document.getElementById('mg-left'),
        mgJump: document.getElementById('mg-jump'),
        mgRight: document.getElementById('mg-right'),

        // Adoption Modal
        adoptModal: document.getElementById('adopt-modal'),
        adoptGrid: document.getElementById('adopt-grid'),
        adoptNameInput: document.getElementById('adopt-name-input'),
        adoptConfirmBtn: document.getElementById('btn-confirm-adopt'),
        adoptCloseBtn: document.getElementById('btn-close-adopt'),

        // Shop Modal
        shopModal: document.getElementById('shop-modal'),
        shopCloseBtn: document.getElementById('btn-close-shop'),
        shopPoints: document.getElementById('shop-points'),
        shopTabs: Array.from(document.querySelectorAll('.shop-tab')),
        shopGrid: document.getElementById('shop-grid')
      };
    }

    bindEvents() {
      window.addEventListener('resize', () => this.onResize());
      window.addEventListener('keydown', (e) => this.onKeyDown(e));

      // Pointer parallax & 3D raycast clicking on puppy / ball / toy / garden targets
      this.renderer.domElement.addEventListener('mousemove', (e) => {
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = (e.clientY / window.innerHeight) * 2 - 1;
        this.pointerOffsetX = nx * 0.55;
        this.pointerOffsetY = -ny * 0.25;
      });

      this.renderer.domElement.addEventListener('click', (e) => this.onCanvasClick(e));

      this.el.muteBtn.addEventListener('click', () => {
        Audio.ensureContext();
        const muted = Audio.toggleMute();
        this.save.muted = muted;
        this.el.muteBtn.textContent = muted ? '🔇' : '🔊';
        this.persistState();
      });

      // Room switch tabs
      this.el.roomBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          Audio.ensureContext();
          Audio.startBgm();
          Audio.playRoomSwitch();
          const roomId = btn.dataset.room;
          this.switchRoom(roomId, true);
        });
      });

      // Main Action Buttons
      this.el.btnFeed.addEventListener('click', () => {
        Audio.ensureContext();
        Audio.startBgm();
        Audio.playClick();
        this.toggleDrawer('feed');
      });

      this.el.btnPlay.addEventListener('click', () => {
        Audio.ensureContext();
        Audio.startBgm();
        Audio.playClick();
        this.toggleDrawer('play');
      });

      this.el.btnBath.addEventListener('click', () => {
        Audio.ensureContext();
        Audio.startBgm();
        this.closeDrawers();
        this.startBath();
      });

      this.el.btnSleep.addEventListener('click', () => {
        Audio.ensureContext();
        Audio.startBgm();
        this.closeDrawers();
        if (this.activeAction === 'sleep') {
          this.wakeUp();
        } else {
          this.startSleep();
        }
      });

      this.el.btnPet.addEventListener('click', () => {
        Audio.ensureContext();
        Audio.startBgm();
        this.closeDrawers();
        this.petPuppy();
      });

      // Play Tray buttons
      this.el.btnTossBall.addEventListener('click', () => {
        this.closeDrawers();
        this.tossBallRandomly();
      });
      this.el.btnSqueakToy.addEventListener('click', () => {
        this.closeDrawers();
        this.playSqueakyToy();
      });
      this.el.btnMiniFetch.addEventListener('click', () => {
        this.closeDrawers();
        this.startMiniGame('fetch');
      });
      this.el.btnMiniCatch.addEventListener('click', () => {
        this.closeDrawers();
        this.startMiniGame('catch');
      });

      // Mini-game controls
      this.el.mgStopBtn.addEventListener('click', () => this.endMiniGame(true));
      this.el.mgLeft.addEventListener('click', () => this.moveCatchLane(-1));
      this.el.mgRight.addEventListener('click', () => this.moveCatchLane(1));
      this.el.mgJump.addEventListener('click', () => this.triggerPupJump());

      // Adoption Modal
      this.el.adoptOpenBtn.addEventListener('click', () => {
        Audio.playClick();
        this.openAdoptionModal(false);
      });
      this.el.adoptCloseBtn.addEventListener('click', () => {
        Audio.playClick();
        this.el.adoptModal.classList.add('hidden');
      });
      this.el.adoptConfirmBtn.addEventListener('click', () => this.confirmAdoption());

      // Shop Modal
      this.el.shopOpenBtn.addEventListener('click', () => {
        Audio.ensureContext();
        Audio.startBgm();
        Audio.playClick();
        this.closeDrawers();
        this.renderShopItems();
        this.el.shopModal.classList.remove('hidden');
      });
      this.el.shopCloseBtn.addEventListener('click', () => {
        Audio.playClick();
        this.el.shopModal.classList.add('hidden');
      });
      this.el.shopTabs.forEach((tab) => {
        tab.addEventListener('click', () => {
          Audio.playClick();
          this.shopCategory = tab.dataset.cat;
          this.el.shopTabs.forEach((t) => t.classList.toggle('active', t.dataset.cat === this.shopCategory));
          this.renderShopItems();
        });
      });
    }

    onResize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }

    onKeyDown(e) {
      if (!this.el.adoptModal.classList.contains('hidden')) return;
      if (this.minigame.mode === 'catch') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          this.moveCatchLane(-1);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          this.moveCatchLane(1);
        } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          this.triggerPupJump();
        }
      } else if (this.minigame.mode === 'fetch' && e.code === 'Space') {
        e.preventDefault();
        if (this.minigame.fetchTarget) {
          this.throwBallAt(this.minigame.fetchTarget.x, this.minigame.fetchTarget.z);
        }
      }
    }

    onCanvasClick(e) {
      Audio.ensureContext();
      Audio.startBgm();

      this.pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);

      // Check clicking Fetch Frenzy target ring
      if (this.minigame.mode === 'fetch' && this.minigame.fetchTargetMesh) {
        const hitTarget = this.raycaster.intersectObject(this.minigame.fetchTargetMesh, true);
        if (hitTarget.length > 0) {
          this.throwBallAt(this.minigame.fetchTarget.x, this.minigame.fetchTarget.z);
          return;
        }
      }

      // Check clicking Puppy directly -> Pet!
      const hitPup = this.raycaster.intersectObject(this.puppy.root, true);
      if (hitPup.length > 0) {
        this.petPuppy();
        return;
      }

      // Check clicking Ball in garden
      if (this.save.room === 'garden' && this.minigame.mode === 'none') {
        const hitBall = this.raycaster.intersectObject(this.house.ball, true);
        if (hitBall.length > 0) {
          this.tossBallRandomly();
          return;
        }
        const hitToy = this.raycaster.intersectObject(this.house.squeakyToy, true);
        if (hitToy.length > 0) {
          this.playSqueakyToy();
        }
      }
    }

    renderAdoptionModal() {
      this.el.adoptGrid.innerHTML = '';
      PUPPY_BREEDS.forEach((breed) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `adopt-card${this.selectedAdoptBreed === breed.id ? ' selected' : ''}`;
        card.innerHTML = `
          <div class="adopt-swatch" style="background:${breed.swatch}">🐶</div>
          <div class="adopt-info">
            <div class="adopt-name">${breed.name}</div>
            <div class="adopt-breed">${breed.breed}</div>
            <div class="adopt-bio">${breed.tagline}</div>
          </div>
        `;
        card.addEventListener('click', () => {
          Audio.playClick();
          this.selectedAdoptBreed = breed.id;
          const currentInput = this.el.adoptNameInput.value.trim();
          const isPresetName = PUPPY_BREEDS.some((b) => b.name === currentInput) || !currentInput;
          if (isPresetName) {
            this.el.adoptNameInput.value = breed.name;
          }
          this.renderAdoptionModal();
        });
        this.el.adoptGrid.appendChild(card);
      });
    }

    openAdoptionModal(isFirstRun) {
      this.selectedAdoptBreed = this.save.breedId;
      this.el.adoptNameInput.value = this.save.petName;
      this.el.adoptCloseBtn.classList.toggle('hidden', isFirstRun);
      this.renderAdoptionModal();
      this.el.adoptModal.classList.remove('hidden');
    }

    confirmAdoption() {
      Audio.ensureContext();
      Audio.startBgm();
      Audio.playUnlock();

      const breed = PUPPY_BREEDS.find((b) => b.id === this.selectedAdoptBreed) || PUPPY_BREEDS[0];
      const typedName = this.el.adoptNameInput.value.trim();
      this.save.adopted = true;
      this.save.breedId = breed.id;
      this.save.petName = typedName || breed.name;

      // Fresh happy stats when adopting a new pup
      this.save.stats = { happiness: 92, hunger: 82, energy: 95, cleanliness: 94 };

      this.puppy.applyBreed(breed);
      this.puppy.applyAccessories(this.save.equipped);
      this.puppy.setDirtiness(this.save.stats.cleanliness);

      this.el.adoptModal.classList.add('hidden');
      this.house.spawnParticles(this.pupX, 1.3, this.pupZ, 0xff5e7e, 14, true);
      this.triggerPupJump();
      this.showReaction(`Woof! I'm ${this.save.petName}! ❤️`);
      this.persistState();
      this.updateAllUI();
    }

    renderFoodTray() {
      this.el.feedGrid.innerHTML = '';
      FOOD_ITEMS.forEach((food) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tray-item-btn';
        btn.innerHTML = `
          <span class="tray-icon">${food.icon}</span>
          <span class="tray-name">${food.name}</span>
          <span class="tray-bonus">+${food.hunger} 🍖</span>
        `;
        btn.title = food.desc;
        btn.addEventListener('click', () => {
          this.closeDrawers();
          this.feedPuppy(food);
        });
        this.el.feedGrid.appendChild(btn);
      });
    }

    renderShopItems() {
      this.el.shopPoints.textContent = String(this.save.points);
      this.el.shopGrid.innerHTML = '';

      const items = ACCESSORIES[this.shopCategory] || [];
      const unlockedList = this.save.unlocked[this.shopCategory] || [];
      const singularKey =
        this.shopCategory === 'collars' ? 'collar' : this.shopCategory === 'clothes' ? 'clothes' : 'hat';
      const equippedId = this.save.equipped[singularKey];

      items.forEach((item) => {
        const isUnlocked = unlockedList.includes(item.id);
        const isEquipped = equippedId === item.id;
        const canAfford = this.save.points >= item.cost;

        const card = document.createElement('div');
        card.className = `shop-card${isEquipped ? ' equipped' : ''}`;
        card.innerHTML = `
          <div class="shop-icon">${item.icon}</div>
          <div class="shop-name">${item.name}</div>
          <button type="button" class="shop-action-btn ${isEquipped ? 'is-equipped' : isUnlocked ? 'is-equip' : canAfford ? 'is-buy' : 'is-locked'}">
            ${isEquipped ? 'Equipped ✓' : isUnlocked ? 'Equip' : `🐾 ${item.cost}`}
          </button>
        `;

        const btn = card.querySelector('button');
        btn.addEventListener('click', () => {
          if (isEquipped) return;
          if (isUnlocked) {
            Audio.playClick();
            this.save.equipped[singularKey] = item.id;
            this.puppy.applyAccessories(this.save.equipped);
            this.house.spawnParticles(this.pupX, 1.4, this.pupZ, 0xfbbf24, 10, true);
            this.showReaction(`Looking stylish! ✨`);
            this.persistState();
            this.renderShopItems();
          } else if (canAfford) {
            this.save.points -= item.cost;
            this.save.unlocked[this.shopCategory].push(item.id);
            this.save.equipped[singularKey] = item.id;
            Audio.playUnlock();
            this.puppy.applyAccessories(this.save.equipped);
            this.house.spawnParticles(this.pupX, 1.4, this.pupZ, 0x38bdf8, 16, true);
            this.showReaction(`Unlocked ${item.name}! 🎉`);
            this.persistState();
            this.updateAllUI();
            this.renderShopItems();
          } else {
            Audio.playClick();
            this.showReaction(`Need ${item.cost - this.save.points} more 🐾!`);
          }
        });

        this.el.shopGrid.appendChild(card);
      });
    }

    toggleDrawer(drawerName) {
      if (this.minigame.mode !== 'none') return;
      if (this.activeDrawer === drawerName) {
        this.closeDrawers();
        return;
      }
      this.closeDrawers();
      this.activeDrawer = drawerName;
      if (drawerName === 'feed') this.el.feedTray.classList.remove('hidden');
      if (drawerName === 'play') this.el.playTray.classList.remove('hidden');
    }

    closeDrawers() {
      this.activeDrawer = null;
      this.el.feedTray.classList.add('hidden');
      this.el.playTray.classList.add('hidden');
    }

    switchRoom(roomId, walkToCenter = true) {
      if (!ROOMS[roomId]) return;
      if (this.minigame.mode !== 'none' && roomId !== 'garden') {
        this.endMiniGame(true);
      }

      if (this.activeAction === 'sleep' && roomId !== 'bedroom') {
        this.wakeUp(true);
      } else if (this.activeAction === 'bath' && roomId !== 'bathroom') {
        this.activeAction = null;
        this.pupState = 'idle';
      }

      this.save.room = roomId;
      this.el.roomBtns.forEach((b) => b.classList.toggle('active', b.dataset.room === roomId));

      if (walkToCenter) {
        const dest = ROOMS[roomId].standPos;
        this.walkPuppyTo(dest.x, dest.z, false, () => {
          this.pupYaw = 0;
        });
      }
      this.persistState();
    }

    walkPuppyTo(tx, tz, run = false, onArrive = null) {
      this.targetPos = { x: tx, z: tz };
      this.walkSpeed = run ? 8.2 : 4.8;
      this.pupState = run ? 'run' : 'walk';
      this.onArriveCallback = onArrive;
    }

    triggerPupJump() {
      if (this.jumpTimer <= 0) {
        this.jumpTimer = 0.52;
        Audio.playBounce();
      }
    }

    // --- CARE ACTIONS ---

    feedPuppy(food) {
      if (this.minigame.mode !== 'none') return;
      this.wakeUp(true);
      this.switchRoom('kitchen', false);

      this.activeAction = 'moving_to_eat';
      this.activeFood = food;
      this.house.showFoodInBowl(food);

      const bowl = ROOMS.kitchen.bowlPos;
      this.walkPuppyTo(bowl.x - 0.88, bowl.z + 0.15, true, () => {
        this.activeAction = 'eat';
        this.pupState = 'eat';
        this.actionTimer = this.foodTotalDuration;
        this.eatSoundTick = 0;
        this.pupYaw = Math.PI / 2 - 0.15; // Face the food bowl!
        this.showReaction(`Mmm, ${food.name}! ${food.icon}`);
      });
    }

    startBath() {
      if (this.minigame.mode !== 'none') return;
      this.wakeUp(true);
      this.switchRoom('bathroom', false);

      this.activeAction = 'moving_to_bath';
      const tub = ROOMS.bathroom.tubPos;
      this.walkPuppyTo(tub.x, tub.z, true, () => {
        this.activeAction = 'bath';
        this.pupState = 'bath';
        this.pupY = tub.y;
        this.actionTimer = 3.2;
        this.bubbleTick = 0;
        this.pupYaw = 0;
        Audio.playBubble();
        this.house.spawnBathBubbles(8);
        this.showReaction('Splish splash! Bubble bath! 🫧');
      });
    }

    startSleep() {
      if (this.minigame.mode !== 'none') return;
      this.switchRoom('bedroom', false);

      this.activeAction = 'moving_to_sleep';
      const bed = ROOMS.bedroom.bedPos;
      this.walkPuppyTo(bed.x, bed.z, false, () => {
        this.activeAction = 'sleep';
        this.pupState = 'sleep';
        this.pupY = 0.25;
        this.pupYaw = 0.25;
        this.sleepSoundTick = 0;
        this.house.setSleepLighting(true);
        Audio.playSleep();
        this.showReaction('Sweet dreams... Zzz 💤');
        this.el.btnSleep.querySelector('.action-label').textContent = 'Wake Up';
      });
    }

    wakeUp(quiet = false) {
      if (this.activeAction === 'sleep' || this.activeAction === 'moving_to_sleep') {
        this.activeAction = null;
        this.pupState = 'idle';
        this.pupY = 0;
        this.house.setSleepLighting(false);
        this.el.btnSleep.querySelector('.action-label').textContent = 'Sleep';
        if (!quiet) {
          Audio.playBark(1.1);
          this.triggerPupJump();
          this.showReaction('Good morning! Feeling energized! ⚡');
        }
      }
    }

    petPuppy() {
      if (this.activeAction === 'sleep') {
        this.wakeUp();
        return;
      }
      Audio.playPet();
      Audio.playBark(1.2);
      this.triggerPupJump();
      this.house.spawnParticles(this.pupX, 1.45, this.pupZ, 0xff5e7e, 10, true);

      this.adjustStat('happiness', 12);
      this.awardPoints(5);
      const msgs = ['Loves ear scratches! ❤️', 'Happy tail wags! 🐾', 'Best friends forever! 🥰'];
      this.showReaction(msgs[Math.floor(Math.random() * msgs.length)]);
      this.updateAllUI();
    }

    // --- GARDEN PLAY & MINI-GAMES ---

    tossBallRandomly() {
      this.switchRoom('garden', false);
      const tx = ROOMS.garden.centerX + (Math.random() - 0.5) * 7.5;
      const tz = (Math.random() - 0.5) * 5.0;
      this.throwBallAt(tx, tz);
    }

    throwBallAt(tx, tz) {
      this.ballActive = true;
      this.ballPos.set(this.pupX, 1.2, this.pupZ + 0.5);
      this.ballVel.set((tx - this.ballPos.x) * 1.6, 5.2, (tz - this.ballPos.z) * 1.6);
      Audio.playBounce();

      this.activeAction = 'ball';
      this.walkPuppyTo(tx, tz, true, () => {
        this.triggerPupJump();
        Audio.playBark(1.05);
        this.house.spawnParticles(tx, 0.8, tz, 0xfbbf24, 10, true);
        this.adjustStat('happiness', 14);
        this.adjustStat('energy', -6);
        this.adjustStat('cleanliness', -4);
        this.awardPoints(8);
        this.pupState = 'play';
        this.actionTimer = 1.0;
        this.showReaction('Got the ball! ⚽ +8 🐾');
        this.updateAllUI();
      });
    }

    playSqueakyToy() {
      this.switchRoom('garden', false);
      const toy = ROOMS.garden.toyHome;
      this.activeAction = 'toy';
      this.walkPuppyTo(toy.x, toy.z + 0.4, true, () => {
        Audio.playSqueak();
        this.triggerPupJump();
        this.pupState = 'play';
        this.actionTimer = 1.5;
        this.house.spawnParticles(toy.x, 0.7, toy.z, 0x38bdf8, 10, true);
        this.adjustStat('happiness', 12);
        this.adjustStat('energy', -5);
        this.awardPoints(6);
        this.showReaction('Squeak squeak! 🧸 +6 🐾');
        this.updateAllUI();
      });
    }

    startMiniGame(mode) {
      this.switchRoom('garden', false);
      this.clearMinigameItems();

      this.minigame.mode = mode;
      this.minigame.timeLeft = 25;
      this.minigame.score = 0;
      this.minigame.combo = 0;
      this.minigame.spawnTimer = 0.4;
      this.minigame.catchLane = 1;

      this.el.mgBanner.classList.remove('hidden');
      this.el.mgScore.textContent = '0';
      this.el.mgTimer.textContent = '25s';

      if (mode === 'fetch') {
        this.el.mgTitle.textContent = '🎯 Fetch Frenzy!';
        this.el.mgDesc.textContent = 'Click the glowing ring (or press Space) to throw the ball!';
        this.el.mgCatchControls.classList.add('hidden');
        this.spawnFetchTarget();
      } else {
        this.el.mgTitle.textContent = '🍬 Treat Catch!';
        this.el.mgDesc.textContent = 'Use ← / → (or buttons) & Space to catch falling treats!';
        this.el.mgCatchControls.classList.remove('hidden');
        const laneX = ROOMS.garden.centerX;
        this.walkPuppyTo(laneX, 1.5, true);
      }
      Audio.playBark(1.15);
    }

    spawnFetchTarget() {
      if (this.minigame.fetchTargetMesh) {
        this.scene.remove(this.minigame.fetchTargetMesh);
      }
      const tx = ROOMS.garden.centerX + (Math.random() - 0.5) * 8.2;
      const tz = -1.8 + Math.random() * 4.4;
      this.minigame.fetchTarget = { x: tx, z: tz };

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.65, 0.09, 10, 24),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(tx, 0.08, tz);
      this.scene.add(ring);
      this.minigame.fetchTargetMesh = ring;
    }

    moveCatchLane(dir) {
      if (this.minigame.mode !== 'catch') return;
      this.minigame.catchLane = Math.max(0, Math.min(2, this.minigame.catchLane + dir));
      const laneOffsets = [-3.0, 0, 3.0];
      const tx = ROOMS.garden.centerX + laneOffsets[this.minigame.catchLane];
      this.walkPuppyTo(tx, 1.5, true);
    }

    spawnFallingTreat() {
      const lane = Math.floor(Math.random() * 3);
      const laneOffsets = [-3.0, 0, 3.0];
      const x = ROOMS.garden.centerX + laneOffsets[lane];
      const isGold = Math.random() < 0.25;
      const color = isGold ? 0xfbbf24 : [0xff5e7e, 0x38bdf8, 0x10b981, 0xc084fc][lane];

      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(isGold ? 0.34 : 0.26, 0),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35 })
      );
      mesh.position.set(x, 6.2, 1.5);
      this.scene.add(mesh);

      this.minigame.fallingTreats.push({
        mesh,
        lane,
        x,
        y: 6.2,
        vy: -3.2 - Math.random() * 1.2,
        points: isGold ? 15 : 8
      });
    }

    clearMinigameItems() {
      if (this.minigame.fetchTargetMesh) {
        this.scene.remove(this.minigame.fetchTargetMesh);
        this.minigame.fetchTargetMesh = null;
      }
      for (const ft of this.minigame.fallingTreats) {
        this.scene.remove(ft.mesh);
      }
      this.minigame.fallingTreats = [];
    }

    endMiniGame(cancelled = false) {
      if (this.minigame.mode === 'none') return;
      const earned = this.minigame.score;
      this.clearMinigameItems();
      this.minigame.mode = 'none';
      this.el.mgBanner.classList.add('hidden');
      this.el.mgCatchControls.classList.add('hidden');

      if (!cancelled && earned > 0) {
        Audio.playUnlock();
        this.awardPoints(earned);
        this.adjustStat('happiness', 22);
        this.adjustStat('energy', -12);
        this.showReaction(`Mini-Game Complete! +${earned} 🐾!`);
      } else {
        this.showReaction('Good game, pup! 🐾');
      }
      this.persistState();
      this.updateAllUI();
    }

    // --- HELPERS & UI UPDATES ---

    adjustStat(key, delta) {
      this.save.stats[key] = Math.max(0, Math.min(100, this.save.stats[key] + delta));
      if (key === 'cleanliness') {
        this.puppy.setDirtiness(this.save.stats.cleanliness);
      }
    }

    awardPoints(amount) {
      this.save.points += amount;
    }

    getEmotion() {
      const s = this.save.stats;
      if (this.activeAction === 'sleep') return { key: 'sleepy', label: 'Sleeping 💤', cls: 'emo-sleep' };
      if (s.hunger < 28) return { key: 'hungry', label: 'Hungry 🍖', cls: 'emo-warn' };
      if (s.energy < 25) return { key: 'sleepy', label: 'Sleepy 💤', cls: 'emo-sleep' };
      if (s.cleanliness < 30) return { key: 'dirty', label: 'Messy 🫧', cls: 'emo-warn' };
      if (s.happiness < 35) return { key: 'sad', label: 'Lonely 🥺', cls: 'emo-warn' };
      if (s.happiness >= 85) return { key: 'excited', label: 'Ecstatic 🥰', cls: 'emo-good' };
      if (s.happiness >= 60) return { key: 'happy', label: 'Happy 😊', cls: 'emo-good' };
      return { key: 'content', label: 'Content 🙂', cls: 'emo-mid' };
    }

    showReaction(text) {
      this.el.reactionBubble.textContent = text;
      this.el.reactionBubble.classList.add('visible');
      clearTimeout(this.reactionTimeout);
      this.reactionTimeout = setTimeout(() => {
        this.el.reactionBubble.classList.remove('visible');
      }, 2400);
    }

    updateAllUI() {
      const breed = PUPPY_BREEDS.find((b) => b.id === this.save.breedId) || PUPPY_BREEDS[0];
      this.el.petName.textContent = this.save.petName;
      this.el.petBreed.textContent = breed.breed;
      this.el.pointsVal.textContent = String(this.save.points);
      this.el.muteBtn.textContent = this.save.muted ? '🔇' : '🔊';

      const emo = this.getEmotion();
      this.el.emotionBadge.textContent = emo.label;
      this.el.emotionBadge.className = `emotion-badge ${emo.cls}`;

      const updateMeter = (bar, valEl, num) => {
        const pct = Math.round(num);
        bar.style.width = `${pct}%`;
        valEl.textContent = `${pct}%`;
        bar.classList.toggle('low', pct < 30);
      };
      updateMeter(this.el.barHappy, this.el.valHappy, this.save.stats.happiness);
      updateMeter(this.el.barHunger, this.el.valHunger, this.save.stats.hunger);
      updateMeter(this.el.barEnergy, this.el.valEnergy, this.save.stats.energy);
      updateMeter(this.el.barClean, this.el.valClean, this.save.stats.cleanliness);

      this.el.roomBtns.forEach((b) => b.classList.toggle('active', b.dataset.room === this.save.room));
    }

    updateReactionPosition() {
      if (!this.el.reactionBubble.classList.contains('visible')) return;
      const v = new THREE.Vector3(this.pupX, this.pupY + 2.25, this.pupZ);
      v.project(this.camera);
      const x = (v.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
      this.el.reactionBubble.style.left = `${x}px`;
      this.el.reactionBubble.style.top = `${y}px`;
    }

    // --- SIMULATION UPDATE ---

    updateSimulation(dt, timeSec) {
      // Passive needs decay (gentle pace)
      if (this.activeAction !== 'sleep') {
        this.adjustStat('hunger', -0.45 * dt);
        this.adjustStat('energy', -0.28 * dt);
        this.adjustStat('cleanliness', (this.save.room === 'garden' ? -0.5 : -0.24) * dt);
        const lowNeeds =
          this.save.stats.hunger < 25 || this.save.stats.energy < 25 || this.save.stats.cleanliness < 25;
        this.adjustStat('happiness', (lowNeeds ? -0.55 : -0.25) * dt);
      }

      // Puppy navigation toward targetPos
      if (this.targetPos) {
        const dx = this.targetPos.x - this.pupX;
        const dz = this.targetPos.z - this.pupZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.14) {
          this.pupX = this.targetPos.x;
          this.pupZ = this.targetPos.z;
          this.targetPos = null;
          if (this.onArriveCallback) {
            const cb = this.onArriveCallback;
            this.onArriveCallback = null;
            cb();
          } else {
            this.pupState = 'idle';
            this.pupYaw = 0;
          }
        } else {
          const step = Math.min(dist, this.walkSpeed * dt);
          this.pupX += (dx / dist) * step;
          this.pupZ += (dz / dist) * step;
          this.pupYaw = Math.atan2(dx, dz);
        }
      }

      // Active Action Choreography
      if (this.activeAction === 'eat') {
        this.actionTimer -= dt;
        this.eatSoundTick -= dt;
        if (this.eatSoundTick <= 0) {
          Audio.playEat(this.activeFood && this.activeFood.id === 'milk');
          this.eatSoundTick = 0.6;
          this.house.spawnParticles(
            ROOMS.kitchen.bowlPos.x,
            0.55,
            ROOMS.kitchen.bowlPos.z,
            this.activeFood ? this.activeFood.color : 0xfbbf24,
            4
          );
        }
        this.house.setFoodProgress(Math.max(0.05, this.actionTimer / this.foodTotalDuration));

        if (this.actionTimer <= 0) {
          const food = this.activeFood;
          this.house.clearFoodInBowl();
          this.activeAction = null;
          this.activeFood = null;
          this.pupState = 'idle';
          this.pupYaw = 0;
          if (food) {
            this.adjustStat('hunger', food.hunger);
            this.adjustStat('happiness', food.happiness);
            this.adjustStat('energy', food.energy);
            this.awardPoints(food.points);
            this.triggerPupJump();
            Audio.playBark(1.15);
            this.showReaction(`All gone! +${food.points} 🐾`);
          }
          this.persistState();
        }
      } else if (this.activeAction === 'bath') {
        this.actionTimer -= dt;
        this.bubbleTick -= dt;
        if (this.bubbleTick <= 0) {
          this.house.spawnBathBubbles(5);
          Audio.playBubble();
          this.bubbleTick = 0.48;
        }
        if (this.actionTimer <= 0) {
          this.activeAction = null;
          this.pupState = 'idle';
          this.pupY = 0;
          this.adjustStat('cleanliness', 100);
          this.adjustStat('happiness', 18);
          this.awardPoints(15);
          this.walkPuppyTo(ROOMS.bathroom.standPos.x, ROOMS.bathroom.standPos.z, false, () => {
            this.triggerPupJump();
            Audio.playBark(1.2);
            this.showReaction('Squeaky clean! ✨ +15 🐾');
          });
          this.persistState();
        }
      } else if (this.activeAction === 'sleep') {
        this.adjustStat('energy', 13 * dt);
        this.adjustStat('happiness', 2.5 * dt);
        this.sleepSoundTick -= dt;
        if (this.sleepSoundTick <= 0) {
          this.house.spawnParticles(this.pupX, 1.3, this.pupZ, 0xa5b4fc, 3, true);
          this.sleepSoundTick = 1.6;
        }
        if (this.save.stats.energy >= 99.8) {
          this.awardPoints(12);
          this.wakeUp();
          this.walkPuppyTo(ROOMS.bedroom.standPos.x, ROOMS.bedroom.standPos.z);
        }
      } else if (this.activeAction === 'ball' || this.activeAction === 'toy') {
        if (!this.targetPos && this.actionTimer > 0) {
          this.actionTimer -= dt;
          if (this.actionTimer <= 0) {
            this.activeAction = null;
            this.pupState = 'idle';
            if (this.minigame.mode === 'fetch') {
              this.minigame.score += 15;
              this.el.mgScore.textContent = String(this.minigame.score);
              this.spawnFetchTarget();
            }
          }
        }
      }

      // Jump arc
      if (this.jumpTimer > 0) {
        this.jumpTimer = Math.max(0, this.jumpTimer - dt);
        const p = 1 - this.jumpTimer / 0.52;
        this.jumpHeight = Math.sin(p * Math.PI) * 1.15;
      } else {
        this.jumpHeight = 0;
      }

      // Ball physics in garden
      if (this.ballActive) {
        this.ballPos.x += this.ballVel.x * dt;
        this.ballPos.y += this.ballVel.y * dt;
        this.ballPos.z += this.ballVel.z * dt;
        this.ballVel.y -= 15 * dt;
        if (this.ballPos.y <= 0.32) {
          this.ballPos.y = 0.32;
          this.ballVel.y = Math.abs(this.ballVel.y) * 0.52;
          this.ballVel.x *= 0.72;
          this.ballVel.z *= 0.72;
          if (Math.hypot(this.ballVel.x, this.ballVel.z) < 0.25 && this.ballVel.y < 0.5) {
            this.ballActive = false;
          }
        }
        this.house.ball.position.copy(this.ballPos);
        this.house.ball.rotation.x += 6 * dt;
      } else {
        this.house.ball.position.y = 0.32 + Math.abs(Math.sin(timeSec * 2.2)) * 0.05;
      }

      // Squeaky toy gentle bob
      this.house.squeakyToy.rotation.y = timeSec * 1.4;

      // Mini-game Loop
      if (this.minigame.mode !== 'none') {
        this.minigame.timeLeft -= dt;
        this.el.mgTimer.textContent = `${Math.max(0, Math.ceil(this.minigame.timeLeft))}s`;

        if (this.minigame.mode === 'fetch' && this.minigame.fetchTargetMesh) {
          const s = 1 + Math.sin(timeSec * 6) * 0.14;
          this.minigame.fetchTargetMesh.scale.set(s, s, 1);
        }

        if (this.minigame.mode === 'catch') {
          this.minigame.spawnTimer -= dt;
          if (this.minigame.spawnTimer <= 0) {
            this.spawnFallingTreat();
            this.minigame.spawnTimer = 0.95;
          }
          for (let i = this.minigame.fallingTreats.length - 1; i >= 0; i--) {
            const ft = this.minigame.fallingTreats[i];
            ft.y += ft.vy * dt;
            ft.mesh.position.y = ft.y;
            ft.mesh.rotation.y += 4 * dt;

            if (Math.abs(this.pupX - ft.x) < 1.15 && ft.y < 1.7 + this.jumpHeight && ft.y > 0.2) {
              this.minigame.score += ft.points;
              this.el.mgScore.textContent = String(this.minigame.score);
              Audio.playPet();
              this.house.spawnParticles(ft.x, ft.y, 1.5, 0xfbbf24, 8, true);
              this.scene.remove(ft.mesh);
              this.minigame.fallingTreats.splice(i, 1);
              continue;
            }
            if (ft.y <= 0.1) {
              this.scene.remove(ft.mesh);
              this.minigame.fallingTreats.splice(i, 1);
            }
          }
        }

        if (this.minigame.timeLeft <= 0) {
          this.endMiniGame(false);
        }
      }

      // Apply puppy position & animation
      this.puppy.root.position.set(this.pupX, this.pupY, this.pupZ);
      this.puppy.root.rotation.y += (this.pupYaw - this.puppy.root.rotation.y) * Math.min(1, dt * 10);

      const emotion = this.getEmotion().key;
      const animState = this.jumpHeight > 0.08 && this.pupState !== 'walk' && this.pupState !== 'run' ? 'jump' : this.pupState;
      this.puppy.updateAnimation(dt, timeSec, animState, emotion, this.jumpHeight);
      this.house.update(dt, timeSec);

      // Smooth Camera Glide to Current Room + subtle pointer tilt
      const room = ROOMS[this.save.room];
      const targetCamPos = new THREE.Vector3(
        room.camPos.x + this.pointerOffsetX,
        room.camPos.y + this.pointerOffsetY,
        room.camPos.z
      );
      const targetCamLook = new THREE.Vector3(
        room.camLook.x + (this.pupX - room.centerX) * 0.22,
        room.camLook.y,
        room.camLook.z
      );
      this.camCurrentPos.lerp(targetCamPos, Math.min(1, dt * 5.2));
      this.camCurrentLook.lerp(targetCamLook, Math.min(1, dt * 5.8));
      this.camera.position.copy(this.camCurrentPos);
      this.camera.lookAt(this.camCurrentLook);

      this.updateReactionPosition();
      this.updateAllUI();
    }

    animate(now) {
      requestAnimationFrame(this.animate);
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      const timeSec = now / 1000;

      this.updateSimulation(dt, timeSec);

      this.saveTimer += dt;
      if (this.saveTimer >= 3.0) {
        this.saveTimer = 0;
        this.persistState();
      }

      this.renderer.render(this.scene, this.camera);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.petSimApp = new VirtualPetWorldApp();
  });
})(window);
