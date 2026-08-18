import * as THREE from "three";

const viewport = document.getElementById("viewport");
const zoomInButton = document.getElementById("zoomInButton");
const zoomOutButton = document.getElementById("zoomOutButton");

const btnCube = document.getElementById("btnCube");
const btnPyramid = document.getElementById("btnPyramid");

const foldArrow = document.getElementById("foldArrow");
const resetButton = document.getElementById("resetButton");

const foldSound = new Audio("audio/mixkit-page-turn-single-1104.wav");
const unfoldSound = new Audio("audio/mixkit-page-back-chime-1108.wav");
const clickSound = new Audio("audio/mixkit-cool-interface-click-tone-2568.wav");
const bgMusic = new Audio("audio/Magical-Playtime.mp3");
bgMusic.loop = true;
bgMusic.volume = 0.25;

let musicMuted = false;


const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true 
});

renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

viewport.appendChild(renderer.domElement);


const scene = new THREE.Scene();
scene.background = null; 

const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    100
);
camera.position.set(0, 11.5, 13.5);
camera.lookAt(0, 0, 0);

const world = new THREE.Group();
scene.add(world);


scene.add(new THREE.HemisphereLight(0xffffff, 0xb0c4de, 1.8));

const sun = new THREE.DirectionalLight(0xffffff, 2.0);
sun.position.set(5, 12, 7);
sun.castShadow = true;
sun.shadow.mapSize.width = 2048;
sun.shadow.mapSize.height = 2048;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 30;
sun.shadow.camera.left = -10;
sun.shadow.camera.right = 10;
sun.shadow.camera.top = 10;
sun.shadow.camera.bottom = -10;
sun.shadow.bias = -0.0005;

scene.add(sun);

/*=========================================================
    Floor / Table Plane
=========================================================*/

const floorGroup = new THREE.Group();
const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 50),
    new THREE.MeshPhongMaterial({ color: 0xa7f3d0, depthWrite: false })
);
floorMesh.rotation.x = -Math.PI / 2; 
floorMesh.receiveShadow = true;      
floorGroup.add(floorMesh);

const gridHelper = new THREE.GridHelper(50, 50, 0xffffff, 0xffffff);
gridHelper.material.opacity = 0.4; 
gridHelper.material.transparent = true;
floorGroup.add(gridHelper);

floorGroup.position.y = -0.15;
world.add(floorGroup);

/*=========================================================
    Materials
=========================================================*/

const faceMaterial = new THREE.MeshPhongMaterial({
    color: 0xfb7185, 
    flatShading: false,
    side: THREE.DoubleSide
});

const edgeMaterial = new THREE.LineBasicMaterial({
    color: 0xffffff 
});

/*=========================================================
    Shape Generation Helpers
=========================================================*/

const netRoot = new THREE.Group();
netRoot.rotation.x = -Math.PI / 2; 
world.add(netRoot);

let foldSequence = [];
let hingeAxes = [];
let closedAngles = [];
let hingeState = [];
let currentStep = 0;

function clearNet() {
    while(netRoot.children.length > 0){ 
        netRoot.remove(netRoot.children[0]); 
    }
    foldSequence = [];
    hingeAxes = [];
    closedAngles = [];
    hingeState = [];
    currentStep = 0;
    
    // Reset Game UI
    foldArrow.style.display = "none";
    resetButton.style.display = "none";
}

function addHinge(parent, x, y) {
    const hinge = new THREE.Group();
    hinge.position.set(x, y, 0);
    parent.add(hinge);
    foldSequence.push(hinge);
    return hinge;
}

// Create a Square face with a spatial tracking marker
function makeFace() {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), faceMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(2, 2)), edgeMaterial);
    
    group.add(mesh);
    group.add(edges);
    
    // Target marker placed at the exact center of the face
    const centerMarker = new THREE.Object3D();
    centerMarker.position.set(0, 0, 0); 
    group.add(centerMarker);
    group.userData.centerMarker = centerMarker;
    
    return group;
}

