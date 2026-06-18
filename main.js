import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js";

// ─── DRAG-TO-LOOK CAMERA CONTROLS
// Hold the left mouse button and drag to look around.
// Release the mouse to use your cursor normally (click Exit, click objects, etc.)

var camera; // declared here so helpers below can reference it early

// Helper: move the camera forward / backward
function moveForward(camera, distance) {
    var dir = new THREE.Vector3();
    dir.setFromMatrixColumn(camera.matrix, 0);
    dir.crossVectors(camera.up, dir);
    camera.position.addScaledVector(dir, distance);
}

// Helper: move the camera left / right (strafe)
function moveRight(camera, distance) {
    var dir = new THREE.Vector3();
    dir.setFromMatrixColumn(camera.matrix, 0);
    camera.position.addScaledVector(dir, distance);
}

// STEP 2: Create the Scene, Camera, and Renderer
// Scene = the container that holds everything (objects, lights, etc.)
var scene = new THREE.Scene();
scene.background = new THREE.Color(0xf5f5f5); // Light gray background
scene.fog = new THREE.Fog(0xf5f5f5, 10, 40);  // Fog starts at 10 units, fades out at 40

// Camera = our eyes in the 3D world
// PerspectiveCamera(field-of-view, aspect ratio, near clip, far clip)
var camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    100
);
camera.position.set(0, 1.6, 6); // Start at eye height (1.6 units = ~average human height)

// Renderer = draws everything onto the <canvas> in the browser
var renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio); // Sharp on high-DPI screens
renderer.shadowMap.enabled = true;               // Allow objects to cast shadows
document.body.appendChild(renderer.domElement);  // Add the canvas to the page

// STEP 3: Set Up Controls
// • Click "▶ Click to Explore" to enter the tour
// • Hold left mouse button + drag to look around (cursor stays visible!)
// • Click "✕ Exit Tour" button to leave

var tourActive = false; // true while the player is inside the tour

var instructions = document.getElementById('instructions');
var exitBtn      = document.getElementById('exit-btn');

// Euler angles track where the camera is looking
var euler = new THREE.Euler(0, 0, 0, 'YXZ');
var MAX_LOOK = Math.PI / 2; // can't look past 90° up or down

// Drag state
var isDragging   = false;
var lastMouseX   = 0;
var lastMouseY   = 0;
var dragMoved    = false; // did the mouse actually move during this drag?

// Enter the tour
function enterTour() {
    tourActive = true;
    instructions.style.opacity = '0';
    setTimeout(function () { instructions.style.display = 'none'; }, 400);
    exitBtn.classList.add('visible');
}

// Exit the tour
function exitTour() {
    tourActive = false;
    isDragging = false;
    instructions.style.display = 'flex';
    setTimeout(function () { instructions.style.opacity = '1'; }, 10);
    exitBtn.classList.remove('visible');
    infoPanel.classList.add('hidden');
}

// Click the start screen → enter the tour
instructions.addEventListener('click', enterTour);

// Click the Exit button → leave the tour
exitBtn.addEventListener('click', exitTour);

// Mouse pressed → start a potential drag
renderer.domElement.addEventListener('mousedown', function (e) {
    if (!tourActive) return;
    if (e.button !== 0) return; // left button only
    isDragging  = true;
    dragMoved   = false;
    lastMouseX  = e.clientX;
    lastMouseY  = e.clientY;
});

// Mouse moved → rotate camera (only while dragging)
document.addEventListener('mousemove', function (e) {
    if (!isDragging) return;

    var dx = e.clientX - lastMouseX;
    var dy = e.clientY - lastMouseY;

    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) dragMoved = true;

    euler.setFromQuaternion(camera.quaternion);
    euler.y -= dx * 0.003; // rotate left / right
    euler.x -= dy * 0.003; // rotate up / down
    euler.x  = Math.max(-MAX_LOOK, Math.min(MAX_LOOK, euler.x));
    camera.quaternion.setFromEuler(euler);

    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
});

// Mouse released → end drag; if no movement happened treat as a click on an object
document.addEventListener('mouseup', function (e) {
    if (!isDragging) return;
    isDragging = false;

    // If the mouse barely moved, treat it as a click and check for object hits
    if (!dragMoved && tourActive) {
        // Update NDC to click position before raycasting
        mouseNDC.x =  (e.clientX / window.innerWidth)  * 2 - 1;
        mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;

        raycaster.setFromCamera(mouseNDC, camera);
        var hits = raycaster.intersectObjects(interactableObjects);
        if (hits.length > 0) {
            var obj = hits[0].object;
            infoTitle.textContent = obj.userData.title;
            infoDesc.textContent  = obj.userData.description;
            infoPanel.classList.remove('hidden');
        }
    }
});
// STEP 4: Build the Room (floor, ceiling, four walls)

