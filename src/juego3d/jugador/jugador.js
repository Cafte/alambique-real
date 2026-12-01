// Controlador en primera persona: caminar, correr, saltar, agacharse, gravedad y colisiones,
// con aceleración suave, balanceo de cámara y pasos sonoros según la superficie.
import * as THREE from 'three';
import { crearCuerpo, moverCuerpo, puedePararse } from '../logica/colisiones.js';

const ALTURA_PIE = 1.75, ALTURA_AGACHADO = 1.05, OJOS = 0.12;
const VEL_CAMINAR = 3.2, VEL_CORRER = 5.6, VEL_AGACHADO = 1.6;
const GRAVEDAD = 16, SALTO = 5.4;

export class Jugador {
  constructor(camara, mundo, ajustes) {
    this.camara = camara;
    this.mundo = mundo;
    this.ajustes = ajustes;
    this.cuerpo = crearCuerpo({ pos: [0, 0, 0], altura: ALTURA_PIE });
    this.yaw = 0; this.pitch = 0;
    this.alturaOjos = ALTURA_PIE - OJOS;
    this.agachado = false;
    this.fase = 0; this.balanceo = 0;
    this.velH = new THREE.Vector2();
    this.bloqueado = false; // durante manipulaciones (volantes) o lecturas
    this.alPaso = null; this.alAterrizar = null;
    this.superficie = () => 'piedra';
    this.tiempoAire = 0;
    this.sacudida = 0;
  }

  colocar(pos, yaw = 0) {
    this.cuerpo.pos = [...pos]; this.cuerpo.vel = [0, 0, 0];
    this.yaw = yaw; this.pitch = 0;
    this.actualizarCamara(0);
  }

  get posicion() { return this.cuerpo.pos; }

  mirar(dx, dy) {
    const s = 0.0022 * this.ajustes.sensibilidad;
    this.yaw -= dx * s;
    this.pitch -= dy * s * (this.ajustes.invertirY ? -1 : 1);
    this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch));
  }

  actualizar(dt, entrada) {
    const c = this.cuerpo;
    const [mx, my] = this.bloqueado ? [0, 0] : entrada.movimiento();
    // Agacharse (mantener); no se levanta si hay techo encima.
    const quiere = !this.bloqueado && entrada.presionada('agacharse');
    if (quiere && !this.agachado) { this.agachado = true; c.altura = ALTURA_AGACHADO; }
    else if (!quiere && this.agachado && puedePararse(this.mundo, c, ALTURA_PIE)) { this.agachado = false; c.altura = ALTURA_PIE; }
    this.techoBajo = quiere ? false : this.agachado;

    const corre = !this.agachado && entrada.presionada('correr') && my > 0.2;
    const vmax = this.agachado ? VEL_AGACHADO : corre ? VEL_CORRER : VEL_CAMINAR;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const objetivo = new THREE.Vector2((mx * cos - my * sin) * vmax, (-mx * sin - my * cos) * vmax);
    const k = c.enSuelo ? 12 : 3;
    this.velH.lerp(objetivo, 1 - Math.exp(-k * dt));

    if (c.enSuelo && !this.bloqueado && entrada.pulsada('saltar') && !this.agachado) { c.vel[1] = SALTO; c.enSuelo = false; }
    c.vel[1] -= GRAVEDAD * dt;
    if (c.vel[1] < -30) c.vel[1] = -30;
    const vyAntes = c.vel[1];
    const estabaEnSuelo = c.enSuelo;
    moverCuerpo(this.mundo, c, this.velH.x * dt, c.vel[1] * dt, this.velH.y * dt);
    if (c.enSuelo && c.vel[1] < 0) c.vel[1] = 0;
    if (!c.enSuelo) this.tiempoAire += dt;
    if (c.enSuelo && !estabaEnSuelo && this.tiempoAire > 0.25) { this.alAterrizar?.(Math.min(1, -vyAntes / 10)); this.sacudida = Math.min(0.12, -vyAntes * 0.012); }
    if (c.enSuelo) this.tiempoAire = 0;
    // Red de seguridad: si algo falla y cae del mundo, vuelve al último punto seguro.
    if (c.pos[1] < -10 && this.puntoSeguro) this.colocar(this.puntoSeguro.pos, this.yaw);

    // Pasos y balanceo.
    const rapidez = this.velH.length();
    if (c.enSuelo && rapidez > 0.4) {
      const antes = this.fase;
      this.fase += dt * rapidez * (corre ? 2.1 : 2.5);
      if (Math.floor(antes / Math.PI) !== Math.floor(this.fase / Math.PI)) this.alPaso?.(this.superficie(c.pos), this.agachado ? 0.4 : corre ? 1 : 0.7);
    }
    const amp = this.ajustes.balanceo && !this.ajustes.reducirMovimiento ? Math.min(1, rapidez / VEL_CAMINAR) : 0;
    this.balanceo += (amp - this.balanceo) * Math.min(1, dt * 8);
    this.actualizarCamara(dt);
  }

  actualizarCamara(dt) {
    const objetivoOjos = this.cuerpo.altura - OJOS;
    this.alturaOjos += (objetivoOjos - this.alturaOjos) * Math.min(1, dt * 12 || 1);
    this.sacudida *= Math.exp(-dt * 10 || 0);
    const bob = Math.sin(this.fase * 2) * 0.035 * this.balanceo;
    const lado = Math.cos(this.fase) * 0.025 * this.balanceo;
    const p = this.cuerpo.pos;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    this.camara.position.set(p[0] + lado * cos, p[1] + this.alturaOjos + bob - this.sacudida, p[2] - lado * sin);
    this.camara.rotation.set(this.pitch, this.yaw, Math.cos(this.fase) * 0.004 * this.balanceo, 'YXZ');
  }
}
