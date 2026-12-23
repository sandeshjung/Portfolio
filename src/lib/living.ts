/**
 * "Living" photos: a canvas over an <img> that moves part of the picture.
 * Fog and rivers flow, light shafts sway, stars twinkle. The rest stays put.
 */
import { isStill, onFrame, onMotionChange } from './motion.ts';

const FX = { stars: 1, fog: 2, rays: 3, water: 4, clouds: 5 } as const;

const VERT = 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;
varying vec2 uv;uniform sampler2D tex;uniform float t,aspect;uniform int fx;uniform vec2 area,light;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+3.)*.15;}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 flow(vec2 dir,float speed,float amt,float m){
  vec2 w=vec2(fbm(uv*vec2(5.,14.)+t*.05)-.5,fbm(uv*vec2(6.,12.)-t*.04)-.5);
  float a=fract(t*speed),b=fract(t*speed+.5);
  vec3 ca=texture2D(tex,uv-(dir*(a-.5)+w*.25)*amt*m).rgb;
  vec3 cb=texture2D(tex,uv-(dir*(b-.5)+w*.25)*amt*m).rgb;
  return mix(ca,cb,abs(a-.5)*2.);
}
void main(){
  vec3 c=texture2D(tex,uv).rgb;float l=lum(c);
  float band=smoothstep(area.x-.02,area.x+.08,uv.y)*(1.-smoothstep(area.y-.08,area.y+.02,uv.y));
  if(fx==1){
    vec2 g=uv*vec2(230.*aspect,230.);float k=n(g*.7);
    float tw=sin(t*(1.2+3.*h(floor(g*.35)))+k*40.);
    c*=1.+(1.-smoothstep(area.y-.08,area.y,uv.y))*smoothstep(.34,.75,l)*tw*.7;
    c+=c*.12*sin(t*.35+uv.x*3.)*(1.-smoothstep(area.y-.2,area.y,uv.y));
  }else if(fx==2){
    float m=band*smoothstep(.3,.5,l);
    c=flow(vec2(1.,.06),.1,.13,m);
    c+=m*.3*(fbm(vec2(uv.x*2.6*aspect-t*.06,uv.y*8.+t*.02))-.48);
  }else if(fx==3){
    vec2 d=(uv-light)*vec2(aspect,1.);float a=atan(d.x,d.y);
    float beam=fbm(vec2(a*4.+t*.08,t*.13));
    float r=length(d);float fall=smoothstep(.05,.55,r)*(1.-smoothstep(.5,1.35,r));
    c*=1.+(beam-.45)*1.3*fall*smoothstep(.06,.5,l);
    c+=vec3(1.,.82,.5)*max(0.,beam-.5)*fall*.22;
  }else if(fx==4){
    c=flow(vec2(-1.,.12),.42,.04,band*smoothstep(.36,.6,l));
  }else if(fx==5){
    float m=(1.-smoothstep(area.y-.12,area.y,uv.y));
    c=flow(vec2(1.,-.08),.08,.09,m);
  }
  gl_FragColor=vec4(c,1.);
}`;

function start(img: HTMLImageElement, canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const { effect, area = '0,1', source: light = '0.5,0' } = img.dataset;
  const scale = Math.min(1, 1500 / Math.max(img.naturalWidth, img.naturalHeight));
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const u = (name: string) => gl.getUniformLocation(prog, name);
  const pair = (s: string) => s.split(',').map(Number) as [number, number];
  gl.uniform1i(u('fx'), FX[effect as keyof typeof FX]);
  gl.uniform1f(u('aspect'), canvas.width / canvas.height);
  gl.uniform2f(u('area'), ...pair(area));
  gl.uniform2f(u('light'), ...pair(light));
  gl.viewport(0, 0, canvas.width, canvas.height);
  const time = u('t');
  return { gl, draw: (t: number) => { gl.uniform1f(time, t); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
}

/** Contexts are created near the viewport and released after, since browsers cap them. */
export function bringToLife(img: HTMLImageElement) {
  let stop: (() => void) | null = null;
  let near = false;

  const open = async () => {
    try { await img.decode(); } catch { return; }
    if (stop || !near || isStill()) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'living';
    canvas.setAttribute('aria-hidden', 'true');
    const scene = start(img, canvas);
    if (!scene) return;
    img.after(canvas);
    const off = onFrame(canvas, (t) => { scene.draw(t); canvas.classList.add('is-live'); });
    stop = () => { off(); canvas.remove(); scene.gl.getExtension('WEBGL_lose_context')?.loseContext(); stop = null; };
  };
  const update = () => { if (near && !isStill()) open(); else stop?.(); };
  new IntersectionObserver(([e]) => { near = e!.isIntersecting; update(); }, { rootMargin: '25%' }).observe(img);
  onMotionChange(update);
}
