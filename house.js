/**
 * 3D House & Garden Environment for Virtual Pet World 3D Simulator.
 * Includes Bedroom, Kitchen (with visible 3D food items), Bathroom (with bathtub & bubbles),
 * and Garden (with doghouse, tree, flowers, bouncing ball, and squeaky toy).
 */
(function (global) {
  const { ROOMS } = global.PetSimData;

  function mat(color, roughness = 0.72, metalness = 0.05, emissive = 0x000000, emissiveIntensity = 0) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity
    });
  }

  function enableShadows(group, cast = true, receive = true) {
    group.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = cast;
        c.receiveShadow = receive;
      }
    });
  }

  class PetHouse3D {
    constructor(scene) {
      this.scene = scene;
      this.root = new THREE.Group();
      this.scene.add(this.root);

      this.foodGroup = new THREE.Group();
      this.bubbles = [];
      this.clouds = [];
      this.particles = [];
      this.minigameItems = [];

      this.buildSkyAndBase();
      this.buildBedroom();
      this.buildKitchen();
      this.buildBathroom();
      this.buildGarden();
    }

    buildSkyAndBase() {
      // Wide grass meadow beneath and around the house
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(140, 80),
        mat(0x7bd36c, 0.92)
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(8, -0.05, 0);
      ground.receiveShadow = true;
      this.root.add(ground);

      // Soft sky clouds
      const cloudMat = mat(0xffffff, 0.95);
      for (let i = 0; i < 8; i++) {
        const cloud = new THREE.Group();
        for (let p = 0; p < 3; p++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(1.3 + p * 0.25, 10, 10), cloudMat);
          puff.position.set((p - 1) * 1.4, (p % 2) * 0.35, 0);
          puff.scale.set(1.25, 0.78, 0.9);
          cloud.add(puff);
        }
        cloud.position.set(-14 + i * 8, 12.5 + (i % 3) * 1.6, -15 - (i % 2) * 6);
        cloud.userData.speed = 0.35 + (i % 3) * 0.18;
        this.root.add(cloud);
        this.clouds.push(cloud);
      }
    }

    buildRoomShell(centerX, width, depth, floorColor, wallColor, addTrim = true) {
      const grp = new THREE.Group();
      grp.position.set(centerX, 0, 0);

      // Floor
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.16, depth),
        mat(floorColor, 0.78)
      );
      floor.position.set(0, -0.04, 0);
      floor.receiveShadow = true;
      grp.add(floor);

      // Back wall
      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(width, 6.2, 0.28),
        mat(wallColor, 0.85)
      );
      backWall.position.set(0, 3.1, -depth / 2);
      backWall.receiveShadow = true;
      grp.add(backWall);

      if (addTrim) {
        const baseboard = new THREE.Mesh(
          new THREE.BoxGeometry(width, 0.32, 0.32),
          mat(0xffffff, 0.6)
        );
        baseboard.position.set(0, 0.18, -depth / 2 + 0.04);
        grp.add(baseboard);
      }

      // Sunny window on back wall
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.0, 0.36), mat(0xffffff, 0.5));
      winFrame.position.set(-1.8, 3.4, -depth / 2 + 0.04);
      grp.add(winFrame);

      const winGlass = new THREE.Mesh(
        new THREE.BoxGeometry(1.95, 1.65, 0.4),
        mat(0xb8ecff, 0.15, 0.2, 0xdcf7ff, 0.3)
      );
      winGlass.position.set(-1.8, 3.4, -depth / 2 + 0.04);
      grp.add(winGlass);

      this.root.add(grp);
      return grp;
    }

    buildBedroom() {
      const cx = ROOMS.bedroom.centerX;
      const room = this.buildRoomShell(cx, 11.8, 9.6, 0xdcb482, 0xefe3ff);

      // Left side wall closing the house
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.2, 9.6), mat(0xe6d6ff, 0.85));
      leftWall.position.set(-5.9, 3.1, 0);
      leftWall.receiveShadow = true;
      room.add(leftWall);

      // Cozy circular pastel rug
      const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.04, 28), mat(0xffc6d9, 0.9));
      rug.position.set(0.2, 0.05, 0.8);
      rug.receiveShadow = true;
      room.add(rug);

      // Nightstand + Glowing Lamp
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 1.0), mat(0xf4a261, 0.65));
      stand.position.set(-4.3, 0.6, -3.5);
      room.add(stand);

      const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.55, 10), mat(0xfbbf24, 0.3, 0.5));
      lampStem.position.set(-4.3, 1.45, -3.5);
      room.add(lampStem);

      this.lampShadeMat = mat(0xfff3b0, 0.35, 0, 0xffd166, 0.75);
      const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.55, 14, 1, true), this.lampShadeMat);
      lampShade.position.set(-4.3, 1.85, -3.5);
      room.add(lampShade);

      this.bedroomLight = new THREE.PointLight(0xffdf8e, 0.8, 12);
      this.bedroomLight.position.set(cx - 4.3, 2.2, -3.0);
      this.root.add(this.bedroomLight);

      // Bookshelf on back right
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 0.75), mat(0xb5835a, 0.75));
      shelf.position.set(3.2, 1.65, -4.1);
      room.add(shelf);

      const bookColors = [0xff5e7e, 0x38bdf8, 0x10b981, 0xfbbf24];
      bookColors.forEach((col, i) => {
        const book = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 0.45), mat(col, 0.6));
        book.position.set(2.5 + i * 0.34, 2.45, -4.0);
        room.add(book);
      });

      // Plush 3D Pet Bed at (-14.2, -1.4) -> local (-2.2, -1.4)
      const bedGroup = new THREE.Group();
      bedGroup.position.set(-2.2, 0.14, -1.4);
      const bedRim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.28, 12, 24), mat(0xff7aa2, 0.8));
      bedRim.rotation.x = Math.PI / 2;
      bedRim.position.y = 0.2;
      bedGroup.add(bedRim);

      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.12, 0.26, 22), mat(0xfff1f5, 0.9));
      cushion.position.y = 0.12;
      bedGroup.add(cushion);

      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.52), mat(0xffd166, 0.85));
      pillow.position.set(0, 0.26, -0.55);
      bedGroup.add(pillow);

      room.add(bedGroup);
      enableShadows(room);
    }

    buildKitchen() {
      const cx = ROOMS.kitchen.centerX;
      const room = this.buildRoomShell(cx, 11.8, 9.6, 0xf8fafc, 0xfff5d6);

      // Divider half-wall between Bedroom & Kitchen
      const div1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.2, 4.0), mat(0xfdf2d0, 0.85));
      div1.position.set(-5.9, 3.1, -2.8);
      room.add(div1);

      // Checkered tiles overlay
      const tileMat = mat(0x9be7d8, 0.65);
      for (let tx = -4.5; tx <= 4.5; tx += 1.5) {
        for (let tz = -3.0; tz <= 3.0; tz += 1.5) {
          if (Math.round((tx + tz) / 1.5) % 2 === 0) {
            const tile = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.03, 1.45), tileMat);
            tile.position.set(tx, 0.04, tz);
            tile.receiveShadow = true;
            room.add(tile);
          }
        }
      }

      // Kitchen Cabinets & Countertop
      const counter = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.6, 1.3), mat(0x6ee7b7, 0.65));
      counter.position.set(1.6, 0.85, -3.9);
      room.add(counter);

      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.14, 1.45), mat(0xfffbeb, 0.45));
      counterTop.position.set(1.6, 1.7, -3.9);
      room.add(counterTop);

      // Pastel Refrigerator
      const fridge = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.6, 1.4), mat(0x7dd3fc, 0.35, 0.1));
      fridge.position.set(-4.3, 1.85, -3.8);
      room.add(fridge);

      const fridgeHandle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.14), mat(0xffffff, 0.2, 0.7));
      fridgeHandle.position.set(-3.65, 2.3, -3.05);
      room.add(fridgeHandle);

      // 3D Pet Food Bowl & Water Bowl at (1.45, -0.55)
      const matPad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 1.35), mat(0xffb703, 0.7));
      matPad.position.set(1.9, 0.06, -0.55);
      room.add(matPad);

      // Food bowl
      const foodBowlOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.66, 0.28, 20),
        mat(0xff5e7e, 0.35)
      );
      foodBowlOuter.position.set(ROOMS.kitchen.bowlPos.x, 0.2, ROOMS.kitchen.bowlPos.z);
      room.add(foodBowlOuter);

      const foodBowlInner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.44, 0.08, 18),
        mat(0xf1f5f9, 0.3)
      );
      foodBowlInner.position.set(ROOMS.kitchen.bowlPos.x, 0.31, ROOMS.kitchen.bowlPos.z);
      room.add(foodBowlInner);

      // Water bowl beside it
      const waterBowlOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.54, 0.24, 18),
        mat(0x38bdf8, 0.35)
      );
      waterBowlOuter.position.set(2.55, 0.18, -0.55);
      room.add(waterBowlOuter);

      const waterPool = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, 0.06, 16),
        mat(0x7dd3fc, 0.1, 0.2, 0x38bdf8, 0.2)
      );
      waterPool.position.set(2.55, 0.28, -0.55);
      room.add(waterPool);

      // Dynamic Food Container in the bowl
      this.foodGroup.position.set(ROOMS.kitchen.bowlPos.x, 0.36, ROOMS.kitchen.bowlPos.z);
      this.root.add(this.foodGroup);

      enableShadows(room);
    }

    buildBathroom() {
      const cx = ROOMS.bathroom.centerX;
      const room = this.buildRoomShell(cx, 11.8, 9.6, 0xdbeafe, 0xdcf5ff);

      // Divider half-wall between Kitchen & Bathroom
      const div2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.2, 4.0), mat(0xe0f2fe, 0.85));
      div2.position.set(-5.9, 3.1, -2.8);
      room.add(div2);

      // Vanity & Mirror
      const vanity = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 1.1), mat(0xffffff, 0.5));
      vanity.position.set(-3.2, 0.8, -4.0);
      room.add(vanity);

      const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 20), mat(0xbae6fd, 0.1, 0.7));
      mirror.rotation.x = Math.PI / 2;
      mirror.position.set(-3.2, 3.1, -4.55);
      room.add(mirror);

      // 3D Bathtub at local (1.3, -1.1) => world (13.3, -1.1)
      const tubGroup = new THREE.Group();
      tubGroup.position.set(1.3, 0.08, -1.1);

      const tubBody = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.95, 1.75), mat(0xffffff, 0.3, 0.1));
      tubBody.position.y = 0.48;
      tubGroup.add(tubBody);

      const tubWater = new THREE.Mesh(
        new THREE.BoxGeometry(2.45, 0.12, 1.4),
        mat(0x60d5ff, 0.12, 0.25, 0x38bdf8, 0.22)
      );
      tubWater.position.y = 0.91;
      tubGroup.add(tubWater);

      // Chrome Faucet
      const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.55, 10), mat(0xe2e8f0, 0.2, 0.85));
      faucetStem.position.set(1.22, 1.2, 0);
      tubGroup.add(faucetStem);

      const faucetSpout = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.12), mat(0xe2e8f0, 0.2, 0.85));
      faucetSpout.position.set(1.06, 1.42, 0);
      tubGroup.add(faucetSpout);

      // Cute Rubber Ducky on tub corner!
      const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mat(0xfde047, 0.35));
      duckBody.position.set(-1.1, 1.08, 0.68);
      tubGroup.add(duckBody);

      const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), mat(0xfde047, 0.35));
      duckHead.position.set(-1.02, 1.26, 0.68);
      tubGroup.add(duckHead);

      const duckBeak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 6), mat(0xff7b00, 0.4));
      duckBeak.rotation.z = -Math.PI / 2;
      duckBeak.position.set(-0.9, 1.24, 0.68);
      tubGroup.add(duckBeak);

      room.add(tubGroup);

      // Bath mat
      const bathMat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 1.2), mat(0x5eead4, 0.9));
      bathMat.position.set(1.3, 0.07, 0.45);
      room.add(bathMat);

      enableShadows(room);
    }

    buildGarden() {
      const cx = ROOMS.garden.centerX;
      const garden = new THREE.Group();
      garden.position.set(cx, 0, 0);

      // Lush manicured lawn patch
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.12, 11.5), mat(0x5fc75a, 0.9));
      lawn.position.set(0, -0.01, 0);
      lawn.receiveShadow = true;
      garden.add(lawn);

      // White picket fence along back & right
      const fenceMat = mat(0xffffff, 0.7);
      for (let fx = -6.5; fx <= 6.5; fx += 0.95) {
        const picket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.25, 0.12), fenceMat);
        picket.position.set(fx, 0.62, -5.2);
        garden.add(picket);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.14, 0.1), fenceMat);
      rail.position.set(0, 0.85, -5.2);
      garden.add(rail);

      // Cozy Doghouse at local (-3.8, -3.2)
      const dh = new THREE.Group();
      dh.position.set(-3.8, 0.05, -3.2);
      const dhWalls = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.6, 2.2), mat(0xfde68a, 0.75));
      dhWalls.position.y = 0.8;
      dh.add(dhWalls);

      const dhRoof = new THREE.Mesh(new THREE.ConeGeometry(1.85, 1.15, 4), mat(0xef476f, 0.6));
      dhRoof.position.y = 2.15;
      dhRoof.rotation.y = Math.PI / 4;
      dh.add(dhRoof);

      const dhDoor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.1, 0.12), mat(0x332218, 0.9));
      dhDoor.position.set(0, 0.55, 1.1);
      dh.add(dhDoor);
      garden.add(dh);

      // Garden Tree at local (4.6, -3.2)
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 2.3, 10), mat(0x8d5b3c, 0.9));
      trunk.position.set(4.6, 1.15, -3.2);
      garden.add(trunk);

      const canopy1 = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 12), mat(0x40b86b, 0.82));
      canopy1.position.set(4.6, 3.0, -3.2);
      garden.add(canopy1);

      const canopy2 = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 12), mat(0x52d17c, 0.82));
      canopy2.position.set(3.8, 3.6, -2.8);
      garden.add(canopy2);

      // Flower bushes
      const flowerCols = [0xff4d6d, 0xffbe0b, 0xc084fc, 0x38bdf8];
      for (let i = 0; i < 6; i++) {
        const bush = new THREE.Group();
        bush.position.set(-5.8 + i * 2.2, 0.08, -4.4);
        const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), mat(0x34a853, 0.85));
        leaves.scale.set(1.2, 0.75, 1);
        bush.add(leaves);
        const blossom = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 8, 8),
          mat(flowerCols[i % flowerCols.length], 0.5)
        );
        blossom.position.set(0.08, 0.3, 0.15);
        bush.add(blossom);
        garden.add(bush);
      }

      this.root.add(garden);
      enableShadows(garden);

      // Interactive 3D Bouncing Ball
      const ballGrp = new THREE.Group();
      const ballGeo = new THREE.SphereGeometry(0.32, 16, 16);
      const ballMesh = new THREE.Mesh(ballGeo, mat(0xff5e7e, 0.35, 0.1));
      ballGrp.add(ballMesh);
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(0.315, 0.04, 8, 20),
        mat(0xffd166, 0.35)
      );
      ballGrp.add(stripe);
      ballGrp.position.set(ROOMS.garden.ballHome.x, 0.32, ROOMS.garden.ballHome.z);
      enableShadows(ballGrp);
      this.root.add(ballGrp);
      this.ball = ballGrp;

      // Interactive Squeaky Star Toy
      const toyGrp = new THREE.Group();
      const toyRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.1, 10, 18), mat(0x38bdf8, 0.4));
      toyRing.rotation.x = Math.PI / 2;
      toyGrp.add(toyRing);
      const toyCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), mat(0xfbbf24, 0.35));
      toyCore.position.y = 0.08;
      toyGrp.add(toyCore);
      toyGrp.position.set(ROOMS.garden.toyHome.x, 0.14, ROOMS.garden.toyHome.z);
      enableShadows(toyGrp);
      this.root.add(toyGrp);
      this.squeakyToy = toyGrp;
    }

    /**
     * Visibly spawns 3D food inside the Kitchen food bowl!
     */
    showFoodInBowl(foodItem) {
      this.clearFoodInBowl();
      const model = new THREE.Group();

      if (foodItem.id === 'milk') {
        const milk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.43, 0.4, 0.12, 18),
          mat(0xffffff, 0.2, 0.05, 0xfff8e7, 0.15)
        );
        milk.position.y = 0.02;
        model.add(milk);
      } else if (foodItem.id === 'biscuits') {
        const bMat = mat(0xdca15d, 0.75);
        [
          [-0.14, 0.06, 0.08],
          [0.14, 0.08, -0.06],
          [0, 0.16, 0.02],
          [-0.08, 0.12, -0.14]
        ].forEach(([bx, by, bz]) => {
          const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), bMat);
          disc.position.set(bx, by, bz);
          disc.rotation.z = (bx - bz) * 0.6;
          model.add(disc);
        });
      } else if (foodItem.id === 'bone') {
        const boneMat = mat(0xfff1c9, 0.55);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.16), boneMat);
        bar.position.y = 0.12;
        bar.rotation.y = 0.35;
        model.add(bar);
        [-0.26, 0.26].forEach((kx) => {
          [-0.08, 0.08].forEach((kz) => {
            const k = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), boneMat);
            k.position.set(kx, 0.12, kz);
            model.add(k);
          });
        });
      } else if (foodItem.id === 'meat') {
        const meatMat = mat(0xd94848, 0.55);
        const fatMat = mat(0xfff1e6, 0.5);
        const steak = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.18, 14), meatMat);
        steak.scale.set(1.15, 1, 0.85);
        steak.position.y = 0.1;
        model.add(steak);
        const boneDot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 10), fatMat);
        boneDot.position.set(0.12, 0.1, 0.05);
        model.add(boneDot);
      } else {
        // colourful rainbow treats
        const cols = [0xff7eb6, 0x4de3c1, 0x5aa9ff, 0xfbbf24, 0xb685ff];
        for (let i = 0; i < 6; i++) {
          const piece = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.12, 0.16),
            mat(cols[i % cols.length], 0.4, 0.1, cols[i % cols.length], 0.15)
          );
          const ang = (i / 6) * Math.PI * 2;
          piece.position.set(Math.cos(ang) * 0.18, 0.08 + (i % 2) * 0.08, Math.sin(ang) * 0.18);
          piece.rotation.y = ang;
          model.add(piece);
        }
      }

      enableShadows(model, true, true);
      this.foodGroup.add(model);
      this.foodGroup.scale.setScalar(1);
    }

    setFoodProgress(remainingRatio) {
      const s = Math.max(0.01, remainingRatio);
      this.foodGroup.scale.set(s, s, s);
    }

    clearFoodInBowl() {
      while (this.foodGroup.children.length > 0) {
        this.foodGroup.remove(this.foodGroup.children[0]);
      }
    }

    spawnBathBubbles(count = 4) {
      const bMat = new THREE.MeshStandardMaterial({
        color: 0xe0f7ff,
        roughness: 0.1,
        metalness: 0.2,
        transparent: true,
        opacity: 0.72
      });
      for (let i = 0; i < count; i++) {
        const r = 0.09 + Math.random() * 0.15;
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 10), bMat);
        mesh.position.set(
          ROOMS.bathroom.tubPos.x + (Math.random() - 0.5) * 1.5,
          1.05 + Math.random() * 0.3,
          ROOMS.bathroom.tubPos.z + (Math.random() - 0.5) * 0.9
        );
        this.root.add(mesh);
        this.bubbles.push({
          mesh,
          vy: 0.9 + Math.random() * 1.1,
          wobble: Math.random() * Math.PI * 2,
          life: 1.4 + Math.random() * 0.8
        });
      }
    }

    spawnParticles(x, y, z, colorHex, count = 8, isHeart = false) {
      const pMat = new THREE.MeshBasicMaterial({ color: colorHex });
      const geo = isHeart
        ? new THREE.OctahedronGeometry(0.12, 0)
        : new THREE.BoxGeometry(0.12, 0.12, 0.12);

      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(geo, pMat);
        mesh.position.set(x, y, z);
        this.root.add(mesh);
        this.particles.push({
          mesh,
          vx: (Math.random() - 0.5) * 3.5,
          vy: 1.8 + Math.random() * 2.8,
          vz: (Math.random() - 0.5) * 3.5,
          life: 0.7 + Math.random() * 0.35
        });
      }
    }

    setSleepLighting(isSleeping) {
      if (this.bedroomLight) {
        this.bedroomLight.intensity = isSleeping ? 0.35 : 0.85;
      }
      if (this.lampShadeMat) {
        this.lampShadeMat.emissiveIntensity = isSleeping ? 0.25 : 0.75;
      }
    }

    update(dt, time) {
      // Clouds drift
      for (const cloud of this.clouds) {
        cloud.position.x += cloud.userData.speed * dt;
        if (cloud.position.x > 46) cloud.position.x = -22;
      }

      // Bath bubbles rise & pop
      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        b.life -= dt;
        b.mesh.position.y += b.vy * dt;
        b.mesh.position.x += Math.sin(time * 4 + b.wobble) * 0.35 * dt;
        if (b.life <= 0) {
          this.root.remove(b.mesh);
          this.bubbles.splice(i, 1);
        }
      }

      // Burst particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vy -= 5.2 * dt;
        p.mesh.scale.setScalar(Math.max(0.01, p.life * 1.4));
        if (p.life <= 0) {
          this.root.remove(p.mesh);
          this.particles.splice(i, 1);
        }
      }
    }
  }

  global.PetSimHouse = PetHouse3D;
})(window);
