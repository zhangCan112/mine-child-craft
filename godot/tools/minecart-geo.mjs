const FLOOR_UV = [0, 10, 20, 16, 2];
const WALL_UV = [0, 0, 16, 8, 2];

function boxFaceRects([u, v, w, h, d]) {
  return {
    north: [u + d, v + d, w, h],
    east: [u, v + d, d, h],
    south: [u + 2 * d + w, v + d, w, h],
    west: [u + d + w, v + d, d, h],
    up: [u + d, v, w, d],
    down: [u + d + w, v, w, d],
  };
}

const FLOOR = boxFaceRects(FLOOR_UV);
const WALL = boxFaceRects(WALL_UV);

function cube(origin, size, faces) {
  return { origin, size, uv: {faces} };
}

function sideWall(x0, outward) {
  const inward = outward === 'east' ? 'west' : 'east';
  return cube([x0, 4, -8], [2, 8, 16], {
    north: WALL.east, south: WALL.west, up: WALL.up, down: WALL.down,
    [outward]: WALL.north, [inward]: WALL.south,
  });
}

function endWall(z0, outward) {
  const inward = outward === 'north' ? 'south' : 'north';
  return cube([-8, 4, z0], [16, 8, 2], {
    east: WALL.east, west: WALL.west, up: WALL.up, down: WALL.down,
    [outward]: WALL.north, [inward]: WALL.south,
  });
}

export function cartBones() {
  return [
    { name: 'bottom', pivot: [0, 4, 0], rotation: [0, 0, 0], cubes: [
      cube([-8, 2, -10], [16, 2, 20], {
        north: FLOOR.up, south: FLOOR.up, east: FLOOR.east, west: FLOOR.west,
        up: FLOOR.north, down: FLOOR.south,
      }),
    ] },
    { name: 'back', parent: 'bottom', pivot: [0, 8, 0], rotation: [0, 0, 0], cubes: [sideWall(6, 'east')] },
    { name: 'front', parent: 'bottom', pivot: [0, 8, 0], rotation: [0, 0, 0], cubes: [sideWall(-8, 'west')] },
    { name: 'right', parent: 'bottom', pivot: [0, 8, 0], rotation: [0, 0, 0], cubes: [endWall(-10, 'north')] },
    { name: 'left', parent: 'bottom', pivot: [0, 8, 0], rotation: [0, 0, 0], cubes: [endWall(8, 'south')] },
  ];
}

const FACE_KEYS = ['north', 'east', 'south', 'west', 'up', 'down'];

function faceSize(size, face) {
  const [w, h, d] = size;
  if (face === 'up' || face === 'down') return [w, d];
  if (face === 'east' || face === 'west') return [d, h];
  return [w, h];
}

const block = (name) => ({ block: name });
const chest = (part) => ({ chest: part });

export const CART_VARIANTS = {
  chest_minecart: {
    cubes: [{ origin: [-7, 4, -7], size: [14, 14, 14], faces: {
      north: chest('front'), south: chest('side'), east: chest('side'), west: chest('side'),
      up: chest('top'), down: chest('bottom') } }],
  },
  furnace_minecart: {
    cubes: [{ origin: [-7, 4, -7], size: [14, 14, 14], faces: {
      north: block('furnace_front'), south: block('furnace_side'), east: block('furnace_side'),
      west: block('furnace_side'), up: block('furnace_top'), down: block('furnace_side') } }],
  },
  tnt_minecart: {
    cubes: [{ origin: [-7, 4, -7], size: [14, 14, 14], faces: {
      north: block('tnt_side'), south: block('tnt_side'), east: block('tnt_side'), west: block('tnt_side'),
      up: block('tnt_top'), down: block('tnt_bottom') } }],
  },
  hopper_minecart: {
    cubes: [
      { origin: [-7, 10, -7], size: [14, 4, 14], faces: {
        north: block('hopper_outside'), south: block('hopper_outside'), east: block('hopper_outside'),
        west: block('hopper_outside'), up: block('hopper_top'), down: block('hopper_outside') } },
      { origin: [-4, 4, -4], size: [8, 6, 8], faces: {
        north: block('hopper_outside'), south: block('hopper_outside'), east: block('hopper_outside'),
        west: block('hopper_outside'), up: block('hopper_inside'), down: block('hopper_outside') } },
    ],
  },
};

export const CART_TEXTURE = [64, 32];
export const CARGO_TEXTURE = [128, 32];
const SLOT = 16;
const SLOT_ORIGIN = 64;

const sourceKey = (src) => (src.block !== undefined ? `block:${src.block}` : `chest:${src.chest}`);

export function cargoLayout(id) {
  const spec = CART_VARIANTS[id];
  if (!spec) throw new Error('未知矿车变体 ' + id);
  const slots = [];
  const slotIndex = new Map();
  const cubes = spec.cubes.map((c) => {
    const faces = {};
    for (const face of FACE_KEYS) {
      const src = c.faces[face];
      const key = sourceKey(src);
      if (!slotIndex.has(key)) {
        slotIndex.set(key, slots.length);
        slots.push({ key, src, x: SLOT_ORIGIN + SLOT * (slots.length % 4), y: SLOT * Math.floor(slots.length / 4) });
      }
      const s = slots[slotIndex.get(key)];
      faces[face] = [s.x, s.y, ...faceSize(c.size, face)];
    }
    return { origin: c.origin, size: c.size, uv: { faces } };
  });
  return { cubes, slots };
}

export function cargoBone(id) {
  return { name: 'cargo', parent: 'bottom', pivot: [0, 4, 0], rotation: [0, 0, 0], cubes: cargoLayout(id).cubes };
}
