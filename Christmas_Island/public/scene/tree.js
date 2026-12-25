window.createDecoratedTree = function ({
  THREE,
  scene,
  renderer,
  metallicEnvMap,
  quality = 'high',
  position = { x: 0, y: 0, z: 0 }
}) {
  function createBotanicalBoughGeometry() {
    // Full snowy branch photograph on every curved card. No two-column atlas.
    // Match the accepted forest card proportions. Lateral branches retain canopy
    // width without stretching one photograph three times wider than its source.
    const positions=[],uvs=[],colors=[],indices=[];
    const shoots=[[1.05,0,0,0],[.82,.12,.75,.08],[.82,.12,-.75,-.08],[.60,.43,.60,.16],[.60,.43,-.60,-.16],[.88,.07,.04,1.1]];
    for(const [length,offset,splay,roll] of shoots) {
      const base=positions.length/3;
      for(let iy=0;iy<=3;iy++)for(let ix=0;ix<=1;ix++) {
        const u=iy/3,v=ix,x=(v-.5)*length*.47;
        const lift=Math.sin(u*Math.PI)*-.035+u*u*.08;
        const xx=x*Math.cos(roll)-lift*Math.sin(roll),yy=u*length;
        positions.push(xx*Math.cos(splay)-yy*Math.sin(splay),offset+xx*Math.sin(splay)+yy*Math.cos(splay),x*Math.sin(roll)+lift*Math.cos(roll));
        uvs.push(u,1-v); // Forest source: horizontal stem (left) to tip (right).
        const ao=.66+u*.34;colors.push(ao,ao,ao);
        if(iy<3&&ix<1){const n=base+iy*2+ix;indices.push(n,n+1,n+3,n,n+3,n+2);}
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
    return geo;
  }
  const pineDiffuseMap=window.WinterDetail.textures.fir;
  if(!pineDiffuseMap)throw new Error('Thiếu ảnh cành thông phủ tuyết');
  const pineNormalMap=null;
  const botanicalBoughGeo=createBotanicalBoughGeometry();

  const pineShaderUniforms = { uTime: { value: 0 } };
  // Use true RGBA alpha channel from `map` (no `alphaToCoverage` white stipple, no `envMap` white washout)
  const botanicalPineMat = new THREE.MeshStandardMaterial({
    map: pineDiffuseMap,
    emissiveMap: pineDiffuseMap,
    normalMap: pineNormalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    emissive: 0x1d3b12,
    emissiveIntensity: 0.42
  });

  botanicalPineMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = pineShaderUniforms.uTime;
    shader.vertexShader =
      `
      uniform float uTime;
      varying float vCanopyExposure;
      varying float vViewDist;
      varying float vSnow;
    ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float tipFactor = clamp(position.y, 0.0, 1.0);
      vec4 instWorld = instanceMatrix * vec4(transformed, 1.0);
      float breeze = sin(uTime * 1.1 + instWorld.x * 0.6 + instWorld.z * 0.6 + instWorld.y * 0.4) * 0.018 * tipFactor;
      transformed.x += breeze;
      transformed.z += breeze * 0.7;
      vCanopyExposure = vColor.r;
      vSnow = abs(normalize(mat3(instanceMatrix) * normal).y) * smoothstep(.29,.80,vColor.r);
      vec4 mvPosTemp = modelViewMatrix * instanceMatrix * vec4(transformed, 1.0);
      vViewDist = -mvPosTemp.z;
      `
    );

    shader.fragmentShader =
      `
      varying float vCanopyExposure;
      varying float vViewDist;
      varying float vSnow;
    ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      #include <map_fragment>
      // Keep needle alpha solid across all mipmap distances while keeping 0-alpha gaps sharp & spiky
      float distAlphaScale = 1.45 + smoothstep(7.0, 28.0, vViewDist) * 1.35;
      diffuseColor.a = clamp(diffuseColor.a * distAlphaScale, 0.0, 1.0);
      // Preserve the photographed needles and add frost where branch cards face upward.
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      float creviceAO = smoothstep(0.05, 0.88, vCanopyExposure);
      diffuseColor.rgb *= mix(0.72, 1.28, creviceAO);
      // Warm golden fairy-light bounce illuminating the lush green needles
      vec3 warmFairyBounce = vec3(1.0, 0.82, 0.42) * smoothstep(0.30, 0.98, vCanopyExposure) * 0.31;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.30, 0.94), smoothstep(0.65, 1.0, vCanopyExposure) * 0.42) * (vec3(1.0) + warmFairyBounce);
      float flurry = sin(vUv.x*36.0 + sin(vUv.y*19.0)) * cos(vUv.y*26.0);
      float drift = smoothstep(.38,.80,vSnow + flurry*.13);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.78,.88,.98),drift*.80);
      `
    );
  };

  /* =========================================================================
   * 3. CONSTRUCT THE GIANT BOTANICAL CHRISTMAS TREE (AUTHENTIC CONICAL TIERED FIR)
   * ========================================================================= */
  const treeRoot = new THREE.Group();
  treeRoot.position.set(position.x, position.y, position.z);
  scene.add(treeRoot);

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.92 });
  const trunkMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.65, 16.0, 14), barkMat);
  trunkMesh.position.y = 8.0;
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  treeRoot.add(trunkMesh);

  const boughTransforms = [];
  const outerTipPositions = [];
  const innerPocketPositions = [];

  let seed = 42069;
  const tRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const NUM_WHORLS = 42;
  const MIN_Y = 1.05; // Leaves space at bottom for the overflowing pile of gifts tucked right under the lowest branches
  const MAX_Y = 16.2;

  for (let w = 0; w < NUM_WHORLS; w++) {
    const hFrac = w / (NUM_WHORLS - 1);
    const whorlY = MIN_Y + hFrac * (MAX_Y - MIN_Y);
    // Authentic Nordmann Fir silhouette like Photo 2: conical taper with natural irregular branch leaders jutting out
    const tierWave = 0.90 + 0.16 * Math.sin(w * 2.15 + 0.4);
    const baseMaxRadius = (Math.pow(1.0 - hFrac, 1.04) * 5.35 + 0.14) * tierWave;
    const numLimbs = Math.max(6, Math.round(22 * (1.0 - hFrac * 0.72)));
    const whorlAngleOffset = w * 2.399963;

    for (let l = 0; l < numLimbs; l++) {
      const azimuth = whorlAngleOffset + (l / numLimbs) * Math.PI * 2 + (tRand() - 0.5) * 0.16;
      // Natural variation in limb length so pointed branch tips jut out organically like Photo 2
      const limbReach = baseMaxRadius * (0.76 + tRand() * 0.38);
      const stepsAlongLimb = Math.max(2, Math.round(3 + (1.0 - hFrac) * 6.0));

      for (let s = 0; s < stepsAlongLimb; s++) {
        const rFrac = (s + 0.20) / stepsAlongLimb;
        const rDist = rFrac * limbReach;
        const gravitySag = Math.sin(rFrac * Math.PI * 0.82) * (1.0 - hFrac) * 0.42;
        const tipUpCurl = Math.pow(rFrac, 2.8) * 0.30;

        const bx = Math.cos(azimuth) * rDist;
        const bz = Math.sin(azimuth) * rDist;
        const by = whorlY - gravitySag + tipUpCurl + (tRand() - 0.5) * 0.08;

        const pitchFromVertical =
          THREE.MathUtils.lerp(Math.PI * 0.52, Math.PI * 0.18, Math.pow(hFrac, 1.12)) -
          Math.pow(rFrac, 2.2) * 0.22 +
          (tRand() - 0.5) * 0.08;

        const clusterScale =
          (0.78 + 0.48 * Math.sin(rFrac * Math.PI * 0.85)) *
          (1.14 - hFrac * 0.58) *
          (0.92 + tRand() * 0.22);

        const fanCount = rFrac > 0.32 && s < stepsAlongLimb - 1 ? 2 : 1;
        for (let f = 0; f < fanCount; f++) {
          const fanYaw = fanCount === 1 ? 0 : (f === 0 ? -0.32 : 0.32) + (tRand() - 0.5) * 0.10;
          const lateralSpread = fanCount === 1 ? 0 : (f === 0 ? -0.16 : 0.16) * rFrac;
          const perpX = -Math.sin(azimuth) * lateralSpread;
          const perpZ = Math.cos(azimuth) * lateralSpread;
          const radialExposure = THREE.MathUtils.clamp(0.24 + rFrac * 0.76, 0.22, 1.0);

          boughTransforms.push({
            pos: new THREE.Vector3(bx + perpX, by, bz + perpZ),
            azimuth: azimuth + fanYaw,
            pitch: pitchFromVertical,
            roll: (tRand() - 0.5) * 0.28,
            scale: clusterScale,
            exposure: radialExposure
          });
        }

        if (s >= stepsAlongLimb - 2 && hFrac < 0.86) {
          innerPocketPositions.push({
            pos: new THREE.Vector3(bx * 0.94, by - 0.04, bz * 0.94),
            azimuth,
            hFrac,
            radius: rDist
          });
        }

        if (s >= stepsAlongLimb - 2) {
          const tipExtend = s === stepsAlongLimb - 1 ? 0.52 : 0.22;
          outerTipPositions.push({
            pos: new THREE.Vector3(bx + Math.cos(azimuth) * tipExtend, by + 0.04, bz + Math.sin(azimuth) * tipExtend),
            azimuth,
            hFrac,
            radius: rDist + tipExtend
          });
        }
      }
    }
  }

  // Crisp pointed crown top leader shoots (16.0m -> 17.0m)
  for (let c = 0; c < 26; c++) {
    const cf = c / 26;
    const ca = c * 2.4;
    boughTransforms.push({
      pos: new THREE.Vector3(Math.cos(ca) * 0.08 * (1 - cf), 16.0 + cf * 0.95, Math.sin(ca) * 0.08 * (1 - cf)),
      azimuth: ca,
      pitch: 0.08 + (1 - cf) * 0.20,
      roll: 0,
      scale: 0.52 * (1 - cf * 0.52),
      exposure: 0.96
    });
  }

  const giantTreeBoughsInst = new THREE.InstancedMesh(botanicalBoughGeo, botanicalPineMat, boughTransforms.length);
  giantTreeBoughsInst.castShadow = true;
  giantTreeBoughsInst.receiveShadow = false;

  const dummy = new THREE.Object3D();
  const instCol = new THREE.Color();
  const qYaw = new THREE.Quaternion();
  const qPitch = new THREE.Quaternion();
  const qRoll = new THREE.Quaternion();
  const axisY = new THREE.Vector3(0, 1, 0);
  const axisZ = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i < boughTransforms.length; i++) {
    const bt = boughTransforms[i];
    dummy.position.copy(bt.pos);
    qYaw.setFromAxisAngle(axisY, -bt.azimuth);
    qPitch.setFromAxisAngle(axisZ, -bt.pitch);
    qRoll.setFromAxisAngle(axisY, bt.roll);
    dummy.quaternion.copy(qYaw).multiply(qPitch).multiply(qRoll);
    dummy.scale.setScalar(bt.scale);
    dummy.updateMatrix();
    giantTreeBoughsInst.setMatrixAt(i, dummy.matrix);

    const exp = bt.exposure;
    instCol.setRGB(exp * 0.95, exp * 1.0, exp * 0.92);
    giantTreeBoughsInst.setColorAt(i, instCol);
  }
  treeRoot.add(giantTreeBoughsInst);

  /* =========================================================================
   * 4. MAXIMALIST LUXURY CHRISTMAS TREE DECORATIONS (MATCHING PHOTO 2 `image_854f5b.jpg`)
   *    4.1 Wide Wavy Golden-Champagne Mesh Ribbon Garlands (7 Draped Tiers)
   *    4.2 Glossy & Velvet Ruby-Red Baubles + Champagne-Silver & Pearl-Gold Baubles
   *    4.3 Candy-Striped Red/White/Gold Baubles (Signature detail in Photo 2)
   *    4.4 Vertical Fluted Teardrop / Finial Ornaments in Silver, Gold & Red
   *    4.5 Hanging Red & Frosted Mini-Tree Ornaments + Decorated Holiday Bells
   *    4.6 Frosted Pinecones & Classic Red-White Candy Canes
   *    4.7 3,800 Warm-White Fairy String Lights with Soft Glowing Halos
   *    4.8 Classic 5-Pointed Gold Filigree Star Topper (Matching Photo 2)
   * ========================================================================= */
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xb45309,
    emissiveIntensity: 0.28,
    metalness: 0.90,
    roughness: 0.16,
    envMap: metallicEnvMap,
    envMapIntensity: 1.65
  });

  // Deterministic surface placement helper so thousands of ornaments spread evenly across the entire canopy without colliding
  function getCanopyPlacement(index, totalCount, radialFactor, yOffset) {
    const baseIdx = (index * 17 + Math.floor(index / outerTipPositions.length) * 31) % outerTipPositions.length;
    const tip = outerTipPositions[baseIdx];
    // Golden-angle sub-jitter around the branch cluster so every ornament gets its own spot
    const pass = Math.floor(index / outerTipPositions.length);
    const angleJitter = ((index * 1.61803398875) % 1.0 - 0.5) * 0.28 + pass * 0.11;
    const heightJitter = (((index * 2.71828) % 1.0) - 0.5) * 0.22;

    const a = tip.azimuth + angleJitter;
    const r = Math.max(0.18, tip.radius * radialFactor);
    const y = THREE.MathUtils.clamp(tip.pos.y + yOffset + heightJitter, 1.15, 16.35);

  return {
    x: Math.cos(a) * r,
    y,
    z: Math.sin(a) * r,
    azimuth: a,
    hFrac: tip.hFrac,
    radius: r
  };
}

