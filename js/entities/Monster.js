import { TRAINING_DUMMY } from '../data/mapData.js';
import Entity from './Entity.js';
import { MONSTERS } from '../data/monsters.js';
import { distance } from '../core/IsoMath.js';

export class Monster extends Entity {
  state = 'IDLE';
  attackCooldown = 0;
  repath = 0;
  triggered = false;
  summoned = false;
  enraged = false;
  chargingSkill = null;
  deadTime = 0;

  constructor(spawn) {
    const base = MONSTERS[spawn.monsterId];
    const data = spawn.owner ? { ...base, ...spawn.owner.data.summon?.stats } : base;
    super({ ...spawn, name: data.name, spriteId: data.id });
    this.data = data;
    this.monsterId = data.id;
    this.home = { x: spawn.x, y: spawn.y };
    this.maxHp = this.hp = data.hp;
    this.level = data.level;
    this.ac = data.ac;
    this.magicResist = data.magicResist ?? 0;
    this.isBoss = data.isBoss;
    this.owner = spawn.owner ?? null;
    this.wanderTime = 2 + (spawn.x + spawn.y) % 5;
    this.specialCooldowns = Object.fromEntries((data.specials ?? []).map(skill => [skill.id, skill.interval]));
  }

  get invulnerable() { return this.state === 'RETURN'; }
  get enrageBonuses() { return this.enraged ? this.data.enrage : null; }
  get attackInterval() { return this.data.attackInterval / this.buffMultiplier('attack') / (this.enrageBonuses?.attack ?? 1); }
  get damageMultiplier() { return this.enrageBonuses?.damage ?? 1; }

  getTarget() {
    return { id: this.id, name: this.name, level: this.level, hp: this.hp, maxHp: this.maxHp,
      isBoss: this.isBoss, enraged: this.enraged, debuffs: this.getBuffs().filter(buff => buff.isDebuff),
      chargingSkill: this.chargingSkill && { ...this.chargingSkill } };
  }

  noteHit(world) {
    this.triggered = this.data.aggro !== 'none';
    if (this.data.summon && !this.summoned && this.hp > 0 && this.hp <= this.maxHp / 2) {
      this.summoned = true;
      world.summonSkeletons(this);
    }
    if (this.data.enrage && !this.enraged && this.hp > 0 && this.hp < this.maxHp * this.data.enrage.threshold) {
      this.enraged = true;
      world.log('boss', '[幽冥骨將] 狂化！攻擊加快，注意重擊與碎地。');
    }
  }

  die() {
    this.hp = 0;
    this.alive = false;
    this.state = 'DEAD';
    this.deadTime = 0;
    this.stop();
    this.chargingSkill = null;
    this.animate('death');
  }

  resetEncounter(world) {
    this.teleport(this.home.x, this.home.y);
    this.buffs.clear();
    this.hp = this.maxHp;
    this.alive = true;
    this.state = 'IDLE';
    this.triggered = false;
    this.summoned = false;
    this.enraged = false;
    this.chargingSkill = null;
    for (const skill of this.data.specials ?? []) this.specialCooldowns[skill.id] = skill.interval;
    this.attackCooldown = 0;
    this.repath = 0;
    this.wanderTime = 2;
    if (this.isBoss) world.dismissSummons(this);
    this.animate('idle');
  }

  returnHome(world) {
    if (!this.invulnerable) {
      this.state = 'RETURN';
      this.chargingSkill = null;
      this.buffs.clear();
      this.stop();
      this.repath = 0;
      if (this.isBoss) world.dismissSummons(this);
    }
    if (distance(this, this.home) < 0.06) {
      this.resetEncounter(world);
    } else if (!this.path.length) {
      // If a displaced monster has no path home, recover to its designated spawn.
      if (!this.setPath(world.pathTo(this, this.home, 0, { monster: true }))) this.resetEncounter(world);
    }
  }