var ROOM_WIDTH  = 24;
var ROOM_HEIGHT = 10;
var ROOM_DEPTH  = 24;

// --- Floor ---
var floorGeometry = new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_DEPTH);
var floorMaterial = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.8 });
var floor = new THREE.Mesh(floorGeometry, floorMaterial);
floor.rotation.x = -Math.PI / 2; // Rotate flat (planes are vertical by default)
floor.receiveShadow = true;
scene.add(floor);

// --- Ceiling ---
var ceilingGeometry = new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_DEPTH);
var ceilingMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
var ceiling = new THREE.Mesh(ceilingGeometry, ceilingMaterial);
ceiling.rotation.x = Math.PI / 2;
ceiling.position.y = ROOM_HEIGHT;
scene.add(ceiling);

// --- Helper: create a single wall ---
// width, height → size of the wall
// color         → wall colour
// x, y, z       → position in the room
// rotationY     → which direction the wall faces
function createWall(width, height, color, x, y, z, rotationY) {
    var wallGeometry = new THREE.PlaneGeometry(width, height);
    var wallMaterial = new THREE.MeshStandardMaterial({ color: color, roughness: 0.8 });
    var wall = new THREE.Mesh(wallGeometry, wallMaterial);
    wall.position.set(x, y, z);
    wall.rotation.y = rotationY;
    wall.receiveShadow = true;
    scene.add(wall);
}

var WALL_COLOR     = 0xf0f0f0;
var HALF_WIDTH     = ROOM_WIDTH  / 2;
var HALF_HEIGHT    = ROOM_HEIGHT / 2;
var HALF_DEPTH     = ROOM_DEPTH  / 2;

createWall(ROOM_WIDTH,  ROOM_HEIGHT, WALL_COLOR,  0,           HALF_HEIGHT,  -HALF_DEPTH, 0);          // Back wall
createWall(ROOM_WIDTH,  ROOM_HEIGHT, WALL_COLOR,  0,           HALF_HEIGHT,   HALF_DEPTH, Math.PI);    // Front wall
createWall(ROOM_DEPTH,  ROOM_HEIGHT, WALL_COLOR,  -HALF_WIDTH, HALF_HEIGHT,  0,           Math.PI / 2); // Left wall
createWall(ROOM_DEPTH,  ROOM_HEIGHT, WALL_COLOR,   HALF_WIDTH, HALF_HEIGHT,  0,          -Math.PI / 2); // Right wall

// STEP 5: Add Lights
// Ambient light = soft light that fills the whole room equally (no shadows)
var ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
scene.add(ambientLight);

// Main overhead point light (like a ceiling lamp)
var centerLight = new THREE.PointLight(0xffffff, 60, 30);
centerLight.position.set(0, 8, 0);
centerLight.castShadow = true;
scene.add(centerLight);

// Accent lights for mood (one red-pink, one green)
var accentLightRed = new THREE.PointLight(0xffccd5, 30, 15);
accentLightRed.position.set(-8, 2, -8);
scene.add(accentLightRed);

var accentLightGreen = new THREE.PointLight(0xccffea, 30, 15);
accentLightGreen.position.set(8, 2, 8);
scene.add(accentLightGreen);

// STEP 6: Create Interactive Objects
// These are the objects the player can click on to read information

var interactableObjects = []; // Keep track of all clickable objects

// Helper: create a glowing 3D object that shows a popup when clicked
// geometry    → the shape (box, sphere, etc.)
// color       → the colour of the object
// position    → where to place it in the room
// title       → heading shown in the info panel
// description → text shown in the info panel
function createObject(geometry, color, position, title, description) {
    var material = new THREE.MeshStandardMaterial({
        color:            color,
        roughness:        0.3,
        metalness:        0.5,
        emissive:         color,   // Makes the object glow slightly
        emissiveIntensity: 0.1
    });

    var object = new THREE.Mesh(geometry, material);
    object.position.copy(position);
    object.castShadow = true;

    // Store extra data on the object so we can read it on click
    object.userData = {
        title:       title,
        description: description,
        baseGlow:    0.1   // Default glow intensity (brightens on hover)
    };

    scene.add(object);
    interactableObjects.push(object);
    return object;
}

// --- The four interactive objects in the room ---

createObject(
    new THREE.BoxGeometry(1.5, 1.5, 1.5),
    0x00e5ff,
    new THREE.Vector3(-6, 0.75, -6),
    "The Data Cube",
    "A shimmering cube that pulses with raw data. It contains the knowledge of a thousand libraries."
);

createObject(
    new THREE.SphereGeometry(1, 32, 32),
    0xff1a6e,
    new THREE.Vector3(6, 1, 6),
    "Crimson Orb",
    "An orb humming with energy. Legend says it was crafted from a collapsed star at the edge of the galaxy."
);