// 4.1 Wide Golden-Champagne Woven Ribbon Garlands draping across the tree (Dual-layer 10-tier luxury wrap!)
function createGoldenRibbonTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');

  // Shimmering champagne-gold mesh base
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, '#f59e0b');
  grad.addColorStop(0.12, '#fef08a');
  grad.addColorStop(0.50, '#fbbf24');
  grad.addColorStop(0.88, '#fef08a');
  grad.addColorStop(1.0, '#d97706');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 64);

  // Metallic wired edge borders + diagonal woven mesh threads
  g.strokeStyle = 'rgba(255, 252, 220, 0.85)';
  g.lineWidth = 3;
  g.strokeRect(0, 2, 256, 60);

  g.strokeStyle = 'rgba(180, 110, 10, 0.35)';
  g.lineWidth = 1.5;
  for (let x = -64; x < 320; x += 12) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 48, 64);
    g.stroke();
    g.beginPath();
    g.moveTo(x + 48, 0);
    g.lineTo(x, 64);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(36, 1);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function buildDrapedRibbonGarlandGeometry() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vOffset = 0;

  const strands = [
    { turns: 9.5, startY: 1.55, heightSpan: 13.8, halfWidth: 0.21, phase: 0.0 },
    { turns: 7.5, startY: 1.95, heightSpan: 13.0, halfWidth: 0.16, phase: Math.PI }
  ];
  const steps = 680;

  strands.forEach((strand) => {
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const h = strand.startY + t * strand.heightSpan;
      const hFrac = (h - MIN_Y) / (MAX_Y - MIN_Y);
      const angle = t * Math.PI * 2 * strand.turns + strand.phase;

      // Organic swag scallops & crinkled ribbon fold waves
      const swag = Math.sin(angle * 5.0) * 0.22 * (1.0 - hFrac * 0.45);
      const rippleR = Math.sin(angle * 13.0) * 0.08 + Math.cos(angle * 7.0) * 0.06;
      const tierWave = 0.92 + 0.12 * Math.sin(hFrac * 40.0);
      const baseR = (Math.pow(1.0 - hFrac, 1.04) * 5.22 + 0.22) * tierWave * (0.95 - hFrac * 0.04) + rippleR;

      const cx = Math.cos(angle) * baseR;
      const cy = h + swag;
      const cz = Math.sin(angle) * baseR;

      const twist = Math.sin(angle * 6.0) * 0.35 + 0.25;
      const wScale = strand.halfWidth * (1.06 - hFrac * 0.38);
      const offY = Math.cos(twist) * wScale;
      const offR = Math.sin(twist) * wScale;

      const nx = Math.cos(angle);
      const nz = Math.sin(angle);

      positions.push(cx - nx * offR, cy - offY, cz - nz * offR);
      positions.push(cx + nx * offR, cy + offY, cz + nz * offR);

      normals.push(nx, 0.35, nz);
      normals.push(nx, 0.35, nz);

      uvs.push(t * 36, 0);
      uvs.push(t * 36, 1);

      if (i < steps) {
        const a = vOffset + i * 2;
        const b = vOffset + i * 2 + 1;
        const c = vOffset + (i + 1) * 2;
        const d = vOffset + (i + 1) * 2 + 1;
        indices.push(a, b, d, a, d, c);
      }
    }
    vOffset += (steps + 1) * 2;
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const ribbonTex = createGoldenRibbonTexture();
const ribbonGarlandMat = new THREE.MeshStandardMaterial({
  map: ribbonTex,
  color: 0xfff0b3,
  emissive: 0xd97706,
  emissiveIntensity: 0.52,
  metalness: 0.72,
  roughness: 0.22,
  envMap: metallicEnvMap,
  envMapIntensity: 1.5,
  side: THREE.DoubleSide
});
const ribbonGarlandMesh = new THREE.Mesh(buildDrapedRibbonGarlandGeometry(), ribbonGarlandMat);
ribbonGarlandMesh.castShadow = true;
treeRoot.add(ribbonGarlandMesh);

// 4.2 Plush Velvet & Frosted Matte Spheres (560 Ornaments in Deep Red, Frosted Champagne-White, Warm Gold)
const velvetGeo = new THREE.SphereGeometry(0.22, 20, 20);
const velvetMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0x2a1205,
  emissiveIntensity: 0.35,
  roughness: 0.58,
  metalness: 0.22,
  envMap: metallicEnvMap,
  envMapIntensity: 0.85
});
const velvetCount = Math.max(1, Math.round(560 * (quality === 'low' ? .18 : .45)));
const velvetInst = new THREE.InstancedMesh(velvetGeo, velvetMat, velvetCount);
const velvetPalette = [0xdc2626, 0xb91c1c, 0xfef3c7, 0xf5f0e6, 0x991b1b, 0xfde68a, 0xe11d48];

