import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { ease, dur } from './tokens';

/** Brand-mark intro (first visit per session) handing off into the hero timeline. */
export function intro() {
  const html = document.documentElement;
  const overlay = document.getElementById('intro');
  const tl = gsap.timeline();
  if (overlay && html.classList.contains('intro')) {
    const q = (s: string) => overlay.querySelector(s);
    tl.fromTo(q('[data-intro-emblem]'), { opacity: 0, scale: 0.86, rotation: -12 }, { opacity: 1, scale: 1, rotation: 0, duration: 1.0, ease: ease.out })
      .fromTo(q('[data-intro-word]'), { clipPath: 'inset(0% 0% 100% 0%)', y: 12 }, { clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: 0.7, ease: ease.out }, 0.4)
      .to(q('[data-intro-mark]'), { scale: 0.94, opacity: 0, duration: 0.45, ease: ease.inOut }, '+=0.3')
      .to(overlay, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.75, ease: ease.inOut }, '-=0.25')
      .add(() => {
        html.classList.remove('intro');
        sessionStorage.setItem('introSeen', '1');
      });
    tl.add(hero(), '-=0.55');
  } else {
    html.classList.remove('intro');
    tl.add(hero());
  }
  return tl;
}

/** [data-hero="media|title|text|cta|meta"] choreographed with offset timing */
function hero() {
  const q = (k: string) => document.querySelectorAll<HTMLElement>(`[data-hero="${k}"]`);
  const tl = gsap.timeline({ defaults: { ease: ease.out } });
  if (!q('title').length) return tl;

  tl.fromTo(q('media'), { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: 1.8 }, 0);
  q('title').forEach((el) => {
    gsap.set(el, { opacity: 1 });
    const split = SplitText.create(el, { type: 'lines', mask: 'lines', autoSplit: true });
    tl.from(split.lines, { yPercent: 110, duration: dur.slow, stagger: 0.09 }, 0.15);
  });
  tl.fromTo(q('text'), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: dur.slow }, 0.5)
    .fromTo(q('cta'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: dur.slow, stagger: 0.08 }, 0.65)
    .fromTo(q('meta'), { opacity: 0 }, { opacity: 1, duration: dur.slow }, 0.85);
  return tl;
}
