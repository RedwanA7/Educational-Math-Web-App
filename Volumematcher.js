//removed AR functions, one reference remains but has no impact on game
(function() {
  'use strict';
const bgMusic = new Audio("audio/Magical-Playtime.mp3");
bgMusic.loop = true;
bgMusic.volume = 0.25;
const clickSound = new Audio("audio/mixkit-cool-interface-click-tone-2568.wav");

let musicMuted = false;

  const target = { length: 5, width: 5, height: 5 };
  let current = { length: 1, width: 1, height: 1 };
  let matched = false;
  let isArActive = false;
  let orbitAngle = Math.PI / 4;
  let cameraRadius =9.5;  
  const AR_SCALE = 0.25;
const MIN_RADIUS = 5;
const MAX_RADIUS = 16;

  const COLORS = {
    target: 0x0a1a3a,
    targetEdge: 0x3a6b9c,
    unitCube: 0xff7a5c,
    unitCubeMatched: 0x34d399,
    unitCubeStroke: 0xffffff
  };

  // ----- Three.js refs -----
  let scene, camera, renderer;
  let grassGroup = null;
  let targetMesh = null, targetEdges = null;
  let currentGroup = null;
  let groundMesh = null;
  let labelMeshes = [];

  let isCanvasDragging = false;
  let canvasPreviousX = 0;
  let lastPinchDist = 0;

  // Win UI elements
  const winOverlay = document.getElementById('vm-win-overlay');
  const correctText = document.getElementById('vm-correct-text');
  const winActions = document.getElementById('vm-win-actions');
  let winTimeout = null;

  function renderSize(dims) {
    return {
      length: Math.max(0.01, Number(dims.length) || 0.01),
      width: Math.max(0.01, Number(dims.width) || 0.01),
      height: Math.max(0.01, Number(dims.height) || 0.01)
    };
  }

  function calculateVolume(dims) {
    return dims.length * dims.width * dims.height;
  }

  function randomDimension() {
    return Math.floor(Math.random() * 5) + 1;
  }

  function randomizeTarget() {
    target.length = randomDimension();
    target.width = randomDimension();
    target.height = randomDimension();
  }

  function checkMatch() {
    matched = (current.length === target.length &&
               current.width === target.width &&
               current.height === target.height);

    if (matched) {
      winOverlay.classList.add('show');
      correctText.style.opacity = '1';
      winActions.classList.remove('fade-in');
      if (winTimeout) clearTimeout(winTimeout);
      winTimeout = setTimeout(() => {
        winActions.classList.add('fade-in');
      }, 1000);
    } else {
      winOverlay.classList.remove('show');
      winActions.classList.remove('fade-in');
      if (winTimeout) {
        clearTimeout(winTimeout);
        winTimeout = null;
      }
    }

    if (isArActive) updateArBoxes();
    updateCurrentMesh();
  }

let zoomLevel = 0.7;
const minZoom = 0.4;
const maxZoom = 1;

function updateCameraZoom() {
    camera.position.z = 12.5 * zoomLevel;
    camera.position.y = 9.5 + (zoomLevel - 1) * 2.5; 
    camera.lookAt(0, 0, 0);
}

const zoomInButton = document.getElementById("zoomInButton");
const zoomOutButton = document.getElementById("zoomOutButton");

zoomInButton.addEventListener("click", () => {
    clickSound.currentTime = 0;
    clickSound.play();

    // Move camera closer
    cameraRadius = Math.max(MIN_RADIUS, cameraRadius - 1);

    updateCameraPosition();
});

zoomOutButton.addEventListener("click", () => {
    clickSound.currentTime = 0;
    clickSound.play();

    // Move camera farther away
    cameraRadius = Math.min(MAX_RADIUS, cameraRadius + 1);

    updateCameraPosition();
});


const muteButton = document.getElementById("muteButton");
const muteIcon = document.getElementById("muteIcon");

muteButton.addEventListener("click", () => {
    musicMuted = !musicMuted;
    bgMusic.muted = musicMuted;

    const icon = musicMuted
        ? "textures/sound-off-solid.svg"
        : "textures/sound-high-solid.svg";

    muteIcon.style.maskImage = `url("${icon}")`;
    muteIcon.style.webkitMaskImage = `url("${icon}")`;
});
  // ----- Create flat label on the floor -----
  function createFloorLabel(text, color = '#1e293b', bgColor = 'rgba(255, 255, 253, 0.9)') {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const radius = 12;
    ctx.beginPath();
    ctx.moveTo(radius, 0);
    ctx.lineTo(canvas.width - radius, 0);
    ctx.quadraticCurveTo(canvas.width, 0, canvas.width, radius);
    ctx.lineTo(canvas.width, canvas.height - radius);
    ctx.quadraticCurveTo(canvas.width, canvas.height, canvas.width - radius, canvas.height);
    ctx.lineTo(radius, canvas.height);
    ctx.quadraticCurveTo(0, canvas.height, 0, canvas.height - radius);
    ctx.lineTo(0, radius);
    ctx.quadraticCurveTo(0, 0, radius, 0);
    ctx.closePath();
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.font = 'Bold 36px Arial';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width/2, canvas.height/2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const geometry = new THREE.PlaneGeometry(1.2, 0.6);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }

  function updateLabels() {
    labelMeshes.forEach(m => scene.remove(m));
    labelMeshes = [];
    const t = renderSize(target);
    const wLabel = createFloorLabel('W');
    wLabel.position.set(t.length/2 + 0.8, 0.01, 0);
    scene.add(wLabel);
    labelMeshes.push(wLabel);

    const lLabel = createFloorLabel('L');
    lLabel.position.set(0, 0.01, t.width/2 + 0.8);
    scene.add(lLabel);
    labelMeshes.push(lLabel);
  }

  // ----- Build target mesh 
  function buildTargetMesh() {
    if (targetMesh) {
      scene.remove(targetMesh);
      targetMesh.geometry.dispose();
      targetMesh.material.dispose();
      targetMesh = null;
    }
    if (targetEdges) {
      scene.remove(targetEdges);
      targetEdges.geometry.dispose();
      targetEdges.material.dispose();
      targetEdges = null;
    }

    const dims = renderSize(target);
    const scale = 1;
    const geo = new THREE.BoxGeometry(dims.length * scale, dims.height * scale, dims.width * scale);
const mat = new THREE.MeshStandardMaterial({
  color: 0x9a3412  ,          
  transparent: true,
  opacity: 0.5,            
  roughness: 0.3,
  metalness: 0,
  emissive: 0x0ea5e9,      
  emissiveIntensity: 0.6,
  depthWrite: false
});
targetMesh = new THREE.Mesh(geo, mat);
targetMesh.position.set(0, dims.height / 2, 0);

scene.add(targetMesh);

const edgeMat = new THREE.LineBasicMaterial({
    color: 0x67e8f9,   
    transparent: true,
    opacity: 1.0,
    linewidth: 5
});
targetEdges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
    targetEdges.position.copy(targetMesh.position);
    targetEdges.renderOrder = 1;
    scene.add(targetEdges);

    updateLabels();
  }

  function updateCurrentMesh() {
    const t = renderSize(target);
    const c = renderSize(current);

    if (currentGroup) {
      scene.remove(currentGroup);
      currentGroup.children.forEach(child => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
      currentGroup = null;
    }

    const unitSize = 1;  
    const gap = 0;
    const effectiveSize = unitSize + gap;

    const startX = -t.length / 2 + unitSize / 2;
    const startY = unitSize / 2;
    const startZ = -t.width / 2 + unitSize / 2;

    const group = new THREE.Group();
    const color = matched ? COLORS.unitCubeMatched : COLORS.unitCube;

    for (let ix = 0; ix < Math.floor(c.length); ix++) {
      for (let iz = 0; iz < Math.floor(c.width); iz++) {
        for (let iy = 0; iy < Math.floor(c.height); iy++) {
          const geo = new THREE.BoxGeometry(unitSize, unitSize, unitSize);
          const mat = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.4,
            metalness: 0.05,
            emissive: matched ? 0x2e7d5a : 0x8a3f2a,
            emissiveIntensity: 0.1,
            depthTest: true,
            depthWrite: true,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1
          });
          const cube = new THREE.Mesh(geo, mat);
          cube.position.set(
            startX + ix * effectiveSize,
            startY + iy * effectiveSize,
            startZ + iz * effectiveSize
          );
          cube.renderOrder = 2;
          const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(geo),
            new THREE.LineBasicMaterial({ color: COLORS.unitCubeStroke, transparent: true, opacity: 0.3 })
          );
          edges.position.copy(cube.position);
          edges.renderOrder = 2;
          group.add(cube);
          group.add(edges);
        }
      }
    }

    currentGroup = group;

currentGroup.scale.set(1.015, 1.015, 1.015);

scene.add(currentGroup);
    scene.add(group);
  }