for (let i = 0; i < velvetCount; i++) {
  const p = innerPocketPositions[(i * 5) % innerPocketPositions.length];
  const passAngle = (i * 0.618) % 0.24 - 0.12;
  const rad = p.radius * (0.94 + (i % 3) * 0.04);
  const a = p.azimuth + passAngle;
  const s = (0.88 + (i % 5) * 0.14) * (1.16 - p.hFrac * 0.45);
  dummy.position.set(Math.cos(a) * rad, p.pos.y - 0.04 + ((i % 5) - 2) * 0.04, Math.sin(a) * rad);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.setScalar(s);
  dummy.updateMatrix();
  velvetInst.setMatrixAt(i, dummy.matrix);
  instCol.setHex(velvetPalette[i % velvetPalette.length]);
  velvetInst.setColorAt(i, instCol);
}
treeRoot.add(velvetInst);

// 4.3 Glossy Metallic Baubles (1,280 Ornaments in Ruby Red, Champagne Silver, Pearl White, Warm Gold)
const baubleGeo = new THREE.SphereGeometry(0.17, 18, 18);
const baubleMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0x331806,
  emissiveIntensity: 0.32,
  metalness: 0.86,
  roughness: 0.11,
  envMap: metallicEnvMap,
  envMapIntensity: 1.75
});
// Cap + thin golden hanging hook combined into one geometry
const capCylinder = new THREE.CylinderGeometry(0.036, 0.042, 0.052, 8);
const hookWire = new THREE.CylinderGeometry(0.006, 0.006, 0.14, 6);
hookWire.translate(0, 0.08, 0);
const capGeo = new THREE.BufferGeometry();
{
  const cPos = capCylinder.attributes.position;
  const hPos = hookWire.attributes.position;
  const cNorm = capCylinder.attributes.normal;
  const hNorm = hookWire.attributes.normal;
  const cIdx = capCylinder.index;
  const hIdx = hookWire.index;
  const posArr = [];
  const normArr = [];
  const idxArr = [];
  for (let i = 0; i < cPos.count; i++) {
    posArr.push(cPos.getX(i), cPos.getY(i), cPos.getZ(i));
    normArr.push(cNorm.getX(i), cNorm.getY(i), cNorm.getZ(i));
  }
  for (let i = 0; i < cIdx.count; i++) idxArr.push(cIdx.getX(i));
  const off = cPos.count;
  for (let i = 0; i < hPos.count; i++) {
    posArr.push(hPos.getX(i), hPos.getY(i), hPos.getZ(i));
    normArr.push(hNorm.getX(i), hNorm.getY(i), hNorm.getZ(i));
  }
  for (let i = 0; i < hIdx.count; i++) idxArr.push(hIdx.getX(i) + off);
  capGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  capGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
  capGeo.setIndex(idxArr);
}

