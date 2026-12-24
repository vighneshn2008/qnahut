import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { letterShapes } from './letters.js';
import { bentFrame, bentPanel, boltShape, loft, surface } from './shapes.js';

/** The furniture of the show: team desks, the big screen, the name and the stage itself. */

/* ---- Team desks, with a screen for a front ---- */

const FRONT = 2.338;
const MIDDLE = FRONT - 0.4;
const DESK_TOP = 1.072;

/** The desk from above, `grow` larger all round: straight behind, curved in front. */
function footprint(grow) {
  const wide = 0.84 + grow;
  const radius = FRONT + grow;
  const side = MIDDLE - Math.sqrt(radius ** 2 - wide ** 2);
  const shape = new THREE.Shape();
  shape.absarc(
    0,
    MIDDLE,
    radius,
    Math.atan2(side - MIDDLE, -wide),
    Math.atan2(side - MIDDLE, wide),
    false,
  );
  shape.lineTo(wide, 0.3 + grow);
  shape.lineTo(-wide, 0.3 + grow);
  return shape;
}

function slab(grow, height, y, bevel) {
  const geometry = new THREE.ExtrudeGeometry(footprint(grow - bevel), {
    depth: height - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 28,
  });
  return geometry.rotateX(-Math.PI / 2).translate(0, y + bevel, 0);
}

export function createDesks({ track, mats, palette, canvasTexture }) {
  const shapes = {
    body: track(slab(0, 0.98, 0.03, 0.03)),
    top: track(slab(0.07, 0.055, 1.01, 0.02)),
    inlay: track(slab(0, 0.012, 1.062, 0.004)),
    foot: track(slab(0.03, 0.022, 0, 0)),
    screen: track(
      surface(
        28,
        1,
        (u, v) => {
          const x = (u * 2 - 1) * 0.775;
          return [x, 0.075 + v * 0.86, Math.sqrt((FRONT + 0.006) ** 2 - x * x) - MIDDLE];
        },
        false,
      ),
    ),
    ring: track(
      loft(
        [
          [0, 0.235, 0.235],
          [0.03, 0.24, 0.24],
          [0.06, 0.215, 0.215],
          [0.065, 0.17, 0.17],
        ],
        { around: 40 },
      ),
    ),
    dome: track(
      new THREE.SphereGeometry(0.185, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.86, 1),
    ),
    // What a desk rises on for the scores. A metre tall, and stretched to fit.
    pillar: track(slab(-0.02, 1, 0, 0)),
    pillarFront: track(
      surface(
        28,
        1,
        (u, v) => {
          const x = (u * 2 - 1) * 0.775;
          return [x, v, Math.sqrt((FRONT - 0.012) ** 2 - x * x) - MIDDLE];
        },
        false,
      ),
    ),
  };

  return function makeDesk(buzzerX = -0.58) {
    const group = new THREE.Group();
    const add = (shape, material, shadow = true) => {
      const item = new THREE.Mesh(shape, material);
      item.castShadow = shadow;
      item.receiveShadow = shadow;
      group.add(item);
      return item;
    };
    const line = track(new THREE.MeshBasicMaterial());
    const glass = track(
      new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0, envMapIntensity: 1.6 }),
    );
    add(shapes.body, mats.body);
    add(shapes.top, mats.trim);
    add(shapes.inlay, mats.dark);
    add(shapes.foot, line, false);
    const front = canvasTexture(1024, 568);
    const screen = track(new THREE.MeshBasicMaterial({ map: front.texture }));
    add(shapes.screen, screen, false);
    const ring = add(shapes.ring, mats.trim);
    ring.position.set(buzzerX, DESK_TOP, 0.1);
    const button = add(shapes.dome, glass);
    button.position.set(buzzerX, DESK_TOP + 0.048, 0.1);

    const pillar = new THREE.Group();
    pillar.visible = false;
    group.add(pillar);
    const shaft = { color: { value: new THREE.Color() } };
    const column = new THREE.Mesh(shapes.pillar, mats.stage);
    column.castShadow = true;
    column.receiveShadow = true;
    const shine = new THREE.Mesh(
      shapes.pillarFront,
      track(
        new THREE.ShaderMaterial({
          uniforms: shaft,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader: `
            varying vec2 vAt;
            void main() {
              vAt = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
          fragmentShader: `
            uniform vec3 color;
            varying vec2 vAt;
            void main() {
              float side = smoothstep(0.0, 0.05, vAt.x) * smoothstep(1.0, 0.95, vAt.x);
              gl_FragColor = vec4(color * side * (0.05 + 0.95 * vAt.y * vAt.y), 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        }),
      ),
    );
    pillar.add(column, shine);
    return {
      group,
      front,
      button,
      /** Stands the desk on a pillar this tall, whose front shines in `color`. */
      raise(height, color, level = 1) {
        pillar.visible = height > 0.01;
        if (!pillar.visible) return;
        pillar.position.y = -height;
        pillar.scale.y = height;
        shaft.color.value.copy(color).multiplyScalar(level);
      },
      /**
       * `on` runs from 0, at rest, to 1, all lit up in `color`. `share` is how much of
       * its light a desk keeps while another one has the floor.
       */
      light(on, color = palette.secondary, share = 1) {
        line.color
          .copy(palette.primary)
          .lerp(color, on)
          .multiplyScalar((1.15 + on * 2.4) * share);
        glass.color.copy(on > 0.05 ? color : palette.secondary);
        glass.emissive.copy(glass.color);
        glass.emissiveIntensity = (0.35 + on * 2) * share;
        screen.color.setScalar((0.92 + on * 0.16) * share);
        button.position.y = DESK_TOP + 0.048 - Math.min(1, on * 1.5) * 0.03;
      },
    };
  };
}

