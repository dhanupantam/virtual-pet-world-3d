/**
 * Adorable 3D Customizable Puppy for Virtual Pet World 3D Simulator.
 * Supports multiple breeds, collars, clothes, hats, dirt spots,
 * emotional expressions, and smooth animations (idle, walk, run, jump, eat, sleep, bath, play).
 */
(function (global) {
  const { ACCESSORIES } = global.PetSimData;

  function makeMat(color, roughness = 0.6, metalness = 0.05, emissive = 0x000000, emissiveIntensity = 0) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity
    });
  }

  class Puppy3D {
    constructor(breed) {
      this.root = new THREE.Group();
      this.rig = new THREE.Group();
      this.root.add(this.rig);

      this.coatMat = makeMat(0xe8a854, 0.65);
      this.bellyMat = makeMat(0xfdf0d5, 0.7);
      this.earMat = makeMat(0xc97b32, 0.68);
      this.spotMat = makeMat(0x262936, 0.7);
      this.noseMat = makeMat(0x1f1d24, 0.25, 0.1);
      this.eyeMat = makeMat(0x18181f, 0.12, 0.1);
      this.eyeShineMat = makeMat(0xffffff, 0.1, 0, 0xffffff, 0.5);
      this.tongueMat = makeMat(0xff6b8b, 0.45);
      this.dirtMat = makeMat(0x8b5a2b, 0.9);

      this.spots = [];
      this.dirtPatches = [];
      this.accessorySlots = {
        collar: new THREE.Group(),
        clothes: new THREE.Group(),
        hat: new THREE.Group()
      };

      this.buildBody();
      this.applyBreed(breed);

      this.blinkTimer = 2.5;
      this.isBlinking = false;
      this.sleepBlend = 0;
    }

    buildBody() {
      // Torso
      this.torso = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 1.32), this.coatMat);
      this.torso.position.set(0, 0.76, 0);
      this.rig.add(this.torso);

      // Fluffy chest & rump
      this.chest = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 14), this.bellyMat);
      this.chest.scale.set(0.95, 0.95, 0.85);
      this.chest.position.set(0, 0.76, 0.52);
      this.rig.add(this.chest);

      this.rump = new THREE.Mesh(new THREE.SphereGeometry(0.43, 16, 14), this.coatMat);
      this.rump.scale.set(0.98, 0.92, 0.82);
      this.rump.position.set(0, 0.76, -0.5);
      this.rig.add(this.rump);

      // Dalmatian/coat spots (hidden unless breed has spotColor)
      const spotOffsets = [
        [0.43, 0.86, 0.15, 0.14],
        [-0.43, 0.82, -0.22, 0.16],
        [0.24, 1.13, -0.1, 0.15],
        [-0.22, 1.13, 0.24, 0.12]
      ];
      spotOffsets.forEach(([sx, sy, sz, sr]) => {
        const spot = new THREE.Mesh(new THREE.SphereGeometry(sr, 10, 10), this.spotMat);
        spot.scale.set(0.4, 0.9, 0.9);
        if (sy > 1.05) spot.scale.set(0.9, 0.3, 0.9);
        spot.position.set(sx, sy, sz);
        this.rig.add(spot);
        this.spots.push(spot);
      });

      // Dirt patches (visible when cleanliness is low)
      const dirtOffsets = [
        [0.39, 0.68, 0.28],
        [-0.39, 0.72, -0.1],
        [0.12, 1.14, 0.05],
        [-0.18, 0.32, 0.44]
      ];
      dirtOffsets.forEach(([dx, dy, dz]) => {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), this.dirtMat);
        d.scale.set(1.1, 0.45, 1.1);
        d.position.set(dx, dy, dz);
        d.visible = false;
        this.rig.add(d);
        this.dirtPatches.push(d);
      });

      // Clothes & Collar slots on torso
      this.rig.add(this.accessorySlots.clothes);
      this.rig.add(this.accessorySlots.collar);

      // Head Group (facing +Z by default for front-facing house camera!)
      this.headGroup = new THREE.Group();
      this.headGroup.position.set(0, 1.26, 0.62);
      this.rig.add(this.headGroup);

      const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.72), this.coatMat);
      this.headGroup.add(headBox);

      const forehead = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 14), this.coatMat);
      forehead.scale.set(1.02, 0.7, 0.94);
      forehead.position.set(0, 0.16, 0);
      this.headGroup.add(forehead);

      // Snout & cheeks
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.36), this.bellyMat);
      snout.position.set(0, -0.11, 0.42);
      this.headGroup.add(snout);

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), this.noseMat);
      nose.scale.set(1.25, 0.85, 0.9);
      nose.position.set(0, -0.02, 0.6);
      this.headGroup.add(nose);

      // Cute pink tongue
      this.tongue = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.2), this.tongueMat);
      this.tongue.position.set(0.03, -0.24, 0.46);
      this.tongue.rotation.x = -0.35;
      this.headGroup.add(this.tongue);

      // Expressive eyes + eyelids for blinking/sleeping
      this.eyes = [];
      this.eyelids = [];
      [-1, 1].forEach((side) => {
        const eyeWrap = new THREE.Group();
        eyeWrap.position.set(side * 0.2, 0.1, 0.36);

        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 12), this.eyeMat);
        eyeWrap.add(eye);

        const shine = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), this.eyeShineMat);
        shine.position.set(side * 0.022, 0.032, 0.075);
        eyeWrap.add(shine);

        // Eyelid cap that scales down when blinking/sleeping
        const lid = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.12), this.coatMat);
        lid.position.set(0, 0.05, 0.03);
        lid.scale.y = 0.01;
        eyeWrap.add(lid);

        this.headGroup.add(eyeWrap);
        this.eyes.push(eyeWrap);
        this.eyelids.push(lid);
      });

      // Ear pivots (we build both floppy & perky meshes and toggle visibility per breed)
      this.leftEarPivot = new THREE.Group();
      this.leftEarPivot.position.set(-0.4, 0.2, -0.02);
      this.rightEarPivot = new THREE.Group();
      this.rightEarPivot.position.set(0.4, 0.2, -0.02);

      // Floppy ears
      this.floppyLeft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.3), this.earMat);
      this.floppyLeft.position.set(-0.04, -0.2, 0);
      this.floppyLeft.rotation.z = 0.14;
      this.leftEarPivot.add(this.floppyLeft);

      this.floppyRight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.3), this.earMat);
      this.floppyRight.position.set(0.04, -0.2, 0);
      this.floppyRight.rotation.z = -0.14;
      this.rightEarPivot.add(this.floppyRight);

      // Perky ears (for Shiba/Mochi)
      this.perkyLeft = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.38, 4), this.earMat);
      this.perkyLeft.position.set(0.08, 0.24, 0.02);
      this.perkyLeft.rotation.y = Math.PI / 4;
      this.perkyLeft.rotation.z = 0.18;
      this.leftEarPivot.add(this.perkyLeft);

      this.perkyRight = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.38, 4), this.earMat);
      this.perkyRight.position.set(-0.08, 0.24, 0.02);
      this.perkyRight.rotation.y = Math.PI / 4;
      this.perkyRight.rotation.z = -0.18;
      this.rightEarPivot.add(this.perkyRight);

      this.headGroup.add(this.leftEarPivot);
      this.headGroup.add(this.rightEarPivot);

      // Hat slot on top of head
      this.accessorySlots.hat.position.set(0, 0.38, 0.02);
      this.headGroup.add(this.accessorySlots.hat);

      // Tail Pivot
      this.tailPivot = new THREE.Group();
      this.tailPivot.position.set(0, 0.98, -0.68);
      this.straightTail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.16), this.coatMat);
      this.straightTail.position.set(0, 0.22, -0.1);
      this.straightTail.rotation.x = 0.48;
      this.tailPivot.add(this.straightTail);

      this.tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), this.bellyMat);
      this.tailTip.position.set(0, 0.44, -0.22);
      this.tailPivot.add(this.tailTip);

      this.curlyTail = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.08, 10, 16, Math.PI * 1.4), this.coatMat);
      this.curlyTail.position.set(0, 0.2, -0.05);
      this.curlyTail.rotation.y = Math.PI / 2;
      this.tailPivot.add(this.curlyTail);

      this.rig.add(this.tailPivot);

      // 4 Articulated Legs
      const makeLeg = (x, z) => {
        const pivot = new THREE.Group();
        pivot.position.set(x, 0.54, z);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.22), this.coatMat);
        leg.position.set(0, -0.22, 0);
        pivot.add(leg);
        const paw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.3), this.bellyMat);
        paw.position.set(0, -0.46, 0.05);
        pivot.add(paw);
        this.rig.add(pivot);
        return pivot;
      };

      this.legs = {
        fl: makeLeg(-0.26, 0.44),
        fr: makeLeg(0.26, 0.44),
        bl: makeLeg(-0.26, -0.44),
        br: makeLeg(0.26, -0.44)
      };

      this.enableShadows(this.root);
    }

    enableShadows(group) {
      group.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
    }

    applyBreed(breed) {
      this.breed = breed;
      this.coatMat.color.setHex(breed.coatColor);
      this.bellyMat.color.setHex(breed.bellyColor);
      this.earMat.color.setHex(breed.earColor);

      const hasSpots = breed.spotColor !== null;
      if (hasSpots) {
        this.spotMat.color.setHex(breed.spotColor);
      }
      this.spots.forEach((s) => {
        s.visible = hasSpots;
      });

      const isPerky = breed.earStyle === 'perky';
      this.floppyLeft.visible = !isPerky;
      this.floppyRight.visible = !isPerky;
      this.perkyLeft.visible = isPerky;
      this.perkyRight.visible = isPerky;

      const isCurly = breed.tailStyle === 'curly';
      this.straightTail.visible = !isCurly;
      this.tailTip.visible = !isCurly;
      this.curlyTail.visible = isCurly;
    }

    clearGroup(grp) {
      while (grp.children.length > 0) {
        grp.remove(grp.children[0]);
      }
    }

    applyAccessories(equipped) {
      // Collar
      this.clearGroup(this.accessorySlots.collar);
      const collarItem = ACCESSORIES.collars.find((c) => c.id === equipped.collar);
      if (collarItem && collarItem.color !== null) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.36, 0.07, 10, 22),
          makeMat(collarItem.color, 0.35, 0.15)
        );
        ring.rotation.x = Math.PI * 0.62;
        ring.position.set(0, 1.0, 0.5);
        this.accessorySlots.collar.add(ring);

        const tag = new THREE.Mesh(
          new THREE.SphereGeometry(0.09, 10, 10),
          makeMat(collarItem.tagColor, 0.2, 0.6)
        );
        tag.position.set(0, 0.78, 0.84);
        this.accessorySlots.collar.add(tag);
      }

      // Clothes
      this.clearGroup(this.accessorySlots.clothes);
      const clothItem = ACCESSORIES.clothes.find((c) => c.id === equipped.clothes);
      if (clothItem && clothItem.style !== 'none') {
        const mainMat = makeMat(clothItem.color, 0.65);
        const accMat = makeMat(clothItem.accent, 0.55);

        if (clothItem.style === 'bandana') {
          const band = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.48, 4), mainMat);
          band.rotation.x = Math.PI;
          band.rotation.y = Math.PI / 4;
          band.position.set(0, 0.74, 0.72);
          this.accessorySlots.clothes.add(band);
        } else if (clothItem.style === 'sweater') {
          const coat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.77, 0.96), mainMat);
          coat.position.set(0, 0.77, 0.04);
          this.accessorySlots.clothes.add(coat);
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.98), accMat);
          stripe.position.set(0, 0.8, 0.04);
          this.accessorySlots.clothes.add(stripe);
        } else if (clothItem.style === 'cape') {
          const cape = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.1, 1.15), mainMat);
          cape.position.set(0, 1.15, -0.14);
          cape.rotation.x = -0.16;
          this.accessorySlots.clothes.add(cape);
          const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), accMat);
          clasp.position.set(0, 0.96, 0.74);
          this.accessorySlots.clothes.add(clasp);
        }
      }

      // Hat
      this.clearGroup(this.accessorySlots.hat);
      const hatItem = ACCESSORIES.hats.find((h) => h.id === equipped.hat);
      if (hatItem && hatItem.style !== 'none') {
        const hMat = makeMat(hatItem.color, 0.45);
        const aMat = makeMat(hatItem.accent, 0.35, 0.25);

        if (hatItem.style === 'party') {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 14), hMat);
          cone.position.y = 0.22;
          this.accessorySlots.hat.add(cone);
          const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), aMat);
          pom.position.y = 0.48;
          this.accessorySlots.hat.add(pom);
        } else if (hatItem.style === 'cap') {
          const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), hMat);
          dome.position.y = -0.02;
          this.accessorySlots.hat.add(dome);
          const brim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.28), aMat);
          brim.position.set(0, 0.0, 0.32);
          this.accessorySlots.hat.add(brim);
        } else if (hatItem.style === 'flower') {
          const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 18), aMat);
          wreath.rotation.x = Math.PI / 2;
          wreath.position.y = 0.02;
          this.accessorySlots.hat.add(wreath);
          for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2;
            const flower = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), hMat);
            flower.position.set(Math.cos(ang) * 0.3, 0.06, Math.sin(ang) * 0.3);
            this.accessorySlots.hat.add(flower);
          }
        } else if (hatItem.style === 'crown') {
          const band = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.16, 12), hMat);
          band.position.y = 0.08;
          this.accessorySlots.hat.add(band);
          for (let i = 0; i < 4; i++) {
            const ang = (i / 4) * Math.PI * 2;
            const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 6), hMat);
            tip.position.set(Math.cos(ang) * 0.21, 0.22, Math.sin(ang) * 0.21);
            this.accessorySlots.hat.add(tip);
          }
          const gem = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), aMat);
          gem.position.set(0, 0.1, 0.25);
          this.accessorySlots.hat.add(gem);
        }
      }

      this.enableShadows(this.root);
    }

    setDirtiness(cleanliness) {
      const showMud = cleanliness < 55;
      const showLightMud = cleanliness < 75;
      this.dirtPatches.forEach((p, idx) => {
        p.visible = idx < 2 ? showLightMud : showMud;
      });
    }

    updateAnimation(dt, time, state, emotion, jumpHeight = 0) {
      // Natural eye blinking
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.isBlinking = !this.isBlinking;
        this.blinkTimer = this.isBlinking ? 0.13 : 2.2 + Math.random() * 2.8;
      }

      const eyesClosed = state === 'sleep' || this.isBlinking;
      const lidTarget = state === 'sleep' ? 1.0 : this.isBlinking ? 0.95 : 0.01;
      this.eyelids.forEach((lid) => {
        lid.scale.y += (lidTarget - lid.scale.y) * Math.min(1, dt * 18);
      });
      this.tongue.visible = !eyesClosed && (emotion === 'happy' || emotion === 'excited' || state === 'play' || state === 'run');

      // Reset base transforms smoothly
      let targetRigY = jumpHeight;
      let targetRigPitch = 0;
      let targetHeadPitch = 0;
      let targetHeadYaw = 0;
      let targetHeadRoll = 0;

      const happyFactor = emotion === 'happy' || emotion === 'excited' ? 1 : emotion === 'hungry' || emotion === 'sad' ? 0.35 : 0.65;
      let tailSpeed = 6 + happyFactor * 10;
      let tailAmp = 0.2 + happyFactor * 0.45;
      let earDroop = emotion === 'hungry' || emotion === 'sad' || emotion === 'sleepy' ? 0.22 : 0;

      if (state === 'sleep') {
        targetRigY = -0.32;
        targetRigPitch = 0.08;
        targetHeadPitch = 0.32;
        targetHeadRoll = 0.25;
        tailSpeed = 1.6;
        tailAmp = 0.08;

        // Gentle breathing chest scale
        const breath = 1 + Math.sin(time * 2.2) * 0.04;
        this.rig.scale.set(1.06, 0.78 * breath, 1.06);

        this.legs.fl.rotation.x = -1.15;
        this.legs.fr.rotation.x = -1.15;
        this.legs.bl.rotation.x = 1.1;
        this.legs.br.rotation.x = 1.1;
      } else {
        this.rig.scale.set(1, 1, 1);

        if (state === 'walk' || state === 'run') {
          const isRun = state === 'run';
          const freq = isRun ? 16 : 9.5;
          const amp = isRun ? 0.78 : 0.52;
          const phase = time * freq;
          targetRigY += Math.abs(Math.sin(phase)) * (isRun ? 0.14 : 0.06);
          targetRigPitch = Math.cos(phase) * (isRun ? 0.08 : 0.03);

          if (isRun) {
            this.legs.fl.rotation.x = Math.sin(phase) * amp;
            this.legs.fr.rotation.x = Math.sin(phase + 0.35) * amp;
            this.legs.bl.rotation.x = Math.sin(phase + Math.PI) * amp;
            this.legs.br.rotation.x = Math.sin(phase + Math.PI + 0.35) * amp;
          } else {
            this.legs.fl.rotation.x = Math.sin(phase) * amp;
            this.legs.fr.rotation.x = -Math.sin(phase) * amp;
            this.legs.bl.rotation.x = -Math.sin(phase) * amp;
            this.legs.br.rotation.x = Math.sin(phase) * amp;
          }
          tailSpeed = isRun ? 20 : 12;
          tailAmp = 0.55;
        } else if (state === 'jump') {
          targetRigY = jumpHeight;
          targetRigPitch = -0.18;
          this.rig.scale.set(0.94, 1.08, 1.02);
          this.legs.fl.rotation.x = -0.65;
          this.legs.fr.rotation.x = -0.58;
          this.legs.bl.rotation.x = 0.72;
          this.legs.br.rotation.x = 0.66;
          tailSpeed = 22;
          tailAmp = 0.65;
        } else if (state === 'eat') {
          // Dipping head down into the food bowl & chewing
          const chew = Math.sin(time * 12);
          targetRigPitch = 0.14;
          targetHeadPitch = 0.62 + chew * 0.14;
          this.legs.fl.rotation.x = -0.1;
          this.legs.fr.rotation.x = -0.1;
          this.legs.bl.rotation.x = 0.05;
          this.legs.br.rotation.x = 0.05;
          tailSpeed = 18;
          tailAmp = 0.62;
        } else if (state === 'bath') {
          // Happy splashing wiggle in the tub
          targetRigY = Math.abs(Math.sin(time * 7)) * 0.07;
          targetHeadRoll = Math.sin(time * 5) * 0.16;
          targetHeadYaw = Math.sin(time * 3.5) * 0.25;
          this.legs.fl.rotation.x = -0.35 + Math.sin(time * 10) * 0.18;
          this.legs.fr.rotation.x = -0.35 - Math.sin(time * 10) * 0.18;
          this.legs.bl.rotation.x = 0.55;
          this.legs.br.rotation.x = 0.55;
          tailSpeed = 16;
          tailAmp = 0.5;
        } else if (state === 'play') {
          // Playful bounce & wiggle
          targetRigY = jumpHeight + Math.abs(Math.sin(time * 9)) * 0.18;
          targetHeadRoll = Math.sin(time * 6) * 0.2;
          this.legs.fl.rotation.x = Math.sin(time * 12) * 0.45;
          this.legs.fr.rotation.x = -Math.sin(time * 12) * 0.45;
          this.legs.bl.rotation.x = 0.25;
          this.legs.br.rotation.x = -0.25;
          tailSpeed = 22;
          tailAmp = 0.72;
        } else {
          // Idle: cozy breathing, curious head tilt, gentle leg rest
          targetRigY = jumpHeight + Math.sin(time * 3.2) * 0.025;
          targetHeadYaw = Math.sin(time * 1.1) * 0.14;
          targetHeadRoll = emotion === 'hungry' || emotion === 'sad' ? 0.14 : Math.sin(time * 0.9) * 0.08;
          targetHeadPitch = emotion === 'sleepy' ? 0.18 : Math.sin(time * 2) * 0.04;
          ['fl', 'fr', 'bl', 'br'].forEach((k) => {
            this.legs[k].rotation.x += (0 - this.legs[k].rotation.x) * Math.min(1, dt * 10);
          });
        }
      }

      this.rig.position.y += (targetRigY - this.rig.position.y) * Math.min(1, dt * 14);
      this.rig.rotation.x += (targetRigPitch - this.rig.rotation.x) * Math.min(1, dt * 12);
      this.headGroup.rotation.x += (targetHeadPitch - this.headGroup.rotation.x) * Math.min(1, dt * 12);
      this.headGroup.rotation.y += (targetHeadYaw - this.headGroup.rotation.y) * Math.min(1, dt * 10);
      this.headGroup.rotation.z += (targetHeadRoll - this.headGroup.rotation.z) * Math.min(1, dt * 10);

      // Tail wag & ear bounce
      this.tailPivot.rotation.z = Math.sin(time * tailSpeed) * tailAmp;
      const earBounce = state === 'walk' || state === 'run' || state === 'play' ? Math.abs(Math.sin(time * 10)) * 0.2 : 0;
      this.leftEarPivot.rotation.z = 0.06 + earDroop + earBounce;
      this.rightEarPivot.rotation.z = -0.06 - earDroop - earBounce;
    }
  }

  global.PetSimPuppy = Puppy3D;
})(window);
