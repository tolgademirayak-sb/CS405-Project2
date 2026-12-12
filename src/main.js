import * as T from 'three/webgpu';
import { loadMaps, makeWorld, DESTINATION, ARRIVAL, v, randomSource } from './world.js';
import { FlightCamera } from './camera.js';
import { segmentHit } from './physics.js';
const el = (id) => document.getElementById(id);
const keys = new Set();
const button = el('action');
const ui = {
  start: ['Space Racer', el('briefText').textContent, 'Launch'],
  paused: ['Flight paused', '', 'Resume flight'],
  lost: ['Ship lost.', '', 'Try again'],
  won: ['Hello, Ironfoot.', '', 'Fly again'],
};
const labels = {
  start: 'Ready',
  intro: 'Launching',
  playing: 'Playing',
  paused: 'Paused',
  god: 'God mode',
  return: 'Returning',
  lost: 'Game over',
  won: 'Arrived',
};
const flightKeys = el('keys').innerHTML;
const freeKeys = 'Drag to look · WASD Move · Q/E Down/Up<br>Shift Faster · G Return';
function showError(err) {
  const box = el('error');
  box.hidden = false;
  box.textContent =
    'Flight systems could not start. Open the local HTTP address in Chrome or Edge. ' +
    (err.message || err);
}
window.addEventListener('unhandledrejection', (e) => showError(e.reason));
async function boot() {
  const renderer = new T.WebGPURenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  await renderer.init();
  el('viewport').append(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(53, 1, 0.18, 4500);
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();
  const world = makeWorld(scene, await loadMaps()),
    { ship, belt } = world,
    rig = new FlightCamera(camera);
  const velocity = v(),
    bolts = [],
    dust = [];
  const boltGeo = new T.CylinderGeometry(0.13, 0.13, 5.2, 8);
  boltGeo.rotateX(Math.PI / 2);
  const boltMat = new T.MeshBasicMaterial({ color: 0xfff3ac });
  const trailGeo = new T.CylinderGeometry(0.225, 0.225, 5.5, 8);
  trailGeo.rotateX(Math.PI / 2);
  const trailMat = new T.MeshBasicMaterial({
    color: 0xff5225,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const chipGeo = new T.TetrahedronGeometry(1);
  const chipMats = [0xff922f, 0xffed98, 0xe8dcbd, 0xff5c18, 0x918177].map(
    (color) => new T.MeshBasicMaterial({ color }),
  );
  const rng = randomSource(800);
  let mode,
    score,
    lives,
    speed,
    elapsed,
    invincible,
    cooldown,
    introTime,
    flash,
    accumulator = 0,
    lastTime = null,
    drag = false;
  function setMode(next) {
    mode = next;
    document.body.dataset.mode = next;
    el('state').textContent = labels[next];
    el('keys').innerHTML = next === 'god' ? freeKeys : flightKeys;
    const copy = ui[next];
    el('brief').hidden = !copy;
    if (copy) {
      el('briefTitle').textContent = copy[0];
      let description = copy[1];
      if (next === 'lost') {
        const remaining = Math.round(ship.root.position.distanceTo(DESTINATION));
        description = remaining.toLocaleString('en-US') + ' m short of Ironfoot.';
      } else if (next === 'won') {
        description = 'You made it through the belt with ' + lives + (lives === 1 ? ' life left.' : ' lives left.');
      }
      el('briefText').textContent = description;
      el('briefText').hidden = !description;
      el('bindings').hidden = next !== 'start';
      const finished = next === 'won' || next === 'lost';
      el('flightResult').hidden = !finished;
      if (finished) {
        const seconds = Math.floor(elapsed);
        el('finalScore').textContent = String(score).padStart(2, '0');
        el('flightTime').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      }
      el('actionLabel').textContent = copy[2];
      button.disabled = false;
    }
  }
  function reset() {
    score = 0;
    lives = 3;
    speed = 24;
    elapsed = invincible = cooldown = introTime = flash = 0;
    accumulator = 0;
    keys.clear();
    for (const list of [bolts, dust]) {
      for (const item of list) scene.remove(item.mesh);
      list.length = 0;
    }
    for (const rock of belt.stones) rock.active = true;
    belt.update(0);
    world.planet.rotation.y = 0;
    ship.root.position.setScalar(0);
    ship.hull.rotation.set(0, 0, 0);
    ship.hull.visible = true;
    velocity.setScalar(0);
    rig.reset(ship.root.position);
    setMode('start');
    hud();
  }
  function launch() {
    reset();
    setMode('intro');
  }
  function action() {
    if (mode === 'paused') setMode('playing');
    else if (ui[mode]) launch();
  }
  button.onclick = action;
  function inspect() {
    if (mode === 'playing') {
      rig.detach();
      setMode('god');
    } else if (mode === 'god') {
      rig.startTransition(ship.root.position, v(), 1.2);
      setMode('return');
    }
  }
  addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code))
      e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    switch (e.code) {
      case 'Enter':
        action();
        break;
      case 'KeyR':
        launch();
        break;
      case 'KeyP':
        if (mode === 'playing') setMode('paused');
        else if (mode === 'paused') setMode('playing');
        break;
      case 'KeyG':
        inspect();
        break;
      case 'KeyC':
        if (mode === 'playing') rig.changeView(ship.root.position, velocity);
        break;
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => {
    keys.clear();
    drag = false;
    if (mode === 'playing') setMode('paused');
  });
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (mode === 'god') {
      drag = true;
      renderer.domElement.setPointerCapture(e.pointerId);
    }
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (drag && mode === 'god') rig.look(e.movementX, e.movementY);
  });
  addEventListener('pointerup', () => (drag = false));
  function burst(pos, r) {
    for (let i = 0; i < 38; i++) {
      const spark = i % 2 === 0;
      const chip = new T.Mesh(chipGeo, chipMats[i % chipMats.length]);
      const motion = v(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
      chip.position.copy(pos).addScaledVector(motion, 0.45 * r);
      chip.quaternion.setFromUnitVectors(v(0, 0, 1), motion);
      motion.multiplyScalar(spark ? 10 + 14 * rng() : 3 + 6 * rng());
      const life = spark ? 0.42 + rng() * 0.28 : 0.8 + rng() * 0.43;
      const size = r * (spark ? 0.067 : 0.09 + 0.11 * rng());
      chip.scale.set(size, size, spark ? size * 4 : size);
      scene.add(chip);
      dust.push({ mesh: chip, motion, life, size, spark });
    }
  }
  function fire() {
    const bolt = new T.Mesh(boltGeo, boltMat);
    bolt.add(new T.Mesh(trailGeo, trailMat));
    bolt.position.copy(ship.root.position);
    bolt.position.z -= 3.3;
    scene.add(bolt);
    bolts.push({ mesh: bolt, range: 0 });
  }
  function updateBolts(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i],
        p = b.mesh.position,
        next = p.clone();
      next.z -= (speed + 172) * dt;
      let best = Infinity,
        victim = null;
      for (const rock of belt.stones) {
        if (
          !rock.active ||
          Math.abs(rock.position.x - p.x) > rock.radius + 0.12 ||
          Math.abs(rock.position.y - p.y) > rock.radius + 0.12
        )
          continue;
        const f = segmentHit(p, next, rock.position, rock.radius + 0.12);
        if (f < best) {
          best = f;
          victim = rock;
        }
      }
      b.range += p.distanceTo(next);
      p.copy(next);
      if (victim) {
        victim.active = false;
        score++;
        burst(victim.position, victim.radius);
      }
      if (victim || b.range > 320) {
        scene.remove(b.mesh);
        bolts.splice(i, 1);
      }
    }
  }
  function updateShip(dt) {
    const p = ship.root.position,
      old = p.clone();
    const steer = v(
      Number(keys.has('KeyD')) - Number(keys.has('KeyA')),
      Number(keys.has('KeyW')) - Number(keys.has('KeyS')),
      0,
    );
    if (steer.lengthSq() > 1) steer.normalize();
    speed = T.MathUtils.clamp(
      speed + 12 * dt * (Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'))),
      14,
      36,
    );
    p.addScaledVector(steer, dt * 12);
    p.x = T.MathUtils.clamp(p.x, -25, 25);
    p.y = T.MathUtils.clamp(p.y, -18, 18);
    p.z -= speed * dt;
    velocity.copy(p).sub(old).divideScalar(dt);
    ship.hull.rotation.z = T.MathUtils.damp(ship.hull.rotation.z, -steer.x * 0.38, 7, dt);
    ship.hull.rotation.x = T.MathUtils.damp(ship.hull.rotation.x, steer.y * 0.13, 7, dt);
    ship.hull.visible = invincible <= 0 || Math.floor(invincible * 9) % 2 === 0;
    for (const flame of ship.flames) flame.scale.y = 0.65 + speed * 0.02 + 0.15 * Math.sin(elapsed * 28);
  }
  function gameStep(dt) {
    elapsed += dt;
    invincible = Math.max(0, invincible - dt);
    cooldown -= dt;
    flash = Math.max(0, flash - dt * 1.9);
    updateShip(dt);
    belt.update(elapsed);
    world.planet.rotation.y = elapsed * 0.035;
    if (keys.has('Space') && cooldown <= 0) {
      fire();
      cooldown = 0.22;
    }
    updateBolts(dt);
    for (const rock of belt.stones) {
      if (!rock.active || invincible > 0) continue;
      if (rock.position.distanceToSquared(ship.root.position) < (rock.radius + 1.25) ** 2) {
        rock.active = false;
        lives--;
        invincible = 2;
        flash = 0.95;
        burst(rock.position, rock.radius);
        if (lives === 0) {
          flash = 0;
          setMode('lost');
        }
      }
    }
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i];
      d.life -= dt;
      d.mesh.position.addScaledVector(d.motion, dt);
      if (!d.spark) d.mesh.rotation.x += dt * 3;
      const size = Math.max(0, d.life * d.size);
      d.mesh.scale.set(size, size, d.spark ? size * 5 : size);
      if (d.life <= 0) {
        scene.remove(d.mesh);
        dust.splice(i, 1);
      }
    }
    if (mode === 'playing' && ship.root.position.distanceTo(DESTINATION) < ARRIVAL) setMode('won');
    rig.step(dt, ship.root.position, velocity);
  }
  function hud() {
    if (el('health').dataset.lives !== String(lives)) {
      el('health').dataset.lives = String(lives);
      el('health').innerHTML = '♥'.repeat(lives) + '<span>' + '♡'.repeat(3 - lives) + '</span>';
    }
    el('health').setAttribute('aria-label', lives + ' lives');
    el('score').textContent = String(score).padStart(2, '0');
    el('speed').textContent = Math.round(speed);
    el('dist').textContent = Math.round(ship.root.position.distanceTo(DESTINATION)).toLocaleString(
      'en-US',
    );
    el('cameraLabel').textContent =
      mode === 'god' ? 'Free camera' : rig.side ? 'Side camera' : 'Chase camera';
    el('hit').style.opacity = flash;
  }
  function frame(ms) {
    const dt = lastTime === null ? 0 : Math.min((ms - lastTime) / 1000, 0.25);
    lastTime = ms;
    accumulator += dt;
    const step = 1 / 120;
    while (accumulator >= step) {
      accumulator -= step;
      if (mode === 'playing') gameStep(step);
      else if (mode === 'intro') {
        introTime += step;
        rig.intro(introTime, ship.root.position);
        if (introTime >= 2.4) setMode('playing');
      } else if (mode === 'god') rig.free(step, keys);
      else if (mode === 'return') {
        rig.step(step, ship.root.position, v());
        if (!rig.transition) setMode('playing');
      }
    }
    world.sky.position.copy(camera.position);
    camera.updateMatrixWorld();
    hud();
    renderer.render(scene, camera);
  }
  reset();
  await renderer.compileAsync(scene, camera);
  renderer.setAnimationLoop(frame);
}
boot().catch(showError);
