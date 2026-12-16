// Joystick flottant (moitié gauche) ; moitié droite : doigt posé = on coupe, glissé = caméra. Clavier et souris sur PC (Espace pour couper).
export class Controls {
  constructor(canvas, uiRoot) {
    this.move = { x: 0, y: 0 };
    this.cam = { dx: 0, dy: 0 };
    this.zoom = 0;
    this.joyId = null; this.camId = null;
    this.keys = new Set();
    this.enabled = true;
    this.moved = false; this.cammed = false;
    this.joy = document.createElement('div'); this.joy.className = 'joy';
    this.knob = document.createElement('div'); this.knob.className = 'knob';
    this.joy.appendChild(this.knob); uiRoot.appendChild(this.joy);
    this.R = 56;

    canvas.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.pmove(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    window.addEventListener('keydown', (e) => { this.keys.add(e.code); });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); this.reset(); });
    canvas.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  down(e) {
    if (!this.enabled) return;
    if (e.clientX < window.innerWidth / 2 && this.joyId === null) {
      this.joyId = e.pointerId; this.jx = e.clientX; this.jy = e.clientY;
      this.joy.style.left = e.clientX + 'px'; this.joy.style.top = e.clientY + 'px';
      this.joy.classList.add('show'); this.knob.style.transform = '';
    } else if (this.camId === null) {
      this.camId = e.pointerId; this.cx = e.clientX; this.cy = e.clientY;
    }
  }
  pmove(e) {
    if (e.pointerId === this.joyId) {
      let dx = e.clientX - this.jx, dy = e.clientY - this.jy;
      const d = Math.hypot(dx, dy);
      if (d > this.R) { dx *= this.R / d; dy *= this.R / d; }
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const k = d < 6 ? 0 : 1;
      this.move.x = (dx / this.R) * k; this.move.y = (-dy / this.R) * k;
      if (k) this.moved = true;
    } else if (e.pointerId === this.camId) {
      this.cam.dx += e.clientX - this.cx; this.cam.dy += e.clientY - this.cy;
      if (Math.abs(e.clientX - this.cx) > 2) this.cammed = true;
      this.cx = e.clientX; this.cy = e.clientY;
    }
  }
  up(e) {
    if (e.pointerId === this.joyId) { this.joyId = null; this.move.x = 0; this.move.y = 0; this.joy.classList.remove('show'); }
    if (e.pointerId === this.camId) this.camId = null;
  }
  // on coupe tant qu'un doigt est posé sur la moitié droite (ou Espace enfoncé)
  get cutting() { return this.enabled && (this.camId !== null || this.keys.has('Space')); }
  reset() {
    this.joyId = null; this.camId = null; this.move.x = 0; this.move.y = 0; this.joy.classList.remove('show');
  }
  // Direction voulue : joystick ou clavier
  input() {
    let x = this.move.x, y = this.move.y;
    const k = this.keys;
    if (k.has('KeyW') || k.has('KeyZ') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyA') || k.has('KeyQ') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    if (d > 0 && (this.joyId === null)) this.moved = true;
    if (!this.enabled) return { x: 0, y: 0 };
    return { x, y };
  }
  takeCam() {
    const c = { dx: this.cam.dx, dy: this.cam.dy };
    if (this.keys.has('KeyE')) c.dx -= 6;
    if (this.keys.has('KeyR')) c.dx += 6;
    this.cam.dx = 0; this.cam.dy = 0;
    if (!this.enabled) return { dx: 0, dy: 0 };
    return c;
  }
}
