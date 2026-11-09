/**
 * Giant Christmas Tree Component (Modular & Reusable)
 * Call `createGiantChristmasTree(scene, { x, y, z }, scale)` to instantiate 
 * the entire Botanical Fir Tree and overflowing gift pile anywhere in your 3D world.
 */
function createGiantChristmasTree(scene, position = { x: 0, y: 0, z: 0 }, scale = 1.0) {
  const treeRoot = new THREE.Group();
  treeRoot.position.set(position.x, position.y, position.z);
  treeRoot.scale.setScalar(scale);
  scene.add(treeRoot);

  // Studio Environment Reflection Map for shiny metallic ornaments
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b101b);
  const stripGeo = new THREE.SphereGeometry(5, 12, 12);
  envScene.add(
    new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: 0xffdfa0 })).translateX(22).translateY(28).translateZ(24),
    new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: 0x3b4d71 })).translateX(-24).translateY(18).translateZ(-20),
    new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: 0xf59e0b })).translateY(6).translateZ(26)
  );
  const metallicEnvMap = pmremGenerator.fromScene(envScene, 0.04).texture;
  pmremGenerator.dispose();

  // Local Warm Point Lights attached to the tree group
  const treeLowWarmLight = new THREE.PointLight(0xffa726, 2.1, 22, 1.4);
  treeLowWarmLight.position.set(0, 3.2, 2.2);
  treeRoot.add(treeLowWarmLight);

  const treeCoreWarmLight = new THREE.PointLight(0xffb300, 2.4, 24, 1.4);
  treeCoreWarmLight.position.set(0, 7.5, 0);
  treeRoot.add(treeCoreWarmLight);

  const treeUpperWarmLight = new THREE.PointLight(0xffca28, 2.1, 22, 1.4);
  treeUpperWarmLight.position.set(0, 12.8, 1.8);
  treeRoot.add(treeUpperWarmLight);

  // 1. Procedural Botanical Fir Needle Textures (Herringbone V-Trough)
  function generateBotanicalPineMaps() {
    const W = 1024, H = 1024;
    const diffCanvas = document.createElement('canvas');
    diffCanvas.width = W; diffCanvas.height = H;
    const ctx = diffCanvas.getContext('2d');

    const normCanvas = document.createElement('canvas');
    normCanvas.width = W; normCanvas.height = H;
    const nCtx = normCanvas.getContext('2d');
    nCtx.fillStyle = 'rgb(128, 128, 255)';
    nCtx.fillRect(0, 0, W, H);

    let seed = 1337;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    function drawTaperedFirNeedle(x0, y0, angle, length, maxWidth, layerDepth, youngTipFactor) {
      const curve = (rand() - 0.5) * 0.14;
      const midAngle = angle + curve * 0.55;
      const endAngle = angle + curve;
      const xMid = x0 + Math.cos(midAngle) * (length * 0.54);
      const yMid = y0 + Math.sin(midAngle) * (length * 0.54);
      const x1 = x0 + Math.cos(endAngle) * length;
      const y1 = y0 + Math.sin(endAngle) * length;
      const nx = -Math.sin(midAngle), ny = Math.cos(midAngle);
      const halfW = maxWidth * 0.5;

      const freshBoost = youngTipFactor * 18;
      const lFactor = 0.36 + 0.64 * layerDepth;
      const baseR = Math.round((14 + freshBoost * 0.4) * lFactor);
      const baseG = Math.round((48 + freshBoost * 0.8) * lFactor);
      const baseB = Math.round((12 + freshBoost * 0.2) * lFactor);
      const midR = Math.round((38 + freshBoost * 0.9) * lFactor);
      const midG = Math.round((106 + freshBoost * 1.4) * lFactor);
      const midB = Math.round((28 + freshBoost * 0.4) * lFactor);
      const tipR = Math.round((86 + freshBoost * 1.5) * lFactor);
      const tipG = Math.round((158 + freshBoost * 1.7) * lFactor);
      const tipB = Math.round((52 + freshBoost * 0.6) * lFactor);

      // AO Shadow Border
      const shW = halfW * 1.32;
      ctx.beginPath();
      ctx.moveTo(x0 - nx * shW * 0.55, y0 - ny * shW * 0.55);
      ctx.quadraticCurveTo(xMid - nx * shW, yMid - ny * shW, x1, y1);
      ctx.quadraticCurveTo(xMid + nx * shW, yMid + ny * shW, x0 + nx * shW * 0.55, y0 + ny * shW * 0.55);
      ctx.closePath();
      ctx.fillStyle = `rgb(${Math.max(4, Math.round(baseR * 0.48))}, ${Math.max(14, Math.round(baseG * 0.48))}, ${Math.max(4, Math.round(baseB * 0.48))})`;
      ctx.fill();

      // Needle Blade Gradient
      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0.0, `rgb(${baseR}, ${baseG}, ${baseB})`);
      grad.addColorStop(0.32, `rgb(${midR}, ${midG}, ${midB})`);
      grad.addColorStop(0.82, `rgb(${Math.min(255, Math.round(midR * 1.18))}, ${Math.min(255, Math.round(midG * 1.18))}, ${Math.min(255, Math.round(midB * 1.12))})`);
      grad.addColorStop(1.0, `rgb(${Math.min(255, tipR)}, ${Math.min(255, tipG)}, ${Math.min(255, tipB)})`);

      ctx.beginPath();
      ctx.moveTo(x0 - nx * halfW * 0.48, y0 - ny * halfW * 0.48);
      ctx.quadraticCurveTo(xMid - nx * halfW, yMid - ny * halfW, x1, y1);
      ctx.quadraticCurveTo(xMid + nx * halfW, yMid + ny * halfW, x0 + nx * halfW * 0.48, y0 + ny * halfW * 0.48);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Normal Map Slopes
      const nLeftX = Math.round(128 - nx * 78), nLeftY = Math.round(128 + ny * 78);
      nCtx.beginPath(); nCtx.moveTo(x0, y0); nCtx.quadraticCurveTo(xMid - nx * halfW * 0.9, yMid - ny * halfW * 0.9, x1, y1); nCtx.closePath();
      nCtx.fillStyle = `rgb(${nLeftX}, ${nLeftY}, 235)`; nCtx.fill();

      const nRightX = Math.round(128 + nx * 78), nRightY = Math.round(128 - ny * 78);
      nCtx.beginPath(); nCtx.moveTo(x0, y0); nCtx.quadraticCurveTo(xMid + nx * halfW * 0.9, yMid + ny * halfW * 0.9, x1, y1); nCtx.closePath();
      nCtx.fillStyle = `rgb(${nRightX}, ${nRightY}, 235)`; nCtx.fill();
    }

    function paintHerringboneShoot(stemX, botY, topY, maxSpreadWidth, densityMultiplier) {
      for (let layer = 0; layer < 5; layer++) {
        const depth = layer / 4;
        const rows = Math.round(68 * densityMultiplier);
        if (layer === 2) {
          const stemGrad = ctx.createLinearGradient(stemX, botY, stemX, topY + 55);
          stemGrad.addColorStop(0.0, '#3d2817'); stemGrad.addColorStop(1.0, '#5c8232');
          ctx.beginPath(); ctx.moveTo(stemX - 6, botY); ctx.lineTo(stemX - 1.5, topY + 60); ctx.lineTo(stemX + 1.5, topY + 60); ctx.lineTo(stemX + 6, botY); ctx.closePath();
          ctx.fillStyle = stemGrad; ctx.fill();
        }
        for (let r = 0; r < rows; r++) {
          const t = r / (rows - 1);
          const y = THREE.MathUtils.lerp(botY - 12, topY + 62, t) + (rand() - 0.5) * 4.5;
          const tipTaper = t < 0.75 ? 0.78 + 0.22 * Math.sin((t / 0.75) * Math.PI * 0.85) : THREE.MathUtils.lerp(0.84, 0.22, (t - 0.75) / 0.25);
          const youngTip = t > 0.65 ? (t - 0.65) / 0.35 : 0;
          const needleLen = (maxSpreadWidth * (0.82 + rand() * 0.30)) * tipTaper * (0.88 + 0.14 * depth);
          const needleW = (9.5 + rand() * 3.0) * (0.95 - t * 0.26);
          const baseSpreadAngle = THREE.MathUtils.lerp(0.68, 0.22, Math.pow(t, 1.35));

          drawTaperedFirNeedle(stemX - 2, y, -Math.PI * 0.5 - baseSpreadAngle, needleLen, needleW, depth, youngTip);
          drawTaperedFirNeedle(stemX + 2, y, -Math.PI * 0.5 + baseSpreadAngle, needleLen, needleW, depth, youngTip);
        }
      }
    }

    paintHerringboneShoot(256, 995, 22, 185, 1.15);
    paintHerringboneShoot(768, 995, 36, 162, 0.95);

    const diffuseTex = new THREE.CanvasTexture(diffCanvas);
    diffuseTex.encoding = THREE.sRGBEncoding;
    const normalTex = new THREE.CanvasTexture(normCanvas);
    return { diffuseTex, normalTex };
  }

  function createBotanicalBoughGeometry() {
    const positions = [], normals = [], uvs = [], colors = [], indices = [];
    let vertexCount = 0;
    const tempPos = new THREE.Vector3(), tempNorm = new THREE.Vector3();

    function addTaperedHerringboneShoot(matrix, width, length, uvHalfOffset, aoBase, aoTip) {
      const profiles = [
        { roll: 0.0, vFold: 0.30, wScale: 1.0 },
        { roll: Math.PI * 0.36, vFold: 0.22, wScale: 0.82 },
        { roll: -Math.PI * 0.36, vFold: 0.22, wScale: 0.82 }
      ];
      const segsY = 4, segsX = 2;

      profiles.forEach((prof) => {
        const startIdx = vertexCount;
        const rotMat = new THREE.Matrix4().makeRotationY(prof.roll);
        const combinedMat = new THREE.Matrix4().multiplyMatrices(matrix, rotMat);
        const normalMat = new THREE.Matrix3().getNormalMatrix(combinedMat);

        for (let iy = 0; iy <= segsY; iy++) {
          const ty = iy / segsY, y = ty * length;
          const droopAndUp = Math.sin(ty * Math.PI) * (-length * 0.04) + Math.pow(ty, 2.2) * (length * 0.09);
          const widthTaper = ty < 0.75 ? 1.0 : THREE.MathUtils.lerp(1.0, 0.32, (ty - 0.75) / 0.25);
          const curW = width * prof.wScale * widthTaper;

          for (let ix = 0; ix <= segsX; ix++) {
            const tx = ix / segsX, x = (tx - 0.5) * curW;
            const vLift = Math.abs(tx - 0.5) * 2.0 * (curW * prof.vFold) + droopAndUp;

            tempPos.set(x, y, vLift).applyMatrix4(combinedMat);
            positions.push(tempPos.x, tempPos.y, tempPos.z);
            tempNorm.set((tx - 0.5) * 0.55, 0.30, 0.82).normalize().applyMatrix3(normalMat).normalize();
            normals.push(tempNorm.x, tempNorm.y, tempNorm.z);

            const uMin = uvHalfOffset + (0.5 - 0.46 * widthTaper) * 0.5;
            const uMax = uvHalfOffset + (0.5 + 0.46 * widthTaper) * 0.5;
            uvs.push(THREE.MathUtils.lerp(uMin, uMax, tx), 0.02 + ty * 0.96);

            const ao = THREE.MathUtils.lerp(aoBase, aoTip, Math.pow(ty, 0.72));
            colors.push(ao, ao, ao);
            vertexCount++;
          }
        }
        for (let iy = 0; iy < segsY; iy++) {
          for (let ix = 0; ix < segsX; ix++) {
            const a = startIdx + iy * (segsX + 1) + ix;
            const b = startIdx + iy * (segsX + 1) + (ix + 1);
            const c = startIdx + (iy + 1) * (segsX + 1) + ix;
            const d = startIdx + (iy + 1) * (segsX + 1) + (ix + 1);
            indices.push(a, b, d, a, d, c);
          }
        }
      });
    }

    function addShootHelper(origin, eulerRot, shootLen, shootWidth, isMainShoot, aoStart, aoEnd) {
      const mat = new THREE.Matrix4();
      mat.compose(origin, new THREE.Quaternion().setFromEuler(eulerRot), new THREE.Vector3(1, 1, 1));
      addTaperedHerringboneShoot(mat, shootWidth, shootLen, isMainShoot ? 0.0 : 0.5, aoStart, aoEnd);
    }

    addShootHelper(new THREE.Vector3(0, 0, 0), new THREE.Euler(0.04, 0, 0), 1.05, 0.36, true, 0.16, 1.0);
    addShootHelper(new THREE.Vector3(-0.02, 0.14, 0.01), new THREE.Euler(0.06, 0.06, 0.88), 0.76, 0.32, false, 0.18, 0.94);
    addShootHelper(new THREE.Vector3(0.02, 0.15, 0.01), new THREE.Euler(0.06, -0.06, -0.88), 0.76, 0.32, false, 0.18, 0.94);
    addShootHelper(new THREE.Vector3(-0.02, 0.42, 0.03), new THREE.Euler(0.08, 0.05, 0.70), 0.64, 0.30, false, 0.28, 0.98);
    addShootHelper(new THREE.Vector3(0.02, 0.43, 0.03), new THREE.Euler(0.08, -0.05, -0.70), 0.64, 0.30, false, 0.28, 0.98);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

  const { diffuseTex, normalTex } = generateBotanicalPineMaps();
  const botanicalPineMat = new THREE.MeshStandardMaterial({
    map: diffuseTex,
    normalMap: normalTex,
    normalScale: new THREE.Vector2(0.85, 0.85),
    alphaTest: 0.14,
    side: THREE.DoubleSide,
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.02
  });

  const pineShaderUniforms = { uTime: { value: 0 } };
  botanicalPineMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = pineShaderUniforms.uTime;
    shader.vertexShader = 'uniform float uTime;\nvarying float vViewDist;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float tipFactor = clamp(position.y, 0.0, 1.0);
      vec4 instWorld = instanceMatrix * vec4(transformed, 1.0);
      transformed.x += sin(uTime * 1.1 + instWorld.x * 0.6) * 0.018 * tipFactor;
      vec4 mvPosTemp = modelViewMatrix * instanceMatrix * vec4(transformed, 1.0);
      vViewDist = -mvPosTemp.z;
    `);
    shader.fragmentShader = 'varying float vViewDist;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float distAlphaScale = 1.45 + smoothstep(7.0, 28.0, vViewDist) * 1.35;
      diffuseColor.a = clamp(diffuseColor.a * distAlphaScale, 0.0, 1.0);
    `);
  };

  // 2. Trunk & Boughs Construction
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.92 });
  const trunkMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.65, 16.0, 14), barkMat);
  trunkMesh.position.y = 8.0;
  trunkMesh.castShadow = true;
  treeRoot.add(trunkMesh);

  const boughTransforms = [];
  const outerTipPositions = [];
  const innerPocketPositions = [];
  const NUM_WHORLS = 42;
  const MIN_Y = 1.05, MAX_Y = 16.2;

  let seed = 42069;
  const tRand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  for (let w = 0; w < NUM_WHORLS; w++) {
    const hFrac = w / (NUM_WHORLS - 1);
    const whorlY = MIN_Y + hFrac * (MAX_Y - MIN_Y);
    const baseMaxRadius = Math.pow(1.0 - hFrac, 1.04) * 5.35 + 0.14;
    const numLimbs = Math.max(6, Math.round(22 * (1.0 - hFrac * 0.72)));
    const whorlAngleOffset = w * 2.399963;

    for (let l = 0; l < numLimbs; l++) {
      const azimuth = whorlAngleOffset + (l / numLimbs) * Math.PI * 2 + (tRand() - 0.5) * 0.16;
      const limbReach = baseMaxRadius * (0.76 + tRand() * 0.38);
      const stepsAlongLimb = Math.max(2, Math.round(3 + (1.0 - hFrac) * 6.0));

      for (let s = 0; s < stepsAlongLimb; s++) {
        const rFrac = (s + 0.20) / stepsAlongLimb;
        const rDist = rFrac * limbReach;
        const bx = Math.cos(azimuth) * rDist;
        const bz = Math.sin(azimuth) * rDist;
        const by = whorlY - Math.sin(rFrac * Math.PI * 0.82) * (1.0 - hFrac) * 0.42;

        boughTransforms.push({
          pos: new THREE.Vector3(bx, by, bz),
          azimuth,
          pitch: THREE.MathUtils.lerp(Math.PI * 0.52, Math.PI * 0.18, Math.pow(hFrac, 1.12)),
          roll: (tRand() - 0.5) * 0.28,
          scale: 0.92,
          exposure: 0.85
        });

        if (s >= stepsAlongLimb - 2) {
          outerTipPositions.push({ pos: new THREE.Vector3(bx, by, bz), azimuth, hFrac, radius: rDist });
          innerPocketPositions.push({ pos: new THREE.Vector3(bx * 0.94, by, bz * 0.94), azimuth, hFrac, radius: rDist });
        }
      }
    }
  }

  const botanicalBoughGeo = createBotanicalBoughGeometry();
  const giantTreeBoughsInst = new THREE.InstancedMesh(botanicalBoughGeo, botanicalPineMat, boughTransforms.length);
  giantTreeBoughsInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const instCol = new THREE.Color();
  const qYaw = new THREE.Quaternion(), qPitch = new THREE.Quaternion(), qRoll = new THREE.Quaternion();

  for (let i = 0; i < boughTransforms.length; i++) {
    const bt = boughTransforms[i];
    dummy.position.copy(bt.pos);
    qYaw.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -bt.azimuth);
    qPitch.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -bt.pitch);
    qRoll.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bt.roll);
    dummy.quaternion.copy(qYaw).multiply(qPitch).multiply(qRoll);
    dummy.scale.setScalar(bt.scale);
    dummy.updateMatrix();
    giantTreeBoughsInst.setMatrixAt(i, dummy.matrix);
  }
  treeRoot.add(giantTreeBoughsInst);

  // 3. Ornaments & Lights Instancing (Baubles, Bows, LEDs, Star)
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.9, roughness: 0.16, envMap: metallicEnvMap });
  const baubleGeo = new THREE.SphereGeometry(0.17, 18, 18);
  const baubleMat = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.86, roughness: 0.11, envMap: metallicEnvMap });
  const baubleInst = new THREE.InstancedMesh(baubleGeo, baubleMat, 900);

  for (let i = 0; i < 900; i++) {
    const tip = outerTipPositions[i % outerTipPositions.length];
    dummy.position.set(Math.cos(tip.azimuth) * tip.radius * 0.95, tip.pos.y, Math.sin(tip.azimuth) * tip.radius * 0.95);
    dummy.scale.setScalar(0.9);
    dummy.updateMatrix();
    baubleInst.setMatrixAt(i, dummy.matrix);
  }
  treeRoot.add(baubleInst);

  // 4. Star Topper
  const starTopperGroup = new THREE.Group();
  starTopperGroup.position.set(0, 17.08, 0);
  const starGeo = new THREE.ConeGeometry(0.5, 0.8, 5);
  const starMesh = new THREE.Mesh(starGeo, goldMat);
  starTopperGroup.add(starMesh);
  treeRoot.add(starTopperGroup);

  return { treeRoot, treeCoreWarmLight };
}