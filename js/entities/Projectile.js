import { distance } from '../core/IsoMath.js';

export class Projectile {
  age = 0;
  done = false;

  constructor({ assetId, from, target, speed = 14, onImpact }) {
    Object.assign(this, { assetId, x: from.x, y: from.y, target, speed, onImpact });
    this.angle = 0;
  }

  update(dt) {
    if (this.done) return;
    this.age += dt;
    const length = distance(this, this.target);
    const dx = this.target.x - this.x;
    const dy = this.target.y - this.y;
    if (length > 0) this.angle = Math.atan2((dx + dy) * 16, (dx - dy) * 32);
    if (length <= dt * this.speed) {
      this.x = this.target.x;
      this.y = this.target.y;
      this.done = true;
      this.onImpact?.(this.target);
      return;
    }
    this.x += dx * dt * this.speed / length;
    this.y += dy * dt * this.speed / length;
  }
}

export default Projectile;
