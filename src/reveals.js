// Lusion's reveal rhythm: staggered rotating letters, masked lines, and
// project covers entering from opposite sides. All text stays accessible.
export class ScrollReveals {
  constructor(reducedMotion, { selector = '[data-reveal]', viewportSelector = '' } = {}) {
    this.reducedMotion = reducedMotion;
    this.viewportSelector = viewportSelector;
    this.originals = new Map();
    this.scrambles = new Map();
    this.revealed = new Set();
    this.readyToReveal = false;
    this.abort = new AbortController();
    this.elements = [...document.querySelectorAll('[data-reveal]')];
    // Only explicitly selected content participates in entrance animations.
    this.staticElements = this.elements.filter(element => !element.matches(selector));
    this.staticElements.forEach(element => element.classList.add('is-visible', 'is-instant'));
    this.elements = this.elements.filter(element => element.matches(selector));
    document.querySelectorAll('h1, h2, .role, .bio p, .project-name, .project-description, .contacts .contact-label, .contacts .roll-label, .scroll-cue .roll-label, [data-reveal-letters], [data-reveal-lines]').forEach(element => {
      if (!this.elements.some(container => container.contains(element))) return;
      this.originals.set(element, element.textContent.trim());
    });
    this.width = innerWidth;
    const options = { signal: this.abort.signal };
    window.addEventListener('scroll', () => {
      // Only opted-in headings can reveal on scroll; other motion is load-only.
      this.elements.forEach(element => {
        if (this.viewportSelector && element.matches(this.viewportSelector)) return;
        this.revealed.add(element);
        element.classList.add('is-visible', 'is-instant');
        if (element.matches('.project')) this.stopScramble(element);
      });
    }, { ...options, passive: true });
    reducedMotion.addEventListener('change', () => this.setup(), options);
    window.addEventListener('resize', () => {
      if (this.width === innerWidth) return;
      this.width = innerWidth;
      cancelAnimationFrame(this.resizeFrame);
      this.resizeFrame = requestAnimationFrame(() => this.setup());
    }, options);
    this.setup();
    const start = () => {
      if (this.abort.signal.aborted) return;
      this.readyToReveal = true;
      this.setup();
    };
    // Give local fonts a moment to settle without hiding content on a slow
    // connection. A late font reflow still keeps previously revealed items.
    this.fontTimer = setTimeout(start,300);
    (document.fonts?.ready || Promise.resolve()).then(() => {
      clearTimeout(this.fontTimer);
      start();
    });
  }

  accessibleVisual(element, text) {
    const accessible = document.createElement('span');
    accessible.className = 'sr-only';
    accessible.textContent = text;
    const visual = document.createElement('span');
    visual.className = 'reveal-text';
    visual.setAttribute('aria-hidden', 'true');
    element.replaceChildren(accessible, visual);
    return visual;
  }

  letters(element, text) {
    const visual = this.accessibleVisual(element, text);
    this.appendLetters(visual, element, text);
  }

  appendLetters(visual, element, text) {
    const project = element.matches('.project-name');
    let index = 0;
    const count = text.replace(/\s/g, '').length;
    const cue = element.closest('.scroll-cue');
    text.split(/(\s+)/).forEach(word => {
      if (/^\s+$/.test(word)) { visual.append(document.createTextNode(word)); return; }
      const mask = document.createElement('span');
      mask.className = 'reveal-word-mask';
      for (const character of word) {
        const letter = document.createElement('span');
        letter.className = 'reveal-letter';
        letter.textContent = character;
        // Project captions follow the reference's centre-weighted wave.
        const delay = project
          ? (1 + Math.cos(Math.PI / 2 + index / Math.max(1, count - 1) * Math.PI)) * 62.5
          : cue ? index * 100 / Math.max(1, count - 1) : index * 1000 / 30;
        letter.style.setProperty('--letter-delay', `${delay}ms`);
        mask.append(letter);
        index++;
      }
      visual.append(mask);
    });
  }

  lines(element, text) {
    const visual = this.accessibleVisual(element, text);
    const words = text.split(/\s+/).map(word => {
      const span = document.createElement('span');
      span.textContent = word;
      // Measure whole words; a hyphenated word must not span two measured lines.
      span.style.whiteSpace = 'nowrap';
      return span;
    });
    words.forEach((word, index) => {
      if (index) visual.append(document.createTextNode(' '));
      visual.append(word);
    });
    const lines = [];
    let previousTop;
    for (const word of words) {
      const top = word.offsetTop;
      if (previousTop === undefined || Math.abs(top - previousTop) > 2) {
        lines.push([]);
        previousTop = top;
      }
      lines.at(-1).push(word.textContent);
    }
    visual.replaceChildren();
    lines.forEach((wordsInLine, index) => {
      const mask = document.createElement('span');
      mask.className = 'reveal-line-mask';
      const line = document.createElement('span');
      line.className = 'reveal-line';
      line.textContent = wordsInLine.join(' ');
      line.dataset.revealText = line.textContent;
      line.style.setProperty('--line-delay', `${index * 50}ms`);
      if (element.closest('.bio')) {
        line.textContent = '';
        this.appendLetters(line, element, wordsInLine.join(' '));
      }
      mask.append(line);
      visual.append(mask);
    });
  }