const baublePalette = [0xef4444, 0xfafaf9, 0xdc2626, 0xfef08a, 0xf5f5f4, 0xb91c1c, 0xfbbf24, 0xffe4e6, 0x22c55e];
const baubleCount = Math.max(1, Math.round(1280 * (quality === 'low' ? .18 : .45)));
const baubleInst = new THREE.InstancedMesh(baubleGeo, baubleMat, baubleCount);
const baubleCapInst = new THREE.InstancedMesh(capGeo, goldMat, baubleCount);

for (let i = 0; i < baubleCount; i++) {
  const radPull = 0.86 + (i % 5) * 0.032;
  const p = getCanopyPlacement(i, baubleCount, radPull, -0.10);
  const scale = (0.85 + (i % 5) * 0.14) * (1.14 - p.hFrac * 0.40);

  dummy.position.set(p.x, p.y, p.z);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  baubleInst.setMatrixAt(i, dummy.matrix);

  instCol.setHex(baublePalette[i % baublePalette.length]);
  baubleInst.setColorAt(i, instCol);

  dummy.position.set(p.x, p.y + 0.17 * scale, p.z);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  baubleCapInst.setMatrixAt(i, dummy.matrix);
}
treeRoot.add(baubleInst, baubleCapInst);

// 4.4 Candy-Striped Red/White/Gold Ornaments (380 Ornaments)
function createStripedBaubleTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#dc2626';
  g.fillRect(0, 0, 256, 256);

  const bands = [
    { y: 36, h: 16, col: '#ffffff' },
    { y: 56, h: 10, col: '#fde047' },
    { y: 92, h: 24, col: '#ffffff' },
    { y: 122, h: 16, col: '#fde047' },
    { y: 142, h: 24, col: '#ffffff' },
    { y: 192, h: 16, col: '#ffffff' },
    { y: 212, h: 10, col: '#fde047' }
  ];
  bands.forEach((b) => {
    g.fillStyle = b.col;
    g.fillRect(0, b.y, 256, b.h);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

const stripedBaubleMat = new THREE.MeshStandardMaterial({
  map: createStripedBaubleTexture(),
  emissive: 0x3b1206,
  emissiveIntensity: 0.28,
  metalness: 0.58,
  roughness: 0.18,
  envMap: metallicEnvMap,
  envMapIntensity: 1.45
});
const stripedCount = Math.max(1, Math.round(380 * (quality === 'low' ? .18 : .45)));
const stripedInst = new THREE.InstancedMesh(baubleGeo, stripedBaubleMat, stripedCount);
for (let i = 0; i < stripedCount; i++) {
  const p = getCanopyPlacement(i + 300, stripedCount, 0.93, -0.09);
  const scale = (0.94 + (i % 4) * 0.13) * (1.14 - p.hFrac * 0.38);
  dummy.position.set(p.x, p.y, p.z);
  dummy.rotation.set((i % 3 - 1) * 0.12, i * 0.7, (i % 3 - 1) * 0.12);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  stripedInst.setMatrixAt(i, dummy.matrix);
}
treeRoot.add(stripedInst);

// 4.5 Vertical Fluted Teardrop / Finial Drop Ornaments (380 Ornaments in Silver, Gold & Crimson)
const finialGeo = new THREE.SphereGeometry(0.155, 24, 16);
const fPos = finialGeo.attributes.position;
for (let i = 0; i < fPos.count; i++) {
  const x = fPos.getX(i);
  const y = fPos.getY(i);
  const z = fPos.getZ(i);
  const angle = Math.atan2(z, x);
  const rib = 1.0 + 0.15 * Math.cos(angle * 12.0);
  const yNorm = y / 0.155;
  const taper = 1.0 - 0.35 * Math.pow(Math.abs(yNorm), 1.6);
  fPos.setXYZ(i, x * rib * taper, y * 1.68, z * rib * taper);
}
finialGeo.computeVertexNormals();

const finialCount = Math.max(1, Math.round(380 * (quality === 'low' ? .18 : .45)));
const finialInst = new THREE.InstancedMesh(finialGeo, baubleMat, finialCount);
const finialPalette = [0xfafaf9, 0xfef08a, 0xef4444, 0xe7e5e4, 0xfbbf24, 0xdc2626];
for (let i = 0; i < finialCount; i++) {
  const p = getCanopyPlacement(i + 700, finialCount, 0.95, -0.15);
  const scale = (0.88 + (i % 3) * 0.15) * (1.12 - p.hFrac * 0.36);
  dummy.position.set(p.x, p.y, p.z);
  dummy.rotation.set(0, i * 0.5, 0);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  finialInst.setMatrixAt(i, dummy.matrix);
  instCol.setHex(finialPalette[i % finialPalette.length]);
  finialInst.setColorAt(i, instCol);
}
treeRoot.add(finialInst);

// 4.6 Tiered Mini-Tree Hanging Ornaments (280 Ornaments in Red, Frosted White & Gold)
const miniTreePart1 = new THREE.ConeGeometry(0.145, 0.16, 6);
miniTreePart1.translate(0, -0.08, 0);
const miniTreePart2 = new THREE.ConeGeometry(0.115, 0.14, 6);
miniTreePart2.translate(0, 0.02, 0);
const miniTreePart3 = new THREE.ConeGeometry(0.085, 0.12, 6);
miniTreePart3.translate(0, 0.10, 0);
const miniTreeGeo = new THREE.BufferGeometry();
{
  const parts = [miniTreePart1, miniTreePart2, miniTreePart3];
  const pos = [];
  const norm = [];
  const idx = [];
  let vOff = 0;
  parts.forEach((g) => {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const ix = g.index;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      norm.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + vOff);
    vOff += p.count;
  });
  miniTreeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  miniTreeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  miniTreeGeo.setIndex(idx);
}
const miniTreeMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0x2d1205,
  emissiveIntensity: 0.25,
  roughness: 0.38,
  metalness: 0.28,
  envMap: metallicEnvMap,
  envMapIntensity: 0.9
});
const miniTreeCount = Math.max(1, Math.round(280 * (quality === 'low' ? .18 : .45)));
const miniTreeInst = new THREE.InstancedMesh(miniTreeGeo, miniTreeMat, miniTreeCount);
const miniTreeColors = [0xef4444, 0xdc2626, 0xffffff, 0xfde047, 0x22c55e];
for (let i = 0; i < miniTreeCount; i++) {
  const p = getCanopyPlacement(i + 1150, miniTreeCount, 0.94, -0.10);
  const scale = (0.98 + (i % 3) * 0.14) * (1.10 - p.hFrac * 0.34);
  dummy.position.set(p.x, p.y, p.z);
  dummy.rotation.set(0, -p.azimuth + Math.PI * 0.5, 0);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  miniTreeInst.setMatrixAt(i, dummy.matrix);
  instCol.setHex(miniTreeColors[i % miniTreeColors.length]);
  miniTreeInst.setColorAt(i, instCol);
}
treeRoot.add(miniTreeInst);

