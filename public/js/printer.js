// Prints a receipt on the page: its blocks come out of the printer one by one,
// at a speed the reader picks, with pause, skip to the result and print again.

const REDUCED = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// How long each kind of block takes at 1×, in ms.
function cost(el) {
  if (el.matches('.r-huge')) return 1100;
  if (el.matches('.r-rule')) return 80;
  if (el.matches('.dotrow')) return 700;
  if (el.matches('.barcode')) return 450;
  if (el.matches('.item.void, .item.flag')) return 480;
  if (el.matches('.item')) return 210;
  if (el.matches('.tot.big')) return 520;
  return 150;
}

export class PagePrinter {
  constructor({ scroller, onState = () => {}, onPrint = () => {} }) {
    this.scroller = scroller; this.onState = onState; this.onPrint = onPrint;
    this.rate = 1; this.paused = false; this.job = null; this.last = null;
    const stopFollow = () => { if (this.job) this.job.follow = false; };
    scroller.addEventListener('wheel', stopFollow, { passive: true });
    scroller.addEventListener('touchmove', stopFollow, { passive: true });
    this.tick = this.tick.bind(this);
  }
  get printing() { return !!this.job; }

  print(container, opts = {}) {
    if (this.job) this.skip({ scroll: false });
    this.last = { container, opts };
    const blocks = [...container.children];
    blocks.forEach(b => b.classList.add('unprinted'));
    this.job = { blocks, i: 0, acc: 0, wait: 0, follow: opts.follow !== false, done: opts.done };
    this.paused = false;
    if (REDUCED) return this.skip({ scroll: false });
    this.prev = performance.now();
    cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.tick);
    this.emit();
  }
  again() { if (this.last) this.print(this.last.container, this.last.opts); }
  setRate(r) { this.rate = r; }
  toggle() { if (!this.job) return this.again(); this.paused = !this.paused; this.emit(); }

  tick(now) {
    const j = this.job; if (!j) return;
    const dt = (now - this.prev) * this.rate; this.prev = now;
    if (!this.paused) {
      j.acc += dt;
      while (j.i < j.blocks.length && j.acc >= j.wait) {
        j.acc -= j.wait;
        const el = j.blocks[j.i++];
        this.reveal(el, true);
        j.wait = cost(el);
      }
    }
    this.emit();
    if (j.i >= j.blocks.length && j.acc >= j.wait) return this.end();
    this.raf = requestAnimationFrame(this.tick);
  }

  reveal(el, animate) {
    el.classList.remove('unprinted');
    if (!animate) return;
    el.style.setProperty('--feed', `${Math.round(Math.max(70, 280 / this.rate))}ms`);
    el.classList.add('printing');
    el.addEventListener('animationend', () => el.classList.remove('printing'), { once: true });
    this.onPrint(el, this.rate);
    if (this.job.follow) this.follow(el);
  }

  follow(el) {
    const s = this.scroller;
    if (s.scrollHeight <= s.clientHeight + 4) return; // only when the paper scrolls in its own column
    const over = el.getBoundingClientRect().bottom - s.getBoundingClientRect().bottom + 90;
    if (over > 0) s.scrollTop += over;
  }

  skip({ scroll = true } = {}) {
    const j = this.job; if (!j) return;
    cancelAnimationFrame(this.raf);
    j.blocks.slice(j.i).forEach(el => this.reveal(el, false));
    j.i = j.blocks.length;
    if (scroll) this.scroller.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
    this.end();
  }

  end() {
    const j = this.job; this.job = null; this.paused = false;
    this.emit({ total: j.blocks.length });
    j.done?.();
  }

  emit(extra = {}) {
    const j = this.job;
    this.onState({ printing: !!j, paused: this.paused, progress: j ? j.i / j.blocks.length : 1, ...extra });
  }
}
