import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import Contact from './Contact.jsx';
import { person, summary, skills, internship, projects, education, certifications } from './content.js';

gsap.registerPlugin(ScrollTrigger);
const Scene = lazy(() => import('./scene/Scene.jsx'));

const NAV = ['home', 'about', 'skills', 'experience', 'resume', 'contact'];
const label = (id) => id[0].toUpperCase() + id.slice(1);

// If the 3D layer fails for any reason, the page carries on without it.
class Optional extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Header({ active, go }) {
  const menu = useRef(null);
  const link = (id, close) => (
    <a
      key={id}
      href={`#${id}`}
      aria-current={active === id ? 'true' : undefined}
      onClick={(e) => {
        e.preventDefault();
        if (close) menu.current.close();
        go(id);
      }}
    >
      {label(id)}
    </a>
  );
  return (
    <header className="header">
      <a className="brand" href="#home" onClick={(e) => { e.preventDefault(); go('home'); }}>{person.name}</a>
      <nav className="nav" aria-label="Main">{NAV.map((id) => link(id))}</nav>
      <button className="menu-button" type="button" aria-haspopup="dialog" onClick={() => menu.current.showModal()}>Menu</button>
      <dialog className="menu" ref={menu} aria-label="Menu" data-lenis-prevent>
        <button className="menu-button" type="button" onClick={() => menu.current.close()}>Close</button>
        <nav aria-label="Main, mobile">{NAV.map((id) => link(id, true))}</nav>
      </dialog>
    </header>
  );
}

const Points = ({ items }) => (
  <ul className="points">{items.map((t) => <li key={t}>{t}</li>)}</ul>
);

const DownloadIcon = () => (
  <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M10 3v10M6 9.5l4 4 4-4M4 17h12" />
  </svg>
);