// 4.7 Sculpted 3D Pinecones (260) & Flared Holiday Bells (280)
const pineconeGeo = new THREE.ConeGeometry(0.115, 0.27, 7, 4);
const pcPos = pineconeGeo.attributes.position;
for (let i = 0; i < pcPos.count; i++) {
  const py = pcPos.getY(i);
  const scaleRing = 1.0 + (i % 2 === 0 ? 0.22 : -0.1);
  pcPos.setX(i, pcPos.getX(i) * scaleRing);
  pcPos.setZ(i, pcPos.getZ(i) * scaleRing);
  pcPos.setY(i, py);
}
pineconeGeo.computeVertexNormals();

const pineconeMat = new THREE.MeshStandardMaterial({
  color: 0x855832,
  emissive: 0x281508,
  emissiveIntensity: 0.25,
  roughness: 0.72,
  metalness: 0.16
});
const pineconeCount = Math.max(1, Math.round(260 * (quality === 'low' ? .18 : .45)));
const pineconeInst = new THREE.InstancedMesh(pineconeGeo, pineconeMat, pineconeCount);

for (let i = 0; i < pineconeCount; i++) {
  const p = getCanopyPlacement(i + 1500, pineconeCount, 0.90, -0.06);
  const s = 0.88 + (i % 3) * 0.16;
  dummy.position.set(p.x, p.y, p.z);
  dummy.rotation.set(Math.PI + (i % 5) * 0.08, i * 1.2, (i % 3 - 1) * 0.15);
  dummy.scale.setScalar(s);
  dummy.updateMatrix();
  pineconeInst.setMatrixAt(i, dummy.matrix);
}
treeRoot.add(pineconeInst);

// Flared Holiday Bells in Porcelain White, Festive Red & Warm Gold
const bellGeo = new THREE.CylinderGeometry(0.038, 0.14, 0.21, 14, 3, false);
const bPos = bellGeo.attributes.position;
for (let i = 0; i < bPos.count; i++) {
  const y = bPos.getY(i);
  const flare = y < -0.03 ? 1.24 : (y > 0.04 ? 0.72 : 0.92);
  bPos.setX(i, bPos.getX(i) * flare);
  bPos.setZ(i, bPos.getZ(i) * flare);
}
bellGeo.computeVertexNormals();
const bellMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0x3a1c06,
  emissiveIntensity: 0.30,
  metalness: 0.72,
  roughness: 0.18,
  envMap: metallicEnvMap,
  envMapIntensity: 1.5
});
const bellCount = Math.max(1, Math.round(280 * (quality === 'low' ? .18 : .45)));
const bellInst = new THREE.InstancedMesh(bellGeo, bellMat, bellCount);
const bellPalette = [0xfde047, 0xffffff, 0xef4444, 0xfbbf24];
for (let i = 0; i < bellCount; i++) {
  const p = getCanopyPlacement(i + 1850, bellCount, 0.95, -0.10);
  dummy.position.set(p.x, p.y, p.z);
  dummy.rotation.set((i % 3 - 1) * 0.14, i, (i % 2 === 0 ? 1 : -1) * 0.16);
  dummy.scale.setScalar(1.02 - p.hFrac * 0.32);
  dummy.updateMatrix();
  bellInst.setMatrixAt(i, dummy.matrix);
  instCol.setHex(bellPalette[i % bellPalette.length]);
  bellInst.setColorAt(i, instCol);
}
treeRoot.add(bellInst);

// 4.7b NEW: 3D Velvet Red & Gold Ribbon Bows tied onto Branch Tips (340 Ornaments)
const bowLeftLoop = new THREE.TorusGeometry(0.095, 0.032, 7, 14);
bowLeftLoop.scale(1.25, 0.85, 0.7);
bowLeftLoop.rotateZ(0.25);
bowLeftLoop.translate(-0.09, 0.02, 0);

const bowRightLoop = new THREE.TorusGeometry(0.095, 0.032, 7, 14);
bowRightLoop.scale(1.25, 0.85, 0.7);
bowRightLoop.rotateZ(-0.25);
bowRightLoop.translate(0.09, 0.02, 0);

const bowKnot = new THREE.SphereGeometry(0.042, 8, 8);
const bowTailL = new THREE.BoxGeometry(0.045, 0.19, 0.015);
bowTailL.rotateZ(0.32);
bowTailL.translate(-0.055, -0.10, 0);
const bowTailR = new THREE.BoxGeometry(0.045, 0.19, 0.015);
bowTailR.rotateZ(-0.32);
bowTailR.translate(0.055, -0.10, 0);

const treeBowGeo = new THREE.BufferGeometry();
{
  const parts = [bowLeftLoop, bowRightLoop, bowKnot, bowTailL, bowTailR];
  const pos = [];
  const norm = [];
  const idx = [];
  let vOff = 0;
  parts.forEach((g) => {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const ix = g.index;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      norm.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + vOff);
    vOff += p.count;
  });
  treeBowGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  treeBowGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  treeBowGeo.setIndex(idx);
}
const treeBowMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0x3b0d0c,
  emissiveIntensity: 0.35,
  roughness: 0.36,
  metalness: 0.35,
  envMap: metallicEnvMap,
  envMapIntensity: 1.1
});
const treeBowCount = Math.max(1, Math.round(340 * (quality === 'low' ? .18 : .45)));
const treeBowInst = new THREE.InstancedMesh(treeBowGeo, treeBowMat, treeBowCount);
const treeBowPalette = [0xef4444, 0xdc2626, 0xfde047, 0xfbbf24, 0xe11d48];
for (let i = 0; i < treeBowCount; i++) {
  const p = getCanopyPlacement(i + 2250, treeBowCount, 0.97, 0.02);
  const s = (0.95 + (i % 3) * 0.14) * (1.12 - p.hFrac * 0.34);
  dummy.position.set(p.x, p.y, p.z);
  dummy.rotation.set(0.12, -p.azimuth + Math.PI * 0.5, 0);
  dummy.scale.setScalar(s);
  dummy.updateMatrix();
  treeBowInst.setMatrixAt(i, dummy.matrix);
  instCol.setHex(treeBowPalette[i % treeBowPalette.length]);
  treeBowInst.setColorAt(i, instCol);
}
treeRoot.add(treeBowInst);

