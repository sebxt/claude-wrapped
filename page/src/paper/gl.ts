import { FULL_V, GRAIN_F, HIGH_F, HIGH_V, NONE_F, PAPER_F, PAPER_V, SKY_F } from './shade';
import type { Sheet } from './sheet';

/** what is seen: the points of the page at the left and the top edge, how wide and how high, and the pixels of a point */
export interface View { x: number; y: number; w: number; h: number; k: number }
const rad = Math.PI / 180;
export const linear = (hex: string): [number, number, number] => { const v = parseInt(hex.slice(1), 16), f = (c: number) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; return [f(v >> 16), f((v >> 8) & 255), f(v & 255)]; };
/** Bytes of one corner of a piece: place 3 x f32, direction and rim 4 x i16, place in the grain 2 x f32, place in the print 2 x u16, piece u32 */
export const STRIDE = 36;

/** The short fibers of construction paper: thin bent strokes in four directions, white and a few dark ones, on gray. The tile repeats. */
function strands() {
  const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!; g.fillStyle = '#808080'; g.fillRect(0, 0, n, n); let r = 77; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; g.lineCap = 'round';
  for (let i = 0; i < 4200; i++) {
    const kind = i % 7, a = -[0.35, 2.6, 1.55, 0.35, 2.6, 0.35, 0.95][kind]! + (rnd() - 0.5) * 0.7, l = (3 + rnd() * 6) * 4, x = rnd() * n, y = rnd() * n, b = (rnd() - 0.5) * 0.5 * l; g.strokeStyle = kind === 6 ? `rgba(0,0,0,${0.25 + rnd() * 0.5})` : `rgba(255,255,255,${0.15 + rnd() * rnd() * 0.85})`; g.lineWidth = 0.8 + rnd() * 1.2;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { const X = x + ox, Y = y + oy; if (X < -60 || X > n + 60 || Y < -60 || Y > n + 60) continue; const dx = Math.cos(a) * l / 2, dy = Math.sin(a) * l / 2; g.beginPath(); g.moveTo(X - dx, Y - dy); g.quadraticCurveTo(X - dy / l * b, Y + dx / l * b, X + dx, Y + dy); g.stroke(); }
  }
  return c;
}

