import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Two players per table; the first has a hand on the buzzer. */
export const PLAYERS = [
  [
    { skin: '#C98A5E', hair: '#2B1A14', style: 'long' },
    { skin: '#F0C3A0', hair: '#6B3A22', style: 'short' },
  ],
  [
    { skin: '#7A4A30', hair: '#1A1112', style: 'afro' },
    { skin: '#D9A27C', hair: '#2A1A15', style: 'bun' },
  ],
  [
    { skin: '#A86B43', hair: '#17110F', style: 'quiff' },
    { skin: '#F4CFB2', hair: '#B5562B', style: 'long' },
  ],
  [
    { skin: '#E8B48C', hair: '#3A2418', style: 'short', glasses: true },
    { skin: '#B87A50', hair: '#1C1210', style: 'long' },
  ],
  [
    { skin: '#F4CFB2', hair: '#E2B355', style: 'quiff' },
    { skin: '#8A5636', hair: '#17110F', style: 'spiky' },
  ],
  [
    { skin: '#C98A5E', hair: '#1E1413', style: 'quiff' },
    { skin: '#F0C3A0', hair: '#4A2C1E', style: 'afro' },
  ],
];

/** The players at the teams' tables: seven faces for each choice in team setup. */
export const CAST = {
  woman: [
    { skin: '#C98A5E', hair: '#2B1A14', style: 'long' },
    { skin: '#7A4A30', hair: '#1A1112', style: 'bun' },
    { skin: '#F4CFB2', hair: '#B5562B', style: 'long' },
    { skin: '#B87A50', hair: '#1C1210', style: 'afro' },
    { skin: '#E8B48C', hair: '#3A2418', style: 'bun', glasses: true },
    { skin: '#8A5636', hair: '#17110F', style: 'long' },
    { skin: '#F0C3A0', hair: '#6B3A22', style: 'bun' },
  ],
  man: [
    { skin: '#F0C3A0', hair: '#6B3A22', style: 'short' },
    { skin: '#A86B43', hair: '#17110F', style: 'quiff' },
    { skin: '#E8B48C', hair: '#3A2418', style: 'short', glasses: true },
    { skin: '#8A5636', hair: '#17110F', style: 'spiky' },
    { skin: '#C98A5E', hair: '#1E1413', style: 'quiff' },
    { skin: '#F4CFB2', hair: '#B5562B', style: 'spiky' },
    { skin: '#7A4A30', hair: '#1A1112', style: 'short' },
  ],
  unspecified: [
    { skin: '#D9A27C', hair: '#2A1A15', style: 'bob' },
    { skin: '#8A5636', hair: '#1A1112', style: 'cap' },
    { skin: '#F4CFB2', hair: '#4A2C1E', style: 'bob' },
    { skin: '#C98A5E', hair: '#2B1A14', style: 'cap' },
    { skin: '#7A4A30', hair: '#17110F', style: 'bob', glasses: true },
    { skin: '#F0C3A0', hair: '#6B3A22', style: 'cap' },
    { skin: '#B87A50', hair: '#1C1210', style: 'bob' },
  ],
};

// Arm poses: [shoulder x, shoulder z (outwards), elbow x] for the right, then left arm.
export const POSES = {
  rest: [-0.62, 0.12, -1.05, -0.62, 0.12, -1.05],
  think: [-1.05, -0.2, -2.0, -0.62, 0.12, -1.05],
  windup: [-2.7, 0.15, -0.5, -0.5, 0.15, -1.0],
  slam: [-0.95, 0.0, -0.3, -0.6, 0.2, -1.0],
  raise: [-3.0, 0.16, -0.12, -0.62, 0.12, -1.05],
  cheer: [-2.85, 0.42, -0.25, -2.85, 0.42, -0.25],
  clap: [-1.05, -0.32, -1.05, -1.05, -0.32, -1.05],
  hostTalk: [-0.75, 0.1, -1.75, -0.95, 0.35, -0.9],
  hostPoint: [-0.75, 0.1, -1.75, -1.9, 1.15, -0.15],
  hostListen: [-0.75, 0.1, -1.75, -0.1, 0.12, -0.25],
  holdClap: [-1.05, -0.24, -1.05, -1.05, -0.24, -1.05],
  hostDesk: [-0.75, 0.1, -1.75, -0.75, -0.12, -0.75],
  hostCheer: [-0.75, 0.1, -1.75, -2.9, 0.3, -0.15],
};

