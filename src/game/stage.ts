import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GFX } from './gfx';

/**
 * Desenfoque de movimiento radial: cada píxel se promedia con otros tomados a lo largo de la línea
 * que lo une con el punto de fuga. Cuanto más lejos del centro y más rápido se vuela, más largo.
 */
const MotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uAmount: { value: 0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uClear: { value: GFX.motionBlur.clearRadius },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAmount, uClear;
    uniform vec2 uCenter;
    varying vec2 vUv;
    void main() {
      vec2 dir = vUv - uCenter;
      float edge = smoothstep(uClear, 0.75, length(dir));
      vec2 stepv = dir * uAmount * edge / float(BLUR_SAMPLES);
      vec4 acc = vec4(0.0);
      float wsum = 0.0;
      for (int i = 0; i < BLUR_SAMPLES; i++) {
        float w = 1.0 - float(i) / float(BLUR_SAMPLES) * 0.6;
        acc += texture2D(tDiffuse, vUv - stepv * float(i)) * w;
        wsum += w;
      }
      gl_FragColor = acc / wsum;
    }`,
};

/** Renderizador, cámara y posprocesado (bloom y desenfoque de movimiento) compartidos por todo el juego. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(62, 1, 0.5, 6000);
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private blur: ShaderPass | null = null;
  private ratio = GFX.quality.maxPixelRatio;
  private slow = 0;
  private frames = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = GFX.bloom.exposure;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), GFX.bloom.strength, GFX.bloom.radius, GFX.bloom.threshold);
    this.composer.addPass(this.bloom);
    if (GFX.motionBlur.samples > 0) {
      this.blur = new ShaderPass({ ...MotionBlurShader, defines: { BLUR_SAMPLES: GFX.motionBlur.samples } });
      this.blur.enabled = false;
      this.composer.addPass(this.blur);
    }
    this.composer.addPass(new OutputPass());
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** `speedKmh` decide cuánto se desenfoca; el resto del tiempo el pase está apagado y no cuesta nada. */
  setMotion(speedKmh: number) {
    if (!this.blur) return;
    const M = GFX.motionBlur;
    const k = Math.max(0, Math.min(1, (speedKmh - M.speedStart) / (M.speedFull - M.speedStart)));
    this.blur.enabled = k > 0.01;
    this.blur.uniforms.uAmount.value = k * M.strength * 2;
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.ratio);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Resolución adaptativa: si durante un segundo la mayoría de fotogramas van lentos, baja un escalón. */
  adapt(dt: number) {
    const Q = GFX.quality;
    if (!Q.adaptive || this.ratio <= Q.minPixelRatio) return;
    this.frames++;
    if (dt * 1000 > Q.targetMs) this.slow++;
    if (this.frames < 60) return;
    if (this.slow > 40) {
      this.ratio = Math.max(Q.minPixelRatio, this.ratio - 0.25);
      this.resize();
    }
    this.frames = this.slow = 0;
  }

  render() {
    this.composer.render();
  }
}