createObject(
    new THREE.OctahedronGeometry(1),
    0xffaa00,
    new THREE.Vector3(-6, 1.5, 6),
    "Golden Diamond",
    "A perfectly balanced octahedron radiating warmth. Touching it fills you with a sense of calm clarity."
);

// STEP 7: Raycasting – detect which object the mouse is pointing at / clicks on
// A ray is shot from the camera through the mouse cursor position.
// If the ray hits an object, we know the player is pointing at it.

var raycaster = new THREE.Raycaster();

// Tracks the mouse in Normalised Device Coordinates (-1..1 range)
var mouseNDC = new THREE.Vector2(0, 0);

document.addEventListener('mousemove', function (e) {
    // Convert pixel coords → NDC only when not dragging the view
    if (isDragging) return;
    mouseNDC.x =  (e.clientX / window.innerWidth)  * 2 - 1;
    mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

var infoPanel  = document.getElementById('info-panel');
var infoTitle  = document.getElementById('info-title');
var infoDesc   = document.getElementById('info-description');
var closeBtn   = document.getElementById('close-info');

var currentlyHovered = null; // Which object is currently highlighted

// Close the info panel when the X button is clicked
closeBtn.addEventListener('click', function () {
    infoPanel.classList.add('hidden');
});

// Object clicks are handled in the mouseup listener above (drag-to-look section)

// STEP 8: Keyboard Movement (WASD / Arrow Keys)

var keysDown = { W: false, A: false, S: false, D: false };
var moveVelocity = new THREE.Vector3(); // How fast we are currently moving

document.addEventListener('keydown', function (e) {
    if (e.code === 'KeyW' || e.code === 'ArrowUp')    keysDown.W = true;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft')  keysDown.A = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown')  keysDown.S = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keysDown.D = true;
});

document.addEventListener('keyup', function (e) {
    if (e.code === 'KeyW' || e.code === 'ArrowUp')    keysDown.W = false;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft')  keysDown.A = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown')  keysDown.S = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keysDown.D = false;
});

// STEP 9: Animation Loop – runs every frame (≈60 times per second)

var clock = new THREE.Clock(); // Measures time between frames

function animate() {
    requestAnimationFrame(animate); // Ask the browser to call animate() again next frame

    var delta = clock.getDelta(); // Time since the last frame (in seconds)

    // --- Player movement (WASD / Arrow Keys) ---
    if (tourActive) {
        // Gradually slow down (friction / deceleration)
        moveVelocity.x -= moveVelocity.x * 8 * delta;
        moveVelocity.z -= moveVelocity.z * 8 * delta;

        // Accelerate in the pressed direction
        var SPEED = 25;
        if (keysDown.W) moveVelocity.z -= SPEED * delta;
        if (keysDown.S) moveVelocity.z += SPEED * delta;
        if (keysDown.A) moveVelocity.x -= SPEED * delta;
        if (keysDown.D) moveVelocity.x += SPEED * delta;

        // Apply movement to camera using standalone helpers
        moveRight(camera, moveVelocity.x * delta);
        moveForward(camera, -moveVelocity.z * delta);

        // Lock the camera's Y position (no flying up or falling down)
        camera.position.y = 1.6;

        // Keep the player inside the room walls
        camera.position.x = Math.max(-HALF_WIDTH + 1,  Math.min(HALF_WIDTH - 1,  camera.position.x));
        camera.position.z = Math.max(-HALF_DEPTH + 1, Math.min(HALF_DEPTH - 1, camera.position.z));
    }

    // --- Hover highlight ---
    // Shoot a ray through the current mouse position; brighten whatever is under it
    if (!isDragging && tourActive) {
        raycaster.setFromCamera(mouseNDC, camera);
        var hits = raycaster.intersectObjects(interactableObjects);

        // Reset the previously highlighted object back to normal glow
        if (currentlyHovered) {
            currentlyHovered.material.emissiveIntensity = currentlyHovered.userData.baseGlow;
            currentlyHovered = null;
        }

        // Brighten the object under the cursor (if any)
        if (hits.length > 0) {
            currentlyHovered = hits[0].object;
            currentlyHovered.material.emissiveIntensity = 0.6;
        }
    } else if (!tourActive && currentlyHovered) {
        currentlyHovered.material.emissiveIntensity = currentlyHovered.userData.baseGlow;
        currentlyHovered = null;
    }

    // --- Animate the objects: spin and bob up and down ---
    var time = clock.elapsedTime;
    interactableObjects.forEach(function (obj, index) {
        obj.rotation.y += 0.008; // Spin
        obj.position.y += Math.sin(time * 0.8 + index) * 0.001; // Gentle float
    });

    // --- Pulse the main light ---
    centerLight.intensity = 70 + Math.sin(time * 2) * 15;

    // --- Draw the scene ---
    renderer.render(scene, camera);
}

animate(); // Start the loop!

// STEP 10: Handle Window Resize
// Update camera and renderer so nothing looks stretched

window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
