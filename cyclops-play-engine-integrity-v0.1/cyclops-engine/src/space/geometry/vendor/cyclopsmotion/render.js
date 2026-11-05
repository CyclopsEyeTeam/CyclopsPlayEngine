// Vendored from CyclopsImage cyclopsmotion/player/render.mjs at 9ca806d (the engine is a static site and cannot reach that repo). Change it there and copy it here.
// CyclopsMotion rig player — drawing a frame. Two ways, from the same frame:
//   SVG: crisp at any size and recolourable; for pages, tools and previews (svgMarkup as text, SvgRigView in a live page).
//   Canvas 2D: each part drawn once to a bitmap, then placed every frame by its bone's matrix; a game draws into this
//   canvas and hands it to WebGL as a texture (CanvasRigView).
// `place`: { x, y, scale } puts the rig's anchor (its ground point) at (x, y).

const outlineOf = rig => rig.style?.outline ?? 4;
const partBody = (part, size) => part.svg ?? (part.raster ? `<image href="${part.raster}" x="0" y="0" width="${size[0]}" height="${size[1]}"/>` : '');
const matrix = m => `matrix(${m.map(v => +v.toFixed(4)).join(' ')})`;
const placement = (rig, { x = 0, y = 0, scale = 1 } = {}) => `translate(${x} ${y}) scale(${scale}) translate(${-rig.anchor[0]} ${-rig.anchor[1]})`;
// Lines keep the material's outline width and round ends, as compose.py's renderer draws them.
const strokeStyle = rig => `stroke-width="${outlineOf(rig)}" stroke-linejoin="round" stroke-linecap="round"`;

/** One frame as SVG markup (a <g>, or a whole <svg> with `standalone`). */
export function svgMarkup(rig, frame, place = {}, { standalone = false, width = rig.size[0], height = rig.size[1], pivots = false } = {}) {
  const parts = frame.visible.map(name => `<g data-part="${name}" transform="${matrix(frame.world[rig.partNode[name]])}">${partBody(rig.parts[name], rig.size)}</g>`).join('');
  const marks = pivots ? rig.order.map(name => { const m = frame.world[name], [px, py] = rig.nodes[name].pivot, x = m[0] * px + m[2] * py + m[4], y = m[1] * px + m[3] * py + m[5]; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#ff2d75" stroke="#fff" stroke-width="1.5"><title>${name}</title></circle>`; }).join('') : '';
  const g = `<g transform="${placement(rig, place)}" ${strokeStyle(rig)}>${parts}${marks}</g>`;
  return standalone ? `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${g}</svg>` : g;
}

/** A live SVG view: one <g> per part made once; each frame only moves, shows and hides them. */
export class SvgRigView {
  constructor(rig, parentSvg) {
    this.rig = rig;
    const ns = 'http://www.w3.org/2000/svg';
    this.root = document.createElementNS(ns, 'g');
    for (const [k, v] of Object.entries({ 'stroke-width': outlineOf(rig), 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })) this.root.setAttribute(k, v);
    this.parts = {};
    for (const part of Object.values(rig.parts).sort((a, b) => a.z - b.z)) {
      const g = document.createElementNS(ns, 'g');
      g.innerHTML = partBody(part, rig.size);
      g.dataset.part = part.name;
      this.root.appendChild(g); this.parts[part.name] = g;
    }
    this.pivots = document.createElementNS(ns, 'g');
    this.root.appendChild(this.pivots);
    parentSvg.appendChild(this.root);
  }
  draw(frame, place = {}, { pivots = false } = {}) {
    this.root.setAttribute('transform', placement(this.rig, place));
    const shown = new Set(frame.visible);
    for (const [name, g] of Object.entries(this.parts)) {
      g.style.display = shown.has(name) ? '' : 'none';
      if (shown.has(name)) g.setAttribute('transform', matrix(frame.world[this.rig.partNode[name]]));
    }
    this.pivots.innerHTML = pivots ? svgMarkup(this.rig, { ...frame, visible: [] }, {}, { pivots: true }).replace(/^<g[^>]*>|<\/g>$/g, '') : '';
  }
}

/** A Canvas 2D view: parts drawn to bitmaps once (at `resolution` × the material size), placed by matrix each frame. */
export class CanvasRigView {
  constructor(rig, { resolution = 2 } = {}) { this.rig = rig; this.resolution = resolution; this.images = {}; }
  async prepare() {
    const [w, h] = this.rig.size, r = this.resolution;
    await Promise.all(Object.values(this.rig.parts).map(async part => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * r}" height="${h * r}" viewBox="0 0 ${w} ${h}"><g ${strokeStyle(this.rig)}>${partBody(part, this.rig.size)}</g></svg>`;
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await image.decode();
      this.images[part.name] = typeof createImageBitmap === 'function' ? await createImageBitmap(image) : image;
    }));
    return this;
  }
  draw(ctx, frame, { x = 0, y = 0, scale = 1 } = {}) {
    const [w, h] = this.rig.size, [ax, ay] = this.rig.anchor;
    ctx.save();
    const base = ctx.getTransform();
    for (const name of frame.visible) {
      const m = frame.world[this.rig.partNode[name]], image = this.images[name];
      if (!image) continue;
      ctx.setTransform(base);
      ctx.translate(x, y); ctx.scale(scale, scale); ctx.translate(-ax, -ay);
      ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
      ctx.drawImage(image, 0, 0, w, h);
    }
    ctx.restore();
  }
}
