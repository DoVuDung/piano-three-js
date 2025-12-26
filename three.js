import * as THREE from "three";
// OrbitControls is a separate module in the Three.js library
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

/**
 * 1. CORE ENGINE SETUP
 * We initialize the standard Three.js "Trinity": Scene, Camera, and Renderer.
 */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050505); // Deep charcoal background

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);

const renderer = new THREE.WebGLRenderer({
  antialias: true, // Smooths out jagged edges (expensive but necessary for piano keys)
  powerPreference: "high-performance",
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Limit pixel ratio for performance
document.body.appendChild(renderer.domElement);

/**
 * 2. LIGHTING STRATEGY
 * Use Ambient for general visibility and Directional for "shadow" definition.
 */
const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(10, 20, 10);
scene.add(dirLight);

/**
 * 3. CAMERA & CONTROLS (Zoom/Pan)
 */
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; // Adds physical "weight" to camera movement
camera.position.set(26, 18, 25);
controls.target.set(26, 0, 0); // Focus on the middle of the keyboard

/**
 * 4. AUDIO ENGINE (Web Audio API)
 */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

/**
 * SENIOR ARCHITECTURE: Audio Engine
 * We wrap the context resumption in the play function to ensure
 * it stays active after the first user gesture.
 */
async function playNote(frequency) {
  // 1. Safety Check: If the context is suspended (browser security), resume it.
  if (audioCtx.state === "suspended") {
    await audioCtx.resume();
    console.log("AudioContext Resumed!");
  }

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = "triangle"; // Triangle sounds more like a "thick" piano than Sine
  osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);

  // 2. Volume Envelope:
  // Start at 0.3 volume, then drop to almost 0 over 1 second.
  gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start();
  osc.stop(audioCtx.currentTime + 1);
}

/**
 * 5. PIANO ARCHITECTURE
 * Senior Tip: Use a "userData" object to store non-3D data inside 3D objects.
 */
const keys = [];
const notePattern = [0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1];
let whiteKeyCount = 0;

for (let i = 0; i < 88; i++) {
  const isBlack = notePattern[(i + 9) % 12] === 1;

  const geometry = isBlack
    ? new THREE.BoxGeometry(0.58, 1.0, 2.5) // Black keys are narrower and taller
    : new THREE.BoxGeometry(0.95, 0.6, 4.5);

  const material = new THREE.MeshStandardMaterial({
    color: isBlack ? 0x111111 : 0xffffff,
    roughness: 0.2, // Makes white keys slightly shiny
  });

  const key = new THREE.Mesh(geometry, material);

  // Logic for placing black keys between white keys
  if (!isBlack) {
    key.position.x = whiteKeyCount * 1.02; // 1.02 adds a tiny "gap" between keys
    key.position.y = 0;
    whiteKeyCount++;
  } else {
    // Black keys sit on top (y=0.4) and further back (z=-1)
    key.position.x = (whiteKeyCount - 1) * 1.02 + 0.51;
    key.position.y = 0.4;
    key.position.z = -1.0;
  }

  // Frequency formula for 12-tone equal temperament
  const freq = 440 * Math.pow(2, (i - 48) / 12);

  key.userData = { freq, originalY: key.position.y };
  scene.add(key);
  keys.push(key);
}

/**
 * 6. RAYCASTING (Input Detection)
 */
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

function pressKey(key) {
  if (key.position.y < key.userData.originalY) return; // Prevent double-triggering

  key.position.y -= 0.15; // Visual feedback
  playNote(key.userData.freq);

  setTimeout(() => {
    key.position.y = key.userData.originalY;
  }, 150);
}

window.addEventListener("mousedown", (event) => {
  // Convert mouse coordinates to "Normalized Device Coordinates" (-1 to +1)
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObjects(keys);

  if (intersects.length > 0) {
    pressKey(intersects[0].object);
  }
});

/**
 * 7. RESPONSIVENESS
 * Senior Tip: Always handle window resizing or your aspect ratio will break.
 */
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/**
 * 8. THE ANIMATION LOOP
 */
function animate() {
  requestAnimationFrame(animate);

  // Controls update is required for "damping" (smooth movement)
  controls.update();

  renderer.render(scene, camera);
}
animate();