export default function App() {
  const root = useRef(null);
  const lenis = useRef(null);
  const [active, setActive] = useState('home');
  const [layer, setLayer] = useState(-1);

  const go = (id) => {
    const target = document.getElementById(id);
    history.replaceState(null, '', `#${id}`);
    if (lenis.current) lenis.current.scrollTo(target, { duration: 1.4 });
    else target.scrollIntoView();
    target.focus({ preventScroll: true });
  };

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tick;
    let onMove;
    if (!still) {
      lenis.current = new Lenis({ lerp: 0.11 });
      lenis.current.on('scroll', ScrollTrigger.update);
      tick = (t) => lenis.current.raf(t * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    }

    const ctx = gsap.context(() => {
      NAV.forEach((id) => {
        ScrollTrigger.create({
          trigger: `#${id}`,
          start: 'top 45%',
          end: 'bottom 45%',
          onToggle: (self) => self.isActive && setActive(id),
        });
      });
      if (still) return;

      // Opening title: the name rises as one line, everything else follows it.
      gsap.timeline({ defaults: { ease: 'expo.out' } })
        .from('.title span', { yPercent: 108, duration: 1.5, stagger: 0.09 }, 0.25)
        .from('.home-copy', { opacity: 0, y: 18, duration: 1 }, 0.95)
        .from('.header', { opacity: 0, duration: 0.8 }, 1.1)
        // Portrait: a scan line passes down and reveals it.
        .fromTo('.portrait', { '--scan': '0%' }, { '--scan': '100%', duration: 1.7, ease: 'power2.inOut' }, 0.35)
        .fromTo('.scan', { opacity: 1 }, { opacity: 0, duration: 0.35, ease: 'none' }, 1.8)
        .from('.roles li', { opacity: 0, y: 12, duration: 0.8, stagger: 0.07 }, 1.2);

      // Leaving Home, the portrait sinks back while the name keeps moving.
      gsap.to('.portrait-scroll', {
        yPercent: 16, scale: 0.94, opacity: 0, ease: 'none',
        scrollTrigger: { trigger: '#home', start: 'top top', end: 'bottom 25%', scrub: true },
      });

      // The camera pushes through the name: its two halves part around it.
      gsap.utils.toArray('.title i').forEach((word, i) => {
        gsap.to(word, {
          xPercent: i ? 22 : -22, ease: 'none',
          scrollTrigger: { trigger: '#home', start: 'top top', end: 'bottom top', scrub: true },
        });
      });

      // On wide screens the work entries swing with the camera as they arrive and leave.
      gsap.matchMedia().add('(min-width: 801px) and (min-aspect-ratio: 9/10)', () => {
        gsap.utils.toArray('.entry').forEach((entry) => {
          const body = entry.querySelector('.entry-body');
          gsap.fromTo(body, { rotationY: 16, z: -90 }, {
            rotationY: 0, z: 0, transformPerspective: 1200, transformOrigin: '0% 50%', ease: 'none',
            scrollTrigger: { trigger: entry, start: 'top 95%', end: 'top 30%', scrub: true },
          });
          gsap.fromTo(body, { rotationX: 0, opacity: 1 }, {
            rotationX: 14, opacity: 0.15, ease: 'none', immediateRender: false,
            scrollTrigger: { trigger: entry, start: 'bottom 50%', end: 'bottom 5%', scrub: true },
          });
        });
      });

      // Pointer depth: the portrait shifts against the particles behind it.
      if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
        const opts = { duration: 0.9, ease: 'power3.out' };
        const px = gsap.quickTo('.portrait-depth', 'x', opts);
        const py = gsap.quickTo('.portrait-depth', 'y', opts);
        onMove = (e) => {
          const x = e.clientX / innerWidth - 0.5;
          const y = e.clientY / innerHeight - 0.5;
          px(x * -22); py(y * -12);
        };
        addEventListener('pointermove', onMove, { passive: true });
      }

      // Headings open out from condensed to full width, like a title card.
      gsap.utils.toArray('h2').forEach((h) => {
        gsap.fromTo(h, { '--w': '62%', opacity: 0 }, {
          '--w': '125%', opacity: 1, duration: 1.3, ease: 'expo.out',
          scrollTrigger: { trigger: h, start: 'top 88%', once: true },
        });
      });

      // Skill rows wipe in along the reading direction.
      gsap.from('.skill-list > div', {
        clipPath: 'inset(0% 100% 0% 0%)', duration: 1.1, ease: 'expo.out', stagger: { each: 0.09, ease: 'power1.out' },
        clearProps: 'clipPath', scrollTrigger: { trigger: '.skill-list', start: 'top 80%', once: true },
      });

      // Work entries: the title leads, details follow, the stack pops in last.
      gsap.utils.toArray('.entry').forEach((entry) => {
        const q = gsap.utils.selector(entry);
        const tl = gsap.timeline({
          defaults: { ease: 'expo.out' },
          scrollTrigger: { trigger: q('.entry-title')[0], start: 'top 84%', once: true },
        })
          .from(q('.entry-title'), { opacity: 0, y: 38, duration: 1 })
          .from(q('.context'), { opacity: 0, duration: 0.7 }, 0.14)
          .from(q('.points li'), { opacity: 0, y: 20, duration: 0.8, stagger: 0.09 }, 0.2);
        if (q('.stack li').length) {
          tl.from(q('.stack li'), { opacity: 0, scale: 0.7, duration: 0.55, ease: 'back.out(1.8)', stagger: { each: 0.045, ease: 'power1.out' } }, 0.45);
        }
      });

      gsap.utils.toArray('.education li, .certs li').forEach((li) => {
        gsap.from(li, { '--line': 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: li, start: 'top 90%', once: true } });
        const score = li.querySelector('b');
        if (score) gsap.from(score, { opacity: 0, x: 24, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: li, start: 'top 90%', once: true } });
      });
      gsap.from('.sheet img', {
        opacity: 0, rotationX: 28, y: 70, transformPerspective: 1100, transformOrigin: '50% 100%', duration: 1.3, ease: 'expo.out',
        scrollTrigger: { trigger: '.sheet', start: 'top 82%', once: true },
      });
      gsap.from('.links > div', {
        opacity: 0, x: -22, duration: 0.8, ease: 'expo.out', stagger: { each: 0.07, ease: 'power1.out' },
        scrollTrigger: { trigger: '.links', start: 'top 86%', once: true },
      });

      gsap.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

      // The summary lights up at reading pace.
      gsap.fromTo('.summary span', { opacity: 0.42 }, {
        opacity: 1,
        stagger: 0.1,
        ease: 'none',
        scrollTrigger: { trigger: '.summary', start: 'top 78%', end: 'bottom 52%', scrub: true },
      });
    }, root);

    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => {
      ctx.revert();
      if (onMove) removeEventListener('pointermove', onMove);
      if (tick) gsap.ticker.remove(tick);
      lenis.current?.destroy();
      lenis.current = null;
    };
  }, []);

  return (
    <div ref={root}>
      <a className="skip" href="#about">Skip to content</a>
      <Optional>
        <Suspense fallback={null}><Scene activeLayer={layer} /></Suspense>
      </Optional>
      <div className="progress" aria-hidden="true" />
      <Header active={active} go={go} />

      <main>
        <section id="home" className="home" data-shape="asteroid" tabIndex={-1}>
          <div className="portrait">
            <div className="portrait-scroll">
              <div className="portrait-depth">
                <img
                  src="/victor-800.webp"
                  srcSet="/victor-480.webp 480w, /victor-800.webp 800w, /victor-1352.webp 1352w"
                  sizes="(max-width: 800px) 78vw, (max-aspect-ratio: 9/10) 64vw, 36vw"
                  width="1352" height="1800" fetchPriority="high" decoding="async" draggable={false}
                  alt="Victor Edwin, arms folded, in a light shirt"
                />
              </div>
              <span className="scan" aria-hidden="true" />
            </div>
          </div>
          <div className="home-copy">
            <p className="lede">I train deep learning models and build the full-stack applications that put them to work.</p>
            <div className="actions">
              <a className="button solid" href="#experience" onClick={(e) => { e.preventDefault(); go('experience'); }}>See my work</a>
              <a className="button" href={person.resume} download><DownloadIcon />Download resume</a>
            </div>
          </div>
          <h1 className="title" aria-label={person.name}>
            {person.name.split(' ').map((w) => <i key={w} aria-hidden="true"><span>{w}</span></i>)}
          </h1>
          <ul className="roles">{person.roles.map((r) => <li key={r}>{r}</li>)}</ul>
        </section>

        <section id="about" className="about" data-shape="pair" tabIndex={-1}>
          <h2>About</h2>
          <p className="summary">
            {summary.split(' ').map((w, i) => <span key={i}>{w} </span>)}
          </p>
          <p className="aside">
            The two asteroids on this page stand for two I hold a preliminary-stage discovery credit for, through the IASC Campaign.
          </p>
        </section>

        <section id="skills" className="skills" data-shape="network" tabIndex={-1}>
          <h2>Skills</h2>
          <dl className={layer >= 0 ? 'skill-list focused' : 'skill-list'} onPointerLeave={() => setLayer(-1)}>
            {skills.map((g, i) => (
              <div
                key={g.name}
                className={layer === i ? 'on' : undefined}
                onPointerEnter={() => setLayer(i)}
              >
                <dt>{g.name}</dt>
                <dd>{g.items.map((s) => <span key={s}>{s}</span>)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="experience" className="experience" tabIndex={-1}>
          <article className="entry" data-shape="orbits">
            <div className="entry-body">
              <h2>Experience</h2>
              <h3 className="entry-title">{internship.company}</h3>
              <p className="context">{internship.role}</p>
              <Points items={internship.points} />
            </div>
          </article>
          {projects.map((p, i) => (
            <article className="entry" key={p.title} data-shape={p.shape}>
              <div className="entry-body">
                {i === 0 && <h2>Projects</h2>}
                <h3 className="entry-title">{p.title}</h3>
                <p className="context">{p.context}</p>
                <Points items={p.points} />
                <ul className="stack" aria-label="Tech stack">{p.stack.map((s) => <li key={s}>{s}</li>)}</ul>
              </div>
            </article>
          ))}
        </section>

        <section id="resume" className="resume" data-shape="field" tabIndex={-1}>
          <div className="resume-main">
            <h2>Resume</h2>
            <h3>Education</h3>
            <ul className="education">
              {education.map((e) => (
                <li key={e.course}>
                  <div>
                    <strong>{e.course}</strong>
                    <span>{e.school}</span>
                    <span>{e.detail}</span>
                  </div>
                  <b>{e.score}</b>
                </li>
              ))}
            </ul>
            <h3>Certifications and achievements</h3>
            <ul className="certs">{certifications.map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
          <div className="sheet">
            <a href={person.resume} target="_blank" rel="noreferrer" aria-label="Open the resume PDF in a new tab">
              <img src="/resume-preview.jpg" width="1020" height="1320" loading="lazy" alt="Preview of Victor Edwin's one-page resume" />
            </a>
            <a className="button solid" href={person.resume} download><DownloadIcon />Download PDF</a>
          </div>
        </section>

        <Contact />
      </main>
    </div>
  );
}