// Create a Perfect Equilateral Triangle face with spatial tracking marker
function makeTriangleFace(rotationZ) {
    const group = new THREE.Group();
    
    // Slant height (s) of equilateral triangle with base 2
    const s = Math.sqrt(3); 
    
    const vertices = new Float32Array([
        -1, 0, 0,
         1, 0, 0,
         0, s, 0
    ]);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, faceMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geom), edgeMaterial);

    const subGroup = new THREE.Group();
    subGroup.add(mesh);
    subGroup.add(edges);
    
    // Target marker placed at the centroid of the triangle
    const centerMarker = new THREE.Object3D();
    centerMarker.position.set(0, s / 3, 0); 
    subGroup.add(centerMarker);
    group.userData.centerMarker = centerMarker;
    
    subGroup.rotation.z = rotationZ;
    group.add(subGroup);

    return group;
}

/*=========================================================
    Build Cube
=========================================================*/
function buildCube() {
    clearNet();
    faceMaterial.color.setHex(0xfb7185); // Watermelon Pink

    const front = makeFace();
    netRoot.add(front);

    const leftHinge = addHinge(front, -1, 0);
    const leftFace = makeFace(); leftFace.position.x = -1; leftHinge.add(leftFace);
    hingeAxes.push("y"); closedAngles.push(Math.PI / 2);

    const rightHinge = addHinge(front, 1, 0);
    const rightFace = makeFace(); rightFace.position.x = 1; rightHinge.add(rightFace);
    hingeAxes.push("y"); closedAngles.push(-Math.PI / 2);

    const topHinge = addHinge(front, 0, 1);
    const topFace = makeFace(); topFace.position.y = 1; topHinge.add(topFace);
    hingeAxes.push("x"); closedAngles.push(Math.PI / 2);

    const bottomHinge = addHinge(front, 0, -1);
    const bottomFace = makeFace(); bottomFace.position.y = -1; bottomHinge.add(bottomFace);
    hingeAxes.push("x"); closedAngles.push(-Math.PI / 2);

    const backHinge = addHinge(topFace, 0, 1);
    const backFace = makeFace(); backFace.position.y = 1; backHinge.add(backFace);
    hingeAxes.push("x"); closedAngles.push(Math.PI / 2);

    hingeState = new Array(foldSequence.length).fill(0);
}

function buildPyramid() {
    clearNet();
    faceMaterial.color.setHex(0xfbbf24); // Sunny Amber

    const base = makeFace();
    netRoot.add(base);

    const foldAngle = Math.PI - Math.acos(1 / Math.sqrt(3)); 

    const topHinge = addHinge(base, 0, 1);
    topHinge.add(makeTriangleFace(0));
    hingeAxes.push("x"); closedAngles.push(foldAngle);

    const bottomHinge = addHinge(base, 0, -1);
    bottomHinge.add(makeTriangleFace(Math.PI));
    hingeAxes.push("x"); closedAngles.push(-foldAngle);

    const leftHinge = addHinge(base, -1, 0);
    leftHinge.add(makeTriangleFace(Math.PI / 2));
    hingeAxes.push("y"); closedAngles.push(foldAngle);

    const rightHinge = addHinge(base, 1, 0);
    rightHinge.add(makeTriangleFace(-Math.PI / 2));
    hingeAxes.push("y"); closedAngles.push(-foldAngle);

    hingeState = new Array(foldSequence.length).fill(0);
}


let zoomLevel = 0.7;
const minZoom = 0.4;
const maxZoom = 1;

function ease(t) {
    return t * t * (3 - 2 * t);
}

function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
}

function updateCameraZoom() {
    camera.position.z = 12.5 * zoomLevel;
    camera.position.y = 9.5 + (zoomLevel - 1) * 2.5; 
    camera.lookAt(0, 0, 0);
}

// Shape Switching Listeners
btnCube.addEventListener("click", () => {
    if(btnCube.classList.contains("active")) return;
    btnCube.classList.add("active");
    btnPyramid.classList.remove("active");
    buildCube();
});

btnPyramid.addEventListener("click", () => {
    if(btnPyramid.classList.contains("active")) return;
    btnPyramid.classList.add("active");
    btnCube.classList.remove("active");
    buildPyramid();
});

// Interactive Game Listeners
foldArrow.addEventListener("click", () => {
        foldSound.currentTime = 0;
    foldSound.play();
    if (currentStep < foldSequence.length) {
        currentStep++;
    }
});

resetButton.addEventListener("click", () => {
        unfoldSound.currentTime = 0;
    unfoldSound.play();
    currentStep = 0;
    resetButton.style.display = "none";
});

