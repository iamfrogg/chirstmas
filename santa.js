window.createSantaEvent = function ({ THREE, scene, renderer, center = { x: 0, z: 0 } }) {
  let seed = 749201;
  const sRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0a1329);
  const envLightSphere = new THREE.SphereGeometry(4, 12, 12);
  envScene.add(
    new THREE.Mesh(envLightSphere, new THREE.MeshBasicMaterial({ color: 0xffe099 })).translateX(18).translateY(22).translateZ(16),
    new THREE.Mesh(envLightSphere, new THREE.MeshBasicMaterial({ color: 0x60a5fa })).translateX(-22).translateY(14).translateZ(-18),
    new THREE.Mesh(envLightSphere, new THREE.MeshBasicMaterial({ color: 0xff9800 })).translateY(-8).translateZ(12)
  );
  const skyEnvMap = pmremGenerator.fromScene(envScene, 0.04).texture;
  pmremGenerator.dispose();
  envLightSphere.dispose();
  envScene.children.forEach((light) => light.material.dispose());

  const eventRoot = new THREE.Group();
  scene.add(eventRoot);
      function createSculptedLoftGeometry(curve, profileFn, tubularSegs = 40, radialSegs = 24, capEnds = true) {
        const frames = curve.computeFrenetFrames(tubularSegs, false);
        const positions = [];
        const uvs = [];
        const indices = [];
        const pt = new THREE.Vector3();
        const normal = new THREE.Vector3();

        for (let i = 0; i <= tubularSegs; i++) {
          const u = i / tubularSegs;
          curve.getPointAt(u, pt);
          const N = frames.normals[i];
          const B = frames.binormals[i];
          const prof = profileFn(u);
          const rx = prof.rx !== undefined ? prof.rx : prof.r;
          const ry = prof.ry !== undefined ? prof.ry : prof.r;
          const offsetY = prof.offsetY || 0;
          const offsetX = prof.offsetX || 0;
          const ridgeAmp = prof.ridgeAmp || 0;
          const ridgeFreq = prof.ridgeFreq || 0;

          // Taper ends to closed tips if capEnds is true
          let capScale = 1.0;
          if (capEnds) {
            if (i === 0 || i === tubularSegs) capScale = 0.001;
            else if (i === 1 || i === tubularSegs - 1) capScale = 0.58;
          }

          for (let j = 0; j <= radialSegs; j++) {
            const v = (j / radialSegs) * Math.PI * 2;
            const cosV = -Math.cos(v);
            const sinV = Math.sin(v);
            const ridge = 1.0 + ridgeAmp * Math.cos(v * ridgeFreq);
            const lx = (cosV * rx * ridge * capScale) + offsetX;
            const ly = (sinV * ry * ridge * capScale) + offsetY;

            const vx = pt.x + lx * N.x + ly * B.x;
            const vy = pt.y + lx * N.y + ly * B.y;
            const vz = pt.z + lx * N.z + ly * B.z;

            positions.push(vx, vy, vz);
            uvs.push(u, j / radialSegs);
          }
        }

        for (let i = 0; i < tubularSegs; i++) {
          for (let j = 0; j < radialSegs; j++) {
            const a = (radialSegs + 1) * i + j;
            const b = (radialSegs + 1) * (i + 1) + j;
            const c = (radialSegs + 1) * (i + 1) + (j + 1);
            const d = (radialSegs + 1) * i + (j + 1);
            indices.push(a, b, d, b, c, d);
          }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
      }

      /* ============================================================================
       * 3. PROCEDURAL PBR TEXTURES (DEER FUR, CARVED WOOD, BURLAP, VELVET, WRAPS)
       * ============================================================================ */
      function createReindeerFurTexture() {
        const S = 512;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');

        const grad = ctx.createLinearGradient(0, 0, 0, S);
        grad.addColorStop(0.0, '#4a2e1b');
        grad.addColorStop(0.55, '#6e472b');
        grad.addColorStop(0.85, '#9c6f49');
        grad.addColorStop(1.0, '#d8c3a5');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, S, S);

        for (let i = 0; i < 6500; i++) {
          const x = sRand() * S;
          const y = sRand() * S;
          const len = 5 + sRand() * 11;
          const ang = (sRand() - 0.5) * 0.28;
          ctx.strokeStyle = i % 3 === 0
            ? 'rgba(32, 18, 9, 0.35)'
            : (i % 3 === 1 ? 'rgba(185, 142, 98, 0.28)' : 'rgba(235, 215, 188, 0.20)');
          ctx.lineWidth = 1.0 + sRand() * 1.4;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
          ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(can);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      function createRoyalSleighWoodTexture() {
        const S = 512;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, S, S);
        grad.addColorStop(0.0, '#5c060c');
        grad.addColorStop(0.5, '#7f0912');
        grad.addColorStop(1.0, '#3d0206');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, S, S);

        for (let i = 0; i < 240; i++) {
          const y = sRand() * S;
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(25, 2, 4, 0.35)' : 'rgba(165, 28, 38, 0.18)';
          ctx.lineWidth = 1 + sRand() * 3;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.bezierCurveTo(S * 0.33, y + (sRand() - 0.5) * 18, S * 0.66, y + (sRand() - 0.5) * 18, S, y);
          ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(can);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      function createBurlapWeaveTexture() {
        const S = 512;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');
        ctx.fillStyle = '#8c6239';
        ctx.fillRect(0, 0, S, S);
        for (let i = 0; i < S; i += 4) {
          ctx.strokeStyle = (i % 8 === 0) ? 'rgba(58, 36, 16, 0.42)' : 'rgba(178, 134, 84, 0.32)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(can);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(4, 4);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      function createGiftWrappingTextures() {
        const palettes = [
          { bg: '#990b14', fg: '#eab308', mode: 'stripes' },
          { bg: '#0c4a26', fg: '#dc2626', mode: 'plaid' },
          { bg: '#1e3a8a', fg: '#f8fafc', mode: 'dots' },
          { bg: '#b47b22', fg: '#fffbeb', mode: 'stripes' },
          { bg: '#6b114d', fg: '#fde047', mode: 'dots' },
          { bg: '#ece4d4', fg: '#990b14', mode: 'plaid' }
        ];
        return palettes.map((p) => {
          const can = document.createElement('canvas');
          can.width = 256; can.height = 256;
          const ctx = can.getContext('2d');
          ctx.fillStyle = p.bg;
          ctx.fillRect(0, 0, 256, 256);
          ctx.fillStyle = p.fg;
          ctx.strokeStyle = p.fg;
          if (p.mode === 'stripes') {
            ctx.lineWidth = 10;
            for (let i = -256; i < 512; i += 32) {
              ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256); ctx.stroke();
            }
          } else if (p.mode === 'plaid') {
            ctx.lineWidth = 8;
            for (let i = 28; i < 256; i += 56) {
              ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
            }
          } else {
            for (let y = 24; y < 256; y += 48) {
              for (let x = 24; x < 256; x += 48) {
                ctx.beginPath();
                ctx.arc(x + ((y % 96 === 24) ? 0 : 24), y, 8, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
          const tex = new THREE.CanvasTexture(can);
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
          tex.encoding = THREE.sRGBEncoding;
          return tex;
        });
      }

      function createGlowSpriteTexture(innerColor, midColor) {
        const can = document.createElement('canvas');
        can.width = 128; can.height = 128;
        const ctx = can.getContext('2d');
        const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
        g.addColorStop(0.0, innerColor);
        g.addColorStop(0.35, midColor);
        g.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(can);
      }

      const deerFurTex = createReindeerFurTexture();
      const sleighLacquerTex = createRoyalSleighWoodTexture();
      const burlapTex = createBurlapWeaveTexture();
      const giftWrapTexList = createGiftWrappingTextures();
      const goldGlowTex = createGlowSpriteTexture('rgba(255,252,220,1)', 'rgba(255,195,55,0.58)');
      const rudolphGlowTex = createGlowSpriteTexture('rgba(255,230,230,1)', 'rgba(255,25,25,0.75)');

      // Shared PBR Materials
      const deerFurMat = new THREE.MeshStandardMaterial({
        map: deerFurTex,
        bumpMap: deerFurTex,
        bumpScale: 0.018,
        roughness: 0.72,
        metalness: 0.02
      });
      const whiteBellyFurMat = new THREE.MeshStandardMaterial({
        map: deerFurTex,
        bumpMap: deerFurTex,
        bumpScale: 0.015,
        color: 0xede0ce,
        roughness: 0.78
      });
      const antlerBoneMat = new THREE.MeshStandardMaterial({
        map: deerFurTex,
        bumpMap: deerFurTex,
        bumpScale: 0.022,
        color: 0xd8c39e,
        roughness: 0.52,
        metalness: 0.04
      });
      const darkHoofMat = new THREE.MeshStandardMaterial({
        color: 0x161210,
        roughness: 0.28,
        metalness: 0.15,
        envMap: skyEnvMap
      });
      const royalLacquerMat = new THREE.MeshStandardMaterial({
        map: sleighLacquerTex,
        bumpMap: sleighLacquerTex,
        bumpScale: 0.012,
        roughness: 0.18,
        metalness: 0.14,
        envMap: skyEnvMap,
        envMapIntensity: 0.85,
        side: THREE.DoubleSide
      });
      const walnutCarvedMat = new THREE.MeshStandardMaterial({
        map: sleighLacquerTex,
        color: 0x4a2511,
        roughness: 0.34,
        metalness: 0.08,
        envMap: skyEnvMap
      });
      const polishedBrassMat = new THREE.MeshStandardMaterial({
        color: 0xf5b932,
        roughness: 0.16,
        metalness: 0.92,
        envMap: skyEnvMap,
        envMapIntensity: 1.1
      });
      const wroughtIronMat = new THREE.MeshStandardMaterial({
        color: 0x1e242b,
        roughness: 0.32,
        metalness: 0.86,
        envMap: skyEnvMap
      });
      const crimsonVelvetMat = new THREE.MeshStandardMaterial({
        color: 0x8c0712,
        emissive: 0x220003,
        roughness: 0.68,
        metalness: 0.04
      });
      const emeraldVelvetMat = new THREE.MeshStandardMaterial({
        color: 0x093b1e,
        roughness: 0.65,
        metalness: 0.04
      });
      const shearlingFurMat = new THREE.MeshStandardMaterial({
        map: burlapTex,
        bumpMap: burlapTex,
        bumpScale: 0.024,
        color: 0xfcfaf5,
        roughness: 0.90
      });
      const leatherHarnessMat = new THREE.MeshStandardMaterial({
        color: 0x2b1508,
        roughness: 0.38,
        metalness: 0.12
      });
      const burlapSackMat = new THREE.MeshStandardMaterial({
        map: burlapTex,
        bumpMap: burlapTex,
        bumpScale: 0.032,
        color: 0x9c6d3e,
        roughness: 0.86
      });

      /* ============================================================================
       * 4. SCULPTED BOWS & DETAILED TOY / GIFT PROPS FOR SLEIGH CARGO
       * ============================================================================ */
      function createSculptedVelvetBow(scale = 1.0, mat = polishedBrassMat) {
        const bowGrp = new THREE.Group();
        const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), mat);
        knot.scale.set(0.85, 0.95, 0.72);
        bowGrp.add(knot);

        [-1, 1].forEach((dir) => {
          const loopCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(dir * 0.14, 0.09, 0.03),
            new THREE.Vector3(dir * 0.28, 0.07, 0.02),
            new THREE.Vector3(dir * 0.30, 0, 0),
            new THREE.Vector3(dir * 0.26, -0.07, 0.02),
            new THREE.Vector3(dir * 0.12, -0.05, 0.03),
            new THREE.Vector3(0, 0, 0)
          ]);
          const loopMesh = new THREE.Mesh(
            createSculptedLoftGeometry(loopCurve, (u) => ({
              rx: 0.018,
              ry: 0.045 * (0.4 + Math.sin(u * Math.PI) * 0.85)
            }), 24, 12, false),
            mat
          );
          bowGrp.add(loopMesh);

          const tailCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(dir * 0.03, -0.02, 0.01),
            new THREE.Vector3(dir * 0.09, -0.18, 0.03),
            new THREE.Vector3(dir * 0.14, -0.34, 0.01)
          ]);
          const tailMesh = new THREE.Mesh(
            createSculptedLoftGeometry(tailCurve, () => ({ rx: 0.012, ry: 0.042 }), 14, 10, false),
            mat
          );
          bowGrp.add(tailMesh);
        });

        bowGrp.scale.setScalar(scale);
        return bowGrp;
      }

      const giftWrapMatList = giftWrapTexList.map((tex) => new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.32,
        metalness: 0.08,
        envMap: skyEnvMap
      }));
      const ribbonMatList = [ polishedBrassMat, crimsonVelvetMat, emeraldVelvetMat, shearlingFurMat ];

      function createSculptedPresent(w, h, d, wrapMat, ribMat, isRoundHatbox = false) {
        const grp = new THREE.Group();
        const bodyH = h * 0.82;
        const lidH = h * 0.24;

        if (isRoundHatbox) {
          const rad = Math.min(w, d) * 0.52;
          const cylBody = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, bodyH, 24), wrapMat);
          cylBody.position.y = bodyH * 0.5;
          const cylLid = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.04, rad * 1.04, lidH, 24), wrapMat);
          cylLid.position.y = bodyH + lidH * 0.4;
          const vBand = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.05, rad * 1.05, lidH * 0.45, 24), ribMat);
          vBand.position.y = bodyH + lidH * 0.35;
          grp.add(cylBody, cylLid, vBand);
        } else {
          // Beveled gift box via ExtrudeGeometry so edges catch specular highlights
          const rectShape = new THREE.Shape();
          const hw = w * 0.5, hd = d * 0.5;
          rectShape.moveTo(-hw, -hd);
          rectShape.lineTo(hw, -hd);
          rectShape.lineTo(hw, hd);
          rectShape.lineTo(-hw, hd);
          rectShape.closePath();

          const bodyGeo = new THREE.ExtrudeGeometry(rectShape, {
            depth: bodyH,
            bevelEnabled: true,
            bevelThickness: 0.012,
            bevelSize: 0.012,
            bevelSegments: 2
          });
          bodyGeo.rotateX(-Math.PI * 0.5);
          const bodyMesh = new THREE.Mesh(bodyGeo, wrapMat);

          const lidGeo = new THREE.ExtrudeGeometry(rectShape, {
            depth: lidH,
            bevelEnabled: true,
            bevelThickness: 0.014,
            bevelSize: 0.014,
            bevelSegments: 2
          });
          lidGeo.rotateX(-Math.PI * 0.5);
          lidGeo.scale(1.04, 1.0, 1.04);
          const lidMesh = new THREE.Mesh(lidGeo, wrapMat);
          lidMesh.position.y = bodyH - 0.01;

          const rib1 = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, h + 0.03, 0.045), ribMat);
          rib1.position.y = h * 0.5;
          const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, h + 0.03, d * 1.06), ribMat);
          rib2.position.y = h * 0.5;
          grp.add(bodyMesh, lidMesh, rib1, rib2);
        }

        const bow = createSculptedVelvetBow(Math.min(w, d) * 0.72, ribMat);
        bow.position.y = h + 0.025;
        bow.rotation.x = -Math.PI * 0.5;
        grp.add(bow);
        return grp;
      }

      /* ============================================================================
       * 5. ANATOMICAL SCULPTED REINDEER WITH ARTICULATED GALLOPING LEGS & ANTLERS
       * ============================================================================ */
      // Shared Antler & Body Geometries for the 9 Reindeer
      const torsoSpine = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.62, 0.02, 0),   // Rounded Croup / Haunches
        new THREE.Vector3(-0.22, 0.04, 0),   // Loin / Waist
        new THREE.Vector3(0.24, 0.02, 0),    // Deep Ribcage
        new THREE.Vector3(0.58, 0.07, 0),    // Muscular Brisket / Chest
        new THREE.Vector3(0.70, 0.14, 0)     // Neck base
      ]);
      const reindeerTorsoGeo = createSculptedLoftGeometry(torsoSpine, (u) => {
        // Anatomical cervine profile: muscular haunches, tapered waist, deep chest brisket
        const profileR = 0.16 + 0.11 * Math.sin(u * Math.PI) + (u > 0.55 ? 0.055 * Math.sin((u - 0.55) * Math.PI * 2) : 0);
        return {
          rx: profileR * 1.15,
          ry: profileR * 0.86,
          ridgeAmp: 0.03,
          ridgeFreq: 2
        };
      }, 36, 24, true);

      const neckToHeadSpine = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.54, 0.06, 0),    // Shoulder base
        new THREE.Vector3(0.74, 0.34, 0),    // Mid neck arch
        new THREE.Vector3(0.88, 0.62, 0),    // Poll / Atlas joint
        new THREE.Vector3(1.06, 0.64, 0),    // Forehead / Cranium
        new THREE.Vector3(1.26, 0.55, 0),    // Nasal bridge
        new THREE.Vector3(1.40, 0.51, 0)     // Muzzle tip
      ]);
      const reindeerNeckHeadGeo = createSculptedLoftGeometry(neckToHeadSpine, (u) => {
        if (u < 0.52) {
          // Muscular neck with fluffy dewlap mane underneath
          const t = u / 0.52;
          const r = THREE.MathUtils.lerp(0.20, 0.115, t);
          return { rx: r * 1.22, ry: r * 0.85, ridgeAmp: 0.05, ridgeFreq: 3 };
        } else {
          // Cranium tapering smoothly to cervine snout
          const t = (u - 0.52) / 0.48;
          const r = THREE.MathUtils.lerp(0.125, 0.052, Math.pow(t, 0.85));
          return { rx: r * 1.08, ry: r * 0.88, ridgeAmp: 0.04, ridgeFreq: 2 };
        }
      }, 40, 22, true);

      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.60, 0.08, 0),
        new THREE.Vector3(-0.75, 0.14, 0),
        new THREE.Vector3(-0.84, 0.07, 0)
      ]);
      const reindeerTailGeo = createSculptedLoftGeometry(tailCurve, (u) => ({
        rx: 0.055 * Math.sin(u * Math.PI * 0.9 + 0.1),
        ry: 0.042 * Math.sin(u * Math.PI * 0.9 + 0.1)
      }), 14, 12, true);

      const earCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.05, 0.09, 0.06),
        new THREE.Vector3(-0.11, 0.17, 0.11)
      ]);
      const reindeerEarGeo = createSculptedLoftGeometry(earCurve, (u) => ({
        rx: 0.016 + 0.024 * Math.sin(u * Math.PI),
        ry: 0.035 * Math.sin(u * Math.PI)
      }), 14, 12, true);

      // Sculpted Multi-Tine Branching Antler Geometry (1 side, mirrored for Left/Right)
      function createBranchingAntlerGroup(side = 1) {
        const antlerGrp = new THREE.Group();
        const mainBeam = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(-0.12, 0.18, side * 0.14),
          new THREE.Vector3(-0.28, 0.42, side * 0.26),
          new THREE.Vector3(-0.16, 0.68, side * 0.30),
          new THREE.Vector3(0.08, 0.84, side * 0.24),
          new THREE.Vector3(0.26, 0.92, side * 0.16)
        ]);
        const beamMesh = new THREE.Mesh(
          createSculptedLoftGeometry(mainBeam, (u) => ({
            r: THREE.MathUtils.lerp(0.024, 0.006, Math.pow(u, 0.9))
          }), 32, 10, true),
          antlerBoneMat
        );
        antlerGrp.add(beamMesh);

        // Brow tine, Bez tine, Trez tine, and Royal Crown Tines
        const tines = [
          [
            new THREE.Vector3(-0.06, 0.09, side * 0.08),
            new THREE.Vector3(0.10, 0.16, side * 0.10),
            new THREE.Vector3(0.24, 0.24, side * 0.06)
          ],
          [
            new THREE.Vector3(-0.22, 0.32, side * 0.21),
            new THREE.Vector3(-0.05, 0.46, side * 0.25),
            new THREE.Vector3(0.12, 0.56, side * 0.20)
          ],
          [
            new THREE.Vector3(-0.22, 0.55, side * 0.28),
            new THREE.Vector3(-0.34, 0.72, side * 0.32),
            new THREE.Vector3(-0.28, 0.88, side * 0.28)
          ],
          [
            new THREE.Vector3(-0.04, 0.76, side * 0.27),
            new THREE.Vector3(-0.06, 0.94, side * 0.26),
            new THREE.Vector3(0.02, 1.06, side * 0.22)
          ],
          [
            new THREE.Vector3(0.12, 0.86, side * 0.22),
            new THREE.Vector3(0.18, 1.02, side * 0.19),
            new THREE.Vector3(0.28, 1.10, side * 0.14)
          ]
        ];
        tines.forEach((pts) => {
          const tCurve = new THREE.CatmullRomCurve3(pts);
          const tMesh = new THREE.Mesh(
            createSculptedLoftGeometry(tCurve, (u) => ({
              r: THREE.MathUtils.lerp(0.015, 0.003, u)
            }), 16, 8, true),
            antlerBoneMat
          );
          antlerGrp.add(tMesh);
        });
        return antlerGrp;
      }

      // Sculpted Upper Leg, Lower Cannon Bone & Cloven Hoof Geometries
      const upperLegCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.02, -0.22, 0),
        new THREE.Vector3(-0.01, -0.44, 0)
      ]);
      const upperLegGeo = createSculptedLoftGeometry(upperLegCurve, (u) => ({
        rx: THREE.MathUtils.lerp(0.095, 0.042, u),
        ry: THREE.MathUtils.lerp(0.072, 0.036, u)
      }), 18, 14, true);

      const lowerLegCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.01, -0.22, 0),
        new THREE.Vector3(0.02, -0.42, 0)
      ]);
      const lowerLegGeo = createSculptedLoftGeometry(lowerLegCurve, (u) => ({
        rx: THREE.MathUtils.lerp(0.040, 0.026, u),
        ry: THREE.MathUtils.lerp(0.034, 0.024, u)
      }), 16, 12, true);

      function createArticulatedLegAssembly() {
        const hipJoint = new THREE.Group();
        const upperMesh = new THREE.Mesh(upperLegGeo, deerFurMat);
        upperMesh.castShadow = true;
        hipJoint.add(upperMesh);

        const kneeJoint = new THREE.Group();
        kneeJoint.position.set(-0.01, -0.42, 0);
        const lowerMesh = new THREE.Mesh(lowerLegGeo, deerFurMat);
        lowerMesh.castShadow = true;
        kneeJoint.add(lowerMesh);

        // Split Cloven Hoof at bottom of cannon bone
        const hoofGroup = new THREE.Group();
        hoofGroup.position.set(0.02, -0.42, 0);
        [-0.014, 0.014].forEach((hz) => {
          const toe = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 10), darkHoofMat);
          toe.rotation.z = -0.35;
          toe.position.set(0.018, -0.02, hz);
          hoofGroup.add(toe);
        });
        kneeJoint.add(hoofGroup);
        hipJoint.add(kneeJoint);

        return { hipJoint, kneeJoint, hoofGroup };
      }

      function createSculptedReindeer(isRudolph = false, phaseOffset = 0) {
        const deerGroup = new THREE.Group();

        const torsoMesh = new THREE.Mesh(reindeerTorsoGeo, deerFurMat);
        torsoMesh.castShadow = true;
        const neckHeadMesh = new THREE.Mesh(reindeerNeckHeadGeo, deerFurMat);
        neckHeadMesh.castShadow = true;
        const tailMesh = new THREE.Mesh(reindeerTailGeo, whiteBellyFurMat);
        deerGroup.add(torsoMesh, neckHeadMesh, tailMesh);

        // Fluffy white chest mane (dewlap)
        const maneCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.55, -0.04, 0),
          new THREE.Vector3(0.70, 0.16, 0),
          new THREE.Vector3(0.84, 0.42, 0)
        ]);
        const maneMesh = new THREE.Mesh(
          createSculptedLoftGeometry(maneCurve, (u) => ({
            rx: 0.11 * Math.sin(u * Math.PI),
            ry: 0.085 * Math.sin(u * Math.PI),
            ridgeAmp: 0.12,
            ridgeFreq: 5
          }), 18, 14, true),
          whiteBellyFurMat
        );
        deerGroup.add(maneMesh);

        // Eyes, Ears, Antlers & Nose
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0x090604, roughness: 0.08, metalness: 0.2, envMap: skyEnvMap });
        [-1, 1].forEach((side) => {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), eyeMat);
          eye.position.set(1.10, 0.62, side * 0.082);
          deerGroup.add(eye);

          const ear = new THREE.Mesh(reindeerEarGeo, deerFurMat);
          ear.position.set(0.94, 0.66, side * 0.07);
          ear.scale.z = side;
          deerGroup.add(ear);

          const antler = createBranchingAntlerGroup(side);
          antler.position.set(0.96, 0.68, side * 0.045);
          deerGroup.add(antler);
        });

        if (isRudolph) {
          const redNoseMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
          const nose = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 16), redNoseMat);
          nose.position.set(1.42, 0.52, 0);
          const noseHalo = new THREE.Sprite(new THREE.SpriteMaterial({
            map: rudolphGlowTex,
            color: 0xff3333,
            transparent: true,
            blending: THREE.AdditiveBlending
          }));
          noseHalo.scale.set(0.58, 0.58, 1);
          nose.add(noseHalo);

          const noseLight = new THREE.PointLight(0xff1744, 2.2, 7.5, 1.5);
          nose.add(noseLight);
          deerGroup.add(nose);
        } else {
          const darkNose = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 14), darkHoofMat);
          darkNose.position.set(1.41, 0.51, 0);
          deerGroup.add(darkNose);
        }

        // Leather Harness Collar, Saddle Strap & Golden Jingle Bells
        const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.024, 12, 28), crimsonVelvetMat);
        collarRing.position.set(0.62, 0.18, 0);
        collarRing.rotation.y = Math.PI * 0.5;
        collarRing.rotation.x = 0.52;
        deerGroup.add(collarRing);

        for (let b = 0; b < 7; b++) {
          const ang = -Math.PI * 0.45 + (b / 6) * Math.PI * 0.9;
          const bell = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), polishedBrassMat);
          bell.position.set(
            0.62 - Math.cos(ang) * 0.11,
            0.18 - Math.cos(ang) * 0.19,
            Math.sin(ang) * 0.21
          );
          deerGroup.add(bell);
        }

        const girthBand = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.020, 10, 28), leatherHarnessMat);
        girthBand.rotation.y = Math.PI * 0.5;
        girthBand.scale.set(0.86, 1.08, 1.0);
        girthBand.position.set(0.18, 0.03, 0);
        deerGroup.add(girthBand);

        // 4 Articulated Galloping Legs
        const frontLeft = createArticulatedLegAssembly();
        frontLeft.hipJoint.position.set(0.46, -0.06, -0.14);
        const frontRight = createArticulatedLegAssembly();
        frontRight.hipJoint.position.set(0.46, -0.06, 0.14);
        const backLeft = createArticulatedLegAssembly();
        backLeft.hipJoint.position.set(-0.48, -0.04, -0.15);
        const backRight = createArticulatedLegAssembly();
        backRight.hipJoint.position.set(-0.48, -0.04, 0.15);

        deerGroup.add(
          frontLeft.hipJoint,
          frontRight.hipJoint,
          backLeft.hipJoint,
          backRight.hipJoint
        );

        deerGroup.userData = {
          phaseOffset,
          frontLeft,
          frontRight,
          backLeft,
          backRight,
          tailMesh
        };
        return deerGroup;
      }

      /* ============================================================================
       * 6. ORNATE VICTORIAN ROYAL SLEIGH, SCULPTED SANTA CLAUS & OVERFLOWING GIFTS
       * ============================================================================ */
      const convoyRoot = eventRoot;

      const sleighGroup = new THREE.Group();
      // Sleigh faces +X direction so it aligns with the reindeer team ahead along +X
      sleighGroup.position.set(-5.2, 0, 0);
      convoyRoot.add(sleighGroup);

      // 6.1. Sculpted Victorian Swan-Neck Sleigh Side Panels & Curved Hull
      const sidePanelShape = new THREE.Shape();
      sidePanelShape.moveTo(-2.15, 0.15);
      sidePanelShape.bezierCurveTo(-2.35, 0.65, -2.25, 1.38, -1.75, 1.56); // High rear cargo back
      sidePanelShape.bezierCurveTo(-1.15, 1.48, -0.65, 0.92, -0.15, 0.88); // Low cockpit waist
      sidePanelShape.bezierCurveTo(0.45, 0.85, 0.95, 1.25, 1.48, 1.45);   // Sweeping swan-neck front hood
      sidePanelShape.bezierCurveTo(1.72, 1.52, 1.88, 1.28, 1.68, 0.98);   // Front scroll curl
      sidePanelShape.bezierCurveTo(1.38, 0.52, 0.92, 0.16, 0.35, 0.12);   // Curved belly
      sidePanelShape.lineTo(-1.85, 0.12);
      sidePanelShape.quadraticCurveTo(-2.10, 0.12, -2.15, 0.15);
      sidePanelShape.closePath();

      const panelExtrudeOpts = {
        depth: 0.08,
        bevelEnabled: true,
        bevelThickness: 0.028,
        bevelSize: 0.025,
        bevelSegments: 4,
        curveSegments: 32
      };
      const sidePanelGeo = new THREE.ExtrudeGeometry(sidePanelShape, panelExtrudeOpts);

      [-0.86, 0.78].forEach((pz, idx) => {
        const panelMesh = new THREE.Mesh(sidePanelGeo, royalLacquerMat);
        panelMesh.position.z = pz;
        panelMesh.castShadow = true;
        panelMesh.receiveShadow = true;
        sleighGroup.add(panelMesh);

        // Golden Baroque Trim Rail along Top Rim of Each Side Panel
        const rimCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-2.15, 0.25, pz + 0.04),
          new THREE.Vector3(-2.18, 1.15, pz + 0.04),
          new THREE.Vector3(-1.72, 1.57, pz + 0.04),
          new THREE.Vector3(-0.85, 1.16, pz + 0.04),
          new THREE.Vector3(-0.15, 0.89, pz + 0.04),
          new THREE.Vector3(0.75, 1.08, pz + 0.04),
          new THREE.Vector3(1.52, 1.46, pz + 0.04),
          new THREE.Vector3(1.75, 1.22, pz + 0.04),
          new THREE.Vector3(1.52, 1.02, pz + 0.04)
        ]);
        const rimTube = new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 64, 0.034, 14, false), polishedBrassMat);
        sleighGroup.add(rimTube);

        // Decorative Golden Filigree Scrollwork on Exterior Flanks
        const zOut = idx === 0 ? pz - 0.015 : pz + 0.095;
        const filigreeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-1.68, 0.55, zOut),
          new THREE.Vector3(-1.45, 1.12, zOut),
          new THREE.Vector3(-0.92, 0.88, zOut),
          new THREE.Vector3(-0.35, 0.48, zOut),
          new THREE.Vector3(0.42, 0.52, zOut),
          new THREE.Vector3(1.05, 0.98, zOut),
          new THREE.Vector3(1.32, 0.82, zOut)
        ]);
        const filigreeMesh = new THREE.Mesh(new THREE.TubeGeometry(filigreeCurve, 48, 0.020, 10, false), polishedBrassMat);
        sleighGroup.add(filigreeMesh);
      });

      // Curved Wooden Belly Hull, Front Swan-Neck Apron & Rear Rounded Stern
      const hullCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.16, 1.48, 0),
        new THREE.Vector3(-2.22, 0.72, 0),
        new THREE.Vector3(-1.85, 0.15, 0),
        new THREE.Vector3(0.35, 0.15, 0),
        new THREE.Vector3(1.18, 0.52, 0),
        new THREE.Vector3(1.62, 1.38, 0)
      ]);
      const hullPoints = hullCurve.getPoints(36);
      for (let i = 0; i < hullPoints.length - 1; i++) {
        const p0 = hullPoints[i];
        const p1 = hullPoints[i + 1];
        const segLen = p0.distanceTo(p1) + 0.02;
        const plank = new THREE.Mesh(
          new THREE.BoxGeometry(segLen, 0.075, 1.66),
          i % 2 === 0 ? royalLacquerMat : walnutCarvedMat
        );
        plank.position.copy(p0).lerp(p1, 0.5);
        plank.rotation.z = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        plank.receiveShadow = true;
        sleighGroup.add(plank);
      }

      // 6.2. Twin Wrought-Iron & Brass Scrolled Runners (Skis) Underneath
      [-0.78, 0.78].forEach((rz) => {
        const runnerCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-2.55, -0.22, rz),
          new THREE.Vector3(-2.30, -0.38, rz),
          new THREE.Vector3(-1.40, -0.38, rz),
          new THREE.Vector3(0.85, -0.38, rz),
          new THREE.Vector3(1.68, -0.12, rz),
          new THREE.Vector3(2.05, 0.48, rz),
          new THREE.Vector3(1.88, 0.86, rz),
          new THREE.Vector3(1.62, 0.68, rz)
        ]);
        const runnerBlade = new THREE.Mesh(
          createSculptedLoftGeometry(runnerCurve, () => ({ rx: 0.036, ry: 0.022 }), 56, 12, false),
          polishedBrassMat
        );
        runnerBlade.castShadow = true;
        sleighGroup.add(runnerBlade);

        // S-Scroll Wrought-Iron Stanchions connecting Runners to Sleigh Body
        [-1.55, -0.45, 0.65].forEach((sx) => {
          const stanchionCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(sx, -0.36, rz),
            new THREE.Vector3(sx + 0.12, -0.12, rz),
            new THREE.Vector3(sx - 0.10, 0.04, rz),
            new THREE.Vector3(sx, 0.16, rz)
          ]);
          const stanchion = new THREE.Mesh(new THREE.TubeGeometry(stanchionCurve, 20, 0.024, 10, false), wroughtIronMat);
          sleighGroup.add(stanchion);
        });
      });

      // Tufted Emerald Velvet Bench Seat & Footrest
      const benchBase = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.34, 1.56), walnutCarvedMat);
      benchBase.position.set(-0.22, 0.34, 0);
      const seatCushionGeo = new THREE.BoxGeometry(0.72, 0.16, 1.54, 10, 4, 14);
      const scPos = seatCushionGeo.attributes.position;
      for (let i = 0; i < scPos.count; i++) {
        const x = scPos.getX(i), z = scPos.getZ(i);
        const tuft = 1.0 + 0.14 * Math.cos(x * 18.0) * Math.cos(z * 14.0);
        scPos.setY(i, scPos.getY(i) * tuft);
      }
      seatCushionGeo.computeVertexNormals();
      const seatCushion = new THREE.Mesh(seatCushionGeo, emeraldVelvetMat);
      seatCushion.position.set(-0.22, 0.56, 0);

      const backrestCushion = new THREE.Mesh(seatCushionGeo, emeraldVelvetMat);
      backrestCushion.rotation.z = -1.35;
      backrestCushion.position.set(-0.56, 0.88, 0);
      sleighGroup.add(benchBase, seatCushion, backrestCushion);

      // 4 Warm Brass Coach Lanterns Mounted on Sleigh Corners
      [
        { x: 1.48, y: 1.54, z: -0.84 },
        { x: 1.48, y: 1.54, z: 0.84 },
        { x: -1.78, y: 1.66, z: -0.84 },
        { x: -1.78, y: 1.66, z: 0.84 }
      ].forEach((lp) => {
        const lantGrp = new THREE.Group();
        lantGrp.position.set(lp.x, lp.y, lp.z);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.22, 10), polishedBrassMat);
        const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.22, 6), polishedBrassMat);
        cage.position.y = 0.18;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 6), polishedBrassMat);
        cap.position.y = 0.32;
        const coreBulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xfff0a0 })
        );
        coreBulb.position.y = 0.18;
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: goldGlowTex,
          transparent: true,
          blending: THREE.AdditiveBlending
        }));
        halo.scale.set(0.65, 0.65, 1);
        coreBulb.add(halo);
        lantGrp.add(post, cage, cap, coreBulb);
        sleighGroup.add(lantGrp);
      });

      // 6.3. Detailed Sculpted Santa Claus Driving the Sleigh
      const santaGroup = new THREE.Group();
      santaGroup.position.set(-0.08, 0.56, 0);
      sleighGroup.add(santaGroup);

      // Sculpted Boots & Velvet Trousers
      [-0.20, 0.20].forEach((lz) => {
        const legCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.05, 0.18, lz),
          new THREE.Vector3(0.28, 0.16, lz),
          new THREE.Vector3(0.44, -0.22, lz)
        ]);
        const legMesh = new THREE.Mesh(
          createSculptedLoftGeometry(legCurve, (u) => ({
            r: THREE.MathUtils.lerp(0.125, 0.085, u)
          }), 18, 14, false),
          crimsonVelvetMat
        );
        const bootFoot = new THREE.Mesh(
          createSculptedLoftGeometry(new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.42, -0.24, lz),
            new THREE.Vector3(0.56, -0.28, lz),
            new THREE.Vector3(0.66, -0.24, lz)
          ]), () => ({ rx: 0.075, ry: 0.068 }), 14, 12, true),
          darkHoofMat
        );
        santaGroup.add(legMesh, bootFoot);
      });

      // Contoured Jolly Torso, White Shearling Trim & Leather Belt with Brass Buckle
      const santaTorsoCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, 0.12, 0),
        new THREE.Vector3(0.02, 0.46, 0),
        new THREE.Vector3(0.0, 0.86, 0)
      ]);
      const santaTorsoMesh = new THREE.Mesh(
        createSculptedLoftGeometry(santaTorsoCurve, (u) => {
          const belly = 0.24 + 0.14 * Math.sin(u * Math.PI * 0.92);
          return { rx: belly * 0.95, ry: belly * 1.05 };
        }, 28, 24, true),
        crimsonVelvetMat
      );
      santaTorsoMesh.castShadow = true;
      santaGroup.add(santaTorsoMesh);

      const bottomFurHem = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.065, 14, 28), shearlingFurMat);
      bottomFurHem.rotation.x = Math.PI * 0.5;
      bottomFurHem.position.set(-0.02, 0.18, 0);
      const collarFur = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.058, 14, 24), shearlingFurMat);
      collarFur.rotation.x = Math.PI * 0.5;
      collarFur.position.set(0.01, 0.85, 0);
      const beltTorus = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.038, 12, 28), leatherHarnessMat);
      beltTorus.rotation.x = Math.PI * 0.5;
      beltTorus.scale.set(0.95, 1.04, 1.0);
      beltTorus.position.set(0.02, 0.44, 0);
      const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.14), polishedBrassMat);
      beltBuckle.position.set(0.36, 0.44, 0);
      santaGroup.add(bottomFurHem, collarFur, beltTorus, beltBuckle);

      // Sculpted Head, Rosy Cheeks, Golden Spectacles, Flowing Layered Beard & Drooping Hat
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4c2a2, roughness: 0.48 });
      const rosyMat = new THREE.MeshStandardMaterial({ color: 0xe57373, roughness: 0.52 });
      const santaHead = new THREE.Mesh(new THREE.SphereGeometry(0.185, 24, 24), skinMat);
      santaHead.position.set(0.02, 1.06, 0);
      santaGroup.add(santaHead);

      const santaNose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 14), rosyMat);
      santaNose.position.set(0.20, 1.06, 0);
      santaGroup.add(santaNose);

      [-1, 1].forEach((side) => {
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), rosyMat);
        cheek.position.set(0.16, 1.03, side * 0.095);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), darkHoofMat);
        eye.position.set(0.18, 1.10, side * 0.062);
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.055), shearlingFurMat);
        brow.position.set(0.19, 1.135, side * 0.062);
        brow.rotation.x = side * 0.18;
        const specRim = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.004, 8, 20), polishedBrassMat);
        specRim.rotation.y = Math.PI * 0.5;
        specRim.position.set(0.205, 1.095, side * 0.058);
        santaGroup.add(cheek, eye, brow, specRim);

        // Curled Mustache Locks
        const stacheCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.19, 1.02, side * 0.01),
          new THREE.Vector3(0.22, 1.00, side * 0.08),
          new THREE.Vector3(0.18, 1.02, side * 0.15)
        ]);
        const stache = new THREE.Mesh(
          createSculptedLoftGeometry(stacheCurve, (u) => ({
            r: 0.032 * Math.sin(u * Math.PI * 0.85 + 0.15)
          }), 16, 10, true),
          shearlingFurMat
        );
        santaGroup.add(stache);
      });

      // Flowing Layered Sculpted White Beard Locks
      for (let b = -3; b <= 3; b++) {
        const zOff = b * 0.046;
        const xSpread = Math.cos(b * 0.35) * 0.08;
        const beardLockCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.12 + xSpread * 0.5, 0.98, zOff * 0.85),
          new THREE.Vector3(0.20 + xSpread, 0.82, zOff * 1.05),
          new THREE.Vector3(0.25 + xSpread * 0.8, 0.64 + Math.abs(b) * 0.03, zOff * 0.75)
        ]);
        const beardLock = new THREE.Mesh(
          createSculptedLoftGeometry(beardLockCurve, (u) => ({
            r: (0.068 - Math.abs(b) * 0.006) * Math.sin(u * Math.PI * 0.85 + 0.15)
          }), 18, 12, true),
          shearlingFurMat
        );
        santaGroup.add(beardLock);
      }

      // Drooping Curved Velvet Santa Hat with Fur Brim & Pom-Pom
      const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.052, 14, 28), shearlingFurMat);
      hatBrim.rotation.x = Math.PI * 0.5;
      hatBrim.rotation.y = -0.15;
      hatBrim.position.set(0.0, 1.18, 0);
      const hatCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.0, 1.20, 0),
        new THREE.Vector3(-0.08, 1.38, 0.04),
        new THREE.Vector3(-0.24, 1.44, 0.12),
        new THREE.Vector3(-0.38, 1.28, 0.18)
      ]);
      const hatCone = new THREE.Mesh(
        createSculptedLoftGeometry(hatCurve, (u) => ({
          r: THREE.MathUtils.lerp(0.18, 0.025, Math.pow(u, 0.88))
        }), 24, 18, true),
        crimsonVelvetMat
      );
      const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 14), shearlingFurMat);
      hatPom.position.set(-0.39, 1.26, 0.19);
      santaGroup.add(hatBrim, hatCone, hatPom);

      // Articulated Arms & Mittens Holding Reins
      const santaLeftHandPos = new THREE.Vector3();
      const santaRightHandPos = new THREE.Vector3();
      [-1, 1].forEach((side) => {
        const armCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.02, 0.78, side * 0.28),
          new THREE.Vector3(0.26, 0.66, side * 0.34),
          new THREE.Vector3(0.54, 0.72, side * 0.22)
        ]);
        const armMesh = new THREE.Mesh(
          createSculptedLoftGeometry(armCurve, (u) => ({
            r: THREE.MathUtils.lerp(0.105, 0.078, u)
          }), 20, 14, false),
          crimsonVelvetMat
        );
        const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.032, 10, 18), shearlingFurMat);
        cuff.rotation.y = Math.PI * 0.5;
        cuff.position.set(0.52, 0.72, side * 0.22);
        const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 14), emeraldVelvetMat);
        mitten.scale.set(1.25, 0.85, 0.95);
        mitten.position.set(0.60, 0.73, side * 0.21);
        santaGroup.add(armMesh, cuff, mitten);
        if (side === -1) santaLeftHandPos.set(-5.2 - 0.08 + 0.60, 0.56 + 0.73, -0.21);
        else santaRightHandPos.set(-5.2 - 0.08 + 0.60, 0.56 + 0.73, 0.21);
      });

      // 6.4. Giant Bulging Burlap Toy Sack & Overflowing Mountain of 68+ Gifts in the Rear Cargo Deck
      const cargoGroup = new THREE.Group();
      cargoGroup.position.set(-1.32, 0.24, 0);
      sleighGroup.add(cargoGroup);

      // Sculpted Asymmetric Bulging Burlap Sack
      const sackGeo = new THREE.SphereGeometry(0.82, 36, 32);
      const skPos = sackGeo.attributes.position;
      for (let i = 0; i < skPos.count; i++) {
        let x = skPos.getX(i), y = skPos.getY(i), z = skPos.getZ(i);
        const ang = Math.atan2(z, x);
        const lumps = 1.0 + 0.14 * Math.sin(x * 5.5 + y * 4.2) * Math.cos(z * 5.8) + 0.08 * Math.sin(ang * 6.0);
        // Pinch neck near top (y > 0.45) and flare out ruffled mouth
        let neckFactor = 1.0;
        if (y > 0.42) {
          neckFactor = 0.72 + 0.38 * Math.pow((y - 0.42) / 0.40, 2.0) + 0.08 * Math.sin(ang * 10.0);
        }
        skPos.setXYZ(i, x * 1.08 * lumps * neckFactor, y * 1.15, z * 0.94 * lumps * neckFactor);
      }
      sackGeo.computeVertexNormals();
      const toySackMesh = new THREE.Mesh(sackGeo, burlapSackMat);
      toySackMesh.position.set(-0.28, 0.68, 0);
      toySackMesh.rotation.z = 0.28;
      toySackMesh.castShadow = true;
      toySackMesh.receiveShadow = true;
      cargoGroup.add(toySackMesh);

      const ropeTie = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.036, 12, 28), polishedBrassMat);
      ropeTie.rotation.x = Math.PI * 0.5;
      ropeTie.rotation.y = 0.28;
      ropeTie.position.set(-0.42, 1.18, 0);
      cargoGroup.add(ropeTie);

      // 68+ Overflowing Sculpted Presents, Hatboxes, Candy Canes & Toy Drums Stacked High in & around the Sleigh
      const totalCargoGifts = 68;
      for (let g = 0; g < totalCargoGifts; g++) {
        const layer = Math.floor(g / 14);
        const lFrac = layer / 4.0;
        const gw = (0.26 + sRand() * 0.24) * (1.0 - lFrac * 0.22);
        const gh = (0.22 + sRand() * 0.22) * (1.0 - lFrac * 0.20);
        const gd = (0.26 + sRand() * 0.24) * (1.0 - lFrac * 0.22);
        const wrapMat = giftWrapMatList[g % giftWrapMatList.length];
        const ribMat = ribbonMatList[(g + layer) % ribbonMatList.length];
        const isRound = (g % 5 === 0);

        const giftMesh = createSculptedPresent(gw, gh, gd, wrapMat, ribMat, isRound);
        const gx = -0.78 + sRand() * 1.12 - layer * 0.08;
        const gy = 0.22 + layer * 0.30 + sRand() * 0.14;
        const gz = (sRand() - 0.5) * (1.36 - layer * 0.14);

        giftMesh.position.set(gx, gy, gz);
        giftMesh.rotation.set(
          (sRand() - 0.5) * 0.38,
          sRand() * Math.PI * 2,
          (sRand() - 0.5) * 0.38
        );
        cargoGroup.add(giftMesh);
      }

      // Giant Candy Canes & Golden String Lights Woven Through the Gift Pile
      [-0.55, -0.18, 0.22, 0.58].forEach((cz, idx) => {
        const caneCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.35, 0.95, cz),
          new THREE.Vector3(-0.48, 1.58, cz * 1.1),
          new THREE.Vector3(-0.58, 1.72, cz * 1.1),
          new THREE.Vector3(-0.72, 1.66, cz * 1.1),
          new THREE.Vector3(-0.75, 1.50, cz * 1.1)
        ]);
        const cane = new THREE.Mesh(
          new THREE.TubeGeometry(caneCurve, 28, 0.032, 12, false),
          giftWrapMatList[0]
        );
        cane.rotation.y = (idx - 1.5) * 0.35;
        cargoGroup.add(cane);
      });

      const cargoLight = new THREE.PointLight(0xffb300, 2.4, 9.5, 1.4);
      cargoLight.position.set(-0.2, 1.85, 0);
      cargoGroup.add(cargoLight);

      /* ============================================================================
       * 7. 9-REINDEER TEAM FORMATION & CATENARY LEATHER REINS
       * ============================================================================ */
      const reindeerList = [];
      const rowXPositions = [-1.45, 0.95, 3.35, 5.75];
      rowXPositions.forEach((rx, rowIdx) => {
        [-0.76, 0.76].forEach((rz, sideIdx) => {
          const phase = rowIdx * 0.85 + sideIdx * 1.65;
          const deer = createSculptedReindeer(false, phase);
          deer.position.set(rx, 0.18, rz);
          convoyRoot.add(deer);
          reindeerList.push({ mesh: deer, baseX: rx, baseY: 0.18, baseZ: rz, phase });
        });
      });

      // Rudolph the Red-Nosed Reindeer Leading at the Point (+8.25m)
      const rudolphPhase = 3.8;
      const rudolph = createSculptedReindeer(true, rudolphPhase);
      rudolph.position.set(8.25, 0.24, 0.0);
      convoyRoot.add(rudolph);
      reindeerList.push({ mesh: rudolph, baseX: 8.25, baseY: 0.24, baseZ: 0.0, phase: rudolphPhase });

      // Golden Leather Reins & Trace Lines Running From Santa's Hands Through All 9 Reindeer
      [-1, 1].forEach((side) => {
        const reinPts = [
          side === -1 ? santaLeftHandPos : santaRightHandPos,
          new THREE.Vector3(-3.65, 0.92, side * 0.62),
          new THREE.Vector3(-1.45 + 0.62, 0.36, side * 0.76),
          new THREE.Vector3(0.95 + 0.62, 0.36, side * 0.76),
          new THREE.Vector3(3.35 + 0.62, 0.36, side * 0.76),
          new THREE.Vector3(5.75 + 0.62, 0.36, side * 0.76),
          new THREE.Vector3(8.25 + 0.62, 0.42, side * 0.16)
        ];
        const reinCurve = new THREE.CatmullRomCurve3(reinPts);
        const reinTube = new THREE.Mesh(
          new THREE.TubeGeometry(reinCurve, 96, 0.014, 8, false),
          polishedBrassMat
        );
        convoyRoot.add(reinTube);
      });


  const sleighWarmFill = new THREE.PointLight(0xffb74d, 2.25, 28, 1.35);
  sleighWarmFill.position.set(1.0, 3.2, 2.5);
  convoyRoot.add(sleighWarmFill);

  const trailCount = 750;
  const trailGeo = new THREE.BufferGeometry();
  const trailPositions = new Float32Array(trailCount * 3);
  for (let i = 0; i < trailCount; i++) {
    trailPositions[i * 3] = center.x;
    trailPositions[i * 3 + 1] = 8;
    trailPositions[i * 3 + 2] = center.z;
  }
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  const trailPoints = new THREE.Points(
    trailGeo,
    new THREE.PointsMaterial({
      map: goldGlowTex,
      color: 0xffe066,
      size: 0.52,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  scene.add(trailPoints);

  const flightPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-95, 16, -45),
    new THREE.Vector3(-45, 22, -18),
    new THREE.Vector3(0, 18, 0),
    new THREE.Vector3(48, 24, 16),
    new THREE.Vector3(95, 19, -28),
    new THREE.Vector3(42, 26, -65),
    new THREE.Vector3(-38, 21, -72)
  ], true);
  let progress = 0.22;
  let trailWriteIdx = 0;
  const currentPathPoint = new THREE.Vector3();
  const lookAheadPoint = new THREE.Vector3();
  const tangentDir = new THREE.Vector3();
  const targetQuat = new THREE.Quaternion();
  const worldScale = 0.28;

  return {
    update(deltaTime, elapsedTime) {
      progress = (progress + deltaTime * 0.0085) % 1;
      flightPath.getPointAt(progress, currentPathPoint);
      flightPath.getPointAt((progress + 0.006) % 1, lookAheadPoint);

      convoyRoot.position.set(
        center.x + currentPathPoint.x * worldScale,
        8 + currentPathPoint.y * 0.22,
        center.z + currentPathPoint.z * worldScale
      );
      tangentDir.set(
        (lookAheadPoint.x - currentPathPoint.x) * worldScale,
        (lookAheadPoint.y - currentPathPoint.y) * 0.22,
        (lookAheadPoint.z - currentPathPoint.z) * worldScale
      ).normalize();
      const yawAngle = Math.atan2(-tangentDir.z, tangentDir.x);
      const pitchAngle = Math.asin(THREE.MathUtils.clamp(tangentDir.y, -0.45, 0.45));
      const bankAngle = Math.sin(elapsedTime * 0.7) * 0.06;
      targetQuat.setFromEuler(new THREE.Euler(bankAngle, yawAngle, pitchAngle, 'YXZ'));
      convoyRoot.quaternion.slerp(targetQuat, deltaTime * 5.0);

      const gallopSpeed = 8.4;
      reindeerList.forEach((item) => {
        const gPhase = elapsedTime * gallopSpeed + item.phase;
        const deer = item.mesh;
        const joints = deer.userData;
        deer.position.y = item.baseY + Math.sin(gPhase) * 0.11;
        deer.rotation.z = Math.cos(gPhase) * 0.095;

        joints.frontLeft.hipJoint.rotation.z = Math.sin(gPhase) * 0.68;
        joints.frontLeft.kneeJoint.rotation.z = -Math.max(0, Math.cos(gPhase) * 0.85) - 0.15;
        joints.frontRight.hipJoint.rotation.z = Math.sin(gPhase + 0.55) * 0.68;
        joints.frontRight.kneeJoint.rotation.z = -Math.max(0, Math.cos(gPhase + 0.55) * 0.85) - 0.15;
        joints.backLeft.hipJoint.rotation.z = Math.sin(gPhase + Math.PI) * 0.64;
        joints.backLeft.kneeJoint.rotation.z = Math.max(0, Math.sin(gPhase) * 0.78) + 0.18;
        joints.backRight.hipJoint.rotation.z = Math.sin(gPhase + Math.PI + 0.50) * 0.64;
        joints.backRight.kneeJoint.rotation.z = Math.max(0, Math.sin(gPhase + 0.50) * 0.78) + 0.18;
        joints.tailMesh.rotation.z = Math.sin(gPhase * 2.0) * 0.18;
      });

      sleighGroup.position.y = Math.sin(elapsedTime * 3.2) * 0.06;
      sleighGroup.rotation.z = Math.cos(elapsedTime * 2.6) * 0.025;
      santaGroup.rotation.z = Math.sin(elapsedTime * 4.2) * 0.04;

      convoyRoot.updateMatrixWorld(true);
      const particlePositions = trailGeo.attributes.position.array;
      for (let i = 0; i < 4; i++) {
        const point = new THREE.Vector3(
          -6.8 + Math.random() * 14.0,
          -0.25 + (Math.random() - 0.5) * 0.8,
          (Math.random() - 0.5) * 1.8
        ).applyMatrix4(convoyRoot.matrixWorld);
        particlePositions[trailWriteIdx * 3] = point.x;
        particlePositions[trailWriteIdx * 3 + 1] = point.y;
        particlePositions[trailWriteIdx * 3 + 2] = point.z;
        trailWriteIdx = (trailWriteIdx + 1) % trailCount;
      }
      for (let i = 0; i < trailCount; i++) particlePositions[i * 3 + 1] -= deltaTime * 0.25;
      trailGeo.attributes.position.needsUpdate = true;
    },
    dispose() {
      scene.remove(eventRoot, trailPoints);
      const disposedGeometries = new Set();
      const disposedMaterials = new Set();
      eventRoot.traverse((object) => {
        if (object.geometry && !disposedGeometries.has(object.geometry)) {
          disposedGeometries.add(object.geometry);
          object.geometry.dispose();
        }
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => {
          if (material && !disposedMaterials.has(material)) {
            disposedMaterials.add(material);
            material.dispose();
          }
        });
      });
      trailGeo.dispose();
      trailPoints.material.dispose();
      [deerFurTex, sleighLacquerTex, burlapTex, ...giftWrapTexList, goldGlowTex, rudolphGlowTex, skyEnvMap].forEach((texture) => texture.dispose());
    }
  };
};