/** The cast: builds and animates the quiz master and the players. */
export function createPeople({ track, mats }) {
  const themed = [];
  const shared = {};
  const geometry = (key, make) => (shared[key] ||= track(make()));
  const matte = (color, roughness = 0.62) =>
    track(new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 }));
  const themeMaterial = (key, shade = 1) => {
    const material = matte('#ffffff', 0.5);
    themed.push({ material, key, shade });
    return material;
  };
  const ink = matte('#15101C', 0.3);
  const mouthInk = matte('#6B1420', 0.5);
  const white = matte('#ffffff', 0.4);

  function add(parent, shape, material, position = [0, 0, 0], shadow = true) {
    const item = new THREE.Mesh(shape, material);
    item.position.set(...position);
    item.castShadow = shadow;
    item.receiveShadow = shadow;
    parent.add(item);
    return item;
  }

  function addHair(head, style, material) {
    const cap = () => {
      const top = add(
        head,
        geometry(
          'hairCap',
          () => new THREE.SphereGeometry(0.395, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.53),
        ),
        material,
        [0, 0.035, -0.03],
      );
      top.rotation.x = -0.36;
      return top;
    };
    const ball = () => geometry('ball', () => new THREE.SphereGeometry(1, 28, 20));
    const lump = (position, scale) => {
      const item = add(head, ball(), material, position);
      item.scale.set(...scale);
    };
    if (style === 'afro') {
      lump([0, 0.17, -0.12], [0.53, 0.48, 0.46]);
      return;
    }
    cap();
    if (style === 'bun') lump([0, 0.47, -0.08], [0.17, 0.16, 0.17]);
    if (style === 'long') {
      lump([0, -0.16, -0.17], [0.4, 0.5, 0.25]);
      lump([0.32, -0.12, -0.02], [0.1, 0.36, 0.14]);
      lump([-0.32, -0.12, -0.02], [0.1, 0.36, 0.14]);
    }
    if (style === 'bob') {
      lump([0, -0.02, -0.14], [0.42, 0.34, 0.29]);
      lump([0.33, -0.02, -0.02], [0.08, 0.2, 0.15]);
      lump([-0.33, -0.02, -0.02], [0.08, 0.2, 0.15]);
    }
    if (style === 'quiff') lump([0.05, 0.36, 0.12], [0.3, 0.17, 0.24]);
    if (style === 'spiky') {
      const cone = geometry('spike', () => new THREE.ConeGeometry(0.12, 0.3, 12));
      for (let i = 0; i < 7; i += 1) {
        const angle = (i / 6 - 0.5) * 2.1;
        const spike = add(head, cone, material, [
          Math.sin(angle) * 0.36,
          Math.cos(angle) * 0.4,
          i % 2 ? 0.08 : -0.12,
        ]);
        spike.rotation.z = -angle;
      }
    }
    if (style === 'cap') {
      const visor = add(
        head,
        geometry('visor', () => new THREE.CylinderGeometry(0.3, 0.3, 0.045, 32, 1)),
        material,
        [0, 0.17, 0.28],
      );
      visor.scale.set(0.95, 1, 0.9);
      visor.rotation.x = 0.12;
    }
  }

  function makeArm(body, side, sleeve, skin, shoulderY, reach) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * reach, shoulderY, 0);
    body.add(shoulder);
    const segment = geometry('arm', () => new THREE.CapsuleGeometry(0.098, 0.28, 6, 14));
    add(shoulder, segment, sleeve, [0, -0.17, 0]);
    const elbow = new THREE.Group();
    elbow.position.y = -0.36;
    shoulder.add(elbow);
    add(elbow, segment, sleeve, [0, -0.15, 0]);
    add(
      elbow,
      geometry('hand', () => new THREE.SphereGeometry(0.118, 20, 16)),
      skin,
      [0, -0.37, 0],
    );
    return { shoulder, elbow, side };
  }

  function makePerson({ skin, hair, style, shirt, glasses, host = false, standing = host }) {
    const person = new THREE.Group();
    const body = new THREE.Group();
    person.add(body);
    const skinMaterial = matte(skin, 0.58);
    const sleeve = themeMaterial(shirt, host ? 0.92 : 0.6);
    const hairMaterial = style === 'cap' ? themeMaterial('secondary') : matte(hair, 0.7);

    const torso = add(
      body,
      geometry('torso', () => new THREE.CapsuleGeometry(0.33, 0.4, 10, 28)),
      sleeve,
      [0, 0.5, 0],
    );
    torso.scale.set(1.08, host ? 1.18 : 1, 0.84);
    const shoulderY = host ? 0.88 : 0.8;
    add(
      body,
      geometry('neck', () => new THREE.CylinderGeometry(0.11, 0.13, 0.2, 16)),
      skinMaterial,
      [0, shoulderY + 0.17, 0],
    );

    const head = new THREE.Group();
    head.position.y = shoulderY + 0.5;
    body.add(head);
    const skull = add(
      head,
      geometry('skull', () => new THREE.SphereGeometry(0.365, 40, 30)),
      skinMaterial,
    );
    skull.scale.set(1, 1.05, 0.96);
    const ear = geometry('ear', () => new THREE.SphereGeometry(0.075, 14, 12));
    add(head, ear, skinMaterial, [0.36, -0.02, 0]);
    add(head, ear, skinMaterial, [-0.36, -0.02, 0]);
    add(
      head,
      geometry('nose', () => new THREE.SphereGeometry(0.05, 14, 12)),
      skinMaterial,
      [0, -0.04, 0.36],
      false,
    );
    const eyeShape = geometry('eye', () => new THREE.SphereGeometry(0.05, 16, 14));
    const glint = geometry('glint', () => new THREE.SphereGeometry(0.016, 8, 8));
    const eyes = [-0.13, 0.13].map((x) => {
      const eye = new THREE.Group();
      eye.position.set(x, 0.045, 0.325);
      head.add(eye);
      const ball = add(eye, eyeShape, ink, [0, 0, 0], false);
      ball.scale.set(1, 1.3, 0.6);
      add(eye, glint, white, [0.016, 0.024, 0.034], false);
      return eye;
    });
    const browShape = geometry('brow', () => new THREE.CapsuleGeometry(0.018, 0.09, 4, 8));
    const browMaterial = matte(hair, 0.8);
    const brows = [-0.13, 0.13].map((x) => {
      const brow = add(head, browShape, browMaterial, [x, 0.16, 0.325], false);
      brow.rotation.z = Math.PI / 2 + x * 0.8;
      return brow;
    });
    const smile = add(
      head,
      geometry('smile', () => new THREE.TorusGeometry(0.09, 0.017, 8, 22, Math.PI)),
      ink,
      [0, -0.12, 0.335],
      false,
    );
    smile.rotation.z = Math.PI;
    const mouth = add(
      head,
      geometry('mouth', () => new THREE.SphereGeometry(0.085, 18, 14)),
      mouthInk,
      [0, -0.165, 0.305],
      false,
    );
    mouth.scale.set(1, 0.01, 0.5);
    if (glasses) {
      const lens = geometry('lens', () => new THREE.TorusGeometry(0.105, 0.016, 8, 28));
      for (const x of [-0.13, 0.13]) add(head, lens, ink, [x, 0.045, 0.365], false);
    }
    addHair(head, style, hairMaterial);

    const reach = 0.4;
    const right = makeArm(body, -1, sleeve, skinMaterial, shoulderY - 0.04, reach);
    const left = makeArm(body, 1, sleeve, skinMaterial, shoulderY - 0.04, reach);

    if (standing) {
      body.position.y = 1.02;
      const trousers = themeMaterial('panel', 0.7);
      const leg = geometry('leg', () => new THREE.CapsuleGeometry(0.135, 0.72, 6, 16));
      const shoe = geometry('shoe', () => new RoundedBoxGeometry(0.24, 0.14, 0.42, 3, 0.06));
      for (const x of [-0.18, 0.18]) {
        add(person, leg, trousers, [x, 0.58, 0]);
        add(person, shoe, ink, [x, 0.07, 0.07]);
      }
    }
    if (host) {
      // Shirt front, bow tie and microphone.
      const front = add(
        body,
        geometry('front', () => new THREE.SphereGeometry(0.2, 20, 16)),
        white,
        [0, 0.72, 0.17],
      );
      front.scale.set(0.72, 1.2, 0.6);
      const bow = geometry('bow', () => new THREE.ConeGeometry(0.085, 0.15, 14));
      const bowMaterial = themeMaterial('secondary');
      for (const side of [-1, 1]) {
        const wing = add(body, bow, bowMaterial, [side * 0.075, 0.95, 0.27], false);
        wing.rotation.z = (side * Math.PI) / 2;
      }
      const mic = new THREE.Group();
      mic.position.set(0, -0.42, 0.05);
      mic.rotation.x = 1.75;
      right.elbow.add(mic);
      add(
        mic,
        geometry('micBody', () => new THREE.CylinderGeometry(0.04, 0.03, 0.34, 14)),
        ink,
      );
      add(
        mic,
        geometry('micHead', () => new THREE.SphereGeometry(0.075, 18, 14)),
        mats.trim,
        [0, 0.2, 0],
      );
    }

    return {
      group: person,
      body,
      head,
      eyes,
      brows,
      smile,
      mouth,
      right,
      left,
      pose: [...POSES[host ? 'hostTalk' : 'rest']],
      target: POSES[host ? 'hostTalk' : 'rest'],
      look: 0,
      lookTarget: 0,
      phase: Math.random() * 10,
      baseY: body.position.y,
    };
  }

  function movePerson(
    person,
    delta,
    clock,
    { talk = 0, bounce = 0, happy = 0, sad = 0, speed = 9 } = {},
  ) {
    const ease = 1 - Math.exp(-delta * speed);
    person.pose = person.pose.map((value, i) => value + (person.target[i] - value) * ease);
    [person.right, person.left].forEach((arm, i) => {
      const [x, z, elbow] = person.pose.slice(i * 3, i * 3 + 3);
      arm.shoulder.rotation.set(x, 0, arm.side * z);
      arm.elbow.rotation.x = elbow;
    });
    const t = clock + person.phase;
    person.look += (person.lookTarget - person.look) * (1 - Math.exp(-delta * 6));
    person.head.rotation.set(
      Math.sin(t * 1.3) * 0.035 + (talk ? Math.sin(t * 9) * 0.05 : 0) - happy * 0.12 + sad * 0.3,
      person.look + Math.sin(t * 0.7) * 0.06,
      Math.sin(t * 0.9) * 0.05,
    );
    person.body.position.y = person.baseY + Math.sin(t * 1.9) * 0.012 + bounce;
    const blink = t % 3.7 < 0.13 ? 0.1 : 1;
    person.eyes.forEach((eye) => eye.scale.set(1, blink * (1 - happy * 0.35), 1));
    person.brows.forEach((brow) => {
      brow.position.y = 0.16 + happy * 0.045 + talk * 0.02;
    });
    const open = Math.max(happy * 0.85, talk * (0.35 + 0.65 * Math.abs(Math.sin(t * 11))));
    person.mouth.scale.set(0.85 + happy * 0.35, Math.max(0.01, open), 0.5);
    person.smile.visible = open < 0.12;
  }

  return { add, geometry, matte, themed, makePerson, movePerson };
}
