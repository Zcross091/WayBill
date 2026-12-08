/* WayBill hero Three.js background
   Floating abstract receipt/bill shapes with slow rotation and gentle pointer
   parallax. Respects prefers-reduced-motion (skips entirely, CSS gradient
   fallback shows instead), pauses when hidden/off-screen, clamps DPR, and
   fully disposes on unload. Loaded as a module at the end of body. */
import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three/0.170.0/three.module.js';

(() => {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  camera.position.set(0, 0, 7);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  renderer.setClearColor(0x000000, 0);

  const group = new THREE.Group();
  scene.add(group);

  const shapeCount = 10;
  const shapes = [];
  for (let i = 0; i < shapeCount; i++) {
    const geo = new THREE.BoxGeometry(0.6, 1.2, 0.1);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      transparent: true,
      opacity: 0.15 + Math.random() * 0.15,
      roughness: 0.7,
      metalness: 0.1,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 8,
      (Math.random() - 0.5) * 4
    );
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    mesh.userData = {
      rotSpeed: {
        x: (Math.random() - 0.5) * 0.02,
        y: (Math.random() - 0.5) * 0.02,
      },
      floatSpeed: 0.5 + Math.random() * 1.5,
      floatOffset: Math.random() * Math.PI * 2,
    };
    group.add(mesh);
    shapes.push(mesh);
  }

  const ambient = new THREE.AmbientLight(0xffffff, 0.5);
  scene.add(ambient);
  const point = new THREE.PointLight(0x1d4ed8, 1, 20);
  point.position.set(5, 5, 5);
  scene.add(point);

  let mouse = new THREE.Vector2(0, 0);
  const target = new THREE.Vector2(0, 0);
  const onPointerMove = (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  let width = canvas.clientWidth;
  let height = canvas.clientHeight;
  const updateSize = () => {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };
  updateSize();
  window.addEventListener('resize', updateSize, { passive: true });

  let visible = true;
  const obs = new IntersectionObserver(
    (entries) => {
      visible = entries[0]?.isIntersecting !== false;
    },
    { threshold: 0 }
  );
  obs.observe(canvas);

  let hidden = false;
  const onVisibility = () => {
    hidden = document.hidden;
  };
  document.addEventListener('visibilitychange', onVisibility);

  const clock = new THREE.Clock();
  let rafId;
  function animate() {
    rafId = requestAnimationFrame(animate);
    if (hidden || !visible) return;

    const t = clock.getElapsedTime();
    target.x = mouse.x * 0.4;
    target.y = mouse.y * 0.4;
    camera.position.x += (target.x - camera.position.x) * 0.05;
    camera.position.y += (target.y - camera.position.y) * 0.05;
    camera.lookAt(scene.position);

    shapes.forEach((mesh) => {
      mesh.rotation.x += mesh.userData.rotSpeed.x;
      mesh.rotation.y += mesh.userData.rotSpeed.y;
      mesh.position.y +=
        Math.sin(t * mesh.userData.floatSpeed + mesh.userData.floatOffset) * 0.005;
    });

    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(animate);

  function dispose() {
    cancelAnimationFrame(rafId);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', updateSize);
    window.removeEventListener('pointermove', onPointerMove);
    obs.disconnect();
    shapes.forEach((mesh) => {
      group.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
    renderer.dispose();
  }

  window.addEventListener('beforeunload', dispose, { once: true });
})();