function addGroundPlane() {
    if (groundMesh) {
        scene.remove(groundMesh);
        groundMesh.geometry.dispose();
        groundMesh.material.dispose();
        groundMesh = null;
    }

    const geo = new THREE.PlaneGeometry(40,40);

const mat = new THREE.MeshStandardMaterial({
    color: 0x87ae73,
    roughness: 1,
    metalness: 0
});

    groundMesh = new THREE.Mesh(geo, mat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = 0;
    groundMesh.receiveShadow = true;

    scene.add(groundMesh);


}
function addClouds() {
// this calls make cloud a few times to populate at set locations.
    const cloudGroup = new THREE.Group();

    const cloudMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85
    });


    function makeCloud(x,y,z,scale){

        const cloud = new THREE.Group();

        const parts = [
            [-1,0,0],
            [0,0.2,0],
            [1,0,0],
            [0.5,-0.2,0],
            [-0.5,-0.2,0]
        ];


        parts.forEach(p=>{

            const geo = new THREE.SphereGeometry(
                1,
                16,
                16
            );


            const mesh = new THREE.Mesh(
                geo,
                cloudMaterial
            );


            mesh.position.set(
                p[0],
                p[1],
                p[2]
            );


            cloud.add(mesh);

        });


        cloud.position.set(
            x,
            y,
            z
        );


        cloud.scale.setScalar(scale);


        cloudGroup.add(cloud);
    }