  update(dt, world) {
    if (!this.alive) {
      this.deadTime += dt;
      this.updateMotion(dt, 0);
      if (!this.owner && this.deadTime >= this.data.respawnSec) this.resetEncounter(world);
      return;
    }
    const { player, map } = world;
    this.updateBuffs(dt);
    if (this.monsterId === TRAINING_DUMMY) {
      this.updateMotion(dt, 0);
      return;
    }
    const separated = map.getZone(player.x, player.y).zoneType === 'safe' || !world.canMonsterFightAt(this, player);
    const range = distance(this, player);
    const engaged = this.triggered || (this.data.aggro === 'active' && player.alive && !separated && range <= this.data.aggroRange);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.repath = Math.max(0, this.repath - dt);

    if (this.invulnerable || !world.isMonsterWalkable(Math.round(this.x), Math.round(this.y), this) || (engaged &&
        (separated || !player.alive || distance(this, this.home) > 12))) {
      this.returnHome(world);
    } else if (engaged && !this.stunned) {
      this.triggered = true;
      if (this.updateSpecial(dt, world, range)) {
        this.stop();
      } else if (range <= this.data.attackRange && world.hasLineOfSight(this, player)) {
        this.state = 'ATTACK';
        this.stop();
        this.face(player);
        if (this.attackCooldown === 0) world.combat.monsterAttack(this, player);
      } else {
        this.state = 'CHASE';
        if (this.repath === 0) {
          const goal = Math.max(1, this.data.attackRange - 0.25);
          this.setPath(world.pathTo(this, player, goal, {
            monster: true, accepts: point => world.hasLineOfSight(point, player),
          }));
          this.repath = 0.35;
        }
      }
    } else if (!this.stunned && !this.chargingSkill && this.data.moveSpeed && !this.owner && !this.isBoss) {
      this.state = 'IDLE';
      this.wanderTime -= dt;
      if (this.wanderTime <= 0 && !this.path.length) {
        const nearby = world.nearbyWalkable(this.home, 3, this);
        if (nearby.length) this.setPath(world.pathTo(this, nearby[Math.floor(world.random() * nearby.length)], 0, { monster: true }));
        this.wanderTime = 3 + world.random() * 5;
      }
    }
    const movement = this.invulnerable ? 1.4 : this.state === 'IDLE' ? 0.5 : 1;
    this.updateMotion(dt, this.data.moveSpeed * movement * this.buffMultiplier('movement') * (this.enrageBonuses?.movement ?? 1));
    if (this.invulnerable && distance(this, this.home) < 0.06) this.resetEncounter(world);
  }

  updateSpecial(dt, world, range) {
    const { specials } = this.data;
    if (!specials) return false;
    if (this.chargingSkill) {
      this.chargingSkill.remainingSec -= dt;
      if (this.chargingSkill.remainingSec <= 0) {
        const warning = this.chargingSkill;
        this.chargingSkill = null;
        this.animate('attack', 0.5);
        const skill = specials.find(entry => entry.id === warning.id);
        if (skill.range) world.combat.bossStrike(this, warning, skill);
        else world.combat.bossSlam(this, warning, skill);
      }
      return true;
    }
    for (const skill of specials) {
      this.specialCooldowns[skill.id] = Math.max(0, this.specialCooldowns[skill.id] - dt * (this.enrageBonuses?.attack ?? 1));
    }
    const next = specials.find(skill => this.specialCooldowns[skill.id] === 0 &&
      range <= (skill.range ?? skill.radius + 1) &&
      (!skill.range || world.hasLineOfSight(this, world.player)));
    if (!next) return false;
    const location = next.range ? world.player : this;
    this.specialCooldowns[next.id] = next.interval;
    this.face(world.player);
    this.chargingSkill = { id: next.id, name: next.name, x: location.x, y: location.y,
      radius: next.radius, remainingSec: next.duration, duration: next.duration };
    world.log('boss', '[幽冥骨將] ' + next.name + '蓄力，快離開預警圈！');
    return true;
  }
}

export default Monster;
