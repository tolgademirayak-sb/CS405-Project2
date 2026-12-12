import { Euler, Vector3 } from 'three/webgpu';

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const CHASE = v(0, 3.15, 11.6),
  AIM = v(0, 0, -75),
  SIDE = v(7, 2.1, 5.3),
  SIDE_AIM = v(0, 0.3, -2);
export function cubic([a, b, c, d], t) {
  const u = 1 - t;
  return a
    .clone()
    .multiplyScalar(u * u * u)
    .addScaledVector(b, 3 * u * u * t)
    .addScaledVector(c, 3 * u * t * t)
    .addScaledVector(d, t * t * t);
}
function tangent([a, b, c, d], t, duration) {
  const u = 1 - t;
  return b
    .clone()
    .sub(a)
    .multiplyScalar((3 * u * u) / duration)
    .addScaledVector(c.clone().sub(b), (6 * u * t) / duration)
    .addScaledVector(d.clone().sub(c), (3 * t * t) / duration);
}
function segment(start, velocity, end, endVelocity, duration) {
  return [
    start.clone(),
    start.clone().addScaledVector(velocity, duration / 3),
    end.clone().addScaledVector(endVelocity, -duration / 3),
    end.clone(),
  ];
}

// Each channel preserves the previous endpoint velocity when it rebuilds a cubic.
class Follower {
  reset(p) {
    this.p = p.clone();
    this.velocity = v();
    this.elapsed = 0;
    this.curve = null;
  }
  move(dt, desired, velocity, duration) {
    if (!this.curve || this.elapsed >= duration - 1e-7) {
      const end = desired.clone().addScaledVector(velocity, duration);
      this.curve = segment(this.p, this.velocity, end, velocity, duration);
      this.elapsed = 0;
    }
    this.elapsed += dt;
    const t = Math.min(1, this.elapsed / duration);
    this.p = cubic(this.curve, t);
    this.velocity = tangent(this.curve, t, duration);
  }
}
export class FlightCamera {
  constructor(camera) {
    this.camera = camera;
    this.eye = new Follower();
    this.aim = new Follower();
    this.pos = v();
    this.target = v();
    this.velocity = v();
    this.aimVelocity = v();
    this.angles = new Euler(0, 0, 0, 'YXZ');
    this.reset(v());
  }
  reset(ship) {
    this.side = false;
    this.transition = null;
    this.eye.reset(ship.clone().add(CHASE));
    this.aim.reset(ship.clone().add(AIM));
    this.pos.copy(ship).add(v(-2.1, 3.9, 11.8));
    this.target.copy(ship).add(v(-7.1, 0.3, -12));
    this.velocity.setScalar(0);
    this.aimVelocity.setScalar(0);
    this.apply();
  }
  apply() {
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.target);
  }
  intro(time, ship) {
    // Both pieces take 1.2 seconds. Their control edges match at the shared knot.
    const a = v(-2.1, 3.9, 11.8),
      b = v(-5, 5, 9),
      c = v(-6, 5.6, 10.8),
      joint = v(-4, 5, 11);
    const paths = [
      [a, b, c, joint],
      [joint, joint.clone().multiplyScalar(2).sub(c), CHASE, CHASE],
    ];
    const t = Math.min(2, time / 1.2),
      i = Math.min(1, Math.floor(t));
    this.pos.copy(cubic(paths[i], t - i)).add(ship);
    this.target.copy(cubic([v(-7.1, 0.3, -12), v(-7.1, 0.3, -12), AIM, AIM], t / 2)).add(ship);
    this.apply();
  }
  changeView(ship, shipVelocity) {
    this.side = !this.side;
    this.startTransition(ship, shipVelocity, 0.82);
  }
  startTransition(ship, shipVelocity, duration) {
    const end = this.side ? SIDE : CHASE,
      aimEnd = this.side ? SIDE_AIM : AIM;
    this.transition = {
      elapsed: 0,
      duration,
      eye: segment(
        this.pos.clone().sub(ship),
        this.velocity.clone().sub(shipVelocity),
        end,
        v(),
        duration,
      ),
      aim: segment(
        this.target.clone().sub(ship),
        this.aimVelocity.clone().sub(shipVelocity),
        aimEnd,
        v(),
        duration,
      ),
    };
  }
  step(dt, ship, shipVelocity) {
    const tr = this.transition;
    if (tr) {
      tr.elapsed += dt;
      const t = Math.min(1, tr.elapsed / tr.duration);
      this.pos.copy(cubic(tr.eye, t)).add(ship);
      this.target.copy(cubic(tr.aim, t)).add(ship);
      this.velocity.copy(tangent(tr.eye, t, tr.duration)).add(shipVelocity);
      this.aimVelocity.copy(tangent(tr.aim, t, tr.duration)).add(shipVelocity);
      if (t >= 1) {
        this.eye.reset(this.pos);
        this.aim.reset(this.target);
        this.eye.velocity.copy(shipVelocity);
        this.aim.velocity.copy(shipVelocity);
        this.transition = null;
      }
    } else {
      this.eye.move(dt, ship.clone().add(this.side ? SIDE : CHASE), shipVelocity, 0.25);
      this.aim.move(dt, ship.clone().add(this.side ? SIDE_AIM : AIM), shipVelocity, 0.175);
      this.pos.copy(this.eye.p);
      this.target.copy(this.aim.p);
      this.velocity.copy(this.eye.velocity);
      this.aimVelocity.copy(this.aim.velocity);
    }
    this.apply();
  }
  detach() {
    this.angles.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.velocity.setScalar(0);
    this.aimVelocity.setScalar(0);
  }
  look(dx, dy) {
    this.angles.y -= dx * 0.003;
    this.angles.x = Math.max(-1.51, Math.min(1.51, this.angles.x - dy * 0.003));
  }
  free(dt, keys) {
    this.camera.quaternion.setFromEuler(this.angles);
    const axis = v(
      Number(keys.has('KeyD')) - Number(keys.has('KeyA')),
      0,
      Number(keys.has('KeyS')) - Number(keys.has('KeyW')),
    );
    axis.applyQuaternion(this.camera.quaternion);
    axis.y += Number(keys.has('KeyE')) - Number(keys.has('KeyQ'));
    this.velocity
      .copy(axis.normalize())
      .multiplyScalar(keys.has('ShiftLeft') || keys.has('ShiftRight') ? 76 : 18);
    this.pos.addScaledVector(this.velocity, dt);
    this.target.copy(this.pos).add(v(0, 0, -22).applyQuaternion(this.camera.quaternion));
    this.aimVelocity.copy(this.velocity);
    this.camera.position.copy(this.pos);
  }
}