zoomInButton.addEventListener("click", () => {
    clickSound.currentTime = 0;
    clickSound.play();
    zoomLevel = Math.max(minZoom, zoomLevel - 0.1);
    updateCameraZoom();
});
zoomOutButton.addEventListener("click", () => {
    clickSound.currentTime = 0;
    clickSound.play();
    zoomLevel = Math.min(maxZoom, zoomLevel + 0.1);
    updateCameraZoom();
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

function applyFold() {
    for (let i = 0; i < foldSequence.length; i++) {
        const hinge = foldSequence[i];
        let target = (currentStep > i) ? 1 : 0;

        hingeState[i] += (target - hingeState[i]) * 0.12;
        const angle = closedAngles[i] * ease(hingeState[i]);

        hinge.rotation.set(0, 0, 0);

        if (hingeAxes[i] === "x") {
            hinge.rotation.x = angle;
        } else {
            hinge.rotation.y = angle;
        }
    }
}

//camera settings

let yaw = -0.8;
let pitch = 0.35;
let velocityYaw = 0;
let velocityPitch = 0;
let dragging = false;
let lastX = 0;
let lastY = 0;

function beginDrag(x, y) {
    dragging = true;
    lastX = x;
    lastY = y;
}

function drag(x, y) {
    if (!dragging) return;
    const dx = x - lastX;
    const dy = y - lastY;
    lastX = x;
    lastY = y;
    
    velocityYaw = dx * 0.003;
    velocityPitch = dy * 0.003;
    yaw += velocityYaw;
    pitch += velocityPitch;

    pitch = clamp(pitch, -0.4, 1);
}

function endDrag() {
    dragging = false;
}

renderer.domElement.addEventListener("pointerdown", (e) => beginDrag(e.clientX, e.clientY));
window.addEventListener("pointermove", (e) => drag(e.clientX, e.clientY));
window.addEventListener("pointerup", () => endDrag());
renderer.domElement.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) beginDrag(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });
renderer.domElement.addEventListener("touchmove", (e) => {
    if (e.touches.length === 1) drag(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });
renderer.domElement.addEventListener("touchend", () => endDrag());

function updateWorldRotation() {
    if (!dragging) {
        yaw += velocityYaw;
        pitch += velocityPitch;
        velocityYaw *= 0.93;
        velocityPitch *= 0.93;
    }
    pitch = clamp(pitch, -0.4, 1);
    world.rotation.y = yaw;
    world.rotation.x = pitch;
}


const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    applyFold();
    updateWorldRotation();
    
    netRoot.position.y = Math.sin(t * 1.4) * 0.06; // Bobbing animation
    renderer.render(scene, camera);
    
    if (currentStep < foldSequence.length) {
        resetButton.style.display = "none";
        
        const faceGroup = foldSequence[currentStep].children[0];
        const marker = faceGroup.userData.centerMarker;
        
if (marker) {

    const pos = new THREE.Vector3();
    marker.getWorldPosition(pos);
    pos.project(camera);

    if (pos.z > 1) {

        foldArrow.style.display = "none";

    } else {

        foldArrow.style.display = "block";

        const x = (pos.x * 0.5 + 0.5) * window.innerWidth;
        const y = (-(pos.y * 0.5) + 0.5) * window.innerHeight;

        foldArrow.style.left = `${x}px`;
        foldArrow.style.top = `${y}px`;

        // Project world origin
        const origin = new THREE.Vector3(0, 0, 0);
        origin.project(camera);

        const ox = (origin.x * 0.5 + 0.5) * window.innerWidth;
        const oy = (-(origin.y * 0.5) + 0.5) * window.innerHeight;

        const dx = ox - x;
        const dy = oy - y;

        const angle = Math.atan2(dy, dx) + Math.PI / 2;

        foldArrow.style.transform = `
translate(-50%, -50%)
rotate(${angle}rad)
`;
    }
}
    } else {
        foldArrow.style.display = "none";
        
        // Ensure reset button doesn't rapidly blink on/off if state is catching up
        if (resetButton.style.display !== "block") {
            resetButton.style.display = "block";
        }
    }
}
let musicStarted = false;

function startMusic() {
    if (!musicStarted) {
        bgMusic.play();
        musicStarted = true;
    }
}

document.addEventListener("pointerdown", startMusic, { once: true });


buildCube(); 
updateCameraZoom();
animate();
const loadingCover = document.getElementById("loading-cover");
// loading cover is added here as shapes load in pretty obviously
//hides loading time using a fade-out effect
setTimeout(() => {
    loadingCover.classList.add("fade-out");
}, 100);

window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});