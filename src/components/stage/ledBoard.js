import * as THREE from 'three';

/** What a theme can choose to put around the board. */
const FRAMES = ['neon', 'bulbs', 'slim'];

/**
 * The big LED screen over the teams. The page writes on it: the board follows one
 * of the page's own elements and lights up exactly behind it, wherever the camera
 * is. Its edge is a line of light, or a row of bulbs, that burns down with the clock.
 */

// How far its glow reaches, and how thick its edge is, on a screen 900 high.
const REACH = 190;
const EDGE = 5;

export function createLedBoard({ scene, camera, size, palette, track, renderer }) {
  const uniforms = {
    extent: { value: new THREE.Vector2(1, 1) },
    corner: { value: 1 },
    unit: { value: 1 },
    level: { value: 0 },
    // How much time is left, 0 to 1, and how far the light has swept across.
    left: { value: 1 },
    sweep: { value: 2 },
    // How far the light has run round the edge since the board came on, 0 to 1.
    drawn: { value: 1 },
    frame: { value: 0 },
    clock: { value: 0 },
    // A flash of colour over the whole board, for right and wrong.
    flash: { value: new THREE.Color() },
    high: { value: new THREE.Color() },
    middle: { value: new THREE.Color() },
    low: { value: new THREE.Color() },
    edge: { value: new THREE.Color() },
    halo: { value: new THREE.Color() },
  };
  const material = track(
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform vec2 extent;
        uniform float unit;
        varying vec2 vAt;
        void main() {
          vAt = position.xy * 2.0 * (extent + ${REACH.toFixed(1)} * unit);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec2 extent;
        uniform float corner, unit, level, left, sweep, drawn, clock;
        uniform int frame;
        uniform vec3 high, middle, low, edge, halo, flash;
        varying vec2 vAt;

        // How far outside the board this is, in pixels of the page.
        float outside(vec2 p) {
          vec2 q = abs(p) - extent + corner;
          return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
        }

        // How far round the edge this is, clockwise from the top, and the whole way round.
        vec2 along(vec2 p) {
          vec2 run = extent - corner;
          vec2 q = abs(p) - run;
          float arc = corner * 1.5707963;
          float quarter = run.x + arc + run.y;
          float s;
          if (q.x > 0.0 && q.y > 0.0) s = run.x + corner * atan(q.x, q.y);
          else if (extent.y - abs(p.y) < extent.x - abs(p.x)) s = min(abs(p.x), run.x);
          else s = run.x + arc + run.y - min(abs(p.y), run.y);
          if (p.x >= 0.0) s = p.y >= 0.0 ? s : 2.0 * quarter - s;
          else s = p.y >= 0.0 ? 4.0 * quarter - s : 2.0 * quarter + s;
          return vec2(s, 4.0 * quarter);
        }

        void main() {
          float d = outside(vAt);
          float inside = smoothstep(0.75, -0.75, d);

          // The picture: light in the middle, dark towards the corners.
          vec2 p = vAt / extent;
          float far = length((p - vec2(0.0, 0.25)) / vec2(1.7, 2.1));
          vec3 fill = mix(high, middle, smoothstep(0.0, 0.56, far));
          fill = mix(fill, low, smoothstep(0.5, 1.05, far));
          float band = (p.x + p.y * extent.y / extent.x * 0.6) * 0.5 + 0.5 - sweep;
          fill += (high + edge * 0.12) * exp(-band * band * 90.0) * 0.9;
          fill += flash * (0.1 + 0.42 * smoothstep(-90.0 * unit, 0.0, d));

          // The edge. What the clock has used up is only a dim line.
          float width = ${EDGE.toFixed(1)} * unit;
          float rim = smoothstep(0.75, -0.75, abs(d + width * 0.5) - width * 0.5);
          vec2 way = along(vAt);
          float gone = (1.0 - left) * way.y;
          float lit = left > 0.999 ? 1.0 : smoothstep(-1.5, 1.5, way.x - gone) * step(0.001, left);
          // The glow beside the line fades out softly where the line ends.
          float past = way.x < gone ? min(gone - way.x, way.x) : 0.0;
          float shine = exp(-past / (26.0 * unit)) * step(0.001, left);
          float head = left > 0.999 || left < 0.001 ? 0.0 : exp(-abs(way.x - gone) / (9.0 * unit));
          fill += edge * shine * exp(d / (24.0 * unit)) * 0.12;
          // The light runs both ways round from the top as the board comes on.
          float ran = drawn * way.y * 0.5;
          float near = min(way.x, way.y - way.x);
          float there = drawn > 0.999 ? 1.0 : smoothstep(2.0, -2.0, near - ran);
          float spark = drawn > 0.999 ? 0.0 : exp(-abs(near - ran) / (12.0 * unit));
          lit *= there;
          shine *= there;
          vec3 color = fill;
          if (frame == 1) {
            // Bulbs, a third of them always resting, so that the light seems to run.
            float count = max(3.0, floor(way.y / (33.0 * unit) / 3.0) * 3.0);
            float gap = way.y / count;
            float one = floor(way.x / gap);
            vec2 at = vec2((fract(way.x / gap) - 0.5) * gap, d + 11.0 * unit) / unit;
            float r = length(at);
            float resting = step(0.5, mod(one - floor(clock * 5.0), 3.0));
            float on = lit * (0.3 + 0.7 * resting);
            float rail = smoothstep(11.5, 10.0, abs(at.y)) * step(-24.0 * unit, d);
            color = mix(color, low * 0.6, rail * 0.8);
            color += edge * rail * 0.05;
            color = mix(color, edge * (0.16 + 1.5 * on) + vec3(0.5) * on, smoothstep(7.4, 6.2, r));
            color += edge * on * exp(-max(0.0, r - 6.0) / 5.0) * 0.4;
            color = mix(color, edge * (0.25 + 0.6 * there), rim * 0.8);
          } else {
            color = mix(color, edge * (0.2 + 1.15 * lit + 2.6 * head), rim);
          }
          color += edge * spark * smoothstep(-26.0 * unit, 0.0, d) * 2.4;

          // Around it, the light it throws on the curtain.
          float off = max(d, 0.0) / unit;
          float end = smoothstep(${REACH.toFixed(1)}, ${(REACH * 0.45).toFixed(1)}, off);
          vec3 glow = edge * (0.05 + 0.3 * shine) * exp(-off / 16.0) * (frame == 2 ? 0.25 : 1.0);
          glow += edge * spark * exp(-off / 14.0) * 1.6 + flash * exp(-off / 40.0) * 0.8;
          glow += halo * exp(-off / 62.0);

          gl_FragColor = vec4(color * inside + glow * end * (1.0 - inside), inside) * level;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  const panel = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1)), material);
  panel.frustumCulled = false;
  panel.visible = false;
  // Over the light beams, so that the words on it always stay clear.
  panel.renderOrder = 5;
  scene.add(panel);

  let element = null;
  let isNew = false;
  let tone = 'question';
  let part = 1;
  let critical = false;
  const wanted = new THREE.Color();
  const place = new THREE.Vector3();

  /** Holds the board `deep` metres away, exactly behind the page's element. */
  function hold(deep) {
    const stage = renderer.domElement.getBoundingClientRect();
    // While the whole page shakes, both are a little bigger.
    const zoom = stage.width / size.width || 1;
    const seen = element.getBoundingClientRect();
    if (!seen.width || !seen.height) return;
    const box = {
      left: (seen.left - stage.left) / zoom,
      top: (seen.top - stage.top) / zoom,
      width: seen.width / zoom,
      height: seen.height / zoom,
    };
    const style = getComputedStyle(element);
    const round = style.borderTopLeftRadius;
    const corner = round.endsWith('%') ? (parseFloat(round) / 100) * box.width : parseFloat(round);
    const unit = size.height / 900;
    uniforms.unit.value = unit;
    uniforms.extent.value.set(box.width / 2, box.height / 2);
    uniforms.corner.value = Math.max(1, Math.min(corner || 0, box.width / 2, box.height / 2));

    // From a place on the screen to one in the scene.
    const { elements } = camera.projectionMatrix;
    const x = ((box.left + box.width / 2) / size.width) * 2 - 1;
    const y = 1 - ((box.top + box.height / 2) / size.height) * 2;
    place.set(
      (deep * (x + elements[8])) / elements[0],
      (deep * (y + elements[9])) / elements[5],
      -deep,
    );
    panel.quaternion.copy(camera.quaternion);
    panel.position.copy(place.applyQuaternion(camera.quaternion).add(camera.position));
    panel.scale.set(
      ((box.width + 2 * REACH * unit) * 2 * deep) / (size.width * elements[0]),
      ((box.height + 2 * REACH * unit) * 2 * deep) / (size.height * elements[5]),
      1,
    );
  }

  return {
    get on() {
      return Boolean(element);
    },
    /** Lights up behind `next`, one of the page's elements, or switches off. */
    follow(next, nextTone = 'question') {
      if (next && (next !== element || nextTone !== tone)) isNew = true;
      element = next;
      if (next) tone = nextTone;
    },
    /** A place on the board in the scene: -1 to 1 across, and -1, its foot, to 1. */
    at(across, up, into) {
      const { x, y } = uniforms.extent.value;
      const rim = REACH * uniforms.unit.value;
      panel.updateMatrixWorld();
      return panel.localToWorld(
        into.set((across * x) / (x + rim) / 2, (up * y) / (y + rim) / 2, 0),
      );
    },
    setFrame(name) {
      uniforms.frame.value = Math.max(0, FRAMES.indexOf(name));
    },
    /** Lights the whole board up in this colour for a moment. */
    flash(color) {
      uniforms.flash.value.copy(color);
    },
    setClock(next, isCritical = false) {
      part = next;
      critical = isCritical;
    },
    /** Call it once the camera stands. `deep` is how far away the board hangs. */
    update(delta, { deep, still }) {
      uniforms.clock.value += delta;
      const style = element && getComputedStyle(element);
      const shown = style && style.visibility !== 'hidden' ? Number(style.opacity) : 0;
      if (element) hold(deep);
      // The light runs round the edge from the moment the page shows its element.
      if (isNew && shown > 0.02) {
        isNew = false;
        uniforms.sweep.value = -0.35;
        uniforms.drawn.value = 0;
      }
      const ease = still ? 1 : 1 - Math.exp(-delta * (shown ? 16 : 13));
      uniforms.level.value += (shown - uniforms.level.value) * ease;
      panel.visible = uniforms.level.value > 0.004;
      if (!panel.visible) return;
      uniforms.sweep.value = still ? 2 : Math.min(2, uniforms.sweep.value + delta * 1.9);
      uniforms.drawn.value = still ? 1 : Math.min(1, uniforms.drawn.value + delta * 1.5);
      uniforms.flash.value.multiplyScalar(still ? 0 : Math.exp(-delta * 3.2));

      // The clock ticks once a second; the light burns down evenly in between.
      const { left } = uniforms;
      const step = still || part > left.value + 0.2 ? 1 : delta / 0.95;
      const gap = part - left.value;
      left.value = Math.abs(gap) < 0.0005 ? part : left.value + gap * Math.min(1, step * 1.6);

      wanted.copy(palette[tone === 'answer' ? 'success' : critical ? 'secondary' : 'primary']);
      wanted.multiplyScalar(uniforms.frame.value === 2 ? 1.1 : 1.45);
      const turn = still ? 1 : 1 - Math.exp(-delta * 9);
      uniforms.edge.value.lerp(wanted, turn);
      uniforms.high.value.copy(palette.raised).multiplyScalar(1.12);
      uniforms.middle.value.copy(palette.panel);
      uniforms.low.value.copy(palette.void);
      if (tone === 'answer') {
        uniforms.high.value.lerp(palette.success, 0.1);
        uniforms.middle.value.lerp(palette.success, 0.035);
      }
      uniforms.halo.value.copy(palette.raised).multiplyScalar(0.55);
    },
  };
}