/** The one table on which all sheets of the Paper look are laid: one WebGL2 context for all screens, because a phone has little room for them. */
export class Table {
  readonly canvas = document.createElement('canvas'); readonly gl: WebGL2RenderingContext; /** changes when the phone has thrown everything away and it was made again */ life = 1; lost = false;
  private high!: Program; private sun!: Program; private sky!: Program; private paper!: Program; private grain!: WebGLTexture; private none!: WebGLTexture; private pieces!: WebGLTexture; 
  private shade: Target | null = null; private above: Target | null = null; private soft: Target | null = null; private fine: Fine | null = null; private float = true; private rows = 0;
  constructor(taps = 16) {
    this.canvas.className = 'cut'; const gl = this.canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw new Error('no WebGL2'); this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.life++; this.setup(taps); });
    this.setup(taps);
  }
  private setup(taps: number) {
    const gl = this.gl; this.shade = this.above = this.soft = this.fine = null; this.rows = 0; this.float = !!(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
    this.high = new Program(gl, HIGH_V, HIGH_F); this.sun = new Program(gl, HIGH_V, NONE_F); this.sky = new Program(gl, FULL_V, SKY_F); this.paper = new Program(gl, PAPER_V, PAPER_F.replaceAll('TAPS', String(taps)));
    this.pieces = gl.createTexture()!; this.none = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.none); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.grain = this.bake();
  }
  private bake() {
    const gl = this.gl, n = 1024, src = this.picture(strands(), true), t = gl.createTexture()!, f = gl.createFramebuffer(), g = new Program(gl, FULL_V, GRAIN_F);
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA8, n, n); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, n, n); gl.disable(gl.DEPTH_TEST); g.use(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(g.at('uStrands'), 0); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(src); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t;
  }
  /** a canvas or a picture as a texture, sharp from near and from far */
  picture(c: TexImageSource, repeat = false): WebGLTexture {
    const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (!repeat) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
    const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t;
  }
  /** a texture to draw into. levels: 0 = only depths, more than 1 = also smaller ones, for looks from afar; two = it holds two numbers */
  private target(old: Target | null, w: number, h: number, levels: number, two = false): Target {
    if (old && old.w === w && old.h === h) return old; const gl = this.gl; if (old) { gl.deleteFramebuffer(old.f); gl.deleteTexture(old.t); gl.deleteRenderbuffer(old.d); } const f = gl.createFramebuffer()!, t = gl.createTexture()!; let d: WebGLRenderbuffer | null = null;
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels || 1, !levels ? gl.DEPTH_COMPONENT16 : this.float ? (two ? gl.RG16F : gl.R16F) : two ? gl.RG8 : gl.R8, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, !levels ? gl.NEAREST : levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, levels ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, levels ? gl.COLOR_ATTACHMENT0 : gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); if (levels > 1) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); }
    if (!levels) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); } return { f, t, d, w, h };
  }
  /** four looks at every pixel, so that the edges of the cut are smooth */
  private smooth(o: Fine | null, w: number, h: number, format: number): Fine {
    if (o?.w === w && o.h === h) return o; const gl = this.gl; if (o) { gl.deleteFramebuffer(o.f); gl.deleteRenderbuffer(o.c); gl.deleteRenderbuffer(o.d); } const f = gl.createFramebuffer()!, c = gl.createRenderbuffer()!, d = gl.createRenderbuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, format, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); return { f, c, d, w, h };
  }
  /** the four looks become one pixel */
  private settle(from: Fine, to: WebGLFramebuffer | null) { const gl = this.gl, { w, h } = from; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
  /** nothing is on the table: the room it took is given back */
  rest() { const gl = this.gl; for (const t of [this.shade, this.above, this.soft]) if (t) { gl.deleteFramebuffer(t.f); gl.deleteTexture(t.t); gl.deleteRenderbuffer(t.d); } if (this.fine) { gl.deleteFramebuffer(this.fine.f); gl.deleteRenderbuffer(this.fine.c); gl.deleteRenderbuffer(this.fine.d); } this.shade = this.above = this.soft = this.fine = null; this.canvas.width = this.canvas.height = 1; }
  /** one picture of a sheet, as its pieces lie now */
  draw(s: Sheet, v: View) {
    if (this.lost) return; const gl = this.gl, W = Math.round(v.w * v.k), H = Math.round(v.h * v.k); if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    s.upload(this); const l = s.light, az = l.az * rad, el = l.el * rad, lean = [-Math.cos(az) / Math.tan(el), Math.sin(az) / Math.tan(el)] as const, L = [Math.cos(az) * Math.cos(el), -Math.sin(az) * Math.cos(el), Math.sin(el)] as const;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.pieces); const rows = Math.ceil(s.table.length / 4096);
    if (this.rows < rows) { this.rows = rows; gl.deleteTexture(this.pieces); this.pieces = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.pieces); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 1024, rows); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, rows, gl.RGBA, gl.FLOAT, s.table); gl.bindVertexArray(s.vao); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    // how high everything is as the sun sees it, laid out on the table: a point that is z high stands where its shadow falls
    const u = this.sun, ks = Math.min(v.k, 3) * 1.5, pad = 26, sw = v.w + pad, sh = v.h + pad * 1.1, sunBox = [v.x, v.y, 1 / sw, 1 / sh] as const; this.shade = this.target(this.shade, Math.round(sw * ks), Math.round(sh * ks), 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade.f); gl.viewport(0, 0, this.shade.w, this.shade.h); gl.clear(gl.DEPTH_BUFFER_BIT); u.use(); gl.uniform1i(u.at('uP'), 0); gl.uniform4f(u.at('uBox'), ...sunBox); gl.uniform2f(u.at('uLean'), ...lean); s.pieces(gl);
    // how high it is as we see it, half as fine
    const kh = Math.min(v.k, 3) / 2, highBox = [v.x, v.y, 1 / v.w, 1 / v.h] as const; this.above = this.target(this.above, Math.round(v.w * kh), Math.round(v.h * kh), 7);
    const y = this.high, unit = this.float ? 1 : 1 / 48; y.use(); gl.uniform1i(y.at('uP'), 0); gl.uniform1f(y.at('uUnit'), unit); gl.clearColor(0, 0, 0, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, this.above.f); gl.viewport(0, 0, this.above.w, this.above.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform4f(y.at('uBox'), ...highBox); gl.uniform2f(y.at('uLean'), 0, 0); s.pieces(gl); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.above.t); gl.generateMipmap(gl.TEXTURE_2D);
    // how much sky each place sees
    const e = this.sky; this.soft = this.target(this.soft, this.above.w, this.above.h, 1, true); gl.bindFramebuffer(gl.FRAMEBUFFER, this.soft.f); gl.disable(gl.DEPTH_TEST); e.use(); gl.uniform1i(e.at('uHigh'), 3); gl.uniform4f(e.at('uHighBox'), ...highBox); gl.uniform1f(e.at('uUnit'), unit); gl.uniform1f(e.at('uHighTexel'), 1 / kh); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
    // the picture
    const p = this.paper, fine = this.fine = this.smooth(this.fine, W, H, gl.RGBA8); gl.bindFramebuffer(gl.FRAMEBUFFER, fine.f); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); p.use();
    const put = (i: number, name: string, t: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.at(name), i); };
    put(2, 'uDeep', this.shade.t); put(3, 'uHigh', this.above.t); put(4, 'uGrain', this.grain); put(5, 'uPrint', s.printed ?? this.none); put(6, 'uSoftly', this.soft.t); gl.uniform1i(p.at('uP'), 0);
    const sun = linear(l.color), sky = linear(l.sky); gl.uniform4f(p.at('uBox'), ...highBox); gl.uniform4f(p.at('uSunBox'), ...sunBox); gl.uniform4f(p.at('uHighBox'), ...highBox); gl.uniform3f(p.at('uL'), ...L); gl.uniform2f(p.at('uLean'), ...lean);
    gl.uniform3f(p.at('uSun'), (sun[0] * l.sun) / Math.PI, (sun[1] * l.sun) / Math.PI, (sun[2] * l.sun) / Math.PI); gl.uniform3f(p.at('uSky'), sky[0] * l.strength, sky[1] * l.strength, sky[2] * l.strength);
    gl.uniform1f(p.at('uUnit'), unit); gl.uniform1f(p.at('uTexel'), 1 / ks); gl.uniform1f(p.at('uHighTexel'), 1 / kh); gl.uniform1f(p.at('uTop'), s.top()); s.all(gl); gl.bindVertexArray(null); this.settle(fine, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}
interface Fine { f: WebGLFramebuffer; c: WebGLRenderbuffer; d: WebGLRenderbuffer; w: number; h: number }
interface Target { f: WebGLFramebuffer; t: WebGLTexture; d: WebGLRenderbuffer | null; w: number; h: number }
class Program {
  private p: WebGLProgram; private places = new Map<string, WebGLUniformLocation | null>();
  constructor(private gl: WebGL2RenderingContext, v: string, f: string) {
    this.p = gl.createProgram()!; for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(this.p, s); }
    gl.linkProgram(this.p); if (!gl.getProgramParameter(this.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(this.p) + '\n' + gl.getAttachedShaders(this.p)!.map(s => gl.getShaderInfoLog(s)).join('\n'));
  }
  use() { this.gl.useProgram(this.p); }
  at(name: string) { let u = this.places.get(name); if (u === undefined) this.places.set(name, u = this.gl.getUniformLocation(this.p, name)); return u; }
}
