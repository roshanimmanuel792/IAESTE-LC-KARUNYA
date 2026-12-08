import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

/** Pinned mission story: words light up → image expands to full bleed → statement. */
export function missionStory(desktop: boolean) {
  const sec = document.querySelector<HTMLElement>('[data-story="mission"]');
  if (!sec) return;
  const q = (s: string) => sec.querySelector<HTMLElement>(s)!;
  const words = SplitText.create(q('[data-words]'), { type: 'words' }).words;
  const card = desktop ? 'inset(28% 6% 28% 62% round 10px)' : 'inset(64% 6% 8% 6% round 10px)';

  gsap
    .timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.45 } })
    .fromTo(words, { opacity: 0.16 }, { opacity: 1, stagger: 0.08, duration: 0.8 }, 0)
    .fromTo(q('[data-media]'), { clipPath: card, opacity: 0 }, { opacity: 1, duration: 0.45 }, 0.45)
    .to(q('[data-copy]'), { opacity: 0, y: -40, duration: 0.9 }, 1.6)
    .to(q('[data-media]'), { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1.2 }, 1.6)
    .fromTo(q('[data-media] img'), { scale: 1.25 }, { scale: 1, duration: 1.2 }, 1.6)
    .fromTo(q('[data-statement]'), { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.7 }, 2.5)
    .to({}, { duration: 0.35 }); // brief hold on the final frame
}

/** Split-screen story: left column swaps as each right-hand visual passes the centre. */
export function splitStory(motion: boolean) {
  document.querySelectorAll<HTMLElement>('[data-story="split"]').forEach((sec) => {
    const texts = sec.querySelectorAll<HTMLElement>('[data-step-text]');
    const counter = sec.querySelector<HTMLElement>('[data-step-count]');
    const bar = sec.querySelector<HTMLElement>('[data-step-bar]');
    const media = sec.querySelectorAll<HTMLElement>('[data-step-media]');

    const activate = (i: number) => {
      texts.forEach((t, j) => t.classList.toggle('is-active', i === j));
      if (counter) counter.textContent = String(i + 1).padStart(2, '0');
    };

    media.forEach((m, i) => {
      ScrollTrigger.create({ trigger: m, start: 'top 55%', end: 'bottom 55%', onToggle: (s) => s.isActive && activate(i) });
      const img = m.querySelector('img');
      if (img && motion) gsap.fromTo(img, { scale: 1.14 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: m, start: 'top bottom', end: 'center center', scrub: 1.2 } });
    });

    if (bar && motion) gsap.fromTo(bar, { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: sec, start: 'top center', end: 'bottom center', scrub: 1.2 } });
  });
}
