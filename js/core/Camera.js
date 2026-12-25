import { tileCenter } from './IsoMath.js';

export class Camera {
  offsetX = 0;
  offsetY = 0;
  shakeTime = 0;
  shakeDuration = 0;
  magnitude = 0;

  constructor(width = 0, height = 0, random = Math.random) {
    this.resize(width, height);
    this.random = random;
  }

  get x() { return this.offsetX + this.shakeX; }
  get y() { return this.offsetY + this.shakeY; }
  shakeX = 0;
  shakeY = 0;

  resize(width, height) {
    this.width = width;
    this.height = height;
    if (this.target) this.follow(this.target, 0, true);
  }

  follow(target, dt = 0, immediate = false) {
    this.target = target;
    const position = tileCenter(target.x, target.y);
    const blend = immediate || !this.initialized ? 1 : 1 - Math.exp(-12 * dt);
    this.offsetX += (position.x - this.width / 2 - this.offsetX) * blend;
    const elevation = this.heightAt?.(target.x, target.y) ?? 0;
    this.offsetY += (position.y - elevation - this.height / 2 - this.offsetY) * blend;
    this.initialized = true;
  }

  shake(magnitude = 12, durationMs = 350) {
    this.magnitude = magnitude;
    this.shakeDuration = this.shakeTime = Math.max(0, durationMs) / 1000;
  }

  update(dt, target = this.target) {
    if (target) this.follow(target, dt);
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    const strength = this.shakeTime ? this.magnitude * this.shakeTime / this.shakeDuration : 0;
    this.shakeX = strength ? (this.random() * 2 - 1) * strength : 0;
    this.shakeY = strength ? (this.random() * 2 - 1) * strength : 0;
  }
}

export default Camera;
