// PNG / SVG 雙軌資產載入。manifest 或個別圖片缺漏時靜默降級，查詢回傳 null、繪製回傳 false。

const CATEGORIES = ['tiles', 'props', 'sprites', 'drops', 'icons', 'vfx', 'ui'];

// UI 圖片以 CSS 變數注入，只在確定載入成功後才出現 url()，避免缺圖時產生 404
const CURSORS = {
  ui_cursor_default: { prop: '--cursor-default', hotspot: [0, 0], fallback: 'default' },
  ui_cursor_attack: { prop: '--cursor-attack', hotspot: [4, 4], fallback: 'crosshair' },
  ui_cursor_talk: { prop: '--cursor-talk', hotspot: [4, 4], fallback: 'help' },
  ui_cursor_pickup: { prop: '--cursor-pickup', hotspot: [8, 8], fallback: 'grab' },
  ui_cursor_blocked: { prop: '--cursor-blocked', hotspot: [16, 16], fallback: 'not-allowed' },
};

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function frameIndex(time, fps, frames, loop) {
  const i = Math.floor(Math.max(0, time) * fps);
  return loop ? i % frames : Math.min(i, frames - 1);
}

class AssetManagerImpl {
  #manifest = null;
  #images = new Map();

  /** 載入 manifest 與全部圖片；永不 reject。 */
  async load(url = 'assets/manifest.json') {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) return false;
      this.#manifest = await res.json();
    } catch {
      return false;
    }

    const sources = new Set();
    for (const category of CATEGORIES) {
      for (const def of Object.values(this.#manifest[category] ?? {})) {
        if (def.src) sources.add(def.src);
        for (const src of Object.values(def.directions ?? {})) sources.add(src);
      }
    }
    await Promise.all([...sources].map(async (src) => {
      const img = await loadImage(src);
      if (img) this.#images.set(src, img);
    }));
    this.#applyCssVariables();
    return true;
  }

  getDef(category, id) {
    return this.#manifest?.[category]?.[id] ?? null;
  }

  /** 已載入的 Image；缺圖為 null。 */
  getImage(category, id) {
    return this.#images.get(this.getDef(category, id)?.src) ?? null;
  }

  /** 已確認可載入的絕對網址；缺圖為 null。 */
  getSrc(category, id) {
    return this.getImage(category, id)?.src ?? null;
  }

  /** 繪製橫排單列資產（tiles / props / drops / vfx）。缺圖回傳 false。 */
  draw(ctx, category, id, { x, y, time = 0, rotation = 0, scale = 1, alpha = 1, loop = true, frame }) {
    const def = this.getDef(category, id);
    const img = this.getImage(category, id);
    if (!img) return false;

    const frames = def.frames ?? 1;
    const density = def.pixelRatio ?? 1;
    const w = def.w ?? img.naturalWidth / (frames * density);
    const h = def.h ?? img.naturalHeight / density;
    const [px, py] = def.pivot ?? [w / 2, h / 2];
    const index = Number.isInteger(frame) ? Math.max(0, Math.min(frames - 1, frame)) :
      frames > 1 ? frameIndex(time, def.fps ?? 8, frames, loop) : 0;

    ctx.save();
    ctx.globalAlpha *= alpha;
    if (def.blend) ctx.globalCompositeOperation = def.blend;
    ctx.translate(Math.round(x), Math.round(y));
    if (rotation) ctx.rotate(rotation);
    if (scale !== 1) ctx.scale(scale, scale);
    ctx.drawImage(img, index * w * density, 0, w * density, h * density, -px, -py, w, h);
    ctx.restore();
    return true;
  }

  /** 繪製角色 / 怪物 Sprite Sheet。sw、nw 由 se、ne 鏡像。缺圖回傳 false。 */
  drawSprite(ctx, id, { dir = 'se', anim = 'idle', time = 0, progress, x, y, scale = 1, alpha = 1 }) {
    const def = this.getDef('sprites', id);
    if (!def) return false;
    const flip = dir === 'sw' || dir === 'nw';
    const base = dir === 'ne' || dir === 'nw' ? 'ne' : 'se';
    const img = this.#images.get(def.directions?.[base]) ?? this.#images.get(def.directions?.se);
    const clip = def.animations?.[anim] ?? def.animations?.idle;
    if (!img || !clip) return false;

    const { frameW: w, frameH: h, pivot: [px, py] } = def;
    const density = def.pixelRatio ?? 1;
    const frame = Number.isFinite(progress) ?
      Math.min(clip.frames - 1, Math.floor(Math.max(0, progress) * clip.frames)) :
      frameIndex(time, clip.fps, clip.frames, clip.loop);
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(flip ? -scale : scale, scale);
    ctx.drawImage(img, frame * w * density, clip.row * h * density,
      w * density, h * density, -px, -py, w, h);
    ctx.restore();
    return true;
  }

  #applyCssVariables() {
    const root = document.documentElement;
    const cssUrl = (id) => {
      const src = this.getSrc('ui', id);
      return src && `url("${src}")`;
    };

    const frame = cssUrl('ui_panel_frame');
    if (frame) {
      const slice = this.getDef('ui', 'ui_panel_frame').slice ?? 16;
      root.style.setProperty('--panel-border-image', `${frame} ${slice} fill / 16px stretch`);
      root.classList.add('has-panel-frame');
    }
    const slot = cssUrl('ui_slot_bg');
    if (slot) root.style.setProperty('--slot-image', slot);
    const title = cssUrl('ui_title_bg');
    if (title) {
      root.style.setProperty('--title-image', title);
      root.classList.add('has-title-bg');
    }
    for (const [id, { prop, hotspot, fallback }] of Object.entries(CURSORS)) {
      const cursor = cssUrl(id);
      if (!cursor) continue;
      const [hx, hy] = this.getDef('ui', id).hotspot ?? hotspot;
      root.style.setProperty(prop, `${cursor} ${hx} ${hy}, ${fallback}`);
    }
  }
}

export const AssetManager = new AssetManagerImpl();
export default AssetManager;