/* ---- The big screen ---- */

export function createScreen(
  { track, mats, palette, canvasTexture },
  { width, height, bend = 15 },
) {
  const group = new THREE.Group();
  const picture = canvasTexture(1536, Math.round((1536 * height) / width));
  const add = (shape, material) => {
    const item = new THREE.Mesh(shape, material);
    group.add(item);
    return item;
  };
  const corner = 0.26;
  const panel = track(bentPanel(width, height, { corner, bend }));
  add(panel, track(new THREE.MeshBasicMaterial({ map: picture.texture })));
  // Once more over the light beams, so that the words on it always stay clear.
  const veil = { map: picture.texture, transparent: true, opacity: 0.8, depthWrite: false };
  add(panel, track(new THREE.MeshBasicMaterial(veil))).renderOrder = 5;
  const line = {
    color: { value: new THREE.Color() },
    extent: { value: new THREE.Vector2(width / 2 + 0.03, height / 2 + 0.03) },
    // How much time is left, and how far the light has run round from the top, 0 to 1.
    left: { value: 1 },
    drawn: { value: 1 },
  };
  /** A line of light around the screen. Its `cut` is 1 for dashes and 2 for only the corners. */
  const lineOf = (wide, thick, cut = { value: 0 }) => {
    const shape = track(bentFrame(width + wide, height + wide, thick, { corner, bend, z: 0.01 }));
    return add(shape, lightOf(cut));
  };
  const lightOf = (cut) =>
    track(
      new THREE.ShaderMaterial({
        uniforms: { ...line, cut },
        vertexShader: `
          varying vec2 vAt;
          void main() {
            vAt = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 color;
          uniform vec2 extent;
          uniform float left, drawn;
          uniform int cut;
          varying vec2 vAt;
          void main() {
            // How far this is from the middle of the top edge, either way round.
            vec2 p = abs(vAt);
            if (cut == 2 && max(extent.x - p.x, extent.y - p.y) > 0.72) discard;
            float whole = 2.0 * (extent.x + extent.y);
            bool isSide = extent.x - p.x < extent.y - p.y;
            float near = isSide ? extent.x + extent.y - vAt.y : p.x;
            if (!isSide && vAt.y < 0.0) near = whole - p.x;
            float round = vAt.x >= 0.0 ? near : 2.0 * whole - near;
            if (cut == 1 && fract(round * floor(whole / 0.3) / whole) > 0.66) discard;
            float gone = (1.0 - left) * 2.0 * whole;
            float lit = left > 0.999 ? 1.0 : smoothstep(-0.02, 0.02, round - gone);
            float head = left > 0.999 || left < 0.001 ? 0.0 : exp(-abs(round - gone) * 7.0);
            if (drawn < 0.999) {
              float ran = drawn * whole;
              lit *= smoothstep(0.03, -0.03, near - ran);
              head += exp(-abs(near - ran) * 5.0) * step(0.001, drawn);
            }
            gl_FragColor = vec4(color * (0.12 + 0.88 * lit + 1.8 * head), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
  const cut = { value: 0 };
  const lines = {
    full: lineOf(0.06, 0.035, cut),
    thin: lineOf(0.06, 0.014),
    inner: lineOf(-0.2, 0.013),
  };
  const steel = track(
    new THREE.MeshStandardMaterial({ color: 0xc3ccda, metalness: 1, roughness: 0.3 }),
  );
  const casing = add(
    track(bentFrame(width + 0.24, height + 0.24, 0.1, { corner: corner + 0.08, bend, z: -0.08 })),
    mats.dark,
  );
  // The light it throws on the curtain behind it.
  const uniforms = {
    color: { value: new THREE.Color() },
    extent: { value: new THREE.Vector2(width / 2, height / 2) },
    level: { value: 1 },
  };
  const halo = add(
    track(new THREE.PlaneGeometry(width + 9, height + 7)),
    track(
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec2 vAt;
          void main() {
            vAt = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 color;
          uniform vec2 extent;
          uniform float level;
          varying vec2 vAt;
          void main() {
            float away = length(max(abs(vAt) - extent + 0.5, 0.0)) - 0.5;
            float glow = exp(-max(away, 0.0) * 1.15) * smoothstep(3.4, 1.6, away);
            gl_FragColor = vec4(color * glow * level, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    ),
  );
  halo.position.z = -0.9;
  halo.renderOrder = 1;
  return {
    group,
    picture,
    /** Puts one of the theme's frames around it, see FRAMES in ledBoard.js. */
    setFrame(name) {
      lines.full.visible = name !== 'slim' && name !== 'metal';
      lines.thin.visible = ['slim', 'corners', 'metal'].includes(name);
      lines.inner.visible = name === 'double';
      cut.value = { dashes: 1, corners: 2 }[name] || 0;
      casing.material = name === 'metal' ? steel : mats.dark;
    },
    /** The edge burns down with the clock: how much is left, 0 to 1. */
    setClock(left) {
      line.left.value = left;
    },
    /** How far the light has run round the edge, 0 to 1. */
    setDrawn(drawn) {
      line.drawn.value = drawn;
    },
    /** How brightly it lights the room, and in which colour. */
    glow(level, color = palette.primary) {
      line.color.value.copy(color).multiplyScalar(1.4 + level * 1.4);
      uniforms.color.value.copy(palette.raised).multiplyScalar(1.1);
      uniforms.level.value = 0.45 + level * 0.6;
    },
  };
}

/* ---- The name ---- */

export function createName({ track, palette }, { size, bend = 15 }) {
  const group = new THREE.Group();
  const sides = track(new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.28 }));
  const letters = letterShapes({ size }).map(({ geometry, x }) => {
    const face = track(new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.3 }));
    const letter = new THREE.Mesh(track(geometry), [face, sides]);
    letter.position.set(x, 0, (x * x) / (2 * bend));
    letter.rotation.y = -x / bend;
    letter.castShadow = true;
    group.add(letter);
    return { letter, face };
  });
  return {
    group,
    letters,
    /** Lights the letters, each by `levelOf(index)`: 0 off, 1 on, more in a flash. */
    light(levelOf) {
      sides.color.copy(palette.primary).multiplyScalar(0.55);
      letters.forEach(({ face }, i) => {
        face.color.copy(palette.primary);
        face.emissive.copy(palette.primary);
        face.emissiveIntensity = 0.75 * levelOf(i);
      });
    },
  };
}

/* ---- The quiz master's laptop ---- */

export function createLaptop({ mesh, mats, canvasTexture, track }) {
  const group = new THREE.Group();
  mesh(new RoundedBoxGeometry(0.8, 0.03, 0.52, 3, 0.012), mats.body, group, [0, 0.015, 0]);
  const lid = new THREE.Group();
  lid.position.set(0, 0.03, 0.25);
  lid.rotation.x = 0.3;
  group.add(lid);
  mesh(new RoundedBoxGeometry(0.8, 0.52, 0.026, 3, 0.012), mats.body, lid, [0, 0.26, 0]);
  const bolt = mesh(
    new THREE.ShapeGeometry(boltShape(0.2)),
    mats.strip,
    lid,
    [0, 0.27, 0.0145],
    false,
  );
  const picture = canvasTexture(768, 480);
  const screen = mesh(
    new THREE.PlaneGeometry(0.74, 0.4625),
    track(new THREE.MeshBasicMaterial({ map: picture.texture })),
    lid,
    [0, 0.265, -0.0145],
    false,
  );
  screen.rotation.y = Math.PI;
  return { group, lid, bolt, screen, picture };
}

/* ---- A team's phone ---- */

/** Phones that show a big round buzzer. They all share one picture. */
export function createPhones({ mats, track, canvasTexture, palette, css }) {
  const picture = canvasTexture(256, 512);
  const body = track(new RoundedBoxGeometry(0.46, 0.92, 0.05, 4, 0.024));
  const glass = track(new THREE.PlaneGeometry(0.415, 0.87));
  const screen = track(new THREE.MeshBasicMaterial({ map: picture.texture }));
  return {
    make() {
      const group = new THREE.Group();
      const shell = new THREE.Mesh(body, mats.trim);
      const front = new THREE.Mesh(glass, screen);
      front.position.z = 0.0265;
      group.add(shell, front);
      group.visible = false;
      return group;
    },
    recolor() {
      const { ctx, width, height, texture } = picture;
      ctx.fillStyle = css('void');
      ctx.fillRect(0, 0, width, height);
      const light = ctx.createRadialGradient(width / 2, 235, 10, width / 2, 270, 112);
      light.addColorStop(
        0,
        `#${palette.secondary.clone().lerp(palette.text, 0.55).getHexString()}`,
      );
      light.addColorStop(0.45, css('secondary'));
      light.addColorStop(
        1,
        `#${palette.secondary.clone().lerp(palette.void, 0.35).getHexString()}`,
      );
      ctx.fillStyle = css('primary');
      ctx.beginPath();
      ctx.arc(width / 2, 270, 112, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(width / 2, 270, 98, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = css('text');
      ctx.beginPath();
      ctx.roundRect(78, 64, 100, 18, 9);
      ctx.fill();
      texture.needsUpdate = true;
      // It shines a little, like a real one in a dark room.
      screen.color.setScalar(1.25);
    },
  };
}

/* ---- What somebody says ---- */

/** A white speech bubble with its tail at the origin. */
export function createBubble(
  { track, palette, canvasTexture, mesh },
  { width = 1.75, height = 0.74 } = {},
) {
  const group = new THREE.Group();
  const [w, h, corner, tail] = [width / 2, height, height * 0.42, 0.24];
  const outline = new THREE.Shape();
  outline.moveTo(-0.02, 0);
  outline.lineTo(0.2, tail);
  outline.lineTo(w - corner, tail);
  outline.quadraticCurveTo(w, tail, w, tail + corner);
  outline.lineTo(w, tail + h - corner);
  outline.quadraticCurveTo(w, tail + h, w - corner, tail + h);
  outline.lineTo(corner - w, tail + h);
  outline.quadraticCurveTo(-w, tail + h, -w, tail + h - corner);
  outline.lineTo(-w, tail + corner);
  outline.quadraticCurveTo(-w, tail, corner - w, tail);
  outline.lineTo(-0.14, tail);
  const bevel = { bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 4 };
  // Not lit by the show, so that it stays as easy to read under a spotlight.
  const front = track(new THREE.MeshBasicMaterial());
  const side = track(new THREE.MeshBasicMaterial());
  const body = new THREE.ExtrudeGeometry(outline, { depth: 0.06, curveSegments: 10, ...bevel });
  mesh(body, [front, side], group).receiveShadow = false;
  const words = canvasTexture(768, Math.round((768 * height) / width));
  const paper = track(
    new THREE.MeshBasicMaterial({ map: words.texture, transparent: true, depthWrite: false }),
  );
  // Over the light beams, like the bubble itself.
  mesh(
    new THREE.PlaneGeometry(width, height),
    paper,
    group,
    [0, tail + h / 2, 0.112],
    false,
  ).renderOrder = 5;
  group.visible = false;
  return {
    group,
    say(text, font) {
      const { ctx, width: across, height: down, texture } = words;
      ctx.clearRect(0, 0, across, down);
      ctx.fillStyle = `#${palette.void.getHexString()}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let size = down * 0.5;
      do {
        ctx.font = `800 ${size}px ${font}`;
        size -= 4;
      } while (ctx.measureText(text).width > across * 0.82 && size > 20);
      ctx.fillText(text, across / 2, down * 0.53);
      texture.needsUpdate = true;
      front.color.copy(palette.text).multiplyScalar(0.9);
      side.color.copy(palette.text).lerp(palette.raised, 0.35).multiplyScalar(0.55);
    },
    /** Pops up as `amount` goes from 0 to 1; a little over 1 is a bounce. */
    show(amount) {
      group.visible = amount > 0.01;
      if (group.visible) group.scale.setScalar(amount);
    },
  };
}

/* ---- The stage ---- */

/**
 * A round stage with a polished top, a dark side and one line of light along its
 * edge. `hall` lays the floor around it as well.
 */
export function createStage(
  { mesh, mats, floor, scene },
  { width, depth = width, height, hall = true, top = floor.material },
) {
  const group = new THREE.Group();
  scene.add(group);
  const plate = mesh(new THREE.CircleGeometry(width, 128), top, group, [0, height, 0]);
  plate.rotation.x = -Math.PI / 2;
  plate.castShadow = false;
  mesh(new THREE.CylinderGeometry(width, width + 0.05, height, 128, 1, true), mats.stage, group, [
    0,
    height / 2,
    0,
  ]);
  const ring = mesh(
    new THREE.TorusGeometry(width + 0.01, 0.022, 8, 160),
    mats.strip,
    group,
    [0, height - 0.03, 0],
    false,
  );
  ring.rotation.x = Math.PI / 2;
  if (hall) {
    const ground = mesh(new THREE.PlaneGeometry(130, 70), floor.material, scene, [0, 0, 24]);
    ground.rotation.x = -Math.PI / 2;
    ground.castShadow = false;
  }
  /** Makes it `wide` and `deep`, from its middle to its edge. */
  const resize = (wide, deep = wide) => group.scale.set(wide / width, 1, deep / width);
  resize(width, depth);
  return { group, resize };
}

/** A long step for a row of desks behind another one, with a line of light on its edge. */
export function createRiser({ mesh, mats, scene }) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const block = mesh(new THREE.BoxGeometry(1, 1, 1), mats.stage, group);
  const edge = mesh(new THREE.BoxGeometry(1, 0.03, 0.03), mats.strip, group, [0, 0, 0], false);
  let tall = 1;
  return {
    group,
    /** Lowers it into the stage: 0 as it should be, 1 all gone. */
    sink(part) {
      group.position.y = -part * tall;
    },
    /** `z` is where the desks on it stand. */
    set({ width, height, z }) {
      tall = height;
      const [front, back] = [z + 0.72, z - 1.5];
      block.scale.set(width, height, front - back);
      block.position.set(0, height / 2, (front + back) / 2);
      edge.scale.x = width;
      edge.position.set(0, height - 0.03, front + 0.005);
    },
  };
}