makeCloud(-18, 4, -30, 3);
makeCloud(15, 5, -35, 3.2);
makeCloud(-8, 6, -45, 2.8);


makeCloud(-15, 3, 25, 3);
makeCloud(18, 5, 30, 3.5);
makeCloud(5, 6, 40, 2.5);


makeCloud(-30, 4, -5, 2.5);
makeCloud(30, 4, -8, 2.5);

makeCloud(-28, 5, 18, 2);
makeCloud(28, 5, 20, 2);

makeCloud(-5, 7, -20, 2);
makeCloud(12, 7, 15, 2);
    scene.add(cloudGroup);
}

  // ----- Camera
  function updateCameraPosition() {
    if (!camera) return;
    cameraRadius = Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, cameraRadius));
camera.position.set(
  cameraRadius * Math.cos(orbitAngle),
  6,
  cameraRadius * Math.sin(orbitAngle)
);
    camera.lookAt(0, target.height / 2, 0);
  }

  // ----- Scene 
  function setupScene() {
    const canvas = document.getElementById('vm-canvas');
    const stage = document.getElementById('vm-scene-wrapper');
    if (!canvas || !stage) return;

    stage.style.touchAction = 'none';

    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(
    0x93c5fd,
    15,
    60
);
function addSkyGradient() {

    const skyGeo = new THREE.SphereGeometry(80, 32, 32);

    const skyMat = new THREE.ShaderMaterial({

        side: THREE.BackSide,

        uniforms: {
            topColor: {
                value: new THREE.Color(0x082f66) // dark blue
            },
            bottomColor: {
                value: new THREE.Color(0x7dd3fc) // light sky
            }
        },

        vertexShader: `
            varying vec3 vWorldPosition;

            void main() {

                vec4 worldPosition =
                    modelMatrix * vec4(position,1.0);

                vWorldPosition = worldPosition.xyz;

                gl_Position =
                    projectionMatrix *
                    modelViewMatrix *
                    vec4(position,1.0);
            }
        `,

        fragmentShader: `
            uniform vec3 topColor;
            uniform vec3 bottomColor;

            varying vec3 vWorldPosition;

            void main(){

                float h =
                normalize(vWorldPosition).y;

                float mixValue =
                smoothstep(-0.2,0.8,h);

                gl_FragColor =
                vec4(
                    mix(bottomColor, topColor, mixValue),
                    1.0
                );

            }
        `
    });


    const sky = new THREE.Mesh(
        skyGeo,
        skyMat
    );

    scene.add(sky);
}
let grassGroup = null;

function addGrass() {

    if (grassGroup) {
        scene.remove(grassGroup);
    }

    grassGroup = new THREE.Group();


    const grassColors = [
        0x4ade80,
        0x22c55e,
        0x16a34a,
        0x65a30d
    ];


    const bladeCount = 1000;


    for (let i = 0; i < bladeCount; i++) {


        const material = new THREE.MeshStandardMaterial({
            color: grassColors[
                Math.floor(Math.random() * grassColors.length)
            ],
            roughness: 1,
            metalness: 0,
            side: THREE.DoubleSide
        });


        // thicker cartoon blades
        const bladeGeo = new THREE.PlaneGeometry(
            0.09,
            0.55
        );


        const blade = new THREE.Mesh(
            bladeGeo,
            material
        );


        let x = (Math.random() - 0.5) * 35;
        let z = (Math.random() - 0.5) * 35;


        // keep cube area clean
        if (
            Math.abs(x) < 4 &&
            Math.abs(z) < 4
        ) {
            continue;
        }


        blade.position.set(
            x,
            0.28,
            z
        );



        blade.scale.y =
            0.7 + Math.random() * 0.8;


        blade.scale.x =
            0.8 + Math.random() * 1.3;



        blade.rotation.y =
            Math.random() * Math.PI;


        blade.rotation.x =
            (Math.random() - 0.5) * 0.35;


        blade.castShadow = true;
        blade.receiveShadow = true;


        grassGroup.add(blade);
    }


    scene.add(grassGroup);
}
camera = new THREE.PerspectiveCamera(
    45,
    stage.clientWidth / stage.clientHeight,
    0.1,
    100
);

renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(stage.clientWidth, stage.clientHeight, false);

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;


addSkyGradient();
addClouds();
    const ambient = new THREE.AmbientLight(0xffffff, .6);
    scene.add(ambient);
const dirLight = new THREE.DirectionalLight(0xffffff, 1);
dirLight.position.set(8, 15, 8);
dirLight.castShadow = true;

dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;

dirLight.shadow.camera.left = -20;
dirLight.shadow.camera.right = 20;
dirLight.shadow.camera.top = 20;
dirLight.shadow.camera.bottom = -20;

scene.add(dirLight);
    const fillLight = new THREE.DirectionalLight(0xccddff, 0.6);
    fillLight.position.set(-6, 4, -6);
    scene.add(fillLight);

    addGroundPlane();
    addGrass();

    const handleDragStart = (x) => {
      if (isArActive) return;
      isCanvasDragging = true;
      canvasPreviousX = x;
    };
    const handleDragMove = (x) => {
      if (!isCanvasDragging || isArActive) return;
      const deltaX = x - canvasPreviousX;
      canvasPreviousX = x;
      orbitAngle += deltaX * 0.01;
      updateCameraPosition();
    };
    const handleDragEnd = () => {
      isCanvasDragging = false;
    };

    const handleTouchStart = (e) => {
      if (isArActive) return;
      if (e.touches.length === 1) {
        handleDragStart(e.touches[0].clientX);
      } else if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        lastPinchDist = Math.hypot(dx, dy);
      }
    };

    const handleTouchMove = (e) => {
      if (isArActive) return;
      if (e.touches.length === 1) {
        handleDragMove(e.touches[0].clientX);
      } else if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (lastPinchDist > 0) {
const scale = dist / lastPinchDist;

// pinch out 
cameraRadius = Math.min(
    MAX_RADIUS,
    Math.max(MIN_RADIUS, cameraRadius * (1 / scale))
);
          updateCameraPosition();
        }
        lastPinchDist = dist;
      }
    };

    const handleTouchEnd = () => {
      if (isArActive) return;
      handleDragEnd();
      lastPinchDist = 0;
    };

    stage.addEventListener('mousedown', (e) => handleDragStart(e.clientX));
    window.addEventListener('mousemove', (e) => handleDragMove(e.clientX));
    window.addEventListener('mouseup', handleDragEnd);

    stage.addEventListener('touchstart', (e) => {
      if (isArActive) return;
      if (e.cancelable) e.preventDefault();
      handleTouchStart(e);
    }, { passive: false });

    window.addEventListener('touchmove', (e) => {
      if (isCanvasDragging && !isArActive && e.cancelable) e.preventDefault();
      handleTouchMove(e);
    }, { passive: false });

    window.addEventListener('touchend', handleTouchEnd);
    window.addEventListener('resize', onResize);

    updateCameraPosition();
  }

  function onResize() {
    const stage = document.getElementById('vm-scene-wrapper');
    if (!stage || !renderer || !camera) return;
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  }

  function animate() {
    requestAnimationFrame(animate);
    if (renderer && scene && camera && !isArActive) {
      renderer.render(scene, camera);
    }
  }

  function syncUI() {
    ['length', 'width', 'height'].forEach((dim) => {
      const label = document.getElementById(`vm-value-${dim}`);
      if (label) label.textContent = current[dim];

      const row = document.querySelector(`.vm-control-row[data-dim="${dim}"]`);
      if (row) {
        const down = row.querySelector('.vm-step-down');
        const up = row.querySelector('.vm-step-up');
        if (down) down.disabled = (current[dim] <= 1);
        if (up) up.disabled = (current[dim] >= 5);
      }
    });

    document.getElementById('vm-target-volume').textContent = calculateVolume(target);
    document.getElementById('vm-current-volume').textContent = calculateVolume(current);
  }

  function changeDimension(dim, delta) {
    let val = (current[dim] || 1) + delta;
    if (val < 1) val = 1;
    if (val > 5) val = 5;
    current[dim] = val;

    checkMatch();
    syncUI();
  }

  // reset
  function resetGame() {
    current = { length: 1, width: 1, height: 1 };
    randomizeTarget();
    buildTargetMesh();
    checkMatch();
    syncUI();
    if (isArActive) updateArBoxes();
  }

  function bindEvents() {
    document.querySelectorAll('.vm-control-row').forEach((row) => {
      const dim = row.getAttribute('data-dim');
      const down = row.querySelector('.vm-step-down');
      const up = row.querySelector('.vm-step-up');
      if (down) down.addEventListener('click', () => {
        changeDimension(dim, -1);
        clickSound.currentTime = 0;
        clickSound.play();
      });
      if (up) up.addEventListener('click', () => {
        changeDimension(dim, 1);
        clickSound.currentTime = 0;
        clickSound.play();
      });
    });

    const toggleBtn = document.getElementById('vm-ar-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', toggleArMode);
    }

    document.getElementById('vm-replay-btn').addEventListener('click', resetGame);
  document.getElementById('vm-next-btn').addEventListener('click', function() {
    window.location.href = 'Grade56.html';
});    window.addEventListener('resize', () => {
      if (isArActive) syncArLayers();
    });
  }

  // ----- Initialization -----
  function init() {
    document.addEventListener("gesturestart", e => e.preventDefault());

document.addEventListener("gesturechange", e => e.preventDefault());

document.addEventListener("gestureend", e => e.preventDefault());

let lastTouchEnd = 0;

document.addEventListener("touchend", e => {
    const now = Date.now();

    if (now - lastTouchEnd <= 300) {
        e.preventDefault();
    }

    lastTouchEnd = now;
}, {
    passive: false
});
    randomizeTarget();
    setupScene();
    buildTargetMesh();
    updateCurrentMesh();
    checkMatch();
    syncUI();
    bindEvents();
    animate();
  }
let musicStarted = false;

function startMusic() {
    if (!musicStarted) {
        bgMusic.play();
        musicStarted = true;
    }
}
//code taken from the net game, starts music once
document.addEventListener("pointerdown", startMusic, { once: true });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();