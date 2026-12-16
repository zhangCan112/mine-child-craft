import zlib from 'node:zlib';

const TAG_END = 0;
const TAG_BYTE = 1;
const TAG_SHORT = 2;
const TAG_INT = 3;
const TAG_LONG = 4;
const TAG_FLOAT = 5;
const TAG_DOUBLE = 6;
const TAG_BYTE_ARRAY = 7;
const TAG_STRING = 8;
const TAG_LIST = 9;
const TAG_COMPOUND = 10;
const TAG_INT_ARRAY = 11;
const TAG_LONG_ARRAY = 12;

class Reader {
  constructor(buf) {
    this.buf = buf;
    this.pos = 0;
  }
  u8() {
    return this.buf.readUInt8(this.pos++);
  }
  i8() {
    return this.buf.readInt8(this.pos++);
  }
  i16() {
    const v = this.buf.readInt16BE(this.pos);
    this.pos += 2;
    return v;
  }
  i32() {
    const v = this.buf.readInt32BE(this.pos);
    this.pos += 4;
    return v;
  }
  i64() {
    const v = this.buf.readBigInt64BE(this.pos);
    this.pos += 8;
    return v;
  }
  f32() {
    const v = this.buf.readFloatBE(this.pos);
    this.pos += 4;
    return v;
  }
  f64() {
    const v = this.buf.readDoubleBE(this.pos);
    this.pos += 8;
    return v;
  }
  bytes(n) {
    const out = this.buf.subarray(this.pos, this.pos + n);
    this.pos += n;
    return out;
  }
  string() {
    const n = this.i16();
    return this.bytes(n).toString('utf8');
  }
}

function payload(r, type) {
  switch (type) {
    case TAG_BYTE:
      return r.i8();
    case TAG_SHORT:
      return r.i16();
    case TAG_INT:
      return r.i32();
    case TAG_LONG:
      return r.i64();
    case TAG_FLOAT:
      return r.f32();
    case TAG_DOUBLE:
      return r.f64();
    case TAG_BYTE_ARRAY: {
      const n = r.i32();
      return Array.from(r.bytes(n));
    }
    case TAG_STRING:
      return r.string();
    case TAG_LIST: {
      const et = r.u8();
      const n = r.i32();
      const out = [];
      if (n > 0 && et === TAG_END) throw new Error('NBT list with element type END');
      for (let i = 0; i < n; i++) out.push(payload(r, et));
      return out;
    }
    case TAG_COMPOUND: {
      const out = {};
      for (;;) {
        const t = r.u8();
        if (t === TAG_END) break;
        const name = r.string();
        out[name] = payload(r, t);
      }
      return out;
    }
    case TAG_INT_ARRAY: {
      const n = r.i32();
      const out = [];
      for (let i = 0; i < n; i++) out.push(r.i32());
      return out;
    }
    case TAG_LONG_ARRAY: {
      const n = r.i32();
      const out = [];
      for (let i = 0; i < n; i++) out.push(r.i64());
      return out;
    }
    default:
      throw new Error(`NBT unknown tag type ${type} at ${r.pos}`);
  }
}

export function parseNbt(buf) {
  const r = new Reader(buf);
  const t = r.u8();
  if (t !== TAG_COMPOUND) throw new Error(`NBT root must be a compound, got tag type ${t}`);
  const name = r.string();
  const value = payload(r, TAG_COMPOUND);
  return {name, value, rest: buf.length - r.pos};
}

export function readNbtFile(buf) {
  const raw = buf.length > 2 && buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf) : buf;
  return parseNbt(raw);
}

export function toJsonable(v) {
  if (typeof v === 'bigint') {
    if (v >= BigInt(Number.MIN_SAFE_INTEGER) && v <= BigInt(Number.MAX_SAFE_INTEGER)) return Number(v);
    return v.toString();
  }
  if (Array.isArray(v)) return v.map(toJsonable);
  if (v && typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v)) out[k] = toJsonable(v[k]);
    return out;
  }
  return v;
}
