import Entity from './Entity.js';

export class NPC extends Entity {
  constructor(data) {
    super({ ...data, name: [data.title, data.name].filter(Boolean).join(' ') });
    this.data = data;
    this.type = data.type;
    this.interactionRange = 2;
    this.stationaryProp = data.type === 'monolith';
    this.direction = data.direction;
    this.animationTime = (data.x + data.y) % 4 / 4;
  }

  update(dt) { this.animationTime += dt; }
}

export default NPC;
