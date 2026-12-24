(() => {
  const canvas = document.getElementById('dust');
  if (!canvas || navigator.connection?.saveData || !window.WebGL2RenderingContext) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer: coarse)');
  const narrow = matchMedia('(max-width: 900px)');
  let renderer, camera, scene, dust, frame, loading = false, last = 0, time = 0;
  let mouseX = 0, mouseY = 0;

  function init(T) {
    const context = canvas.getContext('webgl2', {
      alpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true
    });
    if (!context) return false;
    renderer = new T.WebGLRenderer({ canvas, context, alpha: true });
    camera = new T.PerspectiveCamera(60, 1, 0.1, 10);
    camera.position.z = 5;
    scene = new T.Scene();

    // Soft edges keep even the nearest motes out of focus.
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 32;
    const brush = sprite.getContext('2d');
    const haze = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
    haze.addColorStop(0, '#fff');
    haze.addColorStop(0.45, '#ffffff70');
    haze.addColorStop(1, '#ffffff00');
    brush.fillStyle = haze;
    brush.fillRect(0, 0, 32, 32);

    const positions = [], colors = [];
    for (let i = 0; i < 80; i++) {
      positions.push(Math.random() - 0.5, Math.random() - 0.5, Math.random() * 2.4 - 1.2);
      new T.Color(i % 3 ? 0xc2a78a : 0xede6de).toArray(colors, i * 3);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    dust = new T.Points(geometry, new T.PointsMaterial({
      map: new T.CanvasTexture(sprite), vertexColors: true, transparent: true,
      opacity: 0.16, depthWrite: false
    }));
    scene.add(dust);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse') return;
      mouseX = event.clientX / innerWidth - 0.5;
      mouseY = event.clientY / innerHeight - 0.5;
    }, { passive: true });
    canvas.addEventListener('webglcontextlost', () => cancelAnimationFrame(frame));
    canvas.addEventListener('webglcontextrestored', sync);
    return true;
  }

  function resize() {
    if (reduced.matches || narrow.matches) return;
    const width = canvas.clientWidth || innerWidth;
    const height = canvas.clientHeight || innerHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const ratio = Math.min(devicePixelRatio, touch.matches ? 1 : 1.25);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
      renderer.setSize(width, height, false);
    }
    dust.scale.set(7.5 * camera.aspect, 7.5, 1);
    dust.material.size = 38 / height;
    dust.geometry.setDrawRange(0, touch.matches ? 14 : 80);
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (now - last < (touch.matches ? 62 : 40)) return;
    const dt = Math.min(now - last, 100) / 1000;
    last = now;
    time += dt;
    camera.position.x += (mouseX * 0.15 - camera.position.x) * dt * 2;
    camera.position.y += (-mouseY * 0.1 - camera.position.y) * dt * 2;
    const position = dust.geometry.attributes.position;
    for (let i = 0; i < dust.geometry.drawRange.count; i++) {
      const y = position.getY(i) + dt * (0.002 + (i % 5) * 0.0007);
      position.setY(i, y > 0.5 ? y - 1 : y);
      position.setX(i, position.getX(i) + dt * 0.0015 * Math.sin(i + time * 0.24));
    }
    position.needsUpdate = true;
    renderer.render(scene, camera);
  }

  function sync() {
    cancelAnimationFrame(frame);
    // Reserve the phone's frame budget for the scroll-linked photos and text.
    const disabled = reduced.matches || narrow.matches;
    canvas.style.visibility = disabled ? 'hidden' : '';
    if (disabled || document.hidden) return;
    if (!window.THREE) {
      if (loading) return;
      loading = true;
      const library = document.createElement('script');
      library.src = 'vendor/three.min.js';
      library.fetchPriority = 'low';
      library.onload = sync;
      document.head.append(library);
      return;
    }
    if (!renderer && !init(window.THREE)) return;
    resize();
    last = performance.now();
    frame = requestAnimationFrame(animate);
  }

  reduced.addEventListener('change', sync);
  narrow.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  // Give the cover, typefaces and navigation priority over decorative particles.
  if (window.requestIdleCallback) requestIdleCallback(sync, { timeout: 1800 });
  else setTimeout(sync, 1200);
})();
