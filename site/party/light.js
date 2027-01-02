// The light over the table, and the screen it is drawn on. One lamp with a shadow and an even light from above: the
// paint does the rest. Nothing is drawn twice, so a picture costs little on a phone.
import { DirectionalLight, Group, HemisphereLight, PCFShadowMap, SRGBColorSpace, WebGLRenderer } from "./three.js";

export function lights({ shadow = 1024, reach = 14 } = {}) {
  const g = new Group(), key = new DirectionalLight("#fff2dc", 2.05), fill = new HemisphereLight("#ffffff", "#f0cdb4", 2.05);
  key.position.set(-7, 15, 11); key.castShadow = shadow > 0; key.shadow.mapSize.set(shadow || 256, shadow || 256);
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 45 });
  Object.assign(key.shadow, { bias: -0.0006, normalBias: 0.03, radius: 3 });
  g.add(key, key.target, fill);
  return Object.assign(g, { key, fill });
}
export class Picture {
  constructor(canvas) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power", alpha: false });
    this.renderer.outputColorSpace = SRGBColorSpace; Object.assign(this.renderer.shadowMap, { enabled: true, type: PCFShadowMap });
  }
  resize(w, h, ratio = 1) { this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false); }
  render(scene, camera) { this.renderer.render(scene, camera); }
  dispose() { this.renderer.dispose(); }
}