// 4.7c NEW: 3D Peppermint Red-White Candy Canes Hooked onto Branches (260 Ornaments)
function createCandyCaneTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#ef4444';
  for (let y = -128; y < 256; y += 32) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(128, y + 64);
    g.lineTo(128, y + 78);
    g.lineTo(0, y + 14);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}
const caneStick = new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8);
caneStick.translate(0.055, -0.05, 0);
const caneHook = new THREE.TorusGeometry(0.055, 0.022, 8, 12, Math.PI);
caneHook.translate(0, 0.08, 0);
const candyCaneGeo = new THREE.BufferGeometry();
{
  const parts = [caneStick, caneHook];
  const pos = [];
  const norm = [];
  const uv = [];
  const idx = [];
  let vOff = 0;
  parts.forEach((g) => {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    const ix = g.index;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      norm.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(u.getX(i) * 2, u.getY(i) * 3);
    }
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + vOff);
    vOff += p.count;
  });
  candyCaneGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  candyCaneGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  candyCaneGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  candyCaneGeo.setIndex(idx);
}
const candyCaneMat = new THREE.MeshStandardMaterial({
  map: createCandyCaneTexture(),
  emissive: 0x331010,
  emissiveIntensity: 0.25,
  roughness: 0.22,
  metalness: 0.15
});
const candyCaneCount = Math.max(1, Math.round(260 * (quality === 'low' ? .18 : .45)));
const candyCaneInst = new THREE.InstancedMesh(candyCaneGeo, candyCaneMat, candyCaneCount);
for (let i = 0; i < candyCaneCount; i++) {
  const p = getCanopyPlacement(i + 2650, candyCaneCount, 0.96, -0.06);
  const s = (0.95 + (i % 3) * 0.12) * (1.10 - p.hFrac * 0.32);
  dummy.position.set(p.x, p.y, p.z);
  dummy.rotation.set((i % 2 - 0.5) * 0.18, -p.azimuth + (i % 3 - 1) * 0.3, (i % 2 === 0 ? 1 : -1) * 0.18);
  dummy.scale.setScalar(s);
  dummy.updateMatrix();
  candyCaneInst.setMatrixAt(i, dummy.matrix);
}
treeRoot.add(candyCaneInst);

// 4.7d NEW: 3D Sparkling Crystal & Gold Starburst Snowflakes (320 Ornaments)
const sfBar1 = new THREE.BoxGeometry(0.28, 0.028, 0.022);
const sfBar2 = new THREE.BoxGeometry(0.28, 0.028, 0.022);
sfBar2.rotateZ(Math.PI / 3);
const sfBar3 = new THREE.BoxGeometry(0.28, 0.028, 0.022);
sfBar3.rotateZ((Math.PI * 2) / 3);
const sfCore = new THREE.OctahedronGeometry(0.065, 0);
const snowflakeGeo = new THREE.BufferGeometry();
{
  const parts = [sfBar1, sfBar2, sfBar3, sfCore];
  const pos = [];
  const norm = [];
  const idx = [];
  let vOff = 0;
  parts.forEach((g) => {
    const gg = g.index ? g.toNonIndexed() : g;
    const p = gg.attributes.position;
    const n = gg.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      norm.push(n.getX(i), n.getY(i), n.getZ(i));
      idx.push(vOff + i);
    }
    vOff += p.count;
  });
  snowflakeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  snowflakeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  snowflakeGeo.setIndex(idx);
}
const snowflakeMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xf59e0b,
  emissiveIntensity: 0.55,
  metalness: 0.92,
  roughness: 0.10,
  envMap: metallicEnvMap,
  envMapIntensity: 1.8
});
const snowflakeCount = Math.max(1, Math.round(320 * (quality === 'low' ? .18 : .45)));
const snowflakeInst = new THREE.InstancedMesh(snowflakeGeo, snowflakeMat, snowflakeCount);
const sfPalette = [0xfef08a, 0xffffff, 0xfde047, 0xe0f2fe];
for (let i = 0; i < snowflakeCount; i++) {
  const p = getCanopyPlacement(i + 3050, snowflakeCount, 0.98, -0.04);
  const s = (0.85 + (i % 4) * 0.12) * (1.12 - p.hFrac * 0.35);
  dummy.position.set(p.x, p.y, p.z);
  dummy.rotation.set(0, -p.azimuth + Math.PI * 0.5, i * 0.4);
  dummy.scale.setScalar(s);
  dummy.updateMatrix();
  snowflakeInst.setMatrixAt(i, dummy.matrix);
  instCol.setHex(sfPalette[i % sfPalette.length]);
  snowflakeInst.setColorAt(i, instCol);
}
treeRoot.add(snowflakeInst);

// 4.7e NEW: Draped Pearl-Gold Bead Festoon Garlands (1,800 Shimmering Beads)
const beadGeo = new THREE.SphereGeometry(0.052, 6, 4);
const beadCount = Math.max(1, Math.round(1800 * (quality === 'low' ? .18 : .45)));
const beadInst = new THREE.InstancedMesh(beadGeo, goldMat, beadCount);
for (let i = 0; i < beadCount; i++) {
  const t = i / beadCount;
  const h = 1.6 + t * 14.1;
  const hFrac = (h - MIN_Y) / (MAX_Y - MIN_Y);
  const angle = t * Math.PI * 2 * 13.5 + 1.2;
  const catenaryDip = Math.abs(Math.sin(angle * 4.5)) * 0.32 * (1.0 - hFrac * 0.45);
  const tierWave = 0.93 + 0.10 * Math.sin(hFrac * 40.0);
  const r = (Math.pow(1.0 - hFrac, 1.04) * 5.25 + 0.20) * tierWave * 0.95;

  dummy.position.set(Math.cos(angle) * r, h - catenaryDip, Math.sin(angle) * r);
  dummy.scale.setScalar(0.85 + (i % 3) * 0.18);
  dummy.updateMatrix();
  beadInst.setMatrixAt(i, dummy.matrix);
}
treeRoot.add(beadInst);

// 4.8 Fairy lights with a bright core and a soft glint in the same point.
const LED_COUNT = quality === 'low' ? 2900 : 4900;
const ledUniforms = { uTime: { value: 0 } };
const haloPositions = new Float32Array(LED_COUNT * 3);
const haloPhases = new Float32Array(LED_COUNT);

