import { ITEMS, MAX_ENCHANT } from '../data/items.js';

export function enchantChance(current, safe, blessed = false) {
  if (current >= MAX_ENCHANT) return 0;
  if (current < safe) return 1;
  const chances = blessed ? [0.55, 0.38, 0.25, 0.15] : [0.5, 0.33, 0.2, 0.12];
  return chances[Math.min(current - safe, 3)];
}

export class EnchantSystem {
  selection = null;
  skipConfirmation = false;

  constructor(world) { this.world = world; }

  begin(scrollUid) {
    const { player, inventory } = this.world;
    const item = ITEMS[inventory.find(scrollUid)?.itemId];
    if (!player.alive || player.stunned || !item?.targetType) return false;
    this.selection = { active: true, scrollUid, targetType: item.targetType };
    this.world.emit('enchant:mode', { ...this.selection });
    return true;
  }

  cancel() {
    if (!this.selection) return false;
    this.selection = null;
    this.world.emit('enchant:mode', { active: false });
    return true;
  }

  preview(targetReference, scrollUid = this.selection?.scrollUid) {
    if (!scrollUid) return null;
    const { inventory } = this.world;
    const target = inventory.getEquipmentEntry(targetReference);
    const scroll = ITEMS[inventory.find(scrollUid)?.itemId];
    const item = ITEMS[target?.itemId];
    if (!scroll?.targetType || !target || item?.category !== scroll.targetType || target.enchant >= MAX_ENCHANT) return null;
    return { itemName: item.name, scrollName: scroll.name, oldEnchant: target.enchant,
      chance: enchantChance(target.enchant, item.safeEnchant, scroll.blessed),
      risky: target.enchant >= item.safeEnchant, targetUid: target.uid };
  }

  apply(targetReference, { scrollUid = this.selection?.scrollUid,
    confirmed = false, skipConfirmation = false } = {}) {
    const { player, inventory, random } = this.world;
    if (!scrollUid || !player.alive || player.stunned) return null;
    const preview = this.preview(targetReference, scrollUid);
    if (!preview) return null;
    if (preview.risky && !confirmed && !this.skipConfirmation) return { ...preview, requiresConfirmation: true };
    const scroll = ITEMS[inventory.find(scrollUid).itemId];
    const target = inventory.getEquipmentEntry(preview.targetUid);
    if (confirmed && skipConfirmation) this.skipConfirmation = true;

    this.world.save();
    inventory.remove(scrollUid, 1, false);
    const success = preview.chance === 1 || random() < preview.chance;
    let newEnchant = null;
    let jump;
    if (success) {
      jump = 1;
      if (scroll.blessed && !preview.risky) {
        const roll = random();
        jump = roll < 0.55 ? 1 : roll < 0.85 ? 2 : 3;
      }
      newEnchant = Math.min(MAX_ENCHANT, target.enchant + jump);
      jump = newEnchant - target.enchant;
      target.enchant = newEnchant;
      player.statsLog.maxEnchantReached = Math.max(player.statsLog.maxEnchantReached, newEnchant);
    } else {
      inventory.destroyGear(target.uid, false);
      player.statsLog.itemsBroken++;
    }
    player.refreshDerived();
    const { itemName, oldEnchant } = preview;
    this.cancel();
    inventory.notify();
    const result = { success, itemName, oldEnchant, newEnchant: newEnchant ?? 0 };
    if (jump !== undefined) result.jump = jump;
    this.world.emit('enchant:result', result);
    if (success) {
      const bonus = jump > 1 ? '，連跳 +' + jump + '！' : '！';
      this.world.log('enchantOk', '你的 +' + oldEnchant + ' ' + itemName + ' 發出光芒，變成 +' + newEnchant + ' ' + itemName + bonus);
      this.world.sound('sfx_enchant_ok');
      this.world.effect('vfx_enchant_success', player, 0.5);
    } else {
      this.world.log('danger', '[警告] 你的 +' + oldEnchant + ' ' + itemName + ' 靈光潰散，法寶崩碎！');
      this.world.sound('sfx_enchant_fail');
      this.world.effect('vfx_enchant_fail', player, 0.5);
      this.world.camera?.shake(12, 350);
    }
    this.world.save();
    return result;
  }
}

export default EnchantSystem;