  scramble(project) {
    const element = project.querySelector('.project-description');
    const lines = [...element.querySelectorAll('.reveal-line')];
    const text = this.originals.get(element);
    if (!lines.length || !text) return;
    this.stopScramble(project);
    const started = performance.now();
    const update = now => {
      const revealed = Math.floor((now - started) / 1000 * 40);
      const stable = Math.max(0, revealed - 5);
      if (stable >= text.length) {
        this.stopScramble(project);
        return;
      }
      let offset = 0;
      for (const line of lines) {
        const original = line.dataset.revealText;
        const lineStable = Math.max(0, stable - offset);
        const lineRevealed = Math.max(0, revealed - offset);
        const randomPart = [...original.slice(lineStable, lineRevealed)].map(character =>
          character === ' ' ? ' ' : String.fromCharCode(33 + Math.floor(Math.random() * 93))
        ).join('');
        line.textContent = original.slice(0, lineStable) + randomPart;
        offset += original.length + 1;
      }
      this.scrambles.set(project, requestAnimationFrame(update));
    };
    this.scrambles.set(project, requestAnimationFrame(update));
  }

  stopScramble(project) {
    cancelAnimationFrame(this.scrambles.get(project));
    this.scrambles.delete(project);
    const element = project.querySelector('.project-description');
    element?.querySelectorAll('.reveal-line').forEach(line => { line.textContent = line.dataset.revealText; });
  }

  setup() {
    this.observer?.disconnect();
    // Measure untransformed positions so matching columns share one reveal clock.
    document.documentElement.classList.remove('motion-ready');
    // Reflow without replaying elements that have already appeared.
    const cue = document.querySelector('.scroll-cue');
    this.elements.forEach(element => {
      const revealed = this.revealed.has(element);
      element.classList.toggle('is-visible',revealed);
      element.classList.toggle('is-instant',revealed);
    });
    for (const project of this.scrambles.keys()) this.stopScramble(project);
    // Restore before measuring, so a resized paragraph gets new line breaks.
    this.originals.forEach((text, element) => { element.textContent = text; });
    if (this.reducedMotion.matches || !('IntersectionObserver' in window)) {
      document.documentElement.classList.remove('motion-ready');
      this.elements.forEach(element => {
        this.revealed.add(element);
        element.classList.add('is-visible','is-instant');
      });
      return;
    }
    this.originals.forEach((text, element) => {
      if (element.matches('h1, h2, .role, .project-name, .contacts .contact-label, .contacts .roll-label, .scroll-cue .roll-label, [data-reveal-letters]')) this.letters(element, text);
      else this.lines(element, text);
    });
    const intro = document.querySelector('.intro-layout').getBoundingClientRect();
    const columnDelay = x => `${Math.max(0, Math.min(1, (x - intro.left) / intro.width)) * 600}ms`;
    document.querySelectorAll('.hero .reveal-letter, .case-hero .reveal-letter').forEach(letter => {
      letter.style.setProperty('--letter-delay', columnDelay(letter.getBoundingClientRect().left));
    });
    cue?.querySelectorAll('.cue-arrow').forEach(arrow => {
      arrow.style.setProperty('--arrow-delay', columnDelay(arrow.getBoundingClientRect().left));
    });
    document.querySelectorAll('.contacts .arrow-link').forEach(link => {
      link.querySelector('.link-arrow').style.setProperty('--arrow-delay', link.querySelector('.reveal-letter').style.getPropertyValue('--letter-delay'));
    });
    document.documentElement.classList.add('motion-ready');
    if (cue) void cue.offsetWidth;
    if (!this.readyToReveal) return;
    if (this.viewportSelector) {
      this.observer = new IntersectionObserver(entries => {
        for (const { target: element, isIntersecting } of entries) {
          if (!isIntersecting || this.revealed.has(element)) continue;
          this.revealed.add(element);
          element.classList.add('is-visible');
          this.observer.unobserve(element);
        }
      }, { rootMargin: '0px 0px -20px 0px', threshold: 0 });
    }
    for (const element of this.elements) {
      if (this.viewportSelector && element.matches(this.viewportSelector)) {
        if (!this.revealed.has(element)) this.observer.observe(element);
        continue;
      }
      const rect = element.getBoundingClientRect();
      // Content below the fold is already settled before it is scrolled into view.
      if (rect.top >= innerHeight || rect.bottom <= 0) element.classList.add('is-instant');
      this.revealed.add(element);
      element.classList.add('is-visible');
    }
  }

  destroy() {
    this.abort.abort();
    this.observer?.disconnect();
    cancelAnimationFrame(this.resizeFrame);
    clearTimeout(this.fontTimer);
    for (const project of this.scrambles.keys()) this.stopScramble(project);
    this.originals.forEach((text, element) => { element.textContent = text; });
    this.elements.forEach(element => element.classList.remove('is-instant'));
    this.staticElements.forEach(element => element.classList.remove('is-visible', 'is-instant'));
    document.documentElement.classList.remove('motion-ready');
  }
}