for (let i = 0; i < LED_COUNT; i++) {
  const tip = outerTipPositions[i % outerTipPositions.length];
  const jitterR = 0.91 + ((i * 19) % 17) / 100;
  const a = tip.azimuth + (((i * 37) % 100) * 0.007 - 0.35);
  const r = tip.radius * jitterR;
  const lx = Math.cos(a) * r;
  const ly = tip.pos.y + (((i * 13) % 24) - 12) * 0.016;
  const lz = Math.sin(a) * r;

  haloPositions[i * 3] = lx;
  haloPositions[i * 3 + 1] = ly;
  haloPositions[i * 3 + 2] = lz;
  haloPhases[i] = lx * 3.7 + ly * 5.3 + lz * 4.1;
}

// Single-draw-call Additive Warm Fairy Light Halo Cloud (Bright, rich golden-amber bloom)
const haloGeo = new THREE.BufferGeometry();
haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPositions, 3));
haloGeo.setAttribute('aPhase', new THREE.BufferAttribute(haloPhases, 1));
const haloShaderMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: ledUniforms.uTime,
    uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.75) }
  },
  vertexShader: `
    uniform float uTime;
    uniform float uPixelRatio;
    attribute float aPhase;
    varying float vAlpha, vHue, vGlint;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      float wave = sin(uTime * 2.2 + aPhase);
      float pulse = .91 + .16 * wave;
      vHue = fract(sin(aPhase * 37.31) * 4271.43);
      vGlint = smoothstep(.64,.98,wave) * step(.70,vHue);
      float pixelSize = (192.0 + vGlint * 30.0) * uPixelRatio * pulse;
      gl_PointSize = clamp(pixelSize / max(1.2,-mvPosition.z), 2.3, 38.0 * uPixelRatio);
      gl_Position = projectionMatrix * mvPosition;
      vAlpha = pulse;
    }
  `,
  fragmentShader: `
    varying float vAlpha, vHue, vGlint;
    void main() {
      vec2 uv = abs(gl_PointCoord * 2.0 - 1.0);
      float d = length(uv);
      if (d > 1.0) discard;
      float core = exp(-d*d*17.0);
      float halo = pow(1.0-d,2.45)*.73;
      float rays = exp(-min(uv.x,uv.y)*29.0) * (1.0-d) * vGlint*.41;
      vec3 gold = vec3(1.0,.78,.37);
      vec3 blueIce = vec3(.46,.79,1.0);
      vec3 rose = vec3(1.0,.52,.58);
      vec3 tint = mix(gold,blueIce,step(.76,vHue));
      tint = mix(tint,rose,step(.91,vHue));
      vec3 col = mix(tint,vec3(1.0,.99,.94),core*.82);
      gl_FragColor = vec4(col,min(1.0,(1.35*core + halo + rays)*vAlpha));
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending
});
const fairyHaloPoints = new THREE.Points(haloGeo, haloShaderMat);
fairyHaloPoints.name = 'Giant tree warm fairy lights';
fairyHaloPoints.onBeforeRender = activeRenderer => {
  haloShaderMat.uniforms.uPixelRatio.value = activeRenderer.getPixelRatio();
};
treeRoot.add(fairyHaloPoints);

// 4.9 Classic 5-Pointed 3D Gold Filigree Star Topper (Matching Photo 2!)
function createFivePointedStarGeometry(outerR, innerR, thickness) {
  const positions = [];
  const indices = [];
  const points = 5;

  // Center front (0) and Center back (1)
  positions.push(0, 0, thickness);
  positions.push(0, 0, -thickness);

  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i / (points * 2)) * Math.PI * 2 + Math.PI * 0.5;
    positions.push(Math.cos(angle) * r, Math.sin(angle) * r, 0);
  }

  const ringStart = 2;
  const ringCount = points * 2;
  for (let i = 0; i < ringCount; i++) {
    const curr = ringStart + i;
    const next = ringStart + ((i + 1) % ringCount);
    // Front bevel facet
    indices.push(0, curr, next);
    // Back bevel facet
    indices.push(1, next, curr);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo.toNonIndexed();
}

const starTopperGroup = new THREE.Group();
starTopperGroup.position.set(0, 17.08, 0);
const starMat = new THREE.MeshStandardMaterial({
  color: 0xfde047,
  emissive: 0xd97706,
  emissiveIntensity: 0.95,
  metalness: 0.92,
  roughness: 0.16,
  envMap: metallicEnvMap,
  envMapIntensity: 1.6
});
const starGeo = createFivePointedStarGeometry(0.68, 0.27, 0.16);
starGeo.computeVertexNormals();
const starCore = new THREE.Mesh(starGeo, starMat);
const starBaseCone = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.11, 0.35, 10), starMat);
starBaseCone.position.y = -0.52;
const starTopLight = new THREE.PointLight(0xffd54f, 1.4, 8, 1.8);
starTopperGroup.add(starCore, starBaseCone, starTopLight);
treeRoot.add(starTopperGroup);

/* =========================================================================
 * 5. OVERFLOWING MULTI-TIERED GIFT MOUND COMPLETELY SURROUNDING TREE BASE
 *    (Modeled directly after user's reference image `image_b2e316.png`:
 *     175 Packed Gift Boxes in Red, Forest Green, and Gold with contrasting
 *     Cross-Ribbons & Fluffy Rosette Bows — Rendered in just 3 InstancedMeshes!)
 * ========================================================================= */
// Helper: Merge multiple BufferGeometries into a single BufferGeometry for 1-draw-call Instancing
function mergeBufferGeometries(geometries) {
  const positions = [];
  const normals = [];
  const indices = [];
  let vertexOffset = 0;

  geometries.forEach((g) => {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const idx = g.index;

    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
    }
    if (idx) {
      for (let i = 0; i < idx.count; i++) {
        indices.push(idx.getX(i) + vertexOffset);
      }
    } else {
      for (let i = 0; i < pos.count; i++) {
        indices.push(i + vertexOffset);
      }
    }
    vertexOffset += pos.count;
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setIndex(indices);
  return merged;
}

// 5.1 Gift Box + Overhanging Lid Geometry (Origin at bottom center Y=0)
const boxBaseGeo = new THREE.BoxGeometry(0.94, 0.84, 0.94);
boxBaseGeo.translate(0, 0.42, 0);
const boxLidGeo = new THREE.BoxGeometry(1.0, 0.18, 1.0);
boxLidGeo.translate(0, 0.91, 0);
const singleGiftBoxGeo = mergeBufferGeometries([boxBaseGeo, boxLidGeo]);

// 5.2 Crossed Ribbon Straps + Fluffy Multi-Loop Rosette Bow Geometry ( matching reference image!)
const ribStrap1 = new THREE.BoxGeometry(1.02, 1.01, 0.16);
ribStrap1.translate(0, 0.505, 0);
const ribStrap2 = new THREE.BoxGeometry(0.16, 1.01, 1.02);
ribStrap2.translate(0, 0.505, 0);

const bowParts = [ribStrap1, ribStrap2];
// 6 loop petals forming a lush pom-pom rosette bow on top
for (let p = 0; p < 6; p++) {
  const loopGeo = new THREE.TorusGeometry(0.14, 0.042, 6, 12);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, (p / 6) * Math.PI * 2, 0.55));
  m.compose(new THREE.Vector3(0, 1.06, 0), q, new THREE.Vector3(1, 1, 1));
  loopGeo.applyMatrix4(m);
  bowParts.push(loopGeo);
}
// Also add a front-facing rosette bow variant for tall boxes (like the red box with green bow in the photo)
const frontBowParts = [];
for (let p = 0; p < 5; p++) {
  const fLoop = new THREE.TorusGeometry(0.12, 0.036, 6, 10);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.5, (p / 5) * Math.PI * 2, 0.3));
  m.compose(new THREE.Vector3(0, 0.56, 0.53), q, new THREE.Vector3(1, 1, 1));
  fLoop.applyMatrix4(m);
  frontBowParts.push(fLoop);
}
const singleGiftRibbonGeo = mergeBufferGeometries([...bowParts, ...frontBowParts]);

// Generate 175 densely packed, multi-layered gift placements completely encircling & hiding the trunk base
const giftPlacements = [];
let gSeed = 98765;
const gRand = () => {
  gSeed = (gSeed * 16807) % 2147483647;
  return (gSeed - 1) / 2147483646;
};

// Authentic Reference Palette (`image_b2e316.png`):
// Red box + Green ribbon, Red box + Gold ribbon, Forest Green box + Gold ribbon,
// Forest Green box + Red ribbon, Warm Gold box + Green ribbon, Warm Gold box + Red ribbon
const GIFT_STYLES = [
  { box: 0xc81d25, ribbon: 0x16a34a }, // Bright Red box + Emerald Green ribbon/bow
  { box: 0xb91c1c, ribbon: 0xfbbf24 }, // Deep Red box + Gold ribbon/bow
  { box: 0x14532d, ribbon: 0xeab308 }, // Forest Green box + Warm Gold ribbon/bow
  { box: 0x166534, ribbon: 0xdc2626 }, // Emerald Green box + Red ribbon/bow
  { box: 0xd99b26, ribbon: 0x15803d }, // Warm Gold/Kraft box + Green ribbon/bow
  { box: 0xca8a04, ribbon: 0xb91c1c }, // Rich Gold box + Crimson ribbon/bow
  { box: 0xdc2626, ribbon: 0x22c55e }  // Classic Scarlet box + Festive Green bow
];

// 6 Concentric Ground Rings (Radius 0.9m out to 5.85m) + 3 Stacked Upper Tiers
const RINGS = [
  { radius: 1.05, count: 9, baseY: 0.0, minS: 0.95, maxS: 1.30, tallChance: 0.7 },
  { radius: 1.95, count: 16, baseY: 0.0, minS: 0.90, maxS: 1.28, tallChance: 0.6 },
  { radius: 2.88, count: 24, baseY: 0.0, minS: 0.85, maxS: 1.22, tallChance: 0.5 },
  { radius: 3.80, count: 32, baseY: 0.0, minS: 0.78, maxS: 1.15, tallChance: 0.45 },
  { radius: 4.68, count: 38, baseY: 0.0, minS: 0.68, maxS: 1.02, tallChance: 0.35 },
  { radius: 5.45, count: 32, baseY: 0.0, minS: 0.52, maxS: 0.85, tallChance: 0.25 },
  // Second-tier stacked gifts sitting on top of the inner rings (hiding the trunk up to the lowest branches)
  { radius: 1.45, count: 12, baseY: 0.92, minS: 0.72, maxS: 0.98, tallChance: 0.4 },
  { radius: 2.40, count: 18, baseY: 0.82, minS: 0.65, maxS: 0.92, tallChance: 0.35 },
  { radius: 3.35, count: 20, baseY: 0.72, minS: 0.56, maxS: 0.80, tallChance: 0.25 }
];

RINGS.forEach((ring, rIdx) => {
  for (let i = 0; i < ring.count; i++) {
    const angle = (i / ring.count) * Math.PI * 2 + rIdx * 0.37 + (gRand() - 0.5) * 0.14;
    const rad = ring.radius + (gRand() - 0.5) * 0.32;

    const sx = THREE.MathUtils.lerp(ring.minS, ring.maxS, gRand());
    const sz = THREE.MathUtils.lerp(ring.minS, ring.maxS, gRand());
    const isTall = gRand() < ring.tallChance;
    const sy = isTall
      ? THREE.MathUtils.lerp(ring.minS * 1.15, ring.maxS * 1.42, gRand())
      : THREE.MathUtils.lerp(ring.minS * 0.72, ring.maxS * 0.98, gRand());

    const style = GIFT_STYLES[(i + rIdx * 3) % GIFT_STYLES.length];
    const tiltX = ring.baseY > 0 ? (gRand() - 0.5) * 0.08 : 0;
    const tiltZ = ring.baseY > 0 ? (gRand() - 0.5) * 0.08 : 0;

    giftPlacements.push({
      x: Math.cos(angle) * rad,
      y: ring.baseY,
      z: Math.sin(angle) * rad,
      rotX: tiltX,
      rotY: -angle + (gRand() - 0.5) * 0.85,
      rotZ: tiltZ,
      sx,
      sy,
      sz,
      boxColor: style.box,
      ribbonColor: style.ribbon
    });
  }
});

const giftWrapMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.38,
  metalness: 0.12
});
const giftRibbonMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.26,
  metalness: 0.45
});

const totalGifts = giftPlacements.length;
const giftBoxInst = new THREE.InstancedMesh(singleGiftBoxGeo, giftWrapMat, totalGifts);
const giftRibbonInst = new THREE.InstancedMesh(singleGiftRibbonGeo, giftRibbonMat, totalGifts);
giftBoxInst.castShadow = true;
giftBoxInst.receiveShadow = true;
giftRibbonInst.castShadow = true;
giftRibbonInst.receiveShadow = true;

for (let i = 0; i < totalGifts; i++) {
  const g = giftPlacements[i];
  dummy.position.set(g.x, g.y, g.z);
  dummy.rotation.set(g.rotX, g.rotY, g.rotZ);
  dummy.scale.set(g.sx, g.sy, g.sz);
  dummy.updateMatrix();

  giftBoxInst.setMatrixAt(i, dummy.matrix);
  giftRibbonInst.setMatrixAt(i, dummy.matrix);

  instCol.setHex(g.boxColor);
  giftBoxInst.setColorAt(i, instCol);

  instCol.setHex(g.ribbonColor);
  giftRibbonInst.setColorAt(i, instCol);
}

treeRoot.add(giftBoxInst, giftRibbonInst);


  return {
    root: treeRoot,
    pineShaderUniforms,
    ledUniforms,
    starTopperGroup,
    giantTreeBoughsInst,
    giftBoxInst,
    baubleInst,
    velvetInst
  };
};
