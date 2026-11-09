    window.addEventListener('DOMContentLoaded', () => {
      /* ============================================================================
       * 1. CORE SCENE, RENDERER & FIRST-PERSON CAMERA INITIALIZATION
       * ============================================================================ */
      const container = document.getElementById('canvas-container');
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x060a12);
      scene.fog = new THREE.FogExp2(0x080d18, 0.0085);

      const EYE_HEIGHT = 1.72;
      const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.08, 180);
      camera.rotation.order = 'YXZ';
      camera.position.set(0, EYE_HEIGHT, -0.6);

      let camYaw = 0.0;
      let camPitch = 0.02;
      let targetFov = 58;
      camera.rotation.set(camPitch, camYaw, 0);

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.90;
      renderer.outputEncoding = THREE.sRGBEncoding;
      container.appendChild(renderer.domElement);

      // Warm Interior Environment Reflection Map
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      pmremGenerator.compileEquirectangularShader();
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x140802);
      const envSphere = new THREE.SphereGeometry(3, 12, 12);
      envScene.add(
        new THREE.Mesh(envSphere, new THREE.MeshBasicMaterial({ color: 0xff7700 })).translateY(8).translateZ(-5),
        new THREE.Mesh(envSphere, new THREE.MeshBasicMaterial({ color: 0xd84315 })).translateX(-6).translateY(4),
        new THREE.Mesh(envSphere, new THREE.MeshBasicMaterial({ color: 0xff8f00 })).translateX(6).translateY(5).translateZ(4)
      );
      const warmEnvMap = pmremGenerator.fromScene(envScene, 0.04).texture;
      pmremGenerator.dispose();

      // Deterministic PRNG for procedural textures & placement
      let seed = 918273;
      const sRand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      /* ============================================================================
       * 2. PROCEDURAL HIGH-DEFINITION PBR TEXTURE GENERATORS
       * ============================================================================ */
      // 2.1. Hardwood Oak & Walnut Plank Floor Maps
      function createHardwoodFloorMaps() {
        const W = 1024, H = 1024;
        const diffCan = document.createElement('canvas');
        diffCan.width = W; diffCan.height = H;
        const ctx = diffCan.getContext('2d');

        const bumpCan = document.createElement('canvas');
        bumpCan.width = W; bumpCan.height = H;
        const bCtx = bumpCan.getContext('2d');

        ctx.fillStyle = '#3c2010';
        ctx.fillRect(0, 0, W, H);
        bCtx.fillStyle = '#808080';
        bCtx.fillRect(0, 0, W, H);

        const cols = 8;
        const plankW = W / cols;
        for (let c = 0; c < cols; c++) {
          const x0 = c * plankW;
          const joints = [0, Math.floor((0.28 + sRand() * 0.44) * H), H];
          for (let j = 0; j < joints.length - 1; j++) {
            const y0 = joints[j], ph = joints[j + 1] - y0;
            const shade = (sRand() - 0.5) * 18;
            ctx.fillStyle = `rgb(${Math.round(68 + shade)}, ${Math.round(37 + shade * 0.65)}, ${Math.round(18 + shade * 0.4)})`;
            ctx.fillRect(x0 + 2, y0 + 2, plankW - 4, ph - 4);

            for (let g = 0; g < 48; g++) {
              const gx = x0 + 4 + sRand() * (plankW - 8);
              ctx.strokeStyle = g % 2 === 0 ? 'rgba(28, 12, 4, 0.24)' : 'rgba(115, 68, 34, 0.14)';
              ctx.lineWidth = 1 + sRand() * 2;
              ctx.beginPath();
              ctx.moveTo(gx, y0 + 2);
              ctx.lineTo(gx + (sRand() - 0.5) * 6, y0 + ph - 2);
              ctx.stroke();
            }
            ctx.strokeStyle = '#140802';
            ctx.lineWidth = 3;
            ctx.strokeRect(x0 + 1, y0 + 1, plankW - 2, ph - 2);
            bCtx.strokeStyle = '#181818';
            bCtx.lineWidth = 4;
            bCtx.strokeRect(x0 + 1, y0 + 1, plankW - 2, ph - 2);
          }
        }
        const map = new THREE.CanvasTexture(diffCan);
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(6, 5);
        map.encoding = THREE.sRGBEncoding;

        const bumpMap = new THREE.CanvasTexture(bumpCan);
        bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
        bumpMap.repeat.set(6, 5);
        return { map, bumpMap };
      }

      // 2.2. River-Stone Micro-Cracks & Pores Bump Map
      function createRiverStoneMaps() {
        const S = 512;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, S, S);
        for (let i = 0; i < 2400; i++) {
          const v = Math.floor(70 + sRand() * 115);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.beginPath();
          ctx.arc(sRand() * S, sRand() * S, 1 + sRand() * 6, 0, Math.PI * 2);
          ctx.fill();
        }
        const bump = new THREE.CanvasTexture(can);
        bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
        return { bump };
      }

      // 2.3. Timber Wood Grain Generator
      function createTimberGrainMaps(hexBase, hexDark, repX = 2, repY = 1) {
        const W = 512, H = 512;
        const can = document.createElement('canvas');
        can.width = W; can.height = H;
        const ctx = can.getContext('2d');
        ctx.fillStyle = hexBase;
        ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 260; i++) {
          const y = sRand() * H;
          ctx.strokeStyle = i % 3 === 0 ? hexDark : 'rgba(255, 215, 170, 0.06)';
          ctx.lineWidth = 1 + sRand() * 3.2;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.bezierCurveTo(W * 0.33, y + (sRand() - 0.5) * 14, W * 0.66, y + (sRand() - 0.5) * 14, W, y);
          ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(can);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repX, repY);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      // 2.4. Exterior Cream Clapboard Siding Maps
      function createClapboardSidingMaps() {
        const S = 512;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');
        const rows = 16;
        const rowH = S / rows;
        for (let r = 0; r < rows; r++) {
          const y0 = r * rowH;
          const g = ctx.createLinearGradient(0, y0, 0, y0 + rowH);
          g.addColorStop(0.0, '#efe3ce');
          g.addColorStop(0.84, '#dfd0b6');
          g.addColorStop(1.0, '#8f7d63');
          ctx.fillStyle = g;
          ctx.fillRect(0, y0, S, rowH);
        }
        const map = new THREE.CanvasTexture(can);
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(4, 3);
        map.encoding = THREE.sRGBEncoding;
        return { map };
      }

      // 2.5. Authentic Scottish Red Tartan Plaid Texture
      function createRedTartanPlaidTexture() {
        const S = 512;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');
        ctx.fillStyle = '#8c0d17';
        ctx.fillRect(0, 0, S, S);

        const bands = [
          { pos: 0, w: 44, col: 'rgba(15, 25, 18, 0.52)' },
          { pos: 112, w: 28, col: 'rgba(20, 10, 10, 0.45)' },
          { pos: 256, w: 44, col: 'rgba(15, 25, 18, 0.52)' },
          { pos: 368, w: 28, col: 'rgba(20, 10, 10, 0.45)' }
        ];
        bands.forEach((b) => {
          ctx.fillStyle = b.col;
          ctx.fillRect(b.pos, 0, b.w, S);
          ctx.fillRect(0, b.pos, S, b.w);
        });

        const lines = [68, 82, 198, 212, 324, 338, 454, 468];
        ctx.fillStyle = '#f8f0dc';
        lines.forEach((p) => {
          ctx.fillRect(p, 0, 5, S);
          ctx.fillRect(0, p, S, 5);
        });
        ctx.fillStyle = '#eab308';
        [152, 408].forEach((p) => {
          ctx.fillRect(p, 0, 3, S);
          ctx.fillRect(0, p, S, 3);
        });

        const tex = new THREE.CanvasTexture(can);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(3, 3);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      // 2.6. Woven Persian Area Rug Texture
      function createPersianRugTexture() {
        const W = 1024, H = 768;
        const can = document.createElement('canvas');
        can.width = W; can.height = H;
        const ctx = can.getContext('2d');

        ctx.fillStyle = '#dfd1b8';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#6b2019';
        ctx.lineWidth = 28;
        ctx.strokeRect(32, 32, W - 64, H - 64);
        ctx.strokeStyle = '#9e7238';
        ctx.lineWidth = 12;
        ctx.strokeRect(68, 68, W - 136, H - 136);
        ctx.strokeStyle = '#2d3b2d';
        ctx.lineWidth = 6;
        ctx.strokeRect(90, 90, W - 180, H - 180);

        // Diamond Lattice & Medallions
        ctx.strokeStyle = 'rgba(122, 64, 34, 0.42)';
        ctx.lineWidth = 3;
        const stepX = 88, stepY = 76;
        for (let x = 112; x < W - 112; x += stepX) {
          for (let y = 110; y < H - 110; y += stepY) {
            ctx.beginPath();
            ctx.moveTo(x, y - 28);
            ctx.lineTo(x + 34, y);
            ctx.lineTo(x, y + 28);
            ctx.lineTo(x - 34, y);
            ctx.closePath();
            ctx.stroke();

            ctx.fillStyle = ((x + y) % 2 === 0) ? '#7c2d12' : '#365314';
            ctx.beginPath();
            ctx.arc(x, y, 7, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        const tex = new THREE.CanvasTexture(can);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      // 2.7. Botanical Herringbone Fir Needle Sprig Texture + Normal Map (Exact Approved Pine Needles)
      function createGarlandNeedleTexture() {
        const S = 1024;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');

        function drawSharpFirNeedle(x0, y0, angle, length, width, depthLayer, tipFreshness) {
          const curve = (sRand() - 0.5) * 0.12;
          const midAng = angle + curve * 0.5;
          const endAng = angle + curve;
          const xm = x0 + Math.cos(midAng) * (length * 0.55);
          const ym = y0 + Math.sin(midAng) * (length * 0.55);
          const x1 = x0 + Math.cos(endAng) * length;
          const y1 = y0 + Math.sin(endAng) * length;
          const nx = -Math.sin(midAng), ny = Math.cos(midAng);
          const hw = width * 0.5;

          const shade = 0.32 + 0.58 * depthLayer;
          const fresh = tipFreshness * 14;
          const r0 = Math.round((4 + fresh * 0.2) * shade);
          const g0 = Math.round((28 + fresh * 0.6) * shade);
          const b0 = Math.round((5 + fresh * 0.1) * shade);

          const r1 = Math.round((12 + fresh * 0.5) * shade);
          const g1 = Math.round((68 + fresh * 0.9) * shade);
          const b1 = Math.round((14 + fresh * 0.2) * shade);

          const r2 = Math.round((36 + fresh * 0.9) * shade);
          const g2 = Math.round((112 + fresh * 1.1) * shade);
          const b2 = Math.round((24 + fresh * 0.3) * shade);

          // Dark crevice shadow edge between needles
          ctx.beginPath();
          ctx.moveTo(x0 - nx * hw * 0.7, y0 - ny * hw * 0.7);
          ctx.quadraticCurveTo(xm - nx * hw * 1.25, ym - ny * hw * 1.25, x1, y1);
          ctx.quadraticCurveTo(xm + nx * hw * 1.25, ym + ny * hw * 1.25, x0 + nx * hw * 0.7, y0 + ny * hw * 0.7);
          ctx.closePath();
          ctx.fillStyle = `rgb(${Math.max(2, Math.round(r0 * 0.35))}, ${Math.max(8, Math.round(g0 * 0.35))}, ${Math.max(2, Math.round(b0 * 0.35))})`;
          ctx.fill();

          // Sharp tapered needle blade
          const grad = ctx.createLinearGradient(x0, y0, x1, y1);
          grad.addColorStop(0.0, `rgb(${r0}, ${g0}, ${b0})`);
          grad.addColorStop(0.45, `rgb(${r1}, ${g1}, ${b1})`);
          grad.addColorStop(1.0, `rgb(${Math.min(255, r2)}, ${Math.min(255, g2)}, ${Math.min(255, b2)})`);

          ctx.beginPath();
          ctx.moveTo(x0 - nx * hw * 0.45, y0 - ny * hw * 0.45);
          ctx.quadraticCurveTo(xm - nx * hw, ym - ny * hw, x1, y1);
          ctx.quadraticCurveTo(xm + nx * hw, ym + ny * hw, x0 + nx * hw * 0.45, y0 + ny * hw * 0.45);
          ctx.closePath();
          ctx.fillStyle = grad;
          ctx.fill();

          // Specular center rib along needle
          ctx.strokeStyle = `rgba(110, 185, 75, ${0.12 + 0.14 * depthLayer})`;
          ctx.lineWidth = Math.max(1.0, width * 0.14);
          ctx.beginPath();
          ctx.moveTo(x0 + (x1 - x0) * 0.12, y0 + (y1 - y0) * 0.12);
          ctx.quadraticCurveTo(xm, ym, x1, y1);
          ctx.stroke();
        }

        function paintFirShootBranch(cx, yBot, yTop, maxLen, scaleW) {
          for (let layer = 0; layer < 5; layer++) {
            const depth = layer / 4;
            if (layer === 2) {
              const stemGrad = ctx.createLinearGradient(cx, yBot, cx, yTop);
              stemGrad.addColorStop(0, '#3e2714');
              stemGrad.addColorStop(1, '#587d2e');
              ctx.fillStyle = stemGrad;
              ctx.beginPath();
              ctx.moveTo(cx - 5 * scaleW, yBot);
              ctx.lineTo(cx - 1.5 * scaleW, yTop + 28);
              ctx.lineTo(cx + 1.5 * scaleW, yTop + 28);
              ctx.lineTo(cx + 5 * scaleW, yBot);
              ctx.closePath();
              ctx.fill();
            }
            const rows = 76;
            for (let r = 0; r < rows; r++) {
              const t = r / (rows - 1);
              const y = THREE.MathUtils.lerp(yBot, yTop + 32, t) + (sRand() - 0.5) * 4.0;
              const taper = t < 0.72
                ? 0.78 + 0.22 * Math.sin((t / 0.72) * Math.PI * 0.85)
                : THREE.MathUtils.lerp(0.84, 0.22, (t - 0.72) / 0.28);
              const fresh = t > 0.65 ? (t - 0.65) / 0.35 : 0;
              const nLen = maxLen * (0.82 + sRand() * 0.28) * taper * (0.88 + 0.14 * depth);
              const nW = (11.5 + sRand() * 3.2) * scaleW * (0.95 - t * 0.25);
              const spread = THREE.MathUtils.lerp(0.70, 0.22, Math.pow(t, 1.3));

              drawSharpFirNeedle(cx - 2, y, -Math.PI * 0.5 - spread + (sRand() - 0.5) * 0.08, nLen, nW, depth, fresh);
              drawSharpFirNeedle(cx + 2, y, -Math.PI * 0.5 + spread + (sRand() - 0.5) * 0.08, nLen, nW, depth, fresh);
              if (layer >= 2 && r % 2 === 0) {
                const centerAng = -Math.PI * 0.5 + (sRand() - 0.5) * spread * 0.9;
                drawSharpFirNeedle(cx, y, centerAng, nLen * 0.78, nW * 0.92, Math.min(1, depth + 0.12), fresh);
              }
            }
            for (let c = 0; c < 11; c++) {
              const ca = -Math.PI * 0.5 + ((c / 10) - 0.5) * 0.48;
              drawSharpFirNeedle(cx, yTop + 36, ca, maxLen * 0.32, 9.0 * scaleW, 0.96, 1.0);
            }
          }
        }

        // Paint main shoot + 2 side lateral shoots so every sprig is a lush multi-twig pine branch
        paintFirShootBranch(S * 0.5, S - 24, 34, 240, 1.0);
        ctx.save();
        ctx.translate(S * 0.5 - 18, S * 0.62);
        ctx.rotate(-0.46);
        paintFirShootBranch(0, 0, -340, 165, 0.82);
        ctx.restore();

        ctx.save();
        ctx.translate(S * 0.5 + 18, S * 0.58);
        ctx.rotate(0.46);
        paintFirShootBranch(0, 0, -340, 165, 0.82);
        ctx.restore();

        const tex = new THREE.CanvasTexture(can);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      // 2.8. Patterned Gift Wrapping Paper Textures
      function createGiftWrapTextures() {
        const palettes = [
          { bg: '#8f1119', accent: '#d99b26', type: 'stripe' },
          { bg: '#0f3d1e', accent: '#b91c1c', type: 'grid' },
          { bg: '#b87d24', accent: '#fff3c4', type: 'dots' },
          { bg: '#dfd3c3', accent: '#8f1119', type: 'grid' },
          { bg: '#5c1118', accent: '#e5b84b', type: 'dots' },
          { bg: '#172554', accent: '#e2e8f0', type: 'stripe' }
        ];
        return palettes.map((p) => {
          const can = document.createElement('canvas');
          can.width = 256; can.height = 256;
          const ctx = can.getContext('2d');
          ctx.fillStyle = p.bg;
          ctx.fillRect(0, 0, 256, 256);
          ctx.fillStyle = p.accent;
          ctx.strokeStyle = p.accent;
          if (p.type === 'stripe') {
            for (let i = -256; i < 512; i += 32) {
              ctx.lineWidth = 8;
              ctx.beginPath();
              ctx.moveTo(i, 0);
              ctx.lineTo(i + 256, 256);
              ctx.stroke();
            }
          } else if (p.type === 'grid') {
            ctx.lineWidth = 6;
            for (let i = 32; i < 256; i += 64) {
              ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
            }
          } else {
            for (let y = 24; y < 256; y += 48) {
              for (let x = 24; x < 256; x += 48) {
                ctx.beginPath();
                ctx.arc(x + ((y % 96 === 24) ? 0 : 24), y, 7, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
          const t = new THREE.CanvasTexture(can);
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.encoding = THREE.sRGBEncoding;
          return t;
        });
      }

      // 2.9. High-Detail Wood End-Grain Growth Rings & Radial Cracks Texture
      function createWoodEndGrainTexture() {
        const S = 512;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');
        ctx.fillStyle = '#b9824f';
        ctx.fillRect(0, 0, S, S);

        const cx = S * 0.5, cy = S * 0.5;
        for (let r = 8; r < S * 0.48; r += 5 + sRand() * 6) {
          ctx.strokeStyle = r % 2 === 0 ? 'rgba(72, 39, 14, 0.55)' : 'rgba(140, 88, 42, 0.42)';
          ctx.lineWidth = 1.5 + sRand() * 2.2;
          ctx.beginPath();
          for (let a = 0; a <= 64; a++) {
            const ang = (a / 64) * Math.PI * 2;
            const wobble = Math.sin(ang * 5 + r * 0.1) * 3.5 + Math.cos(ang * 3) * 2.5;
            const px = cx + Math.cos(ang) * (r + wobble);
            const py = cy + Math.sin(ang) * (r + wobble);
            if (a === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
        const radGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, S * 0.48);
        radGrad.addColorStop(0.0, 'rgba(65, 32, 12, 0.48)');
        radGrad.addColorStop(0.65, 'rgba(160, 108, 58, 0.08)');
        radGrad.addColorStop(0.92, 'rgba(42, 22, 9, 0.75)');
        radGrad.addColorStop(1.0, '#1e0f06');
        ctx.fillStyle = radGrad;
        ctx.fillRect(0, 0, S, S);

        ctx.strokeStyle = '#1f0d04';
        for (let c = 0; c < 7; c++) {
          const ang = (c / 7) * Math.PI * 2 + sRand() * 0.5;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * (S * 0.38), cy + Math.sin(ang) * (S * 0.38));
          ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(can);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      // 2.10. Crispy Golden-Brown Roast Turkey Skin & Glaze Texture
      function createRoastTurkeySkinTexture() {
        const S = 512;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');
        const grad = ctx.createRadialGradient(S * 0.48, S * 0.42, 20, S * 0.5, S * 0.5, S * 0.55);
        grad.addColorStop(0.0, '#d97724');
        grad.addColorStop(0.45, '#9e4710');
        grad.addColorStop(0.85, '#682907');
        grad.addColorStop(1.0, '#3d1603');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, S, S);

        for (let i = 0; i < 1600; i++) {
          const x = sRand() * S, y = sRand() * S;
          ctx.fillStyle = i % 3 === 0 ? 'rgba(45, 18, 4, 0.25)' : 'rgba(245, 168, 75, 0.14)';
          ctx.beginPath();
          ctx.arc(x, y, 1.5 + sRand() * 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#1f3a14';
        for (let h = 0; h < 220; h++) {
          ctx.save();
          ctx.translate(sRand() * S, sRand() * S);
          ctx.rotate(sRand() * Math.PI);
          ctx.fillRect(-4, -1, 8, 2);
          ctx.restore();
        }
        const tex = new THREE.CanvasTexture(can);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      // 2.11. Collector Porcelain Plate Artwork Textures
      function createCollectorPlateTextures() {
        const configs = [
          { rim: '#1e3a8a', inner: '#f8fafc', motif: '#1d4ed8', gold: '#d99b26' },
          { rim: '#7f1d1d', inner: '#fffbeb', motif: '#15803d', gold: '#d99b26' },
          { rim: '#14532d', inner: '#fefce8', motif: '#991b1b', gold: '#ca8a04' }
        ];
        return configs.map((cfg) => {
          const S = 512;
          const can = document.createElement('canvas');
          can.width = S; can.height = S;
          const ctx = can.getContext('2d');
          const cx = S * 0.5, cy = S * 0.5;

          ctx.fillStyle = cfg.inner;
          ctx.fillRect(0, 0, S, S);

          ctx.strokeStyle = cfg.rim;
          ctx.lineWidth = 44;
          ctx.beginPath();
          ctx.arc(cx, cy, 222, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = cfg.gold;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(cx, cy, 242, 0, Math.PI * 2);
          ctx.arc(cx, cy, 198, 0, Math.PI * 2);
          ctx.arc(cx, cy, 138, 0, Math.PI * 2);
          ctx.stroke();

          for (let a = 0; a < 24; a++) {
            const ang = (a / 24) * Math.PI * 2;
            const px = cx + Math.cos(ang) * 222;
            const py = cy + Math.sin(ang) * 222;
            ctx.fillStyle = cfg.inner;
            ctx.beginPath();
            ctx.arc(px, py, 8, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.save();
          ctx.translate(cx, cy);
          for (let p = 0; p < 12; p++) {
            ctx.rotate(Math.PI / 6);
            ctx.fillStyle = cfg.motif;
            ctx.beginPath();
            ctx.ellipse(0, 58, 12, 38, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = cfg.gold;
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          const tex = new THREE.CanvasTexture(can);
          tex.encoding = THREE.sRGBEncoding;
          return tex;
        });
      }

      // 2.12. Embroidered Linen Throw Pillow Texture
      function createEmbroideredPillowTexture() {
        const S = 512;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');
        ctx.fillStyle = '#e8dcc8';
        ctx.fillRect(0, 0, S, S);

        ctx.strokeStyle = 'rgba(120, 95, 68, 0.12)';
        ctx.lineWidth = 1;
        for (let i = 0; i < S; i += 4) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
        }
        ctx.strokeStyle = '#8c111b';
        ctx.lineWidth = 10;
        ctx.strokeRect(36, 36, S - 72, S - 72);
        ctx.strokeStyle = '#b47b22';
        ctx.lineWidth = 3;
        ctx.strokeRect(48, 48, S - 96, S - 96);

        ctx.save();
        ctx.translate(S * 0.5, S * 0.5);
        ctx.strokeStyle = '#8c111b';
        ctx.lineWidth = 6;
        for (let k = 0; k < 8; k++) {
          ctx.rotate(Math.PI / 4);
          ctx.beginPath();
          ctx.moveTo(0, -110);
          ctx.lineTo(0, 110);
          ctx.moveTo(0, -75); ctx.lineTo(-24, -98);
          ctx.moveTo(0, -75); ctx.lineTo(24, -98);
          ctx.stroke();
        }
        ctx.restore();

        const tex = new THREE.CanvasTexture(can);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      // 2.13. Rolled Yule Log Spiral Cream End-Cut Texture
      function createYuleSpiralTexture() {
        const S = 256;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');
        const cx = S * 0.5, cy = S * 0.5;
        ctx.fillStyle = '#4a2511';
        ctx.beginPath();
        ctx.arc(cx, cy, S * 0.48, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#fff8eb';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let t = 0; t < 68; t++) {
          const ang = t * 0.32;
          const r = 8 + t * 1.45;
          const x = cx + Math.cos(ang) * r;
          const y = cy + Math.sin(ang) * r;
          if (t === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        const tex = new THREE.CanvasTexture(can);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      // 2.14. Peppermint Candy Swirl Texture
      function createPeppermintSwirlTexture() {
        const S = 256;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');
        const cx = S * 0.5, cy = S * 0.5;
        ctx.fillStyle = '#fffafa';
        ctx.fillRect(0, 0, S, S);
        ctx.fillStyle = '#dc2626';
        for (let s = 0; s < 12; s += 2) {
          const a0 = (s / 12) * Math.PI * 2;
          const a1 = ((s + 1) / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, S * 0.5, a0, a1);
          ctx.closePath();
          ctx.fill();
        }
        const tex = new THREE.CanvasTexture(can);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      const floorMaps = createHardwoodFloorMaps();
      const riverStoneMaps = createRiverStoneMaps();
      const logCabinTimberTex = createTimberGrainMaps('#3b1d0b', '#140702', 4, 1);
      const ceilingPineTex = createTimberGrainMaps('#6e3f19', '#2b1405', 5, 2);
      const darkBeamTex = createTimberGrainMaps('#1c0d04', '#080301', 2, 1);
      const walnutWoodTex = createTimberGrainMaps('#2b1407', '#0f0501', 2, 2);
      const clapboardMaps = createClapboardSidingMaps();
      const tartanPlaidTex = createRedTartanPlaidTexture();
      const persianRugTex = createPersianRugTexture();
      const garlandNeedleTex = createGarlandNeedleTexture();
      const giftWrapTextures = createGiftWrapTextures();
      const woodEndGrainTex = createWoodEndGrainTexture();
      const roastTurkeySkinTex = createRoastTurkeySkinTexture();
      const collectorPlateTextures = createCollectorPlateTextures();
      const embroideredPillowTex = createEmbroideredPillowTexture();
      const yuleSpiralTex = createYuleSpiralTexture();
      const peppermintSwirlTex = createPeppermintSwirlTexture();

      /* ============================================================================
       * 3. SHARED PBR MATERIALS LIBRARY & FIRST-PERSON HANDS RIG
       * ============================================================================ */
      const hardwoodFloorMat = new THREE.MeshStandardMaterial({
        map: floorMaps.map,
        bumpMap: floorMaps.bumpMap,
        bumpScale: 0.015,
        roughness: 0.24,
        metalness: 0.06,
        envMap: warmEnvMap,
        envMapIntensity: 0.55
      });
      const logWallMat = new THREE.MeshStandardMaterial({
        map: logCabinTimberTex,
        bumpMap: logCabinTimberTex,
        bumpScale: 0.028,
        color: 0xb87a4b,
        roughness: 0.62,
        metalness: 0.03
      });
      const chinkingMortarMat = new THREE.MeshStandardMaterial({
        color: 0x4a3b2e,
        roughness: 0.94
      });
      const ceilingPineMat = new THREE.MeshStandardMaterial({
        map: ceilingPineTex,
        bumpMap: ceilingPineTex,
        bumpScale: 0.015,
        roughness: 0.56
      });
      const darkTrussMat = new THREE.MeshStandardMaterial({
        map: darkBeamTex,
        bumpMap: darkBeamTex,
        bumpScale: 0.02,
        roughness: 0.65
      });
      const forgedIronMat = new THREE.MeshStandardMaterial({
        color: 0x16181b,
        roughness: 0.38,
        metalness: 0.85,
        envMap: warmEnvMap
      });
      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xd99b26,
        roughness: 0.22,
        metalness: 0.90,
        envMap: warmEnvMap
      });
      const silverMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.16,
        metalness: 0.92,
        envMap: warmEnvMap
      });
      const walnutMat = new THREE.MeshStandardMaterial({
        map: walnutWoodTex,
        bumpMap: walnutWoodTex,
        bumpScale: 0.018,
        color: 0x8f552e,
        roughness: 0.34,
        metalness: 0.04
      });
      const trimWoodMat = new THREE.MeshStandardMaterial({
        map: ceilingPineTex,
        color: 0x5c3214,
        roughness: 0.45
      });
      const whiteTrimMat = new THREE.MeshStandardMaterial({
        color: 0xe6dac6,
        roughness: 0.48
      });
      const exteriorClapboardMat = new THREE.MeshStandardMaterial({
        map: clapboardMaps.map,
        bumpMap: clapboardMaps.map,
        bumpScale: 0.018,
        roughness: 0.65
      });
      const clearGlassMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.05,
        metalness: 0.08,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        envMap: warmEnvMap,
        envMapIntensity: 0.9
      });
      const velvetRedMat = new THREE.MeshStandardMaterial({
        color: 0x7a0208,
        emissive: 0x240002,
        roughness: 0.72,
        metalness: 0.02
      });
      const velvetGreenMat = new THREE.MeshStandardMaterial({
        color: 0x062b12,
        roughness: 0.70,
        metalness: 0.02
      });
      const satinGoldMat = new THREE.MeshStandardMaterial({
        color: 0xd99b26,
        roughness: 0.28,
        metalness: 0.72,
        envMap: warmEnvMap
      });
      const glossyBerryMat = new THREE.MeshStandardMaterial({
        color: 0x99040a,
        emissive: 0x2b0002,
        roughness: 0.18,
        metalness: 0.12,
        envMap: warmEnvMap
      });
      const porcelainMat = new THREE.MeshStandardMaterial({
        color: 0xf5ebd6,
        roughness: 0.22,
        metalness: 0.04,
        envMap: warmEnvMap
      });
      const pineSprigMat = new THREE.MeshStandardMaterial({
        map: garlandNeedleTex,
        bumpMap: garlandNeedleTex,
        bumpScale: 0.018,
        color: 0x689f38,
        alphaTest: 0.18,
        side: THREE.DoubleSide,
        roughness: 0.68,
        metalness: 0.01
      });
      const snowMat = new THREE.MeshStandardMaterial({
        color: 0xf4f8ff,
        roughness: 0.75,
        metalness: 0.02
      });

      // Soft Warm Glow Halo Sprite Material for Fairy String Lights & Wreaths
      const glowHaloCanvas = document.createElement('canvas');
      glowHaloCanvas.width = 64; glowHaloCanvas.height = 64;
      const ghCtx = glowHaloCanvas.getContext('2d');
      const ghGrad = ghCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
      ghGrad.addColorStop(0.0, 'rgba(255, 250, 220, 1.0)');
      ghGrad.addColorStop(0.35, 'rgba(255, 210, 100, 0.65)');
      ghGrad.addColorStop(0.70, 'rgba(255, 150, 30, 0.22)');
      ghGrad.addColorStop(1.0, 'rgba(255, 120, 0, 0.0)');
      ghCtx.fillStyle = ghGrad;
      ghCtx.fillRect(0, 0, 64, 64);
      const glowHaloTex = new THREE.CanvasTexture(glowHaloCanvas);

      // First-Person Wool-Mitten Hands Rig attached to Camera
      const fppRig = new THREE.Group();
      const mittenMat = new THREE.MeshStandardMaterial({ color: 0x6b141a, roughness: 0.88 });
      const cuffKnitMat = new THREE.MeshStandardMaterial({ color: 0xe7dec8, roughness: 0.92 });
      [-1, 1].forEach((side) => {
        const handGrp = new THREE.Group();
        handGrp.position.set(side * 0.28, -0.34, -0.44);
        handGrp.rotation.set(0.25, -side * 0.18, side * 0.12);
        const palm = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), mittenMat);
        palm.scale.set(0.95, 0.65, 1.35);
        const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), mittenMat);
        thumb.scale.set(0.9, 0.8, 1.4);
        thumb.position.set(-side * 0.048, 0.01, -0.01);
        thumb.rotation.y = side * 0.45;
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.09, 14), cuffKnitMat);
        cuff.rotation.x = Math.PI * 0.46;
        cuff.position.set(0, -0.02, 0.08);
        handGrp.add(palm, thumb, cuff);
        fppRig.add(handGrp);
      });
      camera.add(fppRig);
      scene.add(camera);

      /* ============================================================================
       * 4. REUSABLE SCULPTED HOLIDAY DECOR HELPERS (WREATHS, BOWS, PINECONES)
       * ============================================================================ */
      function createVelvetSwallowtailBow(scale = 1.0, customMat = null) {
        const bowMat = customMat || velvetRedMat;
        const bowGroup = new THREE.Group();

        const knotGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.11, 16, 6);
        const kPos = knotGeo.attributes.position;
        for (let i = 0; i < kPos.count; i++) {
          const y = kPos.getY(i);
          const pinch = 0.82 + 0.18 * Math.cos(y * 28.0);
          kPos.setX(i, kPos.getX(i) * pinch);
          kPos.setZ(i, kPos.getZ(i) * 0.72 * pinch);
        }
        knotGeo.computeVertexNormals();
        const knot = new THREE.Mesh(knotGeo, bowMat);
        knot.rotation.z = Math.PI * 0.5;
        knot.castShadow = true;
        bowGroup.add(knot);

        [-1, 1].forEach((dir) => {
          const loopCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(dir * 0.16, 0.11, 0.05),
            new THREE.Vector3(dir * 0.34, 0.09, 0.03),
            new THREE.Vector3(dir * 0.36, 0.0, 0.01),
            new THREE.Vector3(dir * 0.32, -0.09, 0.03),
            new THREE.Vector3(dir * 0.15, -0.06, 0.05),
            new THREE.Vector3(0, 0, 0)
          ]);
          const loopGeo = new THREE.TubeGeometry(loopCurve, 32, 0.064, 14, false);
          const lPos = loopGeo.attributes.position;
          for (let i = 0; i < lPos.count; i++) {
            const lx = Math.abs(lPos.getX(i));
            const flare = 0.35 + (lx / 0.36) * 0.95;
            lPos.setY(i, lPos.getY(i) * flare);
            lPos.setZ(i, lPos.getZ(i) * 0.42);
          }
          loopGeo.computeVertexNormals();
          const loopMesh = new THREE.Mesh(loopGeo, bowMat);
          loopMesh.castShadow = true;
          bowGroup.add(loopMesh);

          const tailShape = new THREE.Shape();
          tailShape.moveTo(-0.055, 0);
          tailShape.lineTo(0.055, 0);
          tailShape.lineTo(0.105, -0.48);
          tailShape.lineTo(0.0, -0.37);
          tailShape.lineTo(-0.105, -0.48);
          tailShape.closePath();

          const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
            depth: 0.014,
            bevelEnabled: true,
            bevelThickness: 0.005,
            bevelSize: 0.005,
            bevelSegments: 3,
            curveSegments: 12,
            steps: 8
          });
          const tPos = tailGeo.attributes.position;
          for (let i = 0; i < tPos.count; i++) {
            const ty = tPos.getY(i);
            const tx = tPos.getX(i);
            const wave = Math.sin(ty * 14.0 + dir) * 0.022 * Math.abs(ty) - Math.cos(tx * 18.0) * 0.008;
            tPos.setZ(i, tPos.getZ(i) + wave);
          }
          tailGeo.computeVertexNormals();

          const tailMesh = new THREE.Mesh(tailGeo, bowMat);
          tailMesh.position.set(dir * 0.045, -0.02, 0.01);
          tailMesh.rotation.z = dir * 0.25;
          tailMesh.rotation.x = 0.09;
          tailMesh.castShadow = true;
          bowGroup.add(tailMesh);
        });

        bowGroup.scale.setScalar(scale);
        return bowGroup;
      }

      function createSculptedPinecone(scale = 1.0) {
        const coneGroup = new THREE.Group();
        const scaleMat = new THREE.MeshStandardMaterial({
          map: darkBeamTex,
          color: 0x4a2c16,
          roughness: 0.78
        });
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.11, 8), scaleMat);
        coneGroup.add(core);
        const scaleGeo = new THREE.BoxGeometry(0.028, 0.012, 0.036);
        scaleGeo.translate(0, 0, 0.015);
        for (let r = 0; r < 6; r++) {
          const y = -0.045 + (r / 5) * 0.09;
          const ringRad = Math.sin((r / 5) * Math.PI * 0.85 + 0.2) * 0.026;
          const petals = 7;
          for (let p = 0; p < petals; p++) {
            const ang = (p / petals) * Math.PI * 2 + r * 0.45;
            const sc = new THREE.Mesh(scaleGeo, scaleMat);
            sc.position.set(Math.cos(ang) * ringRad, y, Math.sin(ang) * ringRad);
            sc.rotation.y = -ang + Math.PI * 0.5;
            sc.rotation.x = 0.45;
            coneGroup.add(sc);
          }
        }
        coneGroup.scale.setScalar(scale);
        return coneGroup;
      }

      // Reusable 3D Herringbone Fir Sprig Geometry (Tapered V-Trough Crossed Planes, Never Star/Carambola cones!)
      function createHerringboneFirSprigGeo(width = 0.38, length = 0.62) {
        const geo = new THREE.BufferGeometry();
        const hw = width * 0.5;
        const vLift = width * 0.18;
        const positions = new Float32Array([
          // Left V-wing plane
          -hw, 0, vLift,          0, 0, 0,              0, length, 0.02,
          -hw, 0, vLift,          0, length, 0.02,      -hw * 0.92, length, vLift + 0.02,
          // Right V-wing plane
          0, 0, 0,                hw, 0, vLift,         hw * 0.92, length, vLift + 0.02,
          0, 0, 0,                hw * 0.92, length, vLift + 0.02,  0, length, 0.02,
          // Crossed 35-deg fuller needle layer
          -hw * 0.82, 0.02, -vLift * 0.5,   hw * 0.82, 0.02, vLift * 0.7,   hw * 0.78, length * 0.96, vLift * 0.7,
          -hw * 0.82, 0.02, -vLift * 0.5,   hw * 0.78, length * 0.96, vLift * 0.7,  -hw * 0.78, length * 0.96, -vLift * 0.5
        ]);
        const uvs = new Float32Array([
          0.0, 0.0,   0.5, 0.0,   0.5, 1.0,
          0.0, 0.0,   0.5, 1.0,   0.0, 1.0,
          0.5, 0.0,   1.0, 0.0,   1.0, 1.0,
          0.5, 0.0,   1.0, 1.0,   0.5, 1.0,
          0.05, 0.0,  0.95, 0.0,  0.95, 1.0,
          0.05, 0.0,  0.95, 1.0,  0.05, 1.0
        ]);
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geo.computeVertexNormals();
        return geo;
      }

      function createBotanicalHolidayWreath(radius = 0.92, withWarmLights = true) {
        const wreathGroup = new THREE.Group();
        const hiddenWire = new THREE.Mesh(
          new THREE.TorusGeometry(radius, radius * 0.06, 10, 36),
          new THREE.MeshStandardMaterial({ color: 0x152914, roughness: 0.95 })
        );
        wreathGroup.add(hiddenWire);

        const sprigGeo = createHerringboneFirSprigGeo(radius * 0.52, radius * 0.68);
        const sprigCount = 260;
        const sprigInst = new THREE.InstancedMesh(sprigGeo, pineSprigMat, sprigCount);
        const wDummy = new THREE.Object3D();
        for (let i = 0; i < sprigCount; i++) {
          const layer = i % 5;
          const radialOffsets = [-0.15, -0.07, 0.0, 0.08, 0.16];
          const zOffsets = [0.05, 0.11, 0.17, 0.12, 0.06];
          const splayZ = [0.38, 0.18, 0.0, -0.20, -0.40];

          const ang = (i / sprigCount) * Math.PI * 2 + layer * 0.17;
          const r = radius + radialOffsets[layer] * radius;
          wDummy.position.set(
            Math.cos(ang) * r,
            Math.sin(ang) * r,
            zOffsets[layer] * radius
          );
          // Tangent alignment around the wreath circle + natural outward needle splay
          wDummy.rotation.set(0, 0, ang + splayZ[layer]);
          wDummy.rotateX(0.24 + (i % 3) * 0.09);
          wDummy.rotateY((i % 2 === 0 ? 1 : -1) * 0.22);
          const sc = 0.88 + (i % 4) * 0.10;
          wDummy.scale.set(sc, sc, sc);
          wDummy.updateMatrix();
          sprigInst.setMatrixAt(i, wDummy.matrix);
        }
        wreathGroup.add(sprigInst);

        const berryGeo = new THREE.SphereGeometry(radius * 0.044, 12, 12);
        const clusterCount = 14;
        for (let c = 0; c < clusterCount; c++) {
          const baseAng = (c / clusterCount) * Math.PI * 2 + 0.25;
          if (Math.sin(baseAng) > 0.80) continue;
          const br = radius + ((c % 2 === 0) ? 0.06 : -0.05) * radius;
          const cx = Math.cos(baseAng) * br;
          const cy = Math.sin(baseAng) * br;
          for (let b = 0; b < 4; b++) {
            const bAng = b * 1.57;
            const berry = new THREE.Mesh(berryGeo, glossyBerryMat);
            berry.position.set(
              cx + Math.cos(bAng) * radius * 0.038,
              cy + Math.sin(bAng) * radius * 0.038,
              radius * 0.21 + (b === 3 ? radius * 0.03 : 0)
            );
            wreathGroup.add(berry);
          }
          if (c % 2 === 0) {
            const pinecone = createSculptedPinecone(radius * 1.35);
            pinecone.position.set(
              Math.cos(baseAng + 0.22) * radius,
              Math.sin(baseAng + 0.22) * radius,
              radius * 0.20
            );
            pinecone.rotation.set(0.5, baseAng, 0.3);
            wreathGroup.add(pinecone);
          }
        }

        if (withWarmLights) {
          const ledGeo = new THREE.SphereGeometry(radius * 0.032, 8, 8);
          const ledMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0 });
          const haloGeo = new THREE.PlaneGeometry(radius * 0.22, radius * 0.22);
          const haloMat = new THREE.MeshBasicMaterial({
            map: glowHaloTex,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide
          });
          for (let l = 0; l < 56; l++) {
            const ang = (l / 56) * Math.PI * 2 + 0.08;
            const lr = radius + Math.sin(l * 2.7) * (radius * 0.15);
            const lx = Math.cos(ang) * lr;
            const ly = Math.sin(ang) * lr;
            const lz = radius * (0.19 + (l % 3) * 0.03);
            const dot = new THREE.Mesh(ledGeo, ledMat);
            dot.position.set(lx, ly, lz);
            const halo = new THREE.Mesh(haloGeo, haloMat);
            halo.position.set(lx, ly, lz + 0.02);
            wreathGroup.add(dot, halo);
          }
        }

        const topBow = createVelvetSwallowtailBow(radius * 1.38);
        topBow.position.set(0, radius * 0.88, radius * 0.28);
        wreathGroup.add(topBow);

        return wreathGroup;
      }

      /* ============================================================================
       * 5. GRAND MANOR ARCHITECTURE (24m x 20m x 10.8m) — 100% SEALED SHELL
       * ============================================================================ */
      const manorRoot = new THREE.Group();
      scene.add(manorRoot);

      const HOUSE_W = 24.0;
      const HOUSE_D = 20.0;
      const EAVE_Y = 6.2;
      const RIDGE_Y = 10.85;
      const westX = -HOUSE_W * 0.5;
      const eastX = HOUSE_W * 0.5;
      const northZ = -HOUSE_D * 0.5;
      const southZ = HOUSE_D * 0.5;

      // Hardwood Floor & Baseboards
      const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(HOUSE_W + 0.4, 0.24, HOUSE_D + 0.4), hardwoodFloorMat);
      floorMesh.position.y = -0.12;
      floorMesh.receiveShadow = true;
      manorRoot.add(floorMesh);

      // Helper: Build 3D Stacked Rounded Log Courses with Mortar Chinking
      function addStackedLogWallSegment(x1, z1, x2, z2, yStart, yEnd) {
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        if (len < 0.05 || yEnd <= yStart) return;
        const angle = Math.atan2(dz, dx);
        const cx = (x1 + x2) * 0.5, cz = (z1 + z2) * 0.5;
        const logDia = 0.34;
        const count = Math.max(1, Math.ceil((yEnd - yStart) / logDia));
        const stepH = (yEnd - yStart) / count;

        const segGroup = new THREE.Group();
        segGroup.position.set(cx, 0, cz);
        segGroup.rotation.y = -angle;

        const backing = new THREE.Mesh(
          new THREE.BoxGeometry(len, yEnd - yStart, 0.18),
          chinkingMortarMat
        );
        backing.position.y = (yStart + yEnd) * 0.5;
        backing.receiveShadow = true;
        segGroup.add(backing);

        const logGeo = new THREE.CylinderGeometry(stepH * 0.48, stepH * 0.48, len + 0.08, 12);
        logGeo.rotateZ(Math.PI * 0.5);
        logGeo.scale(1, 1, 0.72);
        for (let i = 0; i < count; i++) {
          const ly = yStart + (i + 0.5) * stepH;
          const logMesh = new THREE.Mesh(logGeo, logWallMat);
          logMesh.position.y = ly;
          logMesh.castShadow = true;
          logMesh.receiveShadow = true;
          segGroup.add(logMesh);
        }
        manorRoot.add(segGroup);
      }

      // Helper: Framed Multi-Pane Window Assembly
      function createFramedWindowAssembly(w, h, cols, rows, withShutters = false, withWreath = false) {
        const winGrp = new THREE.Group();
        const frameThick = 0.28;
        const topTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.26, 0.14, frameThick), trimWoodMat);
        topTrim.position.y = h * 0.5 + 0.04;
        const sillTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.32, 0.14, frameThick + 0.08), trimWoodMat);
        sillTrim.position.y = -h * 0.5 - 0.04;
        const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, frameThick), trimWoodMat);
        leftJamb.position.x = -w * 0.5 + 0.04;
        const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, frameThick), trimWoodMat);
        rightJamb.position.x = w * 0.5 - 0.04;
        const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.14, h - 0.14), clearGlassMat);
        winGrp.add(topTrim, sillTrim, leftJamb, rightJamb, glassPane);

        for (let c = 1; c < cols; c++) {
          const mx = -w * 0.5 + (c / cols) * w;
          const m = new THREE.Mesh(new THREE.BoxGeometry(0.036, h - 0.12, 0.06), trimWoodMat);
          m.position.x = mx;
          winGrp.add(m);
        }
        for (let r = 1; r < rows; r++) {
          const my = -h * 0.5 + (r / rows) * h;
          const m = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.036, 0.06), trimWoodMat);
          m.position.y = my;
          winGrp.add(m);
        }

        if (withShutters) {
          const shutterMat = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.55 });
          [-1, 1].forEach((side) => {
            const sh = new THREE.Mesh(new THREE.BoxGeometry(0.42, h + 0.06, 0.06), shutterMat);
            sh.position.set(side * (w * 0.5 + 0.25), 0, 0.10);
            winGrp.add(sh);
          });
        }
        if (withWreath) {
          const wr = createBotanicalHolidayWreath(Math.min(w, h) * 0.34, true);
          wr.position.set(0, 0, 0.14);
          winGrp.add(wr);
        }
        return winGrp;
      }

      // 5.1. NORTH WALL (Z = -10.0m) — 100% Airtight Full-Height Structural Shell + Continuous 3D Logs
      const northFullSealShape = new THREE.Shape();
      northFullSealShape.moveTo(-HOUSE_W * 0.5 - 0.25, 0);
      northFullSealShape.lineTo(HOUSE_W * 0.5 + 0.25, 0);
      northFullSealShape.lineTo(HOUSE_W * 0.5 + 0.25, EAVE_Y);
      northFullSealShape.lineTo(0, RIDGE_Y + 0.35);
      northFullSealShape.lineTo(-HOUSE_W * 0.5 - 0.25, EAVE_Y);
      northFullSealShape.closePath();

      const punchNorthWindowHole = (cx, cy, w, h) => {
        const hPath = new THREE.Path();
        hPath.moveTo(cx - w * 0.5, cy - h * 0.5);
        hPath.lineTo(cx + w * 0.5, cy - h * 0.5);
        hPath.lineTo(cx + w * 0.5, cy + h * 0.5);
        hPath.lineTo(cx - w * 0.5, cy + h * 0.5);
        hPath.closePath();
        northFullSealShape.holes.push(hPath);
      };
      [-4.80, 4.80].forEach((wx) => {
        punchNorthWindowHole(wx, 2.65, 1.94, 2.90);
        punchNorthWindowHole(wx, 5.35, 1.74, 1.10);
      });

      const northFullSealWall = new THREE.Mesh(
        new THREE.ExtrudeGeometry(northFullSealShape, { depth: 0.26, bevelEnabled: false }),
        logWallMat
      );
      northFullSealWall.position.set(0, 0, northZ - 0.24);
      northFullSealWall.receiveShadow = true;
      manorRoot.add(northFullSealWall);

      addStackedLogWallSegment(westX, northZ, -5.78, northZ, 0.0, EAVE_Y);
      addStackedLogWallSegment(5.78, northZ, eastX, northZ, 0.0, EAVE_Y);
      addStackedLogWallSegment(-3.82, northZ, 0.0, northZ, 0.0, EAVE_Y);
      addStackedLogWallSegment(0.0, northZ, 3.82, northZ, 0.0, EAVE_Y);

      [-4.80, 4.80].forEach((wx) => {
        addStackedLogWallSegment(wx - 1.05, northZ, wx + 1.05, northZ, 0.0, 1.18);
        addStackedLogWallSegment(wx - 1.05, northZ, wx + 1.05, northZ, 4.12, 4.78);
        addStackedLogWallSegment(wx - 1.05, northZ, wx + 1.05, northZ, 5.92, EAVE_Y);

        const tallWin = createFramedWindowAssembly(1.96, 2.92, 2, 2, false, false);
        tallWin.position.set(wx, 2.65, northZ);
        manorRoot.add(tallWin);

        const upperWin = createFramedWindowAssembly(1.76, 1.12, 3, 2, false, false);
        upperWin.position.set(wx, 5.35, northZ);
        manorRoot.add(upperWin);
      });

      const gableSteps = 14;
      for (let g = 0; g < gableSteps; g++) {
        const gy0 = EAVE_Y + (g / gableSteps) * (RIDGE_Y - EAVE_Y);
        const gy1 = EAVE_Y + ((g + 1) / gableSteps) * (RIDGE_Y - EAVE_Y);
        const halfSpan = (1.0 - ((g + 0.5) / gableSteps)) * (HOUSE_W * 0.5);
        if (halfSpan > 0.4) {
          addStackedLogWallSegment(-halfSpan, northZ, halfSpan, northZ, gy0, gy1);
        }
      }

      // 5.2. WEST & EAST SIDE LOG WALLS (X = -12.0m & +12.0m)
      [westX, eastX].forEach((sideX) => {
        addStackedLogWallSegment(sideX, northZ, sideX, -5.2, 0.0, EAVE_Y);
        addStackedLogWallSegment(sideX, -2.6, sideX, 2.2, 0.0, EAVE_Y);
        addStackedLogWallSegment(sideX, 4.8, sideX, southZ, 0.0, EAVE_Y);

        [-3.9, 3.5].forEach((wz) => {
          addStackedLogWallSegment(sideX, wz - 1.35, sideX, wz + 1.35, 0.0, 1.18);
          addStackedLogWallSegment(sideX, wz - 1.35, sideX, wz + 1.35, 4.02, EAVE_Y);
          const sideWin = createFramedWindowAssembly(2.55, 2.82, 2, 2, false, false);
          sideWin.position.set(sideX, 2.60, wz);
          sideWin.rotation.y = Math.PI * 0.5;
          manorRoot.add(sideWin);
        });
      });

      // 5.3. SOUTH WALL & PHOTO 4 ARCHITECTURAL EXTERIOR FACADE (Z = +10.0m) — TRUE SEE-THROUGH WINDOWS
      // Ground-floor log segments leaving clear openings for Lower Windows (-6.0, +6.0) and Entry Door (0.0)
      addStackedLogWallSegment(westX, southZ, -7.28, southZ, 0.0, 3.98);
      addStackedLogWallSegment(-4.72, southZ, -1.92, southZ, 0.0, 3.98);
      addStackedLogWallSegment(1.92, southZ, 4.72, southZ, 0.0, 3.98);
      addStackedLogWallSegment(7.28, southZ, eastX, southZ, 0.0, 3.98);
      addStackedLogWallSegment(-1.92, southZ, 1.92, southZ, 3.45, 4.12);

      [-6.0, 6.0].forEach((wx) => {
        addStackedLogWallSegment(wx - 1.28, southZ, wx + 1.28, southZ, 0.0, 1.15);
        addStackedLogWallSegment(wx - 1.28, southZ, wx + 1.28, southZ, 3.65, 4.12);
      });

      // Upper-floor log segments (Y = 4.12 .. EAVE_Y) leaving clear openings for Upper Windows (-6.0, 0.0, +6.0)
      addStackedLogWallSegment(westX, southZ, -7.08, southZ, 3.98, EAVE_Y);
      addStackedLogWallSegment(-4.92, southZ, -1.08, southZ, 3.98, EAVE_Y);
      addStackedLogWallSegment(1.08, southZ, 4.65, southZ, 3.98, EAVE_Y);
      addStackedLogWallSegment(7.35, southZ, eastX, southZ, 3.98, EAVE_Y);
      [-6.0, 0.0, 6.0].forEach((ux, idx) => {
        const hw = idx === 2 ? 1.35 : 1.08;
        addStackedLogWallSegment(ux - hw, southZ, ux + hw, southZ, 5.95, EAVE_Y);
      });

      const southGableShape = new THREE.Shape();
      southGableShape.moveTo(-HOUSE_W * 0.5 - 0.2, EAVE_Y - 0.15);
      southGableShape.lineTo(HOUSE_W * 0.5 + 0.2, EAVE_Y - 0.15);
      southGableShape.lineTo(0, RIDGE_Y + 0.30);
      southGableShape.closePath();
      const southGableBacking = new THREE.Mesh(
        new THREE.ExtrudeGeometry(southGableShape, { depth: 0.22, bevelEnabled: false }),
        logWallMat
      );
      southGableBacking.position.set(0, 0, southZ - 0.12);
      manorRoot.add(southGableBacking);

      for (let g = 0; g < gableSteps; g++) {
        const gy0 = EAVE_Y + (g / gableSteps) * (RIDGE_Y - EAVE_Y);
        const gy1 = EAVE_Y + ((g + 1) / gableSteps) * (RIDGE_Y - EAVE_Y);
        const halfSpan = (1.0 - ((g + 0.5) / gableSteps)) * (HOUSE_W * 0.5);
        if (halfSpan > 0.4) {
          addStackedLogWallSegment(-halfSpan, southZ, halfSpan, southZ, gy0, gy1);
        }
      }

      // Procedural Textures for Photo 4 Exterior Stone Veneer & Vertical Board-and-Batten Gable
      function createExteriorStoneWallTexture() {
        const W = 512, H = 512;
        const can = document.createElement('canvas');
        can.width = W; can.height = H;
        const ctx = can.getContext('2d');
        ctx.fillStyle = '#4a3e33';
        ctx.fillRect(0, 0, W, H);
        const rows = 14;
        const rH = H / rows;
        for (let r = 0; r < rows; r++) {
          let x = (r % 2) * -28;
          while (x < W) {
            const bw = 46 + sRand() * 48;
            const shade = (sRand() - 0.5) * 34;
            ctx.fillStyle = `rgb(${Math.round(122 + shade)}, ${Math.round(98 + shade * 0.85)}, ${Math.round(76 + shade * 0.7)})`;
            ctx.fillRect(x + 2, r * rH + 2, bw - 4, rH - 4);
            ctx.strokeStyle = '#2b221b';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 2, r * rH + 2, bw - 4, rH - 4);
            x += bw;
          }
        }
        const tex = new THREE.CanvasTexture(can);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(5, 3);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      function createVerticalBattenSidingTexture() {
        const S = 512;
        const can = document.createElement('canvas');
        can.width = S; can.height = S;
        const ctx = can.getContext('2d');
        ctx.fillStyle = '#755c3e';
        ctx.fillRect(0, 0, S, S);
        for (let x = 0; x < S; x += 24) {
          ctx.fillStyle = '#5a442b';
          ctx.fillRect(x, 0, 5, S);
          ctx.fillStyle = '#8b6f4c';
          ctx.fillRect(x + 5, 0, 3, S);
        }
        const tex = new THREE.CanvasTexture(can);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(4, 2);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      const extStoneWallTex = createExteriorStoneWallTexture();
      const extStoneFacadeMat = new THREE.MeshStandardMaterial({
        map: extStoneWallTex,
        bumpMap: extStoneWallTex,
        bumpScale: 0.032,
        roughness: 0.82
      });
      const extVerticalBattenTex = createVerticalBattenSidingTexture();
      const extBattenGableMat = new THREE.MeshStandardMaterial({
        map: extVerticalBattenTex,
        bumpMap: extVerticalBattenTex,
        bumpScale: 0.022,
        roughness: 0.68
      });

      const addRectHole = (shape, cx, cy, w, h) => {
        const hole = new THREE.Path();
        hole.moveTo(cx - w * 0.5, cy - h * 0.5);
        hole.lineTo(cx + w * 0.5, cy - h * 0.5);
        hole.lineTo(cx + w * 0.5, cy + h * 0.5);
        hole.lineTo(cx - w * 0.5, cy + h * 0.5);
        hole.closePath();
        shape.holes.push(hole);
      };

      // Lower & Middle Stone Masonry Facade (Y = 0 .. EAVE_Y) with Window & Door Cutouts
      const southLowerStoneShape = new THREE.Shape();
      southLowerStoneShape.moveTo(-HOUSE_W * 0.5 - 0.2, 0);
      southLowerStoneShape.lineTo(HOUSE_W * 0.5 + 0.2, 0);
      southLowerStoneShape.lineTo(HOUSE_W * 0.5 + 0.2, EAVE_Y + 0.05);
      southLowerStoneShape.lineTo(-HOUSE_W * 0.5 - 0.2, EAVE_Y + 0.05);
      southLowerStoneShape.closePath();

      addRectHole(southLowerStoneShape, 0, 1.725, 3.80, 3.45);
      addRectHole(southLowerStoneShape, -6.0, 2.40, 2.55, 2.50);
      addRectHole(southLowerStoneShape, 6.0, 2.40, 2.55, 2.50);
      [-6.0, 0.0, 6.0].forEach((ux, idx) => {
        addRectHole(southLowerStoneShape, ux, 5.05, idx === 2 ? 2.68 : 2.15, 1.85);
      });

      const southFacadeMesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(southLowerStoneShape, { depth: 0.22, bevelEnabled: false }),
        extStoneFacadeMat
      );
      southFacadeMesh.position.set(0, 0, southZ + 0.08);
      southFacadeMesh.castShadow = true;
      southFacadeMesh.receiveShadow = true;
      manorRoot.add(southFacadeMesh);

      // Upper Gable Pediment in Vertical Board-and-Batten Siding + White Cornice Band + Apex Wreath (Photo 4)
      const southUpperGableShape = new THREE.Shape();
      southUpperGableShape.moveTo(-HOUSE_W * 0.5 - 0.22, EAVE_Y);
      southUpperGableShape.lineTo(HOUSE_W * 0.5 + 0.22, EAVE_Y);
      southUpperGableShape.lineTo(0, RIDGE_Y + 0.22);
      southUpperGableShape.closePath();

      const southUpperGableMesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(southUpperGableShape, { depth: 0.24, bevelEnabled: false }),
        extBattenGableMat
      );
      southUpperGableMesh.position.set(0, 0, southZ + 0.10);
      manorRoot.add(southUpperGableMesh);

      const gableHorizontalCornice = new THREE.Mesh(
        new THREE.BoxGeometry(HOUSE_W + 0.75, 0.24, 0.38),
        whiteTrimMat
      );
      gableHorizontalCornice.position.set(0, EAVE_Y + 0.02, southZ + 0.28);
      manorRoot.add(gableHorizontalCornice);

      const gableApexWreath = createBotanicalHolidayWreath(1.22, true);
      gableApexWreath.position.set(0, EAVE_Y + 2.25, southZ + 0.42);
      manorRoot.add(gableApexWreath);

      const gableApexLight = new THREE.PointLight(0xffb74d, 1.9, 14, 1.4);
      gableApexLight.position.set(0, EAVE_Y + 2.25, southZ + 1.25);
      manorRoot.add(gableApexLight);

      // Helper: True Transparent See-Through Exterior Window with Open Frame, Mullions, Curtain Drapes & Warm Interior Light
      function createPhoto4ExteriorWindow(w, h, cols, rows, withWreath = true) {
        const wGrp = new THREE.Group();
        const frameDepth = 0.34;
        const borderW = 0.14;

        // 4 Perimeter Frame Bars (Leaving the center 100% open & see-through!)
        const topFrame = new THREE.Mesh(new THREE.BoxGeometry(w + borderW * 2, borderW, frameDepth), whiteTrimMat);
        topFrame.position.y = h * 0.5 + borderW * 0.5;
        const botSill = new THREE.Mesh(new THREE.BoxGeometry(w + borderW * 2.8, borderW * 1.1, frameDepth + 0.12), whiteTrimMat);
        botSill.position.set(0, -h * 0.5 - borderW * 0.5, 0.04);
        const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(borderW, h, frameDepth), whiteTrimMat);
        leftJamb.position.x = -w * 0.5 - borderW * 0.5;
        const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(borderW, h, frameDepth), whiteTrimMat);
        rightJamb.position.x = w * 0.5 + borderW * 0.5;

        // Crystal-Clear See-Through Glass Pane
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), clearGlassMat);
        wGrp.add(topFrame, botSill, leftJamb, rightJamb, glass);

        // Warm Golden Interior Curtain Drapes on Left & Right Edges (Leaving center clear)
        const drapeMat = new THREE.MeshStandardMaterial({
          color: 0xfde68a,
          emissive: 0xd97706,
          emissiveIntensity: 0.42,
          roughness: 0.65
        });
        [-1, 1].forEach((side) => {
          const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, h - 0.08, 12), drapeMat);
          drape.scale.set(1.0, 1.0, 0.45);
          drape.position.set(side * (w * 0.5 - 0.14), 0, -0.10);
          wGrp.add(drape);
        });

        for (let c = 1; c < cols; c++) {
          const mx = -w * 0.5 + (c / cols) * w;
          const m = new THREE.Mesh(new THREE.BoxGeometry(c === 1 || c === cols - 1 ? 0.055 : 0.032, h, 0.08), whiteTrimMat);
          m.position.set(mx, 0, 0.02);
          wGrp.add(m);
        }
        for (let r = 1; r < rows; r++) {
          const my = -h * 0.5 + (r / rows) * h;
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.032, 0.08), whiteTrimMat);
          m.position.set(0, my, 0.02);
          wGrp.add(m);
        }

        // Warm Interior Window Glow PointLight + Fairy String Lights inside Window Frame
        const winLight = new THREE.PointLight(0xffb300, 1.35, 9.5, 1.5);
        winLight.position.set(0, 0.15, -0.35);
        wGrp.add(winLight);

        if (withWreath) {
          const wr = createBotanicalHolidayWreath(Math.min(w, h) * 0.28, true);
          wr.position.set(0, 0, 0.18);
          wGrp.add(wr);
        }
        return wGrp;
      }

      [-6.0, 6.0].forEach((wx) => {
        const lowWin = createPhoto4ExteriorWindow(2.50, 2.45, 3, 3, true);
        lowWin.position.set(wx, 2.40, southZ + 0.18);
        manorRoot.add(lowWin);
      });

      [-6.0, 0.0, 6.0].forEach((ux, idx) => {
        const upWin = createPhoto4ExteriorWindow(idx === 2 ? 2.65 : 2.10, 1.80, idx === 2 ? 3 : 2, 2, true);
        upWin.position.set(ux, 5.05, southZ + 0.18);
        manorRoot.add(upWin);
      });

      // Interactive Grand Entry Door (Photo 4 Crimson Red Door + White Sidelights + Transom)
      const doorWayGroup = new THREE.Group();
      doorWayGroup.position.set(0, 0, southZ);
      manorRoot.add(doorWayGroup);

      const surroundCrown = new THREE.Mesh(new THREE.BoxGeometry(4.05, 0.22, 0.48), whiteTrimMat);
      surroundCrown.position.y = 3.48;
      const transomBar = new THREE.Mesh(new THREE.BoxGeometry(3.84, 0.12, 0.44), whiteTrimMat);
      transomBar.position.y = 2.82;
      const transomGlass = new THREE.Mesh(new THREE.PlaneGeometry(3.56, 0.48), clearGlassMat);
      transomGlass.position.y = 3.14;
      doorWayGroup.add(surroundCrown, transomBar, transomGlass);
      for (let tm = -2; tm <= 2; tm++) {
        const tMull = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.48, 0.08), whiteTrimMat);
        tMull.position.set(tm * 0.65, 3.14, 0);
        doorWayGroup.add(tMull);
      }

      [-1, 1].forEach((side) => {
        const outerPillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.45, 0.44), whiteTrimMat);
        outerPillar.position.set(side * 1.86, 1.725, 0);
        const doorJambPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.82, 0.44), whiteTrimMat);
        doorJambPost.position.set(side * 0.88, 1.41, 0);
        const sideBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.68, 0.32), whiteTrimMat);
        sideBase.position.set(side * 1.37, 0.34, 0);
        const sidelightGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.80, 2.04), clearGlassMat);
        sidelightGlass.position.set(side * 1.37, 1.72, 0);
        doorWayGroup.add(outerPillar, doorJambPost, sideBase, sidelightGlass);

        [1.18, 1.72, 2.26].forEach((my) => {
          const hMuntin = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.032, 0.06), whiteTrimMat);
          hMuntin.position.set(side * 1.37, my, 0);
          doorWayGroup.add(hMuntin);
        });
      });

      const doorCrimsonRedMat = new THREE.MeshStandardMaterial({
        map: walnutWoodTex,
        color: 0x8f1018,
        roughness: 0.28,
        metalness: 0.06
      });
      const doorPanelRedMat = new THREE.MeshStandardMaterial({
        map: walnutWoodTex,
        color: 0x730a11,
        roughness: 0.32
      });
      const doorPivot = new THREE.Group();
      doorPivot.position.set(-0.81, 0.02, 0.0);
      doorWayGroup.add(doorPivot);

      const doorW = 1.62, doorH = 2.74, doorThick = 0.11;
      const doorLeftStile = new THREE.Mesh(new THREE.BoxGeometry(0.20, doorH, doorThick), doorCrimsonRedMat);
      doorLeftStile.position.set(0.10, doorH * 0.5, 0);
      const doorRightStile = new THREE.Mesh(new THREE.BoxGeometry(0.20, doorH, doorThick), doorCrimsonRedMat);
      doorRightStile.position.set(doorW - 0.10, doorH * 0.5, 0);
      const doorBottomRail = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.40, 0.28, doorThick), doorCrimsonRedMat);
      doorBottomRail.position.set(doorW * 0.5, 0.14, 0);
      const doorLockRail = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.40, 0.22, doorThick), doorCrimsonRedMat);
      doorLockRail.position.set(doorW * 0.5, 1.42, 0);
      const doorTopRail = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.40, 0.22, doorThick), doorCrimsonRedMat);
      doorTopRail.position.set(doorW * 0.5, doorH - 0.11, 0);
      const doorCenterMullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, doorThick), doorCrimsonRedMat);
      doorCenterMullion.position.set(doorW * 0.5, 0.78, 0);
      doorPivot.add(doorLeftStile, doorRightStile, doorBottomRail, doorLockRail, doorTopRail, doorCenterMullion);

      const panelGeo = new THREE.BoxGeometry(0.46, 0.44, doorThick + 0.036);
      [0.48, 1.14].forEach((px) => {
        [0.52, 1.06].forEach((py) => {
          const rPanel = new THREE.Mesh(panelGeo, doorPanelRedMat);
          rPanel.position.set(px, py, 0);
          rPanel.castShadow = true;
          doorPivot.add(rPanel);
        });
      });

      const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 1.02), clearGlassMat);
      doorGlass.position.set(doorW * 0.5, 2.04, 0);
      const doorGlassBack = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.02, 0.02), clearGlassMat);
      doorGlassBack.position.set(doorW * 0.5, 2.04, 0);
      doorPivot.add(doorGlass, doorGlassBack);
      [-0.20, 0.20].forEach((gmx) => {
        const vm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 1.02, 0.05), doorCrimsonRedMat);
        vm.position.set(doorW * 0.5 + gmx, 2.04, 0);
        doorPivot.add(vm);
      });
      const hm = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.028, 0.05), doorCrimsonRedMat);
      hm.position.set(doorW * 0.5, 2.04, 0);
      doorPivot.add(hm);

      [0.45, 1.38, 2.32].forEach((hy) => {
        const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10), brassMat);
        hinge.position.set(0.01, hy, 0);
        doorPivot.add(hinge);
      });
      const escutcheon = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.28, doorThick + 0.025), brassMat);
      escutcheon.position.set(doorW - 0.12, 1.36, 0);
      doorPivot.add(escutcheon);
      [-1, 1].forEach((zSide) => {
        const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.07, 10), brassMat);
        shank.rotation.x = Math.PI * 0.5;
        shank.position.set(doorW - 0.12, 1.39, zSide * (doorThick * 0.5 + 0.035));
        const leverCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(-0.04, 0.01, zSide * 0.015),
          new THREE.Vector3(-0.12, -0.01, 0)
        ]);
        const lever = new THREE.Mesh(new THREE.TubeGeometry(leverCurve, 12, 0.014, 10, false), brassMat);
        lever.position.set(doorW - 0.12, 1.39, zSide * (doorThick * 0.5 + 0.065));
        doorPivot.add(shank, lever);
      });

      const doorWreath = createBotanicalHolidayWreath(0.46, true);
      doorWreath.position.set(doorW * 0.5, 2.04, doorThick * 0.5 + 0.06);
      doorPivot.add(doorWreath);

      let isDoorOpen = false;
      let doorTargetAngle = 0.0;

      // 5.4. SEALED CATHEDRAL ROOF, TIMBER TRUSSES, CLUMPY SNOW & SINGLE CHIMNEY
      const roofHalfSpan = HOUSE_W * 0.5 + 0.85;
      const roofRise = RIDGE_Y - EAVE_Y;
      const roofSlopeLen = Math.hypot(roofHalfSpan, roofRise) + 0.45;
      const roofPitch = Math.atan2(roofRise, roofHalfSpan);

      [-1, 1].forEach((side) => {
        const innerDeck = new THREE.Mesh(
          new THREE.BoxGeometry(roofSlopeLen, 0.28, HOUSE_D + 1.4),
          ceilingPineMat
        );
        innerDeck.position.set(
          side * (roofHalfSpan * 0.5),
          EAVE_Y + roofRise * 0.5,
          0
        );
        innerDeck.rotation.z = -side * roofPitch;
        innerDeck.receiveShadow = true;
        manorRoot.add(innerDeck);

        const snowSlab = new THREE.Mesh(
          new THREE.BoxGeometry(roofSlopeLen + 0.25, 0.26, HOUSE_D + 1.65),
          snowMat
        );
        snowSlab.position.set(
          side * (roofHalfSpan * 0.5),
          EAVE_Y + roofRise * 0.5 + 0.28,
          0
        );
        snowSlab.rotation.z = -side * roofPitch;
        manorRoot.add(snowSlab);
      });

      const ridgeSealBeam = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, HOUSE_D + 1.2), darkTrussMat);
      ridgeSealBeam.position.set(0, RIDGE_Y, 0);
      manorRoot.add(ridgeSealBeam);

      // 5 Heavy Timber Cathedral Roof Trusses with Iron Gusset Plates
      [-7.5, -3.8, 0.0, 3.8, 7.5].forEach((tz) => {
        const trussGrp = new THREE.Group();
        trussGrp.position.z = tz;
        const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(HOUSE_W - 0.3, 0.36, 0.34), darkTrussMat);
        tieBeam.position.y = EAVE_Y + 0.05;
        tieBeam.castShadow = true;
        const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, roofRise - 0.2, 0.30), darkTrussMat);
        kingPost.position.y = EAVE_Y + roofRise * 0.5;
        const ironBracket = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.65, 0.38), forgedIronMat);
        ironBracket.position.y = EAVE_Y + 0.14;
        trussGrp.add(tieBeam, kingPost, ironBracket);

        [-1, 1].forEach((side) => {
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.24), darkTrussMat);
          strut.position.set(side * 2.8, EAVE_Y + 1.45, 0);
          strut.rotation.z = side * 0.68;
          trussGrp.add(strut);
        });
        manorRoot.add(trussGrp);
      });

      // Clumpy Sugar-Frosted Snow Puffs along Roof Eaves & Single Chimney
      const puffGeo = new THREE.DodecahedronGeometry(0.28, 1);
      const puffInst = new THREE.InstancedMesh(puffGeo, snowMat, 420);
      const pDummy = new THREE.Object3D();
      let pIdx = 0;
      for (let z = -HOUSE_D * 0.5 - 0.6; z <= HOUSE_D * 0.5 + 0.6; z += 0.35) {
        [-1, 1].forEach((side) => {
          if (pIdx < 420) {
            pDummy.position.set(side * (HOUSE_W * 0.5 + 0.45), EAVE_Y + 0.15 + (pIdx % 3) * 0.06, z);
            pDummy.scale.set(1.2, 0.75, 1.15);
            pDummy.updateMatrix();
            puffInst.setMatrixAt(pIdx++, pDummy.matrix);
          }
        });
      }
      manorRoot.add(puffInst);

      // Single Exterior Chimney Crown at North Ridge (X = 0, Z = northZ)
      const extChimney = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 3.2, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x38322c, bumpMap: riverStoneMaps.bump, bumpScale: 0.04, roughness: 0.88 })
      );
      extChimney.position.set(0, RIDGE_Y + 1.1, northZ + 0.4);
      const chimneySnowCap = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.32, 2.48), snowMat);
      chimneySnowCap.position.set(0, RIDGE_Y + 2.75, northZ + 0.4);
      manorRoot.add(extChimney, chimneySnowCap);

      // PHOTO 4 EXTERIOR PORCH, GABLED PORTICO PEDIMENT, GARLANDS, FAIRY STRING LIGHTS & COACH LANTERNS
      const porchGroup = new THREE.Group();
      porchGroup.position.set(0, 0, southZ + 1.85);
      manorRoot.add(porchGroup);

      const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.38, 3.6), extStoneFacadeMat);
      porchDeck.position.y = -0.15;
      porchGroup.add(porchDeck);

      // 3 Wide Stone Entry Steps in front of Center Portico
      for (let st = 0; st < 3; st++) {
        const stepMesh = new THREE.Mesh(
          new THREE.BoxGeometry(4.4 + st * 0.25, 0.14, 0.42),
          extStoneFacadeMat
        );
        stepMesh.position.set(0, -0.06 - st * 0.10, 1.98 + st * 0.36);
        porchGroup.add(stepMesh);
      }

      // Side Porch Roof Wings with Snow Blanket
      [-5.65, 5.65].forEach((wx) => {
        const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.24, 3.8), whiteTrimMat);
        wingRoof.position.set(wx, 3.72, 0);
        const wingSnow = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.26, 4.0), snowMat);
        wingSnow.position.set(wx, 3.95, 0.05);
        porchGroup.add(wingRoof, wingSnow);
      });

      // Center Gabled Entry Portico Pediment (Exactly matching Photo 4)
      const porticoSpan = 5.4;
      const porticoApexY = 5.38;
      const porticoEaveY = 3.72;
      const porticoRise = porticoApexY - porticoEaveY;
      const porticoSlopeLen = Math.hypot(porticoSpan * 0.5, porticoRise) + 0.35;
      const porticoPitch = Math.atan2(porticoRise, porticoSpan * 0.5);

      const tympanumShape = new THREE.Shape();
      tympanumShape.moveTo(-porticoSpan * 0.5, porticoEaveY);
      tympanumShape.lineTo(porticoSpan * 0.5, porticoEaveY);
      tympanumShape.lineTo(0, porticoApexY);
      tympanumShape.closePath();
      const tympanumMesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(tympanumShape, { depth: 3.75, bevelEnabled: false }),
        whiteTrimMat
      );
      tympanumMesh.position.set(0, 0, -1.85);
      porchGroup.add(tympanumMesh);

      [-1, 1].forEach((side) => {
        const pRoof = new THREE.Mesh(new THREE.BoxGeometry(porticoSlopeLen, 0.22, 4.05), whiteTrimMat);
        pRoof.position.set(side * (porticoSpan * 0.25), porticoEaveY + porticoRise * 0.5, 0.08);
        pRoof.rotation.z = -side * porticoPitch;
        const pSnow = new THREE.Mesh(new THREE.BoxGeometry(porticoSlopeLen + 0.15, 0.24, 4.15), snowMat);
        pSnow.position.set(side * (porticoSpan * 0.25), porticoEaveY + porticoRise * 0.5 + 0.20, 0.10);
        pSnow.rotation.z = -side * porticoPitch;
        porchGroup.add(pRoof, pSnow);
      });

      // Thick Botanical Fir Garland + Red Berries + Lights & 3 Velvet Bows along Portico Gable Arch
      const porticoSprigGeo = createHerringboneFirSprigGeo(0.42, 0.56);
      const porticoSprigCount = 135;
      const porticoGarlandInst = new THREE.InstancedMesh(porticoSprigGeo, pineSprigMat, porticoSprigCount);
      for (let i = 0; i < porticoSprigCount; i++) {
        const u = i / (porticoSprigCount - 1);
        const gx = THREE.MathUtils.lerp(-porticoSpan * 0.48, porticoSpan * 0.48, u);
        const gy = THREE.MathUtils.lerp(porticoApexY - 0.16, porticoEaveY - 0.04, Math.abs(gx) / (porticoSpan * 0.48));
        pDummy.position.set(gx, gy, 1.98 + (i % 3) * 0.04);
        const slopeAng = gx < 0 ? (porticoPitch - Math.PI * 0.5) : (-porticoPitch + Math.PI * 0.5);
        pDummy.rotation.set(0.28, (i % 3 - 1) * 0.25, slopeAng + (i % 2 === 0 ? 0.28 : -0.28));
        pDummy.scale.setScalar(0.95);
        pDummy.updateMatrix();
        porticoGarlandInst.setMatrixAt(i, pDummy.matrix);
      }
      porchGroup.add(porticoGarlandInst);

      [-porticoSpan * 0.45, porticoSpan * 0.45].forEach((bx) => {
        const cornerBow = createVelvetSwallowtailBow(1.28);
        cornerBow.position.set(bx, porticoEaveY - 0.08, 2.06);
        porchGroup.add(cornerBow);
      });
      const apexPorticoBow = createVelvetSwallowtailBow(0.92);
      apexPorticoBow.position.set(0, porticoApexY - 0.16, 2.06);
      porchGroup.add(apexPorticoBow);

      // Tapered Square White Craftsman Columns on Stone Plinths + White Balustrade Railings + Garland Swags
      [-8.6, -5.5, -2.35, 2.35, 5.5, 8.6].forEach((cx) => {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.85, 0.68), extStoneFacadeMat);
        plinth.position.set(cx, 0.425, 1.48);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.10, 0.76), whiteTrimMat);
        cap.position.set(cx, 0.88, 1.48);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.26, 2.82, 4), whiteTrimMat);
        shaft.rotation.y = Math.PI * 0.25;
        shaft.position.set(cx, 2.32, 1.48);
        porchGroup.add(plinth, cap, shaft);
      });

      [[-8.4, -5.6], [-5.4, -2.5], [2.5, 5.4], [5.6, 8.4]].forEach(([x0, x1]) => {
        const spanW = x1 - x0;
        const midX = (x0 + x1) * 0.5;
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.08, 0.12), whiteTrimMat);
        topRail.position.set(midX, 0.86, 1.48);
        const botRail = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.08, 0.12), whiteTrimMat);
        botRail.position.set(midX, 0.16, 1.48);
        porchGroup.add(topRail, botRail);

        const numBals = Math.floor(spanW / 0.24);
        for (let b = 0; b <= numBals; b++) {
          const bx = THREE.MathUtils.lerp(x0 + 0.14, x1 - 0.14, b / numBals);
          const bal = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.68, 0.045), whiteTrimMat);
          bal.position.set(bx, 0.51, 1.48);
          porchGroup.add(bal);
        }
        const railBow = createVelvetSwallowtailBow(0.68);
        railBow.position.set(midX, 0.82, 1.58);
        porchGroup.add(railBow);
      });

      // Warm Coach Lantern Sconces flanking the Front Door
      [-2.18, 2.18].forEach((lx) => {
        const sconceGrp = new THREE.Group();
        sconceGrp.position.set(lx, 2.15, -1.55);
        const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.06), forgedIronMat);
        const lanternCage = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.34, 6), forgedIronMat);
        lanternCage.position.set(0, 0.04, 0.16);
        const lanternBulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xffe082 })
        );
        lanternBulb.position.set(0, 0.04, 0.16);
        const sconceLight = new THREE.PointLight(0xffa726, 1.4, 9, 1.5);
        sconceLight.position.set(0, 0.04, 0.25);
        sconceGrp.add(backPlate, lanternCage, lanternBulb, sconceLight);
        porchGroup.add(sconceGrp);
      });

      const porchWarmLight = new THREE.PointLight(0xffb74d, 2.45, 24, 1.3);
      porchWarmLight.position.set(0, 3.2, 1.2);
      porchGroup.add(porchWarmLight);

      const exteriorFrontFillLight = new THREE.PointLight(0xffcc80, 1.85, 34, 1.2);
      exteriorFrontFillLight.position.set(0, 6.2, southZ + 7.5);
      manorRoot.add(exteriorFrontFillLight);

      // Continuous Warm Golden Fairy String Lights + Additive Glow Halos along Upper Roof Gable, Eaves & Portico (Photo 4)
      const fairyPositions = [];
      for (let i = 0; i <= 150; i++) {
        const u = i / 150;
        const x = THREE.MathUtils.lerp(-HOUSE_W * 0.5 - 0.5, HOUSE_W * 0.5 + 0.5, u);
        const y = THREE.MathUtils.lerp(RIDGE_Y + 0.34, EAVE_Y + 0.10, Math.abs(x) / (HOUSE_W * 0.5 + 0.5));
        fairyPositions.push(new THREE.Vector3(x, y - Math.abs(Math.sin(i * 0.85)) * 0.10, southZ + 0.52));
      }
      for (let i = 0; i <= 96; i++) {
        const x = THREE.MathUtils.lerp(-HOUSE_W * 0.5, HOUSE_W * 0.5, i / 96);
        fairyPositions.push(new THREE.Vector3(x, EAVE_Y + 0.02 - Math.abs(Math.sin(i * 1.1)) * 0.08, southZ + 0.45));
      }
      for (let i = 0; i <= 96; i++) {
        const x = THREE.MathUtils.lerp(-9.2, 9.2, i / 96);
        if (Math.abs(x) < porticoSpan * 0.5) {
          const py = THREE.MathUtils.lerp(porticoApexY + 0.18, porticoEaveY + 0.08, Math.abs(x) / (porticoSpan * 0.5));
          fairyPositions.push(new THREE.Vector3(x, py, southZ + 3.92));
        } else {
          fairyPositions.push(new THREE.Vector3(x, porticoEaveY + 0.06 - Math.abs(Math.sin(i * 0.9)) * 0.09, southZ + 3.85));
        }
      }
      const fairyBulbGeo = new THREE.SphereGeometry(0.058, 8, 8);
      const fairyBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3a8 });
      const extFairyInst = new THREE.InstancedMesh(fairyBulbGeo, fairyBulbMat, fairyPositions.length);

      const extHaloGeo = new THREE.PlaneGeometry(0.38, 0.38);
      const extHaloMat = new THREE.MeshBasicMaterial({
        map: glowHaloTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const extHaloInst = new THREE.InstancedMesh(extHaloGeo, extHaloMat, fairyPositions.length);

      fairyPositions.forEach((pt, idx) => {
        pDummy.position.copy(pt);
        pDummy.rotation.set(0, 0, 0);
        pDummy.scale.setScalar(1.0);
        pDummy.updateMatrix();
        extFairyInst.setMatrixAt(idx, pDummy.matrix);
        pDummy.position.z += 0.03;
        pDummy.updateMatrix();
        extHaloInst.setMatrixAt(idx, pDummy.matrix);
      });
      manorRoot.add(extFairyInst, extHaloInst);

      /* ============================================================================
       * 6. FLOOR-TO-CEILING SCULPTED RIVER-STONE FIREPLACE & HEARTH (NORTH FOCAL POINT)
       * ============================================================================ */
      const hearthGroup = new THREE.Group();
      hearthGroup.position.set(0, 0, northZ + 0.95);
      manorRoot.add(hearthGroup);

      const mortarCoreShape = new THREE.Shape();
      mortarCoreShape.moveTo(-2.55, 0);
      mortarCoreShape.lineTo(2.55, 0);
      mortarCoreShape.lineTo(1.88, RIDGE_Y - 0.15);
      mortarCoreShape.lineTo(-1.88, RIDGE_Y - 0.15);
      mortarCoreShape.closePath();

      const fireboxHole = new THREE.Path();
      fireboxHole.moveTo(-0.98, 0.28);
      fireboxHole.lineTo(0.98, 0.28);
      fireboxHole.lineTo(0.98, 1.52);
      fireboxHole.quadraticCurveTo(0, 1.95, -0.98, 1.52);
      fireboxHole.closePath();
      mortarCoreShape.holes.push(fireboxHole);

      const mortarCoreMat = new THREE.MeshStandardMaterial({ color: 0x0c0907, roughness: 0.98 });
      const mortarCoreMesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(mortarCoreShape, { depth: 1.25, bevelEnabled: false }),
        mortarCoreMat
      );
      mortarCoreMesh.position.z = -0.95;
      mortarCoreMesh.castShadow = true;
      mortarCoreMesh.receiveShadow = true;
      hearthGroup.add(mortarCoreMesh);

      const hearthSlab = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 0.28, 1.75),
        new THREE.MeshStandardMaterial({ color: 0x241d17, bumpMap: riverStoneMaps.bump, bumpScale: 0.032, roughness: 0.88 })
      );
      hearthSlab.position.set(0, 0.14, 0.18);
      hearthSlab.receiveShadow = true;
      hearthGroup.add(hearthSlab);

      // 6 Distinct Deep Saturated Mountain River-Stone Materials
      const stoneHexPalette = [0x261e18, 0x1c1815, 0x33281e, 0x212326, 0x2d2219, 0x181310];
      const stoneMats = stoneHexPalette.map((hex) => new THREE.MeshStandardMaterial({
        color: hex,
        bumpMap: riverStoneMaps.bump,
        bumpScale: 0.045,
        roughness: 0.88,
        metalness: 0.03
      }));

      const cobbleGeo = new THREE.DodecahedronGeometry(0.24, 1);
      const cPos = cobbleGeo.attributes.position;
      for (let i = 0; i < cPos.count; i++) {
        cPos.setZ(i, cPos.getZ(i) * 0.55);
      }
      cobbleGeo.computeVertexNormals();

      for (let row = 0; row < 38; row++) {
        const ry = 0.34 + row * 0.27;
        if (ry > RIDGE_Y - 0.35) break;
        const t = ry / RIDGE_Y;
        const halfW = THREE.MathUtils.lerp(2.48, 1.82, t);
        let curX = -halfW;
        while (curX < halfW - 0.18) {
          const sw = 0.34 + sRand() * 0.28;
          const sh = 0.22 + sRand() * 0.09;
          const cx = curX + sw * 0.5;
          curX += sw + 0.02;

          // Skip firebox opening
          if (ry < 1.92 && Math.abs(cx) < 1.12) continue;

          const stMat = stoneMats[Math.floor(sRand() * stoneMats.length)];
          const st = new THREE.Mesh(cobbleGeo, stMat);
          st.scale.set(sw / 0.42, sh / 0.38, 0.85 + sRand() * 0.35);
          st.position.set(cx, ry, 0.32);
          st.rotation.set((sRand() - 0.5) * 0.15, (sRand() - 0.5) * 0.15, (sRand() - 0.5) * 0.18);
          st.castShadow = true;
          st.receiveShadow = true;
          hearthGroup.add(st);
        }
      }

      // Keystoned Arch Voussoirs around Firebox
      for (let a = 0; a <= 12; a++) {
        const u = a / 12;
        const ang = THREE.MathUtils.lerp(Math.PI * 0.84, Math.PI * 0.16, u);
        const ax = Math.cos(ang) * 1.16;
        const ay = 1.32 + Math.sin(ang) * 0.56;
        const archStone = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.34, 0.36),
          stoneMats[a % stoneMats.length]
        );
        archStone.position.set(ax, ay, 0.34);
        archStone.rotation.z = ang - Math.PI * 0.5;
        hearthGroup.add(archStone);
      }

      // Soot-Darkened Firebox Chamber + Wrought-Iron Andirons + Glowing Ember Bed + Split Burning Logs
      const fireboxBack = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 1.75, 0.95),
        new THREE.MeshStandardMaterial({ color: 0x050302, roughness: 0.98 })
      );
      fireboxBack.position.set(0, 1.10, -0.42);
      hearthGroup.add(fireboxBack);

      const emberBedGeo = new THREE.DodecahedronGeometry(0.58, 2);
      const ebPos = emberBedGeo.attributes.position;
      for (let i = 0; i < ebPos.count; i++) {
        ebPos.setX(i, ebPos.getX(i) * 1.32);
        ebPos.setY(i, Math.max(-0.04, ebPos.getY(i) * 0.22));
        ebPos.setZ(i, ebPos.getZ(i) * 0.62);
      }
      emberBedGeo.computeVertexNormals();
      const emberBed = new THREE.Mesh(
        emberBedGeo,
        new THREE.MeshStandardMaterial({
          color: 0x140401,
          emissive: 0xff3d00,
          emissiveIntensity: 1.15,
          roughness: 0.92
        })
      );
      emberBed.position.set(0, 0.30, -0.04);
      hearthGroup.add(emberBed);

      [-0.48, 0.48].forEach((ax) => {
        const andironPost = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.034, 0.44, 12), forgedIronMat);
        andironPost.position.set(ax, 0.50, 0.20);
        const andironBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.48), forgedIronMat);
        andironBar.position.set(ax, 0.34, -0.02);
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 12), brassMat);
        finial.position.set(ax, 0.74, 0.20);
        hearthGroup.add(andironPost, andironBar, finial);
      });

      const endGrainMat = new THREE.MeshStandardMaterial({
        map: woodEndGrainTex,
        bumpMap: woodEndGrainTex,
        bumpScale: 0.022,
        color: 0xc88a52,
        roughness: 0.74
      });
      const splitHeartMat = new THREE.MeshStandardMaterial({
        map: ceilingPineTex,
        bumpMap: ceilingPineTex,
        bumpScale: 0.022,
        color: 0xb8763e,
        roughness: 0.70
      });
      const darkOakBarkMat = new THREE.MeshStandardMaterial({
        map: logCabinTimberTex,
        bumpMap: logCabinTimberTex,
        bumpScale: 0.038,
        color: 0x3b1f0e,
        roughness: 0.88
      });

      const charredLogMat = new THREE.MeshStandardMaterial({
        map: darkBeamTex,
        bumpMap: darkBeamTex,
        bumpScale: 0.035,
        color: 0x241106,
        emissive: 0xb72800,
        emissiveIntensity: 0.52,
        roughness: 0.88
      });
      [
        { x: 0.0, y: 0.44, z: 0.06, rx: 0.05, ry: 0.08, rz: Math.PI * 0.5, len: 1.06, r: 0.115 },
        { x: 0.0, y: 0.43, z: -0.14, rx: -0.04, ry: -0.10, rz: Math.PI * 0.5, len: 1.04, r: 0.11 },
        { x: -0.14, y: 0.60, z: -0.02, rx: 0.18, ry: 0.38, rz: 1.34, len: 0.92, r: 0.098 },
        { x: 0.16, y: 0.59, z: -0.03, rx: -0.15, ry: -0.42, rz: 1.78, len: 0.90, r: 0.095 },
        { x: 0.0, y: 0.71, z: -0.02, rx: 0.08, ry: 0.12, rz: Math.PI * 0.48, len: 0.84, r: 0.088 }
      ].forEach((lc, idx) => {
        const logGrp = new THREE.Group();
        logGrp.position.set(lc.x, lc.y, lc.z);
        logGrp.rotation.set(lc.rx, lc.ry, lc.rz);

        const logGeo = new THREE.CylinderGeometry(lc.r * 0.92, lc.r, lc.len, 18, 6);
        const lPos = logGeo.attributes.position;
        for (let i = 0; i < lPos.count; i++) {
          const ang = Math.atan2(lPos.getZ(i), lPos.getX(i));
          const py = lPos.getY(i);
          const ridge = 1.0 + 0.05 * Math.sin(ang * 7.0 + py * 6.0 + idx);
          lPos.setX(i, lPos.getX(i) * ridge);
          lPos.setZ(i, lPos.getZ(i) * ridge);
        }
        logGeo.computeVertexNormals();
        const logMesh = new THREE.Mesh(logGeo, [charredLogMat, endGrainMat, endGrainMat]);
        logMesh.castShadow = true;
        logGrp.add(logMesh);
        hearthGroup.add(logGrp);
      });

      // Clean Watertight Split Oak & Birch Firewood Logs in Wrought-Iron Cradle (Zero Extrude banding or floating planes!)
      const splitWoodGroup = new THREE.Group();
      splitWoodGroup.position.set(1.88, 0.28, 0.58);

      [-0.22, 0.22].forEach((rz) => {
        const cradleArc = new THREE.Mesh(
          new THREE.TorusGeometry(0.44, 0.022, 10, 24, Math.PI * 0.85),
          forgedIronMat
        );
        cradleArc.rotation.z = Math.PI * 1.075;
        cradleArc.position.set(0.02, 0.44, rz);
        splitWoodGroup.add(cradleArc);
      });

      function createRealisticSplitFirewoodLog(radius, length, isSplitWedge = true, seedOffset = 0) {
        const logGrp = new THREE.Group();
        if (!isSplitWedge) {
          // Whole round seasoned log with organic bark ridges & growth-ring ends
          const cylGeo = new THREE.CylinderGeometry(radius * 0.95, radius, length, 18, 4);
          cylGeo.rotateX(Math.PI * 0.5);
          const pos = cylGeo.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const ang = Math.atan2(pos.getY(i), pos.getX(i));
            const bump = 1.0 + 0.05 * Math.sin(ang * 6.0 + seedOffset);
            pos.setX(i, pos.getX(i) * bump);
            pos.setY(i, pos.getY(i) * bump);
          }
          cylGeo.computeVertexNormals();
          const mesh = new THREE.Mesh(cylGeo, [darkOakBarkMat, endGrainMat, endGrainMat]);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          logGrp.add(mesh);
          return logGrp;
        }

        // Clean half-split log: Curved outer bark cylinder half + flush inner split heartwood face
        const halfCylGeo = new THREE.CylinderGeometry(radius * 0.96, radius, length, 16, 1, false, 0, Math.PI);
        halfCylGeo.rotateZ(-Math.PI * 0.5);
        halfCylGeo.rotateY(Math.PI * 0.5);
        const halfBarkMesh = new THREE.Mesh(halfCylGeo, [darkOakBarkMat, endGrainMat, endGrainMat]);
        halfBarkMesh.castShadow = true;
        halfBarkMesh.receiveShadow = true;

        const splitFaceGeo = new THREE.PlaneGeometry(radius * 1.96, length);
        splitFaceGeo.rotateX(Math.PI * 0.5);
        const splitFaceMesh = new THREE.Mesh(splitFaceGeo, splitHeartMat);
        splitFaceMesh.receiveShadow = true;

        logGrp.add(halfBarkMesh, splitFaceMesh);
        return logGrp;
      }

      [
        { x: -0.24, y: 0.09, r: 0.115, split: false, rot: 0.25 },
        { x: -0.02, y: 0.08, r: 0.125, split: true, rot: 0.15 },
        { x: 0.20, y: 0.09, r: 0.118, split: false, rot: -0.35 },
        { x: -0.14, y: 0.22, r: 0.115, split: true, rot: 2.85 },
        { x: 0.08, y: 0.21, r: 0.120, split: true, rot: -0.18 },
        { x: 0.26, y: 0.22, r: 0.110, split: false, rot: 0.55 },
        { x: -0.04, y: 0.34, r: 0.115, split: true, rot: 0.12 },
        { x: 0.15, y: 0.33, r: 0.112, split: false, rot: -0.42 },
        { x: 0.05, y: 0.45, r: 0.108, split: true, rot: 3.05 }
      ].forEach((cfg, idx) => {
        const splitLog = createRealisticSplitFirewoodLog(cfg.r, 0.56 + (idx % 3) * 0.03, cfg.split, idx * 1.9);
        splitLog.position.set(cfg.x, cfg.y, (idx % 3 - 1) * 0.02);
        splitLog.rotation.set((idx % 2 - 0.5) * 0.04, (idx % 3 - 1) * 0.05, cfg.rot);
        splitWoodGroup.add(splitLog);
      });
      hearthGroup.add(splitWoodGroup);

      // FBM Turbulent Fire Shader & Rising Sparks inside Firebox
      const fireUniforms = {
        uTime: { value: 0 },
        uBoost: { value: 1.0 }
      };
      const fireShaderMat = new THREE.ShaderMaterial({
        uniforms: fireUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uBoost;
          varying vec2 vUv;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                       mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          float fbm(vec2 p) {
            float v = 0.0, a = 0.5;
            for (int i = 0; i < 5; i++) {
              v += a * noise(p);
              p = p * 2.04 - vec2(0.0, uTime * 1.9);
              a *= 0.5;
            }
            return v;
          }
          void main() {
            vec2 uv = vUv;
            float xDist = abs(uv.x - 0.5) * 2.0;
            float n = fbm(vec2(uv.x * 4.2, uv.y * 3.6 - uTime * 2.4));
            float shape = (1.0 - uv.y * 0.92) * (1.0 - pow(xDist, 1.5 + uv.y * 1.8));
            float flame = smoothstep(0.22, 0.76, shape + (n - 0.45) * 0.65);
            vec3 col = mix(vec3(0.95, 0.18, 0.02), vec3(1.0, 0.68, 0.12), flame);
            col = mix(col, vec3(1.0, 0.97, 0.80), smoothstep(0.65, 0.95, flame * (1.0 - uv.y * 0.5)));
            gl_FragColor = vec4(col * uBoost, flame * 0.92);
          }
        `
      });

      const fireGroup = new THREE.Group();
      fireGroup.position.set(0, 0.85, 0.04);
      [-0.22, 0.0, 0.22].forEach((fx, idx) => {
        const fPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.98), fireShaderMat);
        fPlane.position.set(fx, 0, (idx - 1) * 0.06);
        fPlane.rotation.y = (idx - 1) * 0.25;
        fireGroup.add(fPlane);
      });
      hearthGroup.add(fireGroup);

      const sparkCount = 90;
      const sparkGeo = new THREE.BufferGeometry();
      const sparkPos = new Float32Array(sparkCount * 3);
      for (let s = 0; s < sparkCount; s++) {
        sparkPos[s * 3] = (sRand() - 0.5) * 0.9;
        sparkPos[s * 3 + 1] = sRand() * 1.5;
        sparkPos[s * 3 + 2] = (sRand() - 0.5) * 0.35;
      }
      sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
      const sparkPoints = new THREE.Points(
        sparkGeo,
        new THREE.PointsMaterial({ color: 0xffb300, size: 0.042, transparent: true, blending: THREE.AdditiveBlending })
      );
      sparkPoints.position.set(0, 0.45, 0.02);
      hearthGroup.add(sparkPoints);

      // Heavy Timber Mantel Shelf + Garland + Candles + Seamless Swept-Tube Stockings + Upper Wreath
      const mantelShelf = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.24, 0.56), walnutMat);
      mantelShelf.position.set(0, 2.38, 0.46);
      mantelShelf.castShadow = true;
      hearthGroup.add(mantelShelf);

      [-1.75, 1.75].forEach((cx) => {
        const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.44), walnutMat);
        corbel.position.set(cx, 2.12, 0.40);
        hearthGroup.add(corbel);
      });

      // Botanical Herringbone Fir Mantel Garland + Warm Lights + Pillar Candles
      const mantelSprigGeo = createHerringboneFirSprigGeo(0.42, 0.58);
      const mantelGarlandInst = new THREE.InstancedMesh(mantelSprigGeo, pineSprigMat, 185);
      for (let g = 0; g < 185; g++) {
        const u = g / 184;
        const gx = THREE.MathUtils.lerp(-2.38, 2.38, u);
        const droop = Math.abs(u - 0.5) > 0.40 ? -Math.pow((Math.abs(u - 0.5) - 0.40) * 4.8, 1.5) * 0.48 : 0;
        const dirSign = u < 0.5 ? 1 : -1;
        pDummy.position.set(gx, 2.51 + droop + (g % 3) * 0.025, 0.54 + (g % 3) * 0.045);
        pDummy.rotation.set(0.38, (g % 5 - 2) * 0.22, dirSign * Math.PI * 0.46 + (g % 2 === 0 ? 0.32 : -0.32));
        pDummy.scale.setScalar(0.92 + (g % 3) * 0.08);
        pDummy.updateMatrix();
        mantelGarlandInst.setMatrixAt(g, pDummy.matrix);
      }
      hearthGroup.add(mantelGarlandInst);

      // Warm Fairy Lights & Berries nestled along the Mantel Garland
      const mantelLedGeo = new THREE.SphereGeometry(0.026, 8, 8);
      const mantelLedMat = new THREE.MeshBasicMaterial({ color: 0xffe57f });
      for (let ml = 0; ml < 44; ml++) {
        const mu = ml / 43;
        const mlx = THREE.MathUtils.lerp(-2.25, 2.25, mu);
        const mDroop = Math.abs(mu - 0.5) > 0.40 ? -Math.pow((Math.abs(mu - 0.5) - 0.40) * 4.8, 1.5) * 0.42 : 0;
        const mDot = new THREE.Mesh(mantelLedGeo, mantelLedMat);
        mDot.position.set(mlx, 2.55 + mDroop + Math.sin(ml * 1.9) * 0.04, 0.68);
        hearthGroup.add(mDot);
        if (ml % 3 === 0) {
          const mBerry = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), glossyBerryMat);
          mBerry.position.set(mlx + 0.03, 2.54 + mDroop, 0.69);
          hearthGroup.add(mBerry);
        }
      }

      [-1.85, -1.25, -0.65, 0.0, 0.65, 1.25, 1.85].forEach((cx, idx) => {
        const ch = 0.22 + (idx % 3) * 0.08;
        const candle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.042, ch, 14),
          idx % 2 === 0 ? velvetRedMat : porcelainMat
        );
        candle.position.set(cx, 2.50 + ch * 0.5, 0.44);
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.018, 0.055, 8),
          new THREE.MeshBasicMaterial({ color: 0xffe082 })
        );
        flame.position.set(cx, 2.52 + ch, 0.44);
        hearthGroup.add(candle, flame);
      });

      // Seamless Contoured 3D Swept-Tube Stockings hanging from Mantel
      function createSeamlessStocking() {
        const stGrp = new THREE.Group();
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.0, 0.0, 0),
          new THREE.Vector3(0.01, -0.26, 0),
          new THREE.Vector3(0.03, -0.52, 0),
          new THREE.Vector3(0.16, -0.62, 0),
          new THREE.Vector3(0.32, -0.58, 0)
        ]);
        const sockTube = new THREE.TubeGeometry(curve, 36, 0.115, 20, false);
        const sPos = sockTube.attributes.position;
        for (let i = 0; i < sPos.count; i++) {
          sPos.setZ(i, sPos.getZ(i) * 0.58);
        }
        sockTube.computeVertexNormals();
        const sockBody = new THREE.Mesh(sockTube, velvetRedMat);
        sockBody.castShadow = true;

        const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.112, 18, 16), velvetRedMat);
        toeCap.scale.set(1.15, 0.95, 0.58);
        toeCap.position.set(0.32, -0.58, 0);

        const fleeceCuff = new THREE.Mesh(
          new THREE.CylinderGeometry(0.135, 0.128, 0.18, 24),
          new THREE.MeshStandardMaterial({ color: 0xefe6d5, roughness: 0.92 })
        );
        fleeceCuff.scale.set(1.0, 1.0, 0.64);
        fleeceCuff.position.set(0, 0.02, 0);
        fleeceCuff.rotation.z = -0.06;

        stGrp.add(sockBody, toeCap, fleeceCuff);
        return stGrp;
      }

      [-1.42, 1.42].forEach((sx, idx) => {
        const stocking = createSeamlessStocking();
        stocking.position.set(sx, 2.28, 0.68);
        stocking.rotation.z = idx === 0 ? 0.06 : -0.06;
        hearthGroup.add(stocking);
      });

      const chimneyWreath = createBotanicalHolidayWreath(0.96, true);
      chimneyWreath.position.set(0, 4.35, 0.42);
      hearthGroup.add(chimneyWreath);

      /* ============================================================================
       * 7. ORGANIC OVERFLOWING TOWER OF 158+ CHRISTMAS GIFTS (RIGHT SIDE OF HEARTH)
       * ============================================================================ */
      const interactiveGifts = [];
      const giftTowerGroup = new THREE.Group();
      giftTowerGroup.position.set(4.15, 0, -5.65);
      manorRoot.add(giftTowerGroup);

      const giftWrapMats = giftWrapTextures.map((t) => new THREE.MeshStandardMaterial({
        map: t,
        roughness: 0.38,
        metalness: 0.06
      }));
      const ribbonMats = [velvetRedMat, satinGoldMat, velvetGreenMat, whiteTrimMat];

      function createDetailedGiftBox(w, h, d, wrapMat, ribMat, isInteractive = false, giftId = 0) {
        const gGrp = new THREE.Group();
        const bodyH = h * 0.82;
        const lidH = h * 0.24;

        const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), wrapMat);
        body.position.y = bodyH * 0.5;
        body.castShadow = true;
        body.receiveShadow = true;

        const ribV1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.016, bodyH + 0.01, 0.048), ribMat);
        ribV1.position.y = bodyH * 0.5;
        const ribV2 = new THREE.Mesh(new THREE.BoxGeometry(0.048, bodyH + 0.01, d + 0.016), ribMat);
        ribV2.position.y = bodyH * 0.5;
        gGrp.add(body, ribV1, ribV2);

        const lidGroup = new THREE.Group();
        lidGroup.position.y = bodyH;
        const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.028, lidH, d + 0.028), wrapMat);
        lid.position.y = lidH * 0.5;
        lid.castShadow = true;
        const lidRib1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.036, lidH + 0.01, 0.052), ribMat);
        lidRib1.position.y = lidH * 0.5;
        const lidRib2 = new THREE.Mesh(new THREE.BoxGeometry(0.052, lidH + 0.01, d + 0.036), ribMat);
        lidRib2.position.y = lidH * 0.5;
        const bow = createVelvetSwallowtailBow(Math.min(w, d) * 0.72, ribMat);
        bow.position.y = lidH + 0.02;
        bow.rotation.x = -Math.PI * 0.5;
        lidGroup.add(lid, lidRib1, lidRib2, bow);
        gGrp.add(lidGroup);

        if (isInteractive) {
          gGrp.userData = {
            isGift: true,
            giftId,
            isOpen: false,
            openProgress: 0,
            baseH: bodyH,
            lidGroup,
            imageDataUrl: null
          };
          interactiveGifts.push(gGrp);
        }
        return gGrp;
      }

      // Build Organic 5.25m Tall Chaotic Pyramid Gift Mountain (158 boxes)
      let gIndex = 0;
      const towerLayers = 11;
      for (let layer = 0; layer < towerLayers; layer++) {
        const lFrac = layer / (towerLayers - 1);
        const layerY = layer * 0.44;
        const maxRad = THREE.MathUtils.lerp(2.55, 0.22, Math.pow(lFrac, 0.92));
        const boxCount = Math.max(1, Math.round(28 * Math.pow(1.0 - lFrac, 1.15)));

        for (let b = 0; b < boxCount; b++) {
          const ang = (b / boxCount) * Math.PI * 2 + layer * 0.73 + (sRand() - 0.5) * 0.25;
          const rad = (0.25 + sRand() * 0.75) * maxRad;
          const bw = THREE.MathUtils.lerp(0.58, 0.28, lFrac) * (0.82 + sRand() * 0.36);
          const bh = THREE.MathUtils.lerp(0.48, 0.26, lFrac) * (0.85 + sRand() * 0.30);
          const bd = THREE.MathUtils.lerp(0.56, 0.28, lFrac) * (0.82 + sRand() * 0.36);

          const wrapMat = giftWrapMats[gIndex % giftWrapMats.length];
          const ribMat = ribbonMats[(gIndex + layer) % ribbonMats.length];
          const isInter = layer <= 1 && b % 2 === 0;
          const box = createDetailedGiftBox(bw, bh, bd, wrapMat, ribMat, isInter, gIndex + 1);

          box.position.set(
            Math.cos(ang) * rad,
            layerY + (sRand() - 0.5) * 0.04,
            Math.sin(ang) * rad
          );
          box.rotation.set(
            (sRand() - 0.5) * 0.14,
            sRand() * Math.PI * 2,
            (sRand() - 0.5) * 0.14
          );
          giftTowerGroup.add(box);
          gIndex++;
        }
      }

      const crownGiftBow = createVelvetSwallowtailBow(1.15);
      crownGiftBow.position.set(0, 5.05, 0);
      giftTowerGroup.add(crownGiftBow);

      /* ============================================================================
       * 8. LEFT READING & MUSIC PARLOR (WINGBACK CHAIR, SIDE TABLE, BOOKCASE, GRAMOPHONE)
       * ============================================================================ */
      function createTartanWingbackArmchair() {
        const chair = new THREE.Group();
        const tartanMat = new THREE.MeshStandardMaterial({
          map: tartanPlaidTex,
          bumpMap: tartanPlaidTex,
          bumpScale: 0.012,
          roughness: 0.78
        });

        const cabrioleProfile = [
          new THREE.Vector2(0.022, 0.0),
          new THREE.Vector2(0.036, 0.05),
          new THREE.Vector2(0.024, 0.16),
          new THREE.Vector2(0.048, 0.30),
          new THREE.Vector2(0.042, 0.38)
        ];
        const legGeo = new THREE.LatheGeometry(cabrioleProfile, 14);
        [[-0.46, -0.42], [0.46, -0.42], [-0.46, 0.42], [0.46, 0.42]].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(legGeo, walnutMat);
          leg.position.set(lx, 0, lz);
          leg.castShadow = true;
          chair.add(leg);
        });

        const seatBase = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.20, 0.98), tartanMat);
        seatBase.position.set(0, 0.46, 0.02);
        seatBase.castShadow = true;

        const cushionGeo = new THREE.BoxGeometry(0.92, 0.18, 0.88, 12, 6, 12);
        const cPos = cushionGeo.attributes.position;
        for (let i = 0; i < cPos.count; i++) {
          const x = cPos.getX(i) / 0.46, z = cPos.getZ(i) / 0.44;
          const dome = Math.max(0, (1.0 - x * x * 0.45) * (1.0 - z * z * 0.45));
          cPos.setY(i, cPos.getY(i) * (0.72 + 0.52 * dome));
        }
        cushionGeo.computeVertexNormals();
        const seatCushion = new THREE.Mesh(cushionGeo, tartanMat);
        seatCushion.position.set(0, 0.62, 0.04);
        seatCushion.castShadow = true;

        const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.18, 0.22), tartanMat);
        backrest.position.set(0, 1.12, -0.38);
        backrest.rotation.x = -0.10;
        backrest.castShadow = true;
        chair.add(seatBase, seatCushion, backrest);

        [-1, 1].forEach((side) => {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.76, 0.44), tartanMat);
          wing.position.set(side * 0.52, 1.26, -0.22);
          wing.rotation.y = -side * 0.22;
          wing.castShadow = true;
          chair.add(wing);

          const armPanel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.96), tartanMat);
          armPanel.position.set(side * 0.54, 0.72, 0.02);
          chair.add(armPanel);

          const armRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 1.02, 16), tartanMat);
          armRoll.rotation.x = Math.PI * 0.5;
          armRoll.position.set(side * 0.57, 0.90, 0.03);
          armRoll.castShadow = true;
          chair.add(armRoll);
        });

        // Sculpted Pinched-Corner Embroidered Linen Throw Pillow with Corner Tassels
        const pillowGroup = new THREE.Group();
        pillowGroup.position.set(-0.08, 0.94, -0.17);
        pillowGroup.rotation.set(-0.22, 0.12, -0.06);

        const pGeo = new THREE.BoxGeometry(0.50, 0.44, 0.16, 20, 20, 8);
        const pPos = pGeo.attributes.position;
        for (let i = 0; i < pPos.count; i++) {
          const x = pPos.getX(i), y = pPos.getY(i), z = pPos.getZ(i);
          const nx = x / 0.25, ny = y / 0.22;
          const edgeFactor = Math.max(0.05, (1.0 - nx * nx * 0.72) * (1.0 - ny * ny * 0.72));
          const karateChop = 1.0 - 0.22 * Math.exp(-nx * nx * 12.0) * Math.max(0, ny);
          const cornerEar = 1.0 + 0.12 * (nx * nx * ny * ny);
          pPos.setX(i, x * cornerEar);
          pPos.setY(i, y * cornerEar * karateChop);
          pPos.setZ(i, z * (0.35 + 1.15 * edgeFactor));
        }
        pGeo.computeVertexNormals();
        const pillowMesh = new THREE.Mesh(
          pGeo,
          new THREE.MeshStandardMaterial({
            map: embroideredPillowTex,
            bumpMap: embroideredPillowTex,
            bumpScale: 0.012,
            roughness: 0.86
          })
        );
        pillowMesh.castShadow = true;
        pillowGroup.add(pillowMesh);

        [[-0.24, -0.21], [0.24, -0.21], [-0.24, 0.21], [0.24, 0.21]].forEach(([tx, ty]) => {
          const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.065, 10), velvetRedMat);
          tassel.position.set(tx, ty, 0);
          tassel.rotation.z = Math.atan2(ty, tx) - Math.PI * 0.5;
          pillowGroup.add(tassel);
        });
        chair.add(pillowGroup);

        const giftWhiteMat = new THREE.MeshStandardMaterial({
          map: giftWrapTextures[3],
          roughness: 0.36
        });
        [
          { x: 0.16, y: 0.78, z: 0.10, w: 0.30, h: 0.20, d: 0.26, ry: 0.24 },
          { x: -0.18, y: 0.76, z: 0.20, w: 0.25, h: 0.17, d: 0.22, ry: -0.32 }
        ].forEach((cg) => {
          const gBox = new THREE.Group();
          gBox.position.set(cg.x, cg.y, cg.z);
          gBox.rotation.y = cg.ry;
          const body = new THREE.Mesh(new THREE.BoxGeometry(cg.w, cg.h * 0.82, cg.d), giftWhiteMat);
          body.position.y = (cg.h * 0.82) * 0.5;
          const lid = new THREE.Mesh(new THREE.BoxGeometry(cg.w + 0.02, cg.h * 0.24, cg.d + 0.02), giftWhiteMat);
          lid.position.y = cg.h * 0.88;
          const rib1 = new THREE.Mesh(new THREE.BoxGeometry(cg.w + 0.026, cg.h + 0.01, 0.042), velvetRedMat);
          rib1.position.y = cg.h * 0.5;
          const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.042, cg.h + 0.01, cg.d + 0.026), velvetRedMat);
          rib2.position.y = cg.h * 0.5;
          const bow = createVelvetSwallowtailBow(0.38);
          bow.position.y = cg.h + 0.02;
          bow.rotation.x = -Math.PI * 0.5;
          gBox.add(body, lid, rib1, rib2, bow);
          chair.add(gBox);
        });

        return chair;
      }

      const wingbackChair = createTartanWingbackArmchair();
      wingbackChair.position.set(-4.35, 0, -5.85);
      wingbackChair.rotation.y = 0.42;
      manorRoot.add(wingbackChair);

      // Side Table with Sculpted Bone-China Teacup, Saucer, Spoon & Iced Holiday Cookies
      const sideTableGroup = new THREE.Group();
      sideTableGroup.position.set(-5.75, 0, -4.75);
      sideTableGroup.rotation.y = 0.2;

      const stTop = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.055, 0.78), walnutMat);
      stTop.position.y = 0.78;
      stTop.castShadow = true;
      const stApron = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.09, 0.66), walnutMat);
      stApron.position.y = 0.71;
      sideTableGroup.add(stTop, stApron);

      const stLegProfile = [
        new THREE.Vector2(0.020, 0.0),
        new THREE.Vector2(0.032, 0.08),
        new THREE.Vector2(0.022, 0.28),
        new THREE.Vector2(0.035, 0.52),
        new THREE.Vector2(0.030, 0.76)
      ];
      const stLegGeo = new THREE.LatheGeometry(stLegProfile, 14);
      [[-0.38, -0.31], [0.38, -0.31], [-0.38, 0.31], [0.38, 0.31]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(stLegGeo, walnutMat);
        leg.position.set(lx, 0.0, lz);
        leg.castShadow = true;
        sideTableGroup.add(leg);
      });

      const saucerProfile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.055, 0.0),
        new THREE.Vector2(0.062, 0.008),
        new THREE.Vector2(0.115, 0.024),
        new THREE.Vector2(0.125, 0.028),
        new THREE.Vector2(0.120, 0.032),
        new THREE.Vector2(0.055, 0.010),
        new THREE.Vector2(0.0, 0.010)
      ];
      const saucerMesh = new THREE.Mesh(new THREE.LatheGeometry(saucerProfile, 28), porcelainMat);
      saucerMesh.position.set(-0.20, 0.808, 0.05);
      const saucerGoldRim = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.003, 8, 28), brassMat);
      saucerGoldRim.rotation.x = Math.PI * 0.5;
      saucerGoldRim.position.set(-0.20, 0.838, 0.05);

      const teacupProfile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.038, 0.0),
        new THREE.Vector2(0.042, 0.014),
        new THREE.Vector2(0.068, 0.055),
        new THREE.Vector2(0.082, 0.105),
        new THREE.Vector2(0.086, 0.118),
        new THREE.Vector2(0.080, 0.118),
        new THREE.Vector2(0.062, 0.055),
        new THREE.Vector2(0.034, 0.014),
        new THREE.Vector2(0.0, 0.014)
      ];
      const teacupMesh = new THREE.Mesh(new THREE.LatheGeometry(teacupProfile, 28), porcelainMat);
      teacupMesh.position.set(-0.20, 0.818, 0.05);
      teacupMesh.castShadow = true;

      const cupGoldRim = new THREE.Mesh(new THREE.TorusGeometry(0.083, 0.003, 8, 28), brassMat);
      cupGoldRim.rotation.x = Math.PI * 0.5;
      cupGoldRim.position.set(-0.20, 0.935, 0.05);

      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.076, 0.095, 0),
        new THREE.Vector3(0.122, 0.102, 0),
        new THREE.Vector3(0.125, 0.058, 0),
        new THREE.Vector3(0.085, 0.028, 0),
        new THREE.Vector3(0.058, 0.026, 0)
      ]);
      const cupHandle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 18, 0.008, 10, false), porcelainMat);
      cupHandle.position.set(-0.20, 0.818, 0.05);

      const teaLiquid = new THREE.Mesh(
        new THREE.CircleGeometry(0.074, 24),
        new THREE.MeshStandardMaterial({ color: 0x4a1c07, roughness: 0.12, metalness: 0.1 })
      );
      teaLiquid.rotation.x = -Math.PI * 0.5;
      teaLiquid.position.set(-0.20, 0.916, 0.05);

      const spoonBowl = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), silverMat);
      spoonBowl.scale.set(1.3, 0.35, 0.85);
      spoonBowl.position.set(-0.14, 0.832, 0.12);
      const spoonStem = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.11, 8), silverMat);
      spoonStem.rotation.z = Math.PI * 0.46;
      spoonStem.rotation.y = 0.25;
      spoonStem.position.set(-0.20, 0.838, 0.13);
      sideTableGroup.add(saucerMesh, saucerGoldRim, teacupMesh, cupGoldRim, cupHandle, teaLiquid, spoonBowl, spoonStem);

      const cookiePlateMesh = new THREE.Mesh(new THREE.LatheGeometry(saucerProfile, 32), porcelainMat);
      cookiePlateMesh.scale.set(1.48, 1.15, 1.48);
      cookiePlateMesh.position.set(0.17, 0.808, 0.06);
      sideTableGroup.add(cookiePlateMesh);

      const bakedCookieMat = new THREE.MeshStandardMaterial({ color: 0x9e5822, roughness: 0.78 });
      const whiteIcingMat = new THREE.MeshStandardMaterial({ color: 0xfaf8f5, roughness: 0.35 });
      const chocoChipMat = new THREE.MeshStandardMaterial({ color: 0x261207, roughness: 0.5 });

      function createStarCookie() {
        const starShape = new THREE.Shape();
        const pts = 12;
        for (let i = 0; i < pts; i++) {
          const r = i % 2 === 0 ? 0.052 : 0.026;
          const a = (i / pts) * Math.PI * 2;
          if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        starShape.closePath();
        const cGeo = new THREE.ExtrudeGeometry(starShape, {
          depth: 0.012,
          bevelEnabled: true,
          bevelThickness: 0.004,
          bevelSize: 0.004,
          bevelSegments: 2
        });
        cGeo.rotateX(Math.PI * 0.5);
        const grp = new THREE.Group();
        const base = new THREE.Mesh(cGeo, bakedCookieMat);
        const icing = new THREE.Mesh(cGeo, whiteIcingMat);
        icing.scale.set(0.76, 0.45, 0.76);
        icing.position.y = 0.006;
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), glossyBerryMat);
        berry.position.y = 0.010;
        grp.add(base, icing, berry);
        return grp;
      }

      function createChocoChunkCookie() {
        const grp = new THREE.Group();
        const domeGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.016, 16);
        const pos = domeGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const ang = Math.atan2(pos.getZ(i), pos.getX(i));
          const ripple = 1.0 + 0.08 * Math.sin(ang * 7.0);
          pos.setX(i, pos.getX(i) * ripple);
          pos.setZ(i, pos.getZ(i) * ripple);
        }
        domeGeo.computeVertexNormals();
        grp.add(new THREE.Mesh(domeGeo, bakedCookieMat));
        for (let ch = 0; ch < 6; ch++) {
          const chip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.007, 0), chocoChipMat);
          const ca = ch * 1.05;
          const cr = (ch % 2 === 0 ? 0.014 : 0.028);
          chip.position.set(Math.cos(ca) * cr, 0.009, Math.sin(ca) * cr);
          grp.add(chip);
        }
        return grp;
      }

      [
        { x: -0.06, y: 0.830, z: -0.04, ry: 0.2, star: true },
        { x: 0.06, y: 0.830, z: -0.03, ry: 1.1, star: false },
        { x: -0.04, y: 0.830, z: 0.06, ry: 0.8, star: false },
        { x: 0.06, y: 0.830, z: 0.06, ry: 2.1, star: true },
        { x: 0.0, y: 0.848, z: 0.01, ry: 0.5, star: true, rx: 0.18 }
      ].forEach((ck) => {
        const cObj = ck.star ? createStarCookie() : createChocoChunkCookie();
        cObj.position.set(0.17 + ck.x, ck.y, 0.06 + ck.z);
        cObj.rotation.set(ck.rx || 0, ck.ry, 0);
        sideTableGroup.add(cObj);
      });
      manorRoot.add(sideTableGroup);

      // Grand Walnut Bookcase Filled with Sculpted Antique Leather-Bound Books, Raised Spine Hubs & Globe
      const bookcaseGroup = new THREE.Group();
      bookcaseGroup.position.set(westX + 0.65, 0, -6.85);
      bookcaseGroup.rotation.y = Math.PI * 0.5;
      manorRoot.add(bookcaseGroup);

      const bcW = 2.55, bcH = 4.35, bcD = 0.64;
      const bcBack = new THREE.Mesh(new THREE.BoxGeometry(bcW, bcH, 0.05), walnutMat);
      bcBack.position.set(0, bcH * 0.5, -bcD * 0.5 + 0.025);
      const bcLeft = new THREE.Mesh(new THREE.BoxGeometry(0.10, bcH, bcD), walnutMat);
      bcLeft.position.set(-bcW * 0.5 + 0.05, bcH * 0.5, 0);
      const bcRight = new THREE.Mesh(new THREE.BoxGeometry(0.10, bcH, bcD), walnutMat);
      bcRight.position.set(bcW * 0.5 - 0.05, bcH * 0.5, 0);
      const bcCrown = new THREE.Mesh(new THREE.BoxGeometry(bcW + 0.22, 0.20, bcD + 0.14), walnutMat);
      bcCrown.position.set(0, bcH + 0.06, 0.04);
      const bcBasePlinth = new THREE.Mesh(new THREE.BoxGeometry(bcW + 0.06, 1.15, bcD + 0.04), walnutMat);
      bcBasePlinth.position.set(0, 0.575, 0);
      bookcaseGroup.add(bcBack, bcLeft, bcRight, bcCrown, bcBasePlinth);

      [-0.60, 0.60].forEach((dx, dIdx) => {
        const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.96, 0.04), trimWoodMat);
        doorFrame.position.set(dx, 0.58, bcD * 0.5 + 0.02);
        const raisedPanel = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72, 0.06), walnutMat);
        raisedPanel.position.set(dx, 0.58, bcD * 0.5 + 0.025);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 12), brassMat);
        knob.position.set(dx + (dIdx === 0 ? 0.44 : -0.44), 0.58, bcD * 0.5 + 0.065);
        bookcaseGroup.add(doorFrame, raisedPanel, knob);
      });

      const antiqueLeatherPalette = [0x4a1215, 0x16301b, 0x1b2845, 0x4d2611, 0x2e1d12, 0x631d16, 0x3b2818, 0x223324];
      const pageBlockMat = new THREE.MeshStandardMaterial({ color: 0xe8dec8, roughness: 0.85 });

      function createAntiqueLeatherBook(bw, bh, bd, leatherHex) {
        const bGrp = new THREE.Group();
        const lMat = new THREE.MeshStandardMaterial({ color: leatherHex, roughness: 0.48, metalness: 0.05 });

        const pages = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.010, bh - 0.014, bd - 0.014), pageBlockMat);
        const boardL = new THREE.Mesh(new THREE.BoxGeometry(0.006, bh, bd), lMat);
        boardL.position.x = -bw * 0.5 + 0.003;
        const boardR = new THREE.Mesh(new THREE.BoxGeometry(0.006, bh, bd), lMat);
        boardR.position.x = bw * 0.5 - 0.003;
        const spine = new THREE.Mesh(
          new THREE.CylinderGeometry(bw * 0.52, bw * 0.52, bh, 12, 1, false, -Math.PI * 0.5, Math.PI),
          lMat
        );
        spine.position.z = bd * 0.5 - 0.004;
        bGrp.add(pages, boardL, boardR, spine);

        [-0.34, -0.12, 0.12, 0.34].forEach((hf) => {
          const hub = new THREE.Mesh(
            new THREE.CylinderGeometry(bw * 0.55, bw * 0.55, 0.010, 10, 1, false, -Math.PI * 0.5, Math.PI),
            lMat
          );
          hub.position.set(0, hf * bh, bd * 0.5 - 0.003);
          bGrp.add(hub);
        });
        const goldBand = new THREE.Mesh(
          new THREE.CylinderGeometry(bw * 0.54, bw * 0.54, bh * 0.16, 10, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
          brassMat
        );
        goldBand.position.set(0, bh * 0.23, bd * 0.5 - 0.002);
        bGrp.add(goldBand);
        return bGrp;
      }

      [1.18, 1.92, 2.66, 3.40].forEach((sy, shelfIdx) => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(bcW - 0.12, 0.06, bcD - 0.03), walnutMat);
        shelf.position.set(0, sy, 0);
        bookcaseGroup.add(shelf);

        let curX = -bcW * 0.5 + 0.16;
        const maxBookX = (shelfIdx === 2) ? 0.35 : (bcW * 0.5 - 0.22);
        while (curX < maxBookX) {
          const bw = 0.048 + sRand() * 0.042;
          const bh = 0.38 + sRand() * 0.16;
          const bd = 0.32 + sRand() * 0.06;
          const col = antiqueLeatherPalette[Math.floor(sRand() * antiqueLeatherPalette.length)];
          const bookObj = createAntiqueLeatherBook(bw, bh, bd, col);
          bookObj.position.set(curX + bw * 0.5, sy + 0.03 + bh * 0.5, 0.06);
          if (curX > maxBookX - 0.18) {
            bookObj.rotation.z = -0.22;
            bookObj.position.x += 0.03;
          }
          bookcaseGroup.add(bookObj);
          curX += bw + 0.004;
        }

        if (shelfIdx === 2) {
          const globeGrp = new THREE.Group();
          globeGrp.position.set(0.75, sy + 0.03, 0.04);
          const gBase = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.11, 0.08, 18), brassMat);
          gBase.position.y = 0.04;
          const gMeridian = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.012, 10, 28, Math.PI * 1.15), brassMat);
          gMeridian.rotation.z = -Math.PI * 0.55;
          gMeridian.position.y = 0.26;
          const gSphere = new THREE.Mesh(
            new THREE.SphereGeometry(0.155, 24, 20),
            new THREE.MeshStandardMaterial({ color: 0xc8aa78, roughness: 0.45 })
          );
          gSphere.position.y = 0.26;
          globeGrp.add(gBase, gMeridian, gSphere);
          bookcaseGroup.add(globeGrp);
        }
      });

      // 3-Drawer Commode Chest + Detailed Vintage Brass Horn Gramophone + Embossed Wax-Seal Letter
      const commodeGroup = new THREE.Group();
      commodeGroup.position.set(westX + 0.85, 0, -1.15);
      commodeGroup.rotation.y = Math.PI * 0.5;
      manorRoot.add(commodeGroup);

      const cmW = 1.98, cmH = 1.18, cmD = 0.90;
      const cmBody = new THREE.Mesh(new THREE.BoxGeometry(cmW, cmH - 0.12, cmD), walnutMat);
      cmBody.position.y = 0.08 + (cmH - 0.12) * 0.5;
      cmBody.castShadow = true;
      cmBody.receiveShadow = true;
      const cmTop = new THREE.Mesh(new THREE.BoxGeometry(cmW + 0.12, 0.068, cmD + 0.12), walnutMat);
      cmTop.position.y = cmH;
      cmTop.castShadow = true;
      const cmBase = new THREE.Mesh(new THREE.BoxGeometry(cmW + 0.08, 0.12, cmD + 0.08), walnutMat);
      cmBase.position.y = 0.06;
      commodeGroup.add(cmBody, cmTop, cmBase);

      [0.32, 0.64, 0.96].forEach((dy) => {
        const drawerFront = new THREE.Mesh(new THREE.BoxGeometry(cmW - 0.16, 0.26, 0.045), trimWoodMat);
        drawerFront.position.set(0, dy, cmD * 0.5 + 0.02);
        const drawerMolding = new THREE.Mesh(new THREE.BoxGeometry(cmW - 0.26, 0.18, 0.055), walnutMat);
        drawerMolding.position.set(0, dy, cmD * 0.5 + 0.022);
        commodeGroup.add(drawerFront, drawerMolding);
        [-0.48, 0.48].forEach((hx) => {
          const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 12), brassMat);
          backplate.rotation.x = Math.PI * 0.5;
          backplate.position.set(hx, dy + 0.02, cmD * 0.5 + 0.05);
          const pull = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.011, 8, 16, Math.PI), brassMat);
          pull.rotation.z = Math.PI;
          pull.position.set(hx, dy + 0.01, cmD * 0.5 + 0.058);
          commodeGroup.add(backplate, pull);
        });
      });

      const gramophoneGroup = new THREE.Group();
      gramophoneGroup.position.set(0.24, cmH + 0.034, -0.02);
      gramophoneGroup.scale.setScalar(1.30);
      commodeGroup.add(gramophoneGroup);

      // Ornate Tiered Mahogany & Walnut Cabinet with Molded Plinths & Corner Columns
      const gramPlinthLow = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.045, 0.58), walnutMat);
      gramPlinthLow.position.y = 0.022;
      const gramPlinthStep = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.028, 0.53), trimWoodMat);
      gramPlinthStep.position.y = 0.056;
      const gramBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.19, 0.46), walnutMat);
      gramBox.position.y = 0.16;
      gramBox.castShadow = true;
      const gramPlinthTop = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.036, 0.54), trimWoodMat);
      gramPlinthTop.position.y = 0.268;
      gramophoneGroup.add(gramPlinthLow, gramPlinthStep, gramBox, gramPlinthTop);

      // Recessed Decorative Side Panels & Brass Maker Plaque on Front
      [
        { x: 0, z: 0.233, ry: 0 },
        { x: 0, z: -0.233, ry: Math.PI },
        { x: 0.233, z: 0, ry: Math.PI * 0.5 },
        { x: -0.233, z: 0, ry: -Math.PI * 0.5 }
      ].forEach((sp, idx) => {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.012), trimWoodMat);
        panel.position.set(sp.x, 0.16, sp.z);
        panel.rotation.y = sp.ry;
        gramophoneGroup.add(panel);
        if (idx === 0) {
          const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.042, 0.016), brassMat);
          plaque.position.set(0, 0.16, 0.236);
          gramophoneGroup.add(plaque);
        }
      });

      [[-0.23, -0.23], [0.23, -0.23], [-0.23, 0.23], [0.23, 0.23]].forEach(([px, pz]) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.19, 16), trimWoodMat);
        col.position.set(px, 0.16, pz);
        const ringBot = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.006, 8, 16), brassMat);
        ringBot.rotation.x = Math.PI * 0.5;
        ringBot.position.set(px, 0.072, pz);
        const ringTop = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.006, 8, 16), brassMat);
        ringTop.rotation.x = Math.PI * 0.5;
        ringTop.position.set(px, 0.246, pz);
        gramophoneGroup.add(col, ringBot, ringTop);
      });

      // Winding Crank Handle on Right Side
      const crankEscutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 16), brassMat);
      crankEscutcheon.rotation.z = Math.PI * 0.5;
      crankEscutcheon.position.set(0.235, 0.15, 0.04);
      const crankCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.23, 0.15, 0.04),
        new THREE.Vector3(0.33, 0.15, 0.04),
        new THREE.Vector3(0.35, 0.24, 0.08),
        new THREE.Vector3(0.43, 0.24, 0.08)
      ]);
      const crankRod = new THREE.Mesh(new THREE.TubeGeometry(crankCurve, 24, 0.011, 12, false), brassMat);
      const crankGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.075, 16), walnutMat);
      crankGrip.rotation.z = Math.PI * 0.5;
      crankGrip.position.set(0.44, 0.24, 0.08);
      gramophoneGroup.add(crankEscutcheon, crankRod, crankGrip);

      // Chrome-Rimmed Turntable Platter, Green Velvet Mat, Grooved Vinyl Record & Speed Lever
      const vinylPlatterGroup = new THREE.Group();
      vinylPlatterGroup.position.set(0, 0.292, 0);
      const platterRim = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.016, 40), silverMat);
      const feltMat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.206, 0.206, 0.018, 40),
        new THREE.MeshStandardMaterial({ color: 0x0f4c29, roughness: 0.9 })
      );
      const vinylDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.198, 0.198, 0.012, 48),
        new THREE.MeshStandardMaterial({ color: 0x0b0d11, roughness: 0.14, metalness: 0.42 })
      );
      vinylDisc.position.y = 0.012;
      const vinylLabel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.066, 0.066, 0.015, 32),
        new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.32 })
      );
      vinylLabel.position.y = 0.012;
      const vinylGoldRing = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.002, 8, 32), brassMat);
      vinylGoldRing.rotation.x = Math.PI * 0.5;
      vinylGoldRing.position.y = 0.020;
      const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.055, 12), brassMat);
      spindle.position.y = 0.022;
      vinylPlatterGroup.add(platterRim, feltMat, vinylDisc, vinylLabel, vinylGoldRing, spindle);
      gramophoneGroup.add(vinylPlatterGroup);

      // ONE-PIECE CONTINUOUS SWEPT-TUBE BRASS BRACKET, GOOSENECK & MORNING-GLORY HORN (100% Seamless, Zero Kink/Gap!)
      const mountPlate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.024), brassMat);
      mountPlate.position.set(-0.18, 0.18, -0.235);
      gramophoneGroup.add(mountPlate);

      const hornSpineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.18, 0.18, -0.23),
        new THREE.Vector3(-0.24, 0.21, -0.29),
        new THREE.Vector3(-0.26, 0.34, -0.30),
        new THREE.Vector3(-0.22, 0.48, -0.24),
        new THREE.Vector3(-0.14, 0.58, -0.15),
        new THREE.Vector3(-0.04, 0.63, -0.04),
        new THREE.Vector3(0.08, 0.67, 0.08),
        new THREE.Vector3(0.24, 0.74, 0.22),
        new THREE.Vector3(0.42, 0.85, 0.36)
      ]);

      function createContinuousGramophoneAssemblyGeometry(curve) {
        const tubularSegs = 96;
        const radialSegs = 72;
        const frames = curve.computeFrenetFrames(tubularSegs, false);
        const positions = [];
        const uvs = [];
        const indices = [];
        const pt = new THREE.Vector3();
        const normal = new THREE.Vector3();
        const vert = new THREE.Vector3();

        for (let i = 0; i <= tubularSegs; i++) {
          const u = i / tubularSegs;
          curve.getPointAt(u, pt);
          const N = frames.normals[i];
          const B = frames.binormals[i];

          // Smooth radius transition from support arm (u < 0.56) into flaring horn bell (u >= 0.56)
          let baseR = 0.024;
          let bellProgress = 0.0;
          if (u > 0.56) {
            bellProgress = (u - 0.56) / 0.44;
            baseR = 0.024 + Math.pow(bellProgress, 2.15) * 0.36;
          } else {
            // Subtle decorative rings at u = 0.25 and u = 0.52
            const ring1 = Math.exp(-Math.pow((u - 0.25) / 0.018, 2)) * 0.008;
            const ring2 = Math.exp(-Math.pow((u - 0.52) / 0.018, 2)) * 0.009;
            baseR = 0.024 + ring1 + ring2;
          }

          for (let j = 0; j <= radialSegs; j++) {
            const v = (j / radialSegs) * Math.PI * 2;
            const sin = Math.sin(v);
            const cos = -Math.cos(v);
            normal.x = cos * N.x + sin * B.x;
            normal.y = cos * N.y + sin * B.y;
            normal.z = cos * N.z + sin * B.z;
            normal.normalize();

            // Smooth 12-petal scalloped ribbing only on the flared bell
            const petalWave = Math.cos(v * 12.0);
            const ribScale = 1.0 + 0.032 * petalWave * Math.pow(bellProgress, 1.6);
            const r = baseR * ribScale;

            vert.x = pt.x + r * normal.x;
            vert.y = pt.y + r * normal.y;
            vert.z = pt.z + r * normal.z;

            positions.push(vert.x, vert.y, vert.z);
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

      const brassHornMat = new THREE.MeshStandardMaterial({
        color: 0xd99b26,
        roughness: 0.16,
        metalness: 0.92,
        envMap: warmEnvMap,
        side: THREE.DoubleSide
      });
      const seamlessHornMesh = new THREE.Mesh(
        createContinuousGramophoneAssemblyGeometry(hornSpineCurve),
        brassHornMat
      );
      seamlessHornMesh.castShadow = true;
      gramophoneGroup.add(seamlessHornMesh);

      // Pivoting Tone-Arm & Mica Soundbox Reproducer Resting on the Record
      const toneArmPivot = new THREE.Group();
      toneArmPivot.position.set(-0.22, 0.36, -0.25);
      const toneArmCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, 0),
        new THREE.Vector3(0.05, -0.02, 0.08),
        new THREE.Vector3(0.12, -0.04, 0.16),
        new THREE.Vector3(0.16, -0.045, 0.21)
      ]);
      const toneArmRod = new THREE.Mesh(new THREE.TubeGeometry(toneArmCurve, 24, 0.013, 12, false), brassMat);
      const soundbox = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.014, 24), silverMat);
      soundbox.rotation.z = Math.PI * 0.42;
      soundbox.position.set(0.17, -0.05, 0.22);
      const needle = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.022, 8), silverMat);
      needle.rotation.x = Math.PI;
      needle.position.set(0.17, -0.068, 0.22);
      toneArmPivot.add(toneArmRod, soundbox, needle);
      gramophoneGroup.add(toneArmPivot);

      const envelopeGroup = new THREE.Group();
      envelopeGroup.position.set(-0.44, cmH + 0.042, 0.22);
      envelopeGroup.rotation.y = 0.34;

      const parchmentMat = new THREE.MeshStandardMaterial({ color: 0xead7b3, roughness: 0.68 });
      const parchmentDarkMat = new THREE.MeshStandardMaterial({ color: 0xd4bc92, roughness: 0.72 });
      const envBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.012, 0.25), parchmentMat);
      envBase.castShadow = true;

      const flapShape = new THREE.Shape();
      flapShape.moveTo(-0.188, -0.122);
      flapShape.lineTo(0.188, -0.122);
      flapShape.lineTo(0, 0.032);
      flapShape.closePath();
      const flapGeo = new THREE.ExtrudeGeometry(flapShape, { depth: 0.005, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002 });
      flapGeo.rotateX(Math.PI * 0.5);
      const envFlap = new THREE.Mesh(flapGeo, parchmentDarkMat);
      envFlap.position.y = 0.010;

      const waxOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.042, 0.012, 20),
        new THREE.MeshStandardMaterial({ color: 0x8f0b13, roughness: 0.28 })
      );
      waxOuter.position.set(0, 0.014, 0.025);
      const waxInnerRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.024, 0.005, 8, 20),
        new THREE.MeshStandardMaterial({ color: 0x990f17, roughness: 0.25 })
      );
      waxInnerRing.rotation.x = Math.PI * 0.5;
      waxInnerRing.position.set(0, 0.020, 0.025);
      const waxStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 0), brassMat);
      waxStar.scale.set(1, 0.4, 1);
      waxStar.position.set(0, 0.021, 0.025);

      envelopeGroup.add(envBase, envFlap, waxOuter, waxInnerRing, waxStar);
      commodeGroup.add(envelopeGroup);

      /* ============================================================================
       * 9. PERSIAN AREA RUGS, CHESTERFIELD SOFA & GINGERBREAD COFFEE TABLE
       * ============================================================================ */
      const mainRugGroup = new THREE.Group();
      mainRugGroup.position.set(-0.2, 0.012, -3.65);
      const mainRugMesh = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 0.024, 4.8),
        new THREE.MeshStandardMaterial({ map: persianRugTex, bumpMap: persianRugTex, bumpScale: 0.008, roughness: 0.88 })
      );
      mainRugMesh.receiveShadow = true;
      mainRugGroup.add(mainRugMesh);

      const fringeGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.18, 6);
      fringeGeo.rotateZ(Math.PI * 0.5);
      const fringeInst = new THREE.InstancedMesh(fringeGeo, whiteTrimMat, 180);
      for (let f = 0; f < 90; f++) {
        const rz = -2.35 + (f / 89) * 4.70;
        pDummy.position.set(-3.48, 0.01, rz);
        pDummy.rotation.set(0, 0, 0);
        pDummy.scale.setScalar(1);
        pDummy.updateMatrix();
        fringeInst.setMatrixAt(f * 2, pDummy.matrix);
        pDummy.position.set(3.48, 0.01, rz);
        pDummy.updateMatrix();
        fringeInst.setMatrixAt(f * 2 + 1, pDummy.matrix);
      }
      mainRugGroup.add(fringeInst);
      manorRoot.add(mainRugGroup);

      // Cognac Leather 3-Seater Chesterfield Sofa
      const sofaGroup = new THREE.Group();
      sofaGroup.position.set(-4.35, 0, -1.85);
      sofaGroup.rotation.y = Math.PI * 0.5;
      const cognacLeatherMat = new THREE.MeshStandardMaterial({
        color: 0x5c260e,
        roughness: 0.34,
        metalness: 0.08,
        envMap: warmEnvMap
      });
      const sofaPlinth = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.22, 1.02), walnutMat);
      sofaPlinth.position.y = 0.22;
      const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.72, 0.26), cognacLeatherMat);
      sofaBack.position.set(0, 0.68, -0.38);
      sofaGroup.add(sofaPlinth, sofaBack);
      [-0.82, 0.0, 0.82].forEach((cx) => {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.20, 0.84), cognacLeatherMat);
        seat.position.set(cx, 0.42, 0.04);
        seat.castShadow = true;
        sofaGroup.add(seat);
      });
      [-1.32, 1.32].forEach((ax) => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.02, 16), cognacLeatherMat);
        arm.rotation.x = Math.PI * 0.5;
        arm.position.set(ax, 0.66, 0);
        sofaGroup.add(arm);
      });
      manorRoot.add(sofaGroup);

      // Heavy Timber Coffee Table with Sculpted Victorian Gingerbread Chalet & Hot Cocoa Mugs
      const coffeeTable = new THREE.Group();
      coffeeTable.position.set(-1.4, 0, -3.65);
      const ctTop = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.075, 1.12), walnutMat);
      ctTop.position.y = 0.56;
      ctTop.castShadow = true;
      ctTop.receiveShadow = true;
      const ctShelf = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.04, 0.92), walnutMat);
      ctShelf.position.y = 0.18;
      coffeeTable.add(ctTop, ctShelf);
      [[-0.95, -0.46], [0.95, -0.46], [-0.95, 0.46], [0.95, 0.46]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(stLegGeo, walnutMat);
        leg.scale.set(1.25, 0.74, 1.25);
        leg.position.set(lx, 0.0, lz);
        coffeeTable.add(leg);
      });

      function createGingerbreadHouseProp(scale = 1.0) {
        const gbGroup = new THREE.Group();
        const gbDoughMat = new THREE.MeshStandardMaterial({
          map: ceilingPineTex,
          color: 0x8c4619,
          roughness: 0.78
        });
        const darkChocoMat = new THREE.MeshStandardMaterial({ color: 0x3b1b0a, roughness: 0.55 });
        const icingMat = new THREE.MeshStandardMaterial({ color: 0xfdfbf7, roughness: 0.35 });
        const peppermintMat = new THREE.MeshStandardMaterial({ map: peppermintSwirlTex, roughness: 0.25 });
        const warmSugarWinMat = new THREE.MeshStandardMaterial({
          color: 0xffd54f,
          emissive: 0xffa000,
          emissiveIntensity: 0.95,
          roughness: 0.2
        });

        const cookiePlatter = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.29, 0.022, 24), icingMat);
        cookiePlatter.position.y = 0.011;
        gbGroup.add(cookiePlatter);

        const wallShape = new THREE.Shape();
        wallShape.moveTo(-0.18, 0);
        wallShape.lineTo(0.18, 0);
        wallShape.lineTo(0.18, 0.22);
        wallShape.lineTo(0, 0.38);
        wallShape.lineTo(-0.18, 0.22);
        wallShape.closePath();
        const gbWalls = new THREE.Mesh(
          new THREE.ExtrudeGeometry(wallShape, { depth: 0.32, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008 }),
          gbDoughMat
        );
        gbWalls.position.set(0, 0.02, -0.16);
        gbWalls.castShadow = true;
        gbGroup.add(gbWalls);

        [-1, 1].forEach((side) => {
          const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.024, 0.38), gbDoughMat);
          roofSlab.position.set(side * 0.105, 0.31, 0);
          roofSlab.rotation.z = -side * 0.72;
          roofSlab.castShadow = true;
          gbGroup.add(roofSlab);

          for (let r = 0; r < 3; r++) {
            for (let z = -3; z <= 3; z++) {
              const scallop = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 12, Math.PI), icingMat);
              const u = 0.04 + r * 0.065;
              scallop.position.set(side * u, 0.39 - u * 0.88 + 0.015, z * 0.048);
              scallop.rotation.y = side * Math.PI * 0.5;
              scallop.rotation.x = 0.72;
              gbGroup.add(scallop);
            }
          }

          for (let ic = -4; ic <= 4; ic++) {
            const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.042 + (Math.abs(ic) % 2) * 0.018, 8), icingMat);
            icicle.rotation.x = Math.PI;
            icicle.position.set(side * 0.205, 0.205, ic * 0.042);
            gbGroup.add(icicle);
          }
        });

        for (let z = -4; z <= 4; z++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), icingMat);
          puff.position.set(0, 0.405, z * 0.042);
          gbGroup.add(puff);
        }
        const gumColors = [0xdc2626, 0x16a34a, 0xeab308, 0xec4899];
        for (let g = -3; g <= 3; g++) {
          const gd = new THREE.Mesh(
            new THREE.SphereGeometry(0.018, 10, 10),
            new THREE.MeshStandardMaterial({ color: gumColors[Math.abs(g) % 4], roughness: 0.25 })
          );
          gd.position.set(0, 0.425, g * 0.052);
          gbGroup.add(gd);
        }

        [-1, 1].forEach((fz) => {
          const pepWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.016, 18), peppermintMat);
          pepWheel.rotation.x = Math.PI * 0.5;
          pepWheel.position.set(0, 0.285, fz * 0.168);
          gbGroup.add(pepWheel);
        });
        const archDoor = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.02), darkChocoMat);
        archDoor.position.set(0, 0.085, 0.168);
        const doorIcingTrim = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.007, 8, 16, Math.PI), icingMat);
        doorIcingTrim.position.set(0, 0.145, 0.174);
        gbGroup.add(archDoor, doorIcingTrim);

        [-1, 1].forEach((sx) => {
          [-0.07, 0.07].forEach((wz) => {
            const win = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.075, 0.065), warmSugarWinMat);
            win.position.set(sx * 0.184, 0.13, wz);
            const winTrim = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.085, 0.010), icingMat);
            winTrim.position.set(sx * 0.186, 0.13, wz);
            gbGroup.add(win, winTrim);
          });
        });

        const gbChimney = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.055), darkChocoMat);
        gbChimney.position.set(0.08, 0.36, -0.08);
        const gbChimneySnow = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), icingMat);
        gbChimneySnow.scale.set(1.2, 0.6, 1.2);
        gbChimneySnow.position.set(0.08, 0.42, -0.08);
        gbGroup.add(gbChimney, gbChimneySnow);

        gbGroup.scale.setScalar(scale);
        return gbGroup;
      }

      function createCandyCaneProp(scale = 1.0) {
        const caneCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0.16, 0),
          new THREE.Vector3(0.02, 0.21, 0),
          new THREE.Vector3(0.06, 0.21, 0),
          new THREE.Vector3(0.08, 0.17, 0)
        ]);
        const caneMesh = new THREE.Mesh(
          new THREE.TubeGeometry(caneCurve, 24, 0.014, 12, false),
          new THREE.MeshStandardMaterial({ map: peppermintSwirlTex, roughness: 0.22 })
        );
        caneMesh.scale.setScalar(scale);
        return caneMesh;
      }

      function createSculptedHotCocoaMug() {
        const mugGrp = new THREE.Group();
        const mugMat = new THREE.MeshStandardMaterial({ color: 0x8f0d16, roughness: 0.22, metalness: 0.08 });
        const mugProfile = [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.048, 0.0),
          new THREE.Vector2(0.054, 0.015),
          new THREE.Vector2(0.068, 0.065),
          new THREE.Vector2(0.064, 0.125),
          new THREE.Vector2(0.070, 0.140),
          new THREE.Vector2(0.063, 0.140),
          new THREE.Vector2(0.056, 0.065),
          new THREE.Vector2(0.044, 0.014),
          new THREE.Vector2(0.0, 0.014)
        ];
        const mugBody = new THREE.Mesh(new THREE.LatheGeometry(mugProfile, 28), mugMat);
        mugBody.castShadow = true;

        const earCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.062, 0.115, 0),
          new THREE.Vector3(0.108, 0.118, 0),
          new THREE.Vector3(0.112, 0.068, 0),
          new THREE.Vector3(0.064, 0.032, 0)
        ]);
        const earHandle = new THREE.Mesh(new THREE.TubeGeometry(earCurve, 18, 0.011, 10, false), mugMat);

        const cocoaTop = new THREE.Mesh(
          new THREE.CircleGeometry(0.060, 24),
          new THREE.MeshStandardMaterial({ color: 0x361909, roughness: 0.35 })
        );
        cocoaTop.rotation.x = -Math.PI * 0.5;
        cocoaTop.position.y = 0.126;

        const creamPts = [];
        for (let t = 0; t <= 28; t++) {
          const u = t / 28;
          const r = (1.0 - u) * 0.044;
          const a = u * Math.PI * 5.5;
          creamPts.push(new THREE.Vector3(Math.cos(a) * r, 0.128 + u * 0.048, Math.sin(a) * r));
        }
        const creamSwirl = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(creamPts), 32, 0.015, 10, false),
          new THREE.MeshStandardMaterial({ color: 0xfffdf7, roughness: 0.45 })
        );

        const cane = createCandyCaneProp(0.85);
        cane.position.set(0.015, 0.06, 0.01);
        cane.rotation.z = -0.35;

        mugGrp.add(mugBody, earHandle, cocoaTop, creamSwirl, cane);
        return mugGrp;
      }

      const ctGingerbread = createGingerbreadHouseProp(1.22);
      ctGingerbread.position.set(0, 0.60, 0);
      coffeeTable.add(ctGingerbread);

      [-0.58, 0.58].forEach((mx, idx) => {
        const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.010, 20), brassMat);
        coaster.position.set(mx, 0.602, 0.18);
        const cocoaMug = createSculptedHotCocoaMug();
        cocoaMug.position.set(mx, 0.606, 0.18);
        cocoaMug.rotation.y = idx === 0 ? 0.4 : -2.4;
        coffeeTable.add(coaster, cocoaMug);
      });
      manorRoot.add(coffeeTable);

      /* ============================================================================
       * 10. REAR BANQUET HALL, SCULPTED TURKEY FEAST, WELSH DRESSER & WALKABLE MEZZANINE
       * ============================================================================ */
      const banquetGroup = new THREE.Group();
      banquetGroup.position.set(3.2, 0, 3.6);
      manorRoot.add(banquetGroup);

      const bqW = 4.6, bqH = 0.80, bqD = 1.48;
      const bqTop = new THREE.Mesh(new THREE.BoxGeometry(bqW, 0.08, bqD), walnutMat);
      bqTop.position.y = bqH;
      bqTop.castShadow = true;
      bqTop.receiveShadow = true;
      const bqRunner = new THREE.Mesh(
        new THREE.BoxGeometry(bqW + 0.18, 0.016, 0.46),
        new THREE.MeshStandardMaterial({ map: tartanPlaidTex, roughness: 0.78 })
      );
      bqRunner.position.y = bqH + 0.044;
      banquetGroup.add(bqTop, bqRunner);

      [[-1.85, -0.52], [1.85, -0.52], [-1.85, 0.52], [1.85, 0.52]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(stLegGeo, walnutMat);
        leg.scale.set(1.65, 1.04, 1.65);
        leg.position.set(lx, 0, lz);
        banquetGroup.add(leg);
      });

      const chairPositions = [
        { x: -1.65, z: -1.05, ry: 0 },
        { x: -0.55, z: -1.05, ry: 0 },
        { x: 0.55, z: -1.05, ry: 0 },
        { x: 1.65, z: -1.05, ry: 0 },
        { x: -1.65, z: 1.05, ry: Math.PI },
        { x: -0.55, z: 1.05, ry: Math.PI },
        { x: 0.55, z: 1.05, ry: Math.PI },
        { x: 1.65, z: 1.05, ry: Math.PI }
      ];
      chairPositions.forEach((cp) => {
        const dc = new THREE.Group();
        dc.position.set(cp.x, 0, cp.z);
        dc.rotation.y = cp.ry;
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.52), walnutMat);
        seat.position.y = 0.48;
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.05, 0.46),
          new THREE.MeshStandardMaterial({ map: tartanPlaidTex, roughness: 0.78 })
        );
        pad.position.y = 0.53;
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.06), walnutMat);
        back.position.set(0, 0.82, -0.23);
        const backPad = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.44, 0.07),
          new THREE.MeshStandardMaterial({ map: tartanPlaidTex, roughness: 0.78 })
        );
        backPad.position.set(0, 0.82, -0.23);
        dc.add(seat, pad, back, backPad);
        [[-0.22, -0.21], [0.22, -0.21], [-0.22, 0.21], [0.22, 0.21]].forEach(([lx, lz]) => {
          const l = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.48, 10), walnutMat);
          l.position.set(lx, 0.24, lz);
          dc.add(l);
        });
        banquetGroup.add(dc);

        const px = cp.x * 0.78, pz = cp.z * 0.52;
        const charger = new THREE.Mesh(new THREE.LatheGeometry(saucerProfile, 28), brassMat);
        charger.scale.set(1.55, 0.9, 1.55);
        charger.position.set(px, bqH + 0.056, pz);
        const plate = new THREE.Mesh(new THREE.LatheGeometry(saucerProfile, 28), porcelainMat);
        plate.scale.set(1.22, 1.0, 1.22);
        plate.position.set(px, bqH + 0.064, pz);

        const gobletProfile = [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.036, 0.0),
          new THREE.Vector2(0.008, 0.012),
          new THREE.Vector2(0.005, 0.085),
          new THREE.Vector2(0.038, 0.115),
          new THREE.Vector2(0.044, 0.165),
          new THREE.Vector2(0.038, 0.195),
          new THREE.Vector2(0.036, 0.195),
          new THREE.Vector2(0.041, 0.165),
          new THREE.Vector2(0.034, 0.115),
          new THREE.Vector2(0.0, 0.092)
        ];
        const goblet = new THREE.Mesh(new THREE.LatheGeometry(gobletProfile, 24), clearGlassMat);
        goblet.position.set(px + 0.19, bqH + 0.058, pz);
        const wineFill = new THREE.Mesh(
          new THREE.ConeGeometry(0.036, 0.048, 18),
          new THREE.MeshStandardMaterial({ color: 0x6b0812, roughness: 0.15, transparent: true, opacity: 0.88 })
        );
        wineFill.rotation.x = Math.PI;
        wineFill.position.set(px + 0.19, bqH + 0.185, pz);
        banquetGroup.add(charger, plate, goblet, wineFill);
      });

      // 1) Multi-Part Sculpted Golden Roast Turkey on Gadrooned Silver Platter
      const turkeyGroup = new THREE.Group();
      turkeyGroup.position.set(0, bqH + 0.062, 0);

      const turkeySkinMat = new THREE.MeshStandardMaterial({
        map: roastTurkeySkinTex,
        bumpMap: roastTurkeySkinTex,
        bumpScale: 0.018,
        roughness: 0.26,
        metalness: 0.08
      });

      const turkeyPlatter = new THREE.Mesh(new THREE.LatheGeometry(saucerProfile, 36), silverMat);
      turkeyPlatter.scale.set(3.4, 1.35, 2.45);
      turkeyGroup.add(turkeyPlatter);

      const breastGeo = new THREE.SphereGeometry(0.24, 32, 24);
      const bPos = breastGeo.attributes.position;
      for (let i = 0; i < bPos.count; i++) {
        let x = bPos.getX(i), y = bPos.getY(i), z = bPos.getZ(i);
        x *= 1.48;
        z *= 1.05;
        if (y < 0) y *= 0.38;
        else {
          const lobeCrease = 1.0 - 0.12 * Math.exp(-(z * z) * 90.0);
          const frontPlump = 1.0 + 0.18 * Math.sin((x / 0.35) * 1.4);
          y *= 0.92 * lobeCrease * frontPlump;
        }
        bPos.setXYZ(i, x, y, z);
      }
      breastGeo.computeVertexNormals();
      const turkeyBreast = new THREE.Mesh(breastGeo, turkeySkinMat);
      turkeyBreast.position.y = 0.10;
      turkeyBreast.castShadow = true;
      turkeyGroup.add(turkeyBreast);

      [-1, 1].forEach((side) => {
        const thighGeo = new THREE.SphereGeometry(0.11, 20, 16);
        thighGeo.scale(1.45, 0.95, 0.82);
        const thigh = new THREE.Mesh(thighGeo, turkeySkinMat);
        thigh.position.set(0.08, 0.13, side * 0.21);
        thigh.rotation.y = -side * 0.22;
        thigh.castShadow = true;

        const drumstickCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.06, 0.14, side * 0.22),
          new THREE.Vector3(0.20, 0.20, side * 0.20),
          new THREE.Vector3(0.30, 0.23, side * 0.16)
        ]);
        const drumGeo = new THREE.TubeGeometry(drumstickCurve, 18, 0.052, 14, false);
        const dPos = drumGeo.attributes.position;
        for (let i = 0; i < dPos.count; i++) {
          const dx = dPos.getX(i);
          const taper = THREE.MathUtils.clamp(1.25 - (dx - 0.06) * 3.2, 0.32, 1.25);
          dPos.setY(i, 0.18 + (dPos.getY(i) - 0.18) * taper);
        }
        drumGeo.computeVertexNormals();
        const drumstick = new THREE.Mesh(drumGeo, turkeySkinMat);
        drumstick.castShadow = true;

        const boneTip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.07, 10), porcelainMat);
        boneTip.rotation.z = -1.15;
        boneTip.position.set(0.33, 0.245, side * 0.15);
        const frillCrown = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.022, 0.045, 16, 1, true),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, side: THREE.DoubleSide })
        );
        frillCrown.rotation.z = -1.15;
        frillCrown.position.set(0.32, 0.24, side * 0.155);

        const wingCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.18, 0.14, side * 0.20),
          new THREE.Vector3(-0.04, 0.09, side * 0.25),
          new THREE.Vector3(-0.14, 0.06, side * 0.22)
        ]);
        const wing = new THREE.Mesh(new THREE.TubeGeometry(wingCurve, 16, 0.038, 12, false), turkeySkinMat);
        wing.castShadow = true;

        turkeyGroup.add(thigh, drumstick, boneTip, frillCrown, wing);
      });

      const potatoMat = new THREE.MeshStandardMaterial({ color: 0xb4732a, roughness: 0.55 });
      const rosemaryMat = new THREE.MeshStandardMaterial({ color: 0x1e4620, roughness: 0.75 });
      for (let g = 0; g < 28; g++) {
        const ang = (g / 28) * Math.PI * 2;
        const rx = 0.34 + (g % 3) * 0.035;
        const rz = 0.24 + (g % 2) * 0.03;
        const gx = Math.cos(ang) * rx, gz = Math.sin(ang) * rz;

        if (g % 3 === 0) {
          const potato = new THREE.Mesh(new THREE.DodecahedronGeometry(0.034, 1), potatoMat);
          potato.scale.set(1.25, 0.85, 1.0);
          potato.position.set(gx, 0.035, gz);
          turkeyGroup.add(potato);
        } else if (g % 3 === 1) {
          const berry = new THREE.Mesh(new THREE.SphereGeometry(0.020, 10, 10), glossyBerryMat);
          berry.position.set(gx, 0.028, gz);
          turkeyGroup.add(berry);
        } else {
          const sprig = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 6), rosemaryMat);
          sprig.position.set(gx, 0.026, gz);
          sprig.rotation.set(Math.PI * 0.45, ang, 0.3);
          turkeyGroup.add(sprig);
        }
      }
      banquetGroup.add(turkeyGroup);

      // 2) 3-Tier Afternoon Tea & Pastry Stand Loaded with Fluted Cupcakes & Swirled Buttercream
      const pastryStand = new THREE.Group();
      pastryStand.position.set(-1.25, bqH + 0.058, 0);
      const standPostProfile = [
        new THREE.Vector2(0.055, 0.0),
        new THREE.Vector2(0.018, 0.03),
        new THREE.Vector2(0.028, 0.14),
        new THREE.Vector2(0.015, 0.28),
        new THREE.Vector2(0.024, 0.42),
        new THREE.Vector2(0.014, 0.56)
      ];
      const standRod = new THREE.Mesh(new THREE.LatheGeometry(standPostProfile, 18), brassMat);
      const topRingLoop = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.007, 10, 20), brassMat);
      topRingLoop.position.y = 0.59;
      pastryStand.add(standRod, topRingLoop);

      const frostingColors = [0xfda4af, 0xfef08a, 0xa7f3d0, 0xe9d5ff, 0xfecdd3, 0xfde68a];
      const linerMat = new THREE.MeshStandardMaterial({ color: 0xf5ebe0, roughness: 0.7 });

      function createSculptedCupcake(frostHex) {
        const ccGrp = new THREE.Group();
        const cupGeo = new THREE.CylinderGeometry(0.034, 0.024, 0.034, 24);
        const cPos = cupGeo.attributes.position;
        for (let i = 0; i < cPos.count; i++) {
          const a = Math.atan2(cPos.getZ(i), cPos.getX(i));
          const flute = 1.0 + 0.06 * Math.sin(a * 16.0);
          cPos.setX(i, cPos.getX(i) * flute);
          cPos.setZ(i, cPos.getZ(i) * flute);
        }
        cupGeo.computeVertexNormals();
        const liner = new THREE.Mesh(cupGeo, linerMat);
        liner.position.y = 0.017;

        const swirlPts = [];
        for (let s = 0; s <= 20; s++) {
          const u = s / 20;
          const r = (1.0 - u * 0.85) * 0.028;
          const a = u * Math.PI * 4.5;
          swirlPts.push(new THREE.Vector3(Math.cos(a) * r, 0.034 + u * 0.032, Math.sin(a) * r));
        }
        const frosting = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(swirlPts), 24, 0.011, 10, false),
          new THREE.MeshStandardMaterial({ color: frostHex, roughness: 0.35 })
        );
        const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 10), glossyBerryMat);
        cherry.position.y = 0.072;
        ccGrp.add(liner, frosting, cherry);
        return ccGrp;
      }

      [
        { y: 0.12, r: 0.25, count: 9 },
        { y: 0.31, r: 0.19, count: 7 },
        { y: 0.49, r: 0.13, count: 5 }
      ].forEach((tier, tIdx) => {
        const tierPlate = new THREE.Mesh(new THREE.LatheGeometry(saucerProfile, 28), porcelainMat);
        tierPlate.scale.set(tier.r / 0.12, 0.85, tier.r / 0.12);
        tierPlate.position.y = tier.y;
        pastryStand.add(tierPlate);
        for (let m = 0; m < tier.count; m++) {
          const ang = (m / tier.count) * Math.PI * 2 + tIdx * 0.4;
          const cc = createSculptedCupcake(frostingColors[(m + tIdx) % frostingColors.length]);
          cc.position.set(Math.cos(ang) * (tier.r * 0.64), tier.y + 0.012, Math.sin(ang) * (tier.r * 0.64));
          pastryStand.add(cc);
        }
      });
      banquetGroup.add(pastryStand);

      // 3) Sculpted Bark-Textured Yule Log Cake (Bûche de Noël) with Spiral Roll Ends & Meringue Mushrooms
      const yuleGroup = new THREE.Group();
      yuleGroup.position.set(1.25, bqH + 0.064, 0);
      const yulePlatter = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.022, 0.34), porcelainMat);
      yuleGroup.add(yulePlatter);

      const ganacheBarkMat = new THREE.MeshStandardMaterial({
        map: darkBeamTex,
        bumpMap: darkBeamTex,
        bumpScale: 0.032,
        color: 0x3b1c0b,
        roughness: 0.52
      });
      const yuleSpiralMat = new THREE.MeshStandardMaterial({
        map: yuleSpiralTex,
        roughness: 0.55
      });

      const yuleLogGeo = new THREE.CylinderGeometry(0.098, 0.098, 0.44, 28, 12);
      yuleLogGeo.rotateZ(Math.PI * 0.5);
      const yPos = yuleLogGeo.attributes.position;
      for (let i = 0; i < yPos.count; i++) {
        const ang = Math.atan2(yPos.getZ(i), yPos.getY(i));
        const x = yPos.getX(i);
        const barkRidge = 1.0 + 0.065 * Math.sin(ang * 9.0 + x * 8.0);
        yPos.setY(i, yPos.getY(i) * barkRidge);
        yPos.setZ(i, yPos.getZ(i) * barkRidge);
      }
      yuleLogGeo.computeVertexNormals();
      const yuleCake = new THREE.Mesh(yuleLogGeo, [ganacheBarkMat, yuleSpiralMat, yuleSpiralMat]);
      yuleCake.position.y = 0.105;
      yuleCake.castShadow = true;

      const stubGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.14, 18);
      const stubMesh = new THREE.Mesh(stubGeo, [ganacheBarkMat, yuleSpiralMat, ganacheBarkMat]);
      stubMesh.position.set(-0.06, 0.16, 0.08);
      stubMesh.rotation.x = 0.85;
      stubMesh.rotation.z = 0.25;
      yuleGroup.add(yuleCake, stubMesh);

      [-0.14, 0.02, 0.15].forEach((mx, mIdx) => {
        const mStem = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.014, 0.032, 10), porcelainMat);
        mStem.position.set(mx, 0.21, (mIdx - 1) * 0.015);
        const mCap = new THREE.Mesh(
          new THREE.SphereGeometry(0.022, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
          new THREE.MeshStandardMaterial({ color: 0xf5e6d3, roughness: 0.45 })
        );
        mCap.position.set(mx, 0.222, (mIdx - 1) * 0.015);
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), glossyBerryMat);
        berry.position.set(mx + 0.035, 0.202, 0);
        yuleGroup.add(mStem, mCap, berry);
      });
      banquetGroup.add(yuleGroup);

      // 4) Fluted Crystal Candy Compotes & Ornate Turned Baroque Brass Candelabras
      [-1.95, 1.95].forEach((cx) => {
        const compoteProfile = [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.065, 0.0),
          new THREE.Vector2(0.022, 0.025),
          new THREE.Vector2(0.018, 0.075),
          new THREE.Vector2(0.115, 0.105),
          new THREE.Vector2(0.155, 0.165),
          new THREE.Vector2(0.145, 0.165),
          new THREE.Vector2(0.102, 0.108),
          new THREE.Vector2(0.0, 0.095)
        ];
        const bowl = new THREE.Mesh(new THREE.LatheGeometry(compoteProfile, 28), clearGlassMat);
        bowl.position.set(cx, bqH + 0.058, 0);
        banquetGroup.add(bowl);
        for (let cc = 0; cc < 9; cc++) {
          const cane = createCandyCaneProp(1.0);
          cane.position.set(cx + Math.cos(cc * 0.7) * 0.055, bqH + 0.15, Math.sin(cc * 0.7) * 0.055);
          cane.rotation.set((sRand() - 0.5) * 0.5, cc * 0.7, (sRand() - 0.5) * 0.5);
          banquetGroup.add(cane);
        }
      });

      const candelabraStemProfile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.115, 0.0),
        new THREE.Vector2(0.108, 0.022),
        new THREE.Vector2(0.068, 0.048),
        new THREE.Vector2(0.028, 0.085),
        new THREE.Vector2(0.048, 0.135),
        new THREE.Vector2(0.020, 0.185),
        new THREE.Vector2(0.055, 0.245),
        new THREE.Vector2(0.022, 0.305),
        new THREE.Vector2(0.036, 0.355),
        new THREE.Vector2(0.018, 0.395)
      ];
      const candelabraStemGeo = new THREE.LatheGeometry(candelabraStemProfile, 28);

      [-0.68, 0.68].forEach((candX) => {
        const candelabra = new THREE.Group();
        candelabra.position.set(candX, bqH + 0.058, 0);
        const cStem = new THREE.Mesh(candelabraStemGeo, brassMat);
        cStem.castShadow = true;
        candelabra.add(cStem);

        [-1, 1].forEach((dir) => {
          const armCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0.28, 0),
            new THREE.Vector3(dir * 0.09, 0.22, 0),
            new THREE.Vector3(dir * 0.17, 0.29, 0),
            new THREE.Vector3(dir * 0.19, 0.37, 0)
          ]);
          const armTube = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 22, 0.011, 10, false), brassMat);
          candelabra.add(armTube);
        });

        [
          { x: -0.19, y: 0.37 },
          { x: 0.0, y: 0.395 },
          { x: 0.19, y: 0.37 }
        ].forEach((holder) => {
          const bobeche = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.018, 0.018, 16), brassMat);
          bobeche.position.set(holder.x, holder.y, 0);
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.020, 0.045, 14), brassMat);
          cup.position.set(holder.x, holder.y + 0.025, 0);
          const taper = new THREE.Mesh(
            new THREE.CylinderGeometry(0.014, 0.018, 0.24, 12),
            new THREE.MeshStandardMaterial({ color: 0xfff8e7, roughness: 0.35 })
          );
          taper.position.set(holder.x, holder.y + 0.15, 0);
          const flame = new THREE.Mesh(
            new THREE.ConeGeometry(0.014, 0.046, 10),
            new THREE.MeshBasicMaterial({ color: 0xffd54f })
          );
          flame.position.set(holder.x, holder.y + 0.29, 0);
          candelabra.add(bobeche, cup, taper, flame);
        });
        banquetGroup.add(candelabra);
      });

      // Rear-West Welsh Dresser / Holiday Sweet & Porcelain Collector Plate Hutch
      const dresserGroup = new THREE.Group();
      dresserGroup.position.set(westX + 0.72, 0, 5.2);
      dresserGroup.rotation.y = Math.PI * 0.5;
      manorRoot.add(dresserGroup);

      const drW = 3.6, drD = 0.78;
      const drCounter = new THREE.Mesh(new THREE.BoxGeometry(drW, 1.02, drD), walnutMat);
      drCounter.position.y = 0.51;
      drCounter.castShadow = true;
      const drTopSlab = new THREE.Mesh(new THREE.BoxGeometry(drW + 0.12, 0.06, drD + 0.10), trimWoodMat);
      drTopSlab.position.y = 1.04;
      const drHutchBack = new THREE.Mesh(new THREE.BoxGeometry(drW, 2.45, 0.06), walnutMat);
      drHutchBack.position.set(0, 2.26, -drD * 0.42);
      const drHutchCrown = new THREE.Mesh(new THREE.BoxGeometry(drW + 0.18, 0.16, 0.54), walnutMat);
      drHutchCrown.position.set(0, 3.52, -0.14);
      dresserGroup.add(drCounter, drTopSlab, drHutchBack, drHutchCrown);

      [-1.15, 0.0, 1.15].forEach((dx) => {
        const cabDoor = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.76, 0.04), trimWoodMat);
        cabDoor.position.set(dx, 0.50, drD * 0.5 + 0.02);
        const cabKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), brassMat);
        cabKnob.position.set(dx + 0.36, 0.52, drD * 0.5 + 0.05);
        dresserGroup.add(cabDoor, cabKnob);
      });

      const collectorPlateMats = collectorPlateTextures.map((tex) => new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.16,
        metalness: 0.08
      }));
      const collectorPlateGeo = new THREE.CylinderGeometry(0.21, 0.15, 0.028, 32);
      collectorPlateGeo.rotateX(Math.PI * 0.44);

      [1.68, 2.35, 3.02].forEach((sy, sIdx) => {
        const hShelf = new THREE.Mesh(new THREE.BoxGeometry(drW - 0.1, 0.055, 0.44), walnutMat);
        hShelf.position.set(0, sy, -0.15);
        const railBar = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, drW - 0.14, 10), brassMat);
        railBar.rotation.z = Math.PI * 0.5;
        railBar.position.set(0, sy + 0.065, 0.04);
        dresserGroup.add(hShelf, railBar);

        for (let p = -3; p <= 3; p++) {
          const pMat = collectorPlateMats[(Math.abs(p) + sIdx) % collectorPlateMats.length];
          const dispPlate = new THREE.Mesh(collectorPlateGeo, [porcelainMat, pMat, porcelainMat]);
          dispPlate.position.set(p * 0.46, sy + 0.22, -0.24);
          dispPlate.castShadow = true;
          dresserGroup.add(dispPlate);

          if (p % 2 === 0) {
            const vessel = new THREE.Mesh(
              new THREE.LatheGeometry([
                new THREE.Vector2(0, 0),
                new THREE.Vector2(0.05, 0),
                new THREE.Vector2(0.08, 0.06),
                new THREE.Vector2(0.06, 0.12),
                new THREE.Vector2(0.08, 0.14),
                new THREE.Vector2(0, 0.16)
              ], 20),
              (p + sIdx) % 4 === 0 ? brassMat : porcelainMat
            );
            vessel.position.set(p * 0.46 + 0.22, sy + 0.028, -0.06);
            dresserGroup.add(vessel);
          }
        }
      });

      [-1.15, 0.0, 1.15].forEach((gx, idx) => {
        const gb = createGingerbreadHouseProp(0.95 + (idx === 1 ? 0.28 : 0));
        gb.position.set(gx, 1.07, 0.06);
        dresserGroup.add(gb);
      });

      // WALKABLE TIMBER STAIRCASE & L-SHAPED MEZZANINE BALCONY OVERLOOK (Y = 3.65m)
      const mezzanineGroup = new THREE.Group();
      manorRoot.add(mezzanineGroup);

      const mezzDeckSouth = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.26, 3.4), walnutMat);
      mezzDeckSouth.position.set(6.6, 3.65, southZ - 1.70);
      mezzDeckSouth.castShadow = true;
      mezzDeckSouth.receiveShadow = true;
      mezzanineGroup.add(mezzDeckSouth);

      const mezzRug = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 0.02, 2.2),
        new THREE.MeshStandardMaterial({ map: persianRugTex, roughness: 0.88 })
      );
      mezzRug.position.set(5.2, 3.79, southZ - 1.70);
      mezzanineGroup.add(mezzRug);

      const mezzChair = createTartanWingbackArmchair();
      mezzChair.scale.setScalar(0.88);
      mezzChair.position.set(3.4, 3.78, southZ - 1.65);
      mezzChair.rotation.y = Math.PI * 0.82;
      mezzanineGroup.add(mezzChair);

      [[1.35, southZ - 3.3], [5.8, southZ - 3.3], [9.6, southZ - 3.3]].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.30, 3.65, 0.30), darkTrussMat);
        post.position.set(px, 1.825, pz);
        post.castShadow = true;
        mezzanineGroup.add(post);
      });

      const mezzRailFront = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.10, 0.12), walnutMat);
      mezzRailFront.position.set(5.5, 4.68, southZ - 3.32);
      const mezzRailWest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 3.35), walnutMat);
      mezzRailWest.position.set(1.30, 4.68, southZ - 1.68);
      mezzanineGroup.add(mezzRailFront, mezzRailWest);

      for (let b = 0; b < 24; b++) {
        const bx = THREE.MathUtils.lerp(1.35, 9.65, b / 23);
        const bal = new THREE.Mesh(stLegGeo, trimWoodMat);
        bal.scale.set(0.85, 1.22, 0.85);
        bal.position.set(bx, 3.78, southZ - 3.32);
        mezzanineGroup.add(bal);
      }
      for (let bw = 0; bw < 9; bw++) {
        const bz = THREE.MathUtils.lerp(southZ - 3.30, southZ - 0.25, bw / 8);
        const bal = new THREE.Mesh(stLegGeo, trimWoodMat);
        bal.scale.set(0.85, 1.22, 0.85);
        bal.position.set(1.30, 3.78, bz);
        mezzanineGroup.add(bal);
      }

      const STAIR_X_MIN = 9.75, STAIR_X_MAX = 11.85, STAIR_CENTER_X = 10.80;
      const STAIR_Z_START = 1.10, STAIR_Z_END = 6.65;
      const MEZZ_FLOOR_Y = 3.78;

      const numSteps = 18;
      for (let st = 0; st < numSteps; st++) {
        const t = st / (numSteps - 1);
        const sy = 0.20 + t * (MEZZ_FLOOR_Y - 0.20);
        const sz = THREE.MathUtils.lerp(STAIR_Z_START, STAIR_Z_END, t);
        const tread = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.075, 0.36), walnutMat);
        tread.position.set(STAIR_CENTER_X, sy, sz);
        tread.castShadow = true;
        tread.receiveShadow = true;
        const riser = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.21, 0.03), trimWoodMat);
        riser.position.set(STAIR_CENTER_X, sy - 0.11, sz - 0.16);
        mezzanineGroup.add(tread, riser);

        const stairBal = new THREE.Mesh(stLegGeo, trimWoodMat);
        stairBal.scale.set(0.75, 0.92 / 0.76, 0.75);
        stairBal.position.set(STAIR_X_MIN + 0.06, sy, sz);
        mezzanineGroup.add(stairBal);
      }

      // True Contoured Stair Stringers & Continuous Sloped Handrail (No diagonal floating beams!)
      const stringerShape = new THREE.Shape();
      stringerShape.moveTo(STAIR_Z_START - 0.18, 0.0);
      stringerShape.lineTo(STAIR_Z_START + 0.16, 0.0);
      stringerShape.lineTo(STAIR_Z_END + 0.18, MEZZ_FLOOR_Y - 0.24);
      stringerShape.lineTo(STAIR_Z_END + 0.18, MEZZ_FLOOR_Y + 0.04);
      stringerShape.lineTo(STAIR_Z_START - 0.18, 0.24);
      stringerShape.closePath();

      const stringerGeo = new THREE.ExtrudeGeometry(stringerShape, { depth: 0.09, bevelEnabled: false });
      stringerGeo.rotateY(-Math.PI * 0.5);

      [STAIR_X_MIN + 0.08, STAIR_X_MAX - 0.02].forEach((sx) => {
        const stringerMesh = new THREE.Mesh(stringerGeo, darkTrussMat);
        stringerMesh.position.set(sx, 0, 0);
        stringerMesh.castShadow = true;
        mezzanineGroup.add(stringerMesh);
      });

      const handrailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(STAIR_X_MIN + 0.06, 1.12, STAIR_Z_START - 0.12),
        new THREE.Vector3(STAIR_X_MIN + 0.06, MEZZ_FLOOR_Y * 0.5 + 1.02, (STAIR_Z_START + STAIR_Z_END) * 0.5),
        new THREE.Vector3(STAIR_X_MIN + 0.06, MEZZ_FLOOR_Y + 0.90, STAIR_Z_END + 0.05)
      ]);
      const stairHandrail = new THREE.Mesh(
        new THREE.TubeGeometry(handrailCurve, 24, 0.046, 12, false),
        walnutMat
      );
      const bottomNewel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.18, 0.18), walnutMat);
      bottomNewel.position.set(STAIR_X_MIN + 0.06, 0.59, STAIR_Z_START - 0.12);
      const newelFinial = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), brassMat);
      newelFinial.position.set(STAIR_X_MIN + 0.06, 1.24, STAIR_Z_START - 0.12);
      const topNewel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.02, 0.18), walnutMat);
      topNewel.position.set(STAIR_X_MIN + 0.06, MEZZ_FLOOR_Y + 0.51, STAIR_Z_END + 0.05);
      mezzanineGroup.add(stairHandrail, bottomNewel, newelFinial, topNewel);

      /* ============================================================================
       * 11. 5-LAYER ARCHITECTURAL LIGHTING & WROUGHT-IRON CHANDELIERS (DEEP WARM AMBER)
       * ============================================================================ */
      const ambientHemi = new THREE.HemisphereLight(0xffce84, 0x3b2818, 0.78);
      scene.add(ambientHemi);

      const moonDirLight = new THREE.DirectionalLight(0x6495ed, 0.28);
      moonDirLight.position.set(-18, 26, -24);
      scene.add(moonDirLight);

      const fireplacePointLight = new THREE.PointLight(0xff7a16, 2.65, 27, 1.55);
      fireplacePointLight.position.set(0, 1.25, northZ + 2.25);
      scene.add(fireplacePointLight);

      // Warm Golden-Amber Interior Fill Lights (Positioned away from stone wall to prevent washout!)
      const hearthUpperWarmGlow = new THREE.PointLight(0xffa32b, 1.30, 20, 1.55);
      hearthUpperWarmGlow.position.set(0, 4.1, northZ + 3.85);
      scene.add(hearthUpperWarmGlow);

      const readingCornerWarmLight = new THREE.PointLight(0xffb347, 1.65, 19, 1.5);
      readingCornerWarmLight.position.set(-4.8, 2.8, -3.5);
      scene.add(readingCornerWarmLight);

      const giftTowerWarmLight = new THREE.PointLight(0xffa32b, 1.70, 19, 1.5);
      giftTowerWarmLight.position.set(4.2, 3.0, -4.5);
      scene.add(giftTowerWarmLight);

      let fireIntensityTarget = 1.0;

      // Two 16-Candle Wrought-Iron Chandeliers suspended from the Ridge Beam
      [-3.6, 3.6].forEach((cz) => {
        const chandGroup = new THREE.Group();
        chandGroup.position.set(0, 5.45, cz);
        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, RIDGE_Y - 5.45, 8), forgedIronMat);
        chain.position.y = (RIDGE_Y - 5.45) * 0.5;
        const wheelLow = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.04, 10, 36), forgedIronMat);
        wheelLow.rotation.x = Math.PI * 0.5;
        const wheelHigh = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.035, 10, 28), forgedIronMat);
        wheelHigh.rotation.x = Math.PI * 0.5;
        wheelHigh.position.y = 0.52;
        chandGroup.add(chain, wheelLow, wheelHigh);

        for (let c = 0; c < 12; c++) {
          const ang = (c / 12) * Math.PI * 2;
          const cx = Math.cos(ang) * 1.35, czz = Math.sin(ang) * 1.35;
          const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 10), porcelainMat);
          candle.position.set(cx, 0.10, czz);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffca28 }));
          bulb.position.set(cx, 0.21, czz);
          chandGroup.add(candle, bulb);
        }
        const chandLight = new THREE.PointLight(0xffb347, 1.85, 30, 1.45);
        chandLight.position.y = -0.25;
        chandGroup.add(chandLight);
        manorRoot.add(chandGroup);
      });

      /* ============================================================================
       * 12. EXTERIOR WINTER LANDSCAPE & 100% SEALED SNOWFALL (ZERO SNOW INDOORS!)
       * ============================================================================ */
      const extGround = new THREE.Mesh(
        new THREE.CircleGeometry(95, 64),
        new THREE.MeshStandardMaterial({ color: 0xdbe7f6, roughness: 0.88 })
      );
      extGround.rotation.x = -Math.PI * 0.5;
      extGround.position.y = -0.18;
      scene.add(extGround);

      function isInsideHouseOrPorch(x, z) {
        if (x > westX - 0.8 && x < eastX + 0.8 && z > northZ - 0.8 && z < southZ + 0.8) return true;
        if (Math.abs(x) < 8.8 && z >= southZ && z < southZ + 4.1) return true;
        return false;
      }

      const snowFlakeCount = 4500;
      const snowFlakeGeo = new THREE.BufferGeometry();
      const snowPositions = new Float32Array(snowFlakeCount * 3);
      for (let i = 0; i < snowFlakeCount; i++) {
        const angle = (i * 1.6180339) % (Math.PI * 2);
        const radius = 16.5 + (i % 34);
        snowPositions[i * 3] = Math.cos(angle) * radius;
        snowPositions[i * 3 + 1] = sRand() * 22.0;
        snowPositions[i * 3 + 2] = Math.sin(angle) * radius;
      }
      snowFlakeGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
      const snowSystem = new THREE.Points(
        snowFlakeGeo,
        new THREE.PointsMaterial({ color: 0xffffff, size: 0.11, transparent: true, opacity: 0.82 })
      );
      scene.add(snowSystem);

      /* ============================================================================
       * 13. WEB AUDIO SYNTHESIZER FOR VINTAGE GRAMOPHONE & INTERACTION MODALS
       * ============================================================================ */
      let audioCtx = null;
      let isGramophonePlaying = false;
      let melodyTimer = null;

      const CHRISTMAS_MELODIES = [
        // 0: Silent Night
        [
          [392, 600], [440, 200], [392, 400], [329.6, 800],
          [392, 600], [440, 200], [392, 400], [329.6, 800],
          [587.3, 600], [587.3, 400], [493.9, 800],
          [523.3, 600], [523.3, 400], [392, 800]
        ],
        // 1: Carol of the Bells
        [
          [466.2, 300], [440, 150], [466.2, 150], [392, 300],
          [466.2, 300], [440, 150], [466.2, 150], [392, 300],
          [466.2, 300], [440, 150], [466.2, 150], [392, 300]
        ],
        // 2: We Wish You a Merry Christmas
        [
          [261.6, 350], [349.2, 350], [349.2, 180], [392, 180], [349.2, 180], [329.6, 180], [293.7, 350], [293.7, 350],
          [293.7, 350], [392, 350], [392, 180], [440, 180], [392, 180], [349.2, 180], [329.6, 350], [261.6, 350]
        ]
      ];

      function playGramophoneTrack(trackIdx) {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        if (melodyTimer) clearTimeout(melodyTimer);
        isGramophonePlaying = true;

        const notes = CHRISTMAS_MELODIES[trackIdx % CHRISTMAS_MELODIES.length];
        let step = 0;
        function scheduleNext() {
          if (!isGramophonePlaying) return;
          const [freq, dur] = notes[step % notes.length];
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
          gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.12, audioCtx.currentTime + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur / 1000);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start();
          osc.stop(audioCtx.currentTime + dur / 1000 + 0.02);
          step++;
          melodyTimer = setTimeout(scheduleNext, dur);
        }
        scheduleNext();
      }

      function stopGramophone() {
        isGramophonePlaying = false;
        if (melodyTimer) clearTimeout(melodyTimer);
      }

      const gramModal = document.getElementById('gramophone-modal');
      const letterModal = document.getElementById('letter-modal');
      const giftModal = document.getElementById('gift-modal');
      const giftPreviewImg = document.getElementById('gift-preview-img');
      const photoPlaceholder = document.getElementById('photo-placeholder');
      const giftFileInput = document.getElementById('gift-file-input');
      let activeGiftBox = null;

      document.getElementById('close-gramophone').onclick = () => gramModal.classList.remove('active');
      document.getElementById('close-letter').onclick = () => letterModal.classList.remove('active');
      document.getElementById('close-gift').onclick = () => giftModal.classList.remove('active');
      document.getElementById('stop-gramophone').onclick = () => stopGramophone();

      document.querySelectorAll('.track-btn[data-track]').forEach((btn) => {
        btn.onclick = () => {
          document.querySelectorAll('.track-btn').forEach((b) => b.classList.remove('playing'));
          btn.classList.add('playing');
          playGramophoneTrack(parseInt(btn.dataset.track, 10));
        };
      });

      giftFileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (!file || !activeGiftBox) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          activeGiftBox.userData.imageDataUrl = ev.target.result;
          giftPreviewImg.src = ev.target.result;
          giftPreviewImg.style.display = 'block';
          photoPlaceholder.style.display = 'none';
        };
        reader.readAsDataURL(file);
      };

      /* ============================================================================
       * 14. FIRST-PERSON 360° CONTROLS, RAYCAST INTERACTION & DOUBLE-CLICK GLIDE
       * ============================================================================ */
      const keysPressed = {};
      let isDraggingLook = false;
      let isFreeLookMode = false;
      let prevMouseX = 0, prevMouseY = 0;
      let hasMouseInit = false;
      let dragDistance = 0;
      let isPointerLocked = false;
      let camGlideActive = false;
      const glideTargetPos = new THREE.Vector3();

      function toggleFreeLookOrPointerLock() {
        if (isPointerLocked) {
          try {
            if (document.exitPointerLock) document.exitPointerLock();
          } catch (err) {}
          isPointerLocked = false;
          isFreeLookMode = false;
          return;
        }
        if (isFreeLookMode) {
          isFreeLookMode = false;
          return;
        }
        // Safely attempt native PointerLock; fall back to iframe-safe Free-Look mode if sandboxed
        try {
          if (renderer.domElement.requestPointerLock) {
            const lockPromise = renderer.domElement.requestPointerLock();
            if (lockPromise && typeof lockPromise.catch === 'function') {
              lockPromise.catch(() => {
                isFreeLookMode = !isFreeLookMode;
                hasMouseInit = false;
              });
            }
          } else {
            isFreeLookMode = !isFreeLookMode;
            hasMouseInit = false;
          }
        } catch (err) {
          isFreeLookMode = !isFreeLookMode;
          hasMouseInit = false;
        }
      }

      window.addEventListener('keydown', (e) => {
        if (document.activeElement && document.activeElement.id === 'letter-content') return;
        keysPressed[e.code] = true;
        if (e.code === 'KeyE') {
          isDoorOpen = !isDoorOpen;
          doorTargetAngle = isDoorOpen ? -Math.PI * 0.62 : 0.0;
        }
        if (e.code === 'KeyF') {
          toggleFreeLookOrPointerLock();
        }
        if (e.code === 'Escape') {
          isFreeLookMode = false;
        }
      });
      window.addEventListener('keyup', (e) => {
        keysPressed[e.code] = false;
      });
      document.addEventListener('pointerlockchange', () => {
        isPointerLocked = (document.pointerLockElement === renderer.domElement);
        if (isPointerLocked) isFreeLookMode = false;
      });
      document.addEventListener('pointerlockerror', () => {
        isPointerLocked = false;
        isFreeLookMode = !isFreeLookMode;
        hasMouseInit = false;
      });

      renderer.domElement.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        isDraggingLook = true;
        dragDistance = 0;
        prevMouseX = e.clientX;
        prevMouseY = e.clientY;
        hasMouseInit = true;
      });

      window.addEventListener('mousemove', (e) => {
        if (isPointerLocked) {
          camYaw -= e.movementX * 0.0024;
          camPitch = THREE.MathUtils.clamp(camPitch - e.movementY * 0.0022, -Math.PI * 0.46, Math.PI * 0.46);
          camera.rotation.set(camPitch, camYaw, 0);
          return;
        }
        if (isFreeLookMode) {
          if (!hasMouseInit) {
            prevMouseX = e.clientX;
            prevMouseY = e.clientY;
            hasMouseInit = true;
            return;
          }
          const dx = e.clientX - prevMouseX;
          const dy = e.clientY - prevMouseY;
          prevMouseX = e.clientX;
          prevMouseY = e.clientY;
          camYaw -= dx * 0.0032;
          camPitch = THREE.MathUtils.clamp(camPitch - dy * 0.0028, -Math.PI * 0.46, Math.PI * 0.46);
          camera.rotation.set(camPitch, camYaw, 0);
          return;
        }
        if (!isDraggingLook) return;
        const dx = e.clientX - prevMouseX;
        const dy = e.clientY - prevMouseY;
        dragDistance += Math.hypot(dx, dy);
        prevMouseX = e.clientX;
        prevMouseY = e.clientY;

        camYaw -= dx * 0.0032;
        camPitch = THREE.MathUtils.clamp(camPitch - dy * 0.0028, -Math.PI * 0.46, Math.PI * 0.46);
        camera.rotation.set(camPitch, camYaw, 0);
      });

      window.addEventListener('mouseup', () => {
        isDraggingLook = false;
      });

      window.addEventListener('wheel', (e) => {
        targetFov = THREE.MathUtils.clamp(targetFov + e.deltaY * 0.025, 24, 72);
      }, { passive: true });

      const raycaster = new THREE.Raycaster();
      const mouseNDC = new THREE.Vector2();

      renderer.domElement.addEventListener('click', (e) => {
        if (dragDistance > 6) return;
        mouseNDC.x = isPointerLocked ? 0 : (e.clientX / window.innerWidth) * 2 - 1;
        mouseNDC.y = isPointerLocked ? 0 : -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(mouseNDC, camera);

        const hits = raycaster.intersectObjects(manorRoot.children, true);
        if (!hits.length) return;

        let obj = hits[0].object;
        while (obj && obj !== manorRoot) {
          if (obj === doorPivot || obj === doorWayGroup) {
            isDoorOpen = !isDoorOpen;
            doorTargetAngle = isDoorOpen ? -Math.PI * 0.62 : 0.0;
            return;
          }
          if (obj === gramophoneGroup) {
            gramModal.classList.add('active');
            return;
          }
          if (obj === envelopeGroup) {
            letterModal.classList.add('active');
            return;
          }
          if (obj === fireGroup || obj === hearthGroup) {
            fireIntensityTarget = fireIntensityTarget > 1.3 ? 1.0 : 1.65;
            return;
          }
          if (obj.userData && obj.userData.isGift) {
            obj.userData.isOpen = !obj.userData.isOpen;
            activeGiftBox = obj;
            document.getElementById('gift-modal-title').textContent = `🎁 Hộp Quà Kỷ Niệm #${obj.userData.giftId}`;
            if (obj.userData.imageDataUrl) {
              giftPreviewImg.src = obj.userData.imageDataUrl;
              giftPreviewImg.style.display = 'block';
              photoPlaceholder.style.display = 'none';
            } else {
              giftPreviewImg.style.display = 'none';
              photoPlaceholder.style.display = 'block';
            }
            giftModal.classList.add('active');
            return;
          }
          obj = obj.parent;
        }
      });

      renderer.domElement.addEventListener('dblclick', (e) => {
        mouseNDC.x = isPointerLocked ? 0 : (e.clientX / window.innerWidth) * 2 - 1;
        mouseNDC.y = isPointerLocked ? 0 : -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(mouseNDC, camera);
        const hits = raycaster.intersectObjects(manorRoot.children, true);
        if (!hits.length) return;

        const pt = hits[0].point;
        const dirToCam = new THREE.Vector3().subVectors(camera.position, pt);
        dirToCam.y = 0;
        if (dirToCam.lengthSq() > 0.001) dirToCam.normalize();
        const tx = THREE.MathUtils.clamp(pt.x + dirToCam.x * 1.65, westX + 1.0, eastX - 0.9);
        const tz = THREE.MathUtils.clamp(pt.z + dirToCam.z * 1.65, northZ + 1.6, southZ + 5.0);
        const targetFloor = getWalkableFloorElevation(tx, tz, pt.y > 2.2 ? MEZZ_FLOOR_Y : currentFloorY);
        glideTargetPos.set(tx, targetFloor + EYE_HEIGHT, tz);
        camGlideActive = true;
      });

      /* ============================================================================
       * 15. MAIN ANIMATION & 3D WALKABLE FLOOR/STAIRCASE/MEZZANINE LOOP
       * ============================================================================ */
      const treeClearance = 3.0;
      const treeBaseRadius = 5.85;
      const frontPorchProjection = 4.76;
      window.createDecoratedTree({
        THREE,
        scene,
        renderer,
        metallicEnvMap: warmEnvMap,
        position: {
          x: 0,
          y: 0,
          z: southZ + frontPorchProjection + treeClearance + treeBaseRadius
        }
      });
      const santaEvent = window.createSantaEvent({
        THREE,
        scene,
        renderer,
        center: {
          x: 0,
          z: southZ + frontPorchProjection + treeClearance + treeBaseRadius
        }
      });

      const clock = new THREE.Clock();
      const moveForward = new THREE.Vector3();
      const moveRight = new THREE.Vector3();
      let walkBobPhase = 0;
      let currentFloorY = 0.0;

      function getWalkableFloorElevation(x, z, prevFloorY) {
        if (x >= 9.55 && x <= 11.95 && z >= 0.85 && z <= 6.85) {
          const t = THREE.MathUtils.clamp((z - STAIR_Z_START) / (STAIR_Z_END - STAIR_Z_START), 0.0, 1.0);
          return t * MEZZ_FLOOR_Y;
        }
        if (x >= 1.35 && x <= 11.95 && z >= 6.55 && z <= 9.55 && prevFloorY > 1.85) {
          return MEZZ_FLOOR_Y;
        }
        return 0.0;
      }

      function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.1);
        const elapsed = clock.getElapsedTime();
        santaEvent.update(dt, elapsed);

        if (Math.abs(camera.fov - targetFov) > 0.05) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, dt * 8.0);
          camera.updateProjectionMatrix();
        }

        fireUniforms.uTime.value = elapsed;
        fireUniforms.uBoost.value = THREE.MathUtils.lerp(fireUniforms.uBoost.value, fireIntensityTarget, dt * 4.0);
        fireplacePointLight.intensity = (2.15 + Math.sin(elapsed * 9.5) * 0.22 + Math.cos(elapsed * 16.2) * 0.16) * fireUniforms.uBoost.value;

        const spArr = sparkGeo.attributes.position.array;
        for (let s = 0; s < sparkCount; s++) {
          spArr[s * 3 + 1] += dt * (0.65 + (s % 5) * 0.14);
          spArr[s * 3] += Math.sin(elapsed * 3.0 + s) * dt * 0.09;
          if (spArr[s * 3 + 1] > 1.65) {
            spArr[s * 3 + 1] = 0.05;
            spArr[s * 3] = (Math.sin(s * 12.7) * 0.5) * 0.85;
          }
        }
        sparkGeo.attributes.position.needsUpdate = true;

        if (isGramophonePlaying) {
          vinylPlatterGroup.rotation.y -= dt * 3.4;
          toneArmPivot.rotation.y = THREE.MathUtils.lerp(toneArmPivot.rotation.y, 0.28, dt * 4.0);
        } else {
          toneArmPivot.rotation.y = THREE.MathUtils.lerp(toneArmPivot.rotation.y, 0.0, dt * 4.0);
        }

        doorPivot.rotation.y = THREE.MathUtils.lerp(doorPivot.rotation.y, doorTargetAngle, dt * 6.0);
        interactiveGifts.forEach((g) => {
          const targetOpen = g.userData.isOpen ? 1.0 : 0.0;
          g.userData.openProgress = THREE.MathUtils.lerp(g.userData.openProgress, targetOpen, dt * 5.0);
          g.userData.lidGroup.position.y = g.userData.baseH + g.userData.openProgress * 0.16;
          g.userData.lidGroup.rotation.z = g.userData.openProgress * 0.35;
        });

        const sPos = snowFlakeGeo.attributes.position.array;
        for (let i = 0; i < snowFlakeCount; i++) {
          let sx = sPos[i * 3] + Math.sin(elapsed * 0.6 + i) * dt * 0.25;
          let sy = sPos[i * 3 + 1] - dt * (1.25 + (i % 4) * 0.22);
          let sz = sPos[i * 3 + 2] + Math.cos(elapsed * 0.5 + i) * dt * 0.18;

          if (sy < 0.0 || isInsideHouseOrPorch(sx, sz)) {
            sy = 20.0 + (i % 7);
            const angle = (i * 1.6180339) % (Math.PI * 2);
            const radius = 16.5 + (i % 28);
            sx = Math.cos(angle) * radius;
            sz = Math.sin(angle) * radius;
          }
          sPos[i * 3] = sx;
          sPos[i * 3 + 1] = sy;
          sPos[i * 3 + 2] = sz;
        }
        snowFlakeGeo.attributes.position.needsUpdate = true;

        const speed = (keysPressed['ShiftLeft'] || keysPressed['ShiftRight']) ? 8.2 : 4.8;
        camera.getWorldDirection(moveForward);
        moveForward.y = 0;
        if (moveForward.lengthSq() > 0.0001) moveForward.normalize();
        moveRight.crossVectors(moveForward, camera.up).normalize();

        const moveVec = new THREE.Vector3();
        if (keysPressed['KeyW'] || keysPressed['ArrowUp']) moveVec.add(moveForward);
        if (keysPressed['KeyS'] || keysPressed['ArrowDown']) moveVec.sub(moveForward);
        if (keysPressed['KeyD'] || keysPressed['ArrowRight']) moveVec.add(moveRight);
        if (keysPressed['KeyA'] || keysPressed['ArrowLeft']) moveVec.sub(moveRight);

        if (moveVec.lengthSq() > 0.0001) {
          camGlideActive = false;
          moveVec.normalize().multiplyScalar(speed * dt);
          let nextX = camera.position.x + moveVec.x;
          let nextZ = camera.position.z + moveVec.z;

          if (currentFloorY > 2.4) {
            nextX = THREE.MathUtils.clamp(nextX, 1.55, eastX - 0.65);
            if (nextX < 9.65) {
              nextZ = THREE.MathUtils.clamp(nextZ, 6.80, southZ - 0.75);
            } else {
              nextZ = THREE.MathUtils.clamp(nextZ, 0.90, southZ - 0.75);
            }
          } else {
            const inDoorway = Math.abs(nextX) < 0.76 && isDoorOpen;
            if (!inDoorway && camera.position.z < southZ + 0.15) {
              nextX = THREE.MathUtils.clamp(nextX, westX + 0.85, eastX - 0.65);
              nextZ = THREE.MathUtils.clamp(nextZ, northZ + 1.45, southZ - 0.75);
            }
          }

          camera.position.x = nextX;
          camera.position.z = nextZ;

          const targetFloorY = getWalkableFloorElevation(camera.position.x, camera.position.z, currentFloorY);
          currentFloorY = THREE.MathUtils.lerp(currentFloorY, targetFloorY, dt * 10.0);

          walkBobPhase += dt * 9.5;
          camera.position.y = currentFloorY + EYE_HEIGHT + Math.sin(walkBobPhase) * 0.042;
          fppRig.position.y = Math.cos(walkBobPhase) * 0.016;
          fppRig.position.x = Math.sin(walkBobPhase * 0.5) * 0.018;
        } else if (camGlideActive) {
          camera.position.lerp(glideTargetPos, dt * 4.5);
          currentFloorY = getWalkableFloorElevation(camera.position.x, camera.position.z, glideTargetPos.y - EYE_HEIGHT);
          if (camera.position.distanceTo(glideTargetPos) < 0.05) {
            camGlideActive = false;
          }
        } else {
          const targetFloorY = getWalkableFloorElevation(camera.position.x, camera.position.z, currentFloorY);
          currentFloorY = THREE.MathUtils.lerp(currentFloorY, targetFloorY, dt * 8.0);
          camera.position.y = THREE.MathUtils.lerp(camera.position.y, currentFloorY + EYE_HEIGHT, dt * 6.0);
          fppRig.position.y = THREE.MathUtils.lerp(fppRig.position.y, Math.sin(elapsed * 1.8) * 0.006, dt * 4.0);
          fppRig.position.x = THREE.MathUtils.lerp(fppRig.position.x, 0, dt * 4.0);
        }

        renderer.render(scene, camera);
      }

      animate();

      window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      });
    });
