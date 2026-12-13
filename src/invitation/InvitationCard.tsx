import { useAudio, useRevealSound } from '../audio/AudioProvider';
import type { Cue } from '../audio/audioConfig';
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react';
import {
  MotionConfig,
  LazyMotion,
  domAnimation,
  useInView,
  useReducedMotion,
} from 'motion/react';
import * as m from 'motion/react-m';
import { useRef } from 'react';
import {
  dateLabel,
  dayLabel,
  defaultEvent,
  nameOf,
  timeLabel,
  type EventSettings,
  type Invitation,
  type Response,
} from '../domain';
import { ResponseCard } from './ResponseCard';
import styles from './invitation.module.css';

export const asset = (name: string) => import.meta.env.BASE_URL + 'assets/' + name;
const ease = [0.22, 1, 0.36, 1] as const;
export const stagger = (index: number) => ({ '--i': Math.min(index, 8) }) as CSSProperties;
// A reveal begins only after the element has entered the viewport by ~52px.
// Use 'some' for tall blocks so long text can never get stuck hidden.
export const revealViewport = { once: true, amount: 'some', margin: '0px 0px -52px 0px' } as const;
const greetingArtwork: Record<string, string> = {
  'MỜI ANH NI': 'greeting-moi-anh-ni.svg',
  'EM MỜI ANH': 'greeting-em-moi-anh.svg',
  'MỜI ANH': 'greeting-moi-anh.svg',
  'MỜI EM': 'greeting-moi-em.svg',
  'EM MỜI EM': 'greeting-em-moi-em.svg',
  'MỜI EM NI': 'greeting-moi-em-ni.svg',
  'MỜI ANH EM': 'greeting-moi-anh-em.svg',
};
export const greetingAsset = (text: string) => greetingArtwork[text.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleUpperCase('vi')];

export function Reveal({
  children,
  className = '',
  index = 0,
  sound,
  ready = true,
}: {
  children: ReactNode;
  className?: string;
  index?: number;
  sound?: Cue;
  ready?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, revealViewport);
  const show = visible && ready;
  useRevealSound(show && Boolean(sound), sound ?? 'chime', undefined, 220 + Math.min(index, 4) * 260);
  return (
    <div ref={ref} className={className} data-reveal={show ? 'true' : 'false'} style={stagger(index)}>
      {children}
    </div>
  );
}

// The former Canva flower layers include cropped petals. Full SVG flowers can
// overlap the paper naturally, without a rectangular crop at section edges.
export function FlowerDecor({ variant }: { variant: 'hero' | 'guest' | 'response' }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: 'some' });
  return (
    <div ref={ref} className={styles.flowerDecor} data-variant={variant} data-moving={visible || undefined} aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <img key={index} src={asset('flower-full.svg')} alt="" width="240" height="240" className={styles.fullFlower} style={stagger(index)} />
      ))}
    </div>
  );
}

export function TicketSurface({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, revealViewport);
  useRevealSound(visible, 'whoosh', undefined, 180);
  return <div ref={ref} className={`${styles.ticket} ${className}`} data-ticket-reveal={visible ? 'true' : 'false'}>{children}</div>;
}

export function Avatar({ source, className = '' }: { source?: string; className?: string }) {
  const [failed, setFailed] = useState<string>();
  const fallback = asset('avatar.webp');
  return (
    <img
      className={className}
      src={source && failed !== source ? source : fallback}
      onError={() => setFailed(source)}
      alt=""
      width="264"
      height="264"
      loading="lazy"
      decoding="async"
    />
  );
}

function Hero({ event, preview }: { event: EventSettings; preview: boolean }) {
  // Keep the portrait entrance, without continuous scroll-linked transforms.
  const reduced = useReducedMotion();
  const play = useAudio()?.play;
  const headingRef = useRef<HTMLElement>(null);
  const dateRef = useRef<HTMLDivElement>(null);
  const headingVisible = useInView(headingRef, revealViewport);
  const dateVisible = useInView(dateRef, revealViewport);
  const startedAt = useRef(performance.now());
  const [headingDelay, setHeadingDelay] = useState<number>();
  const [dateDelay, setDateDelay] = useState<number>();
  useEffect(() => {
    if (headingVisible && headingDelay === undefined) setHeadingDelay(Math.max(220, 3200 - (performance.now() - startedAt.current)));
  }, [headingVisible, headingDelay]);
  useEffect(() => {
    if (dateVisible && dateDelay === undefined) setDateDelay(Math.max(220, 4800 - (performance.now() - startedAt.current)));
  }, [dateVisible, dateDelay]);
  useEffect(() => {
    if (preview || reduced || !play) return;
    play('whoosh', { once: 'hero-frame', delay: 850 });
  }, [preview, reduced, play]);
  useRevealSound(!preview && !reduced && headingDelay !== undefined, 'chime', 'hero-title', (headingDelay ?? 0) + 550);
  const [day, month] = dateLabel(event.startAt).split('/');
  const useCanvaDate =
    event.startAt === defaultEvent.startAt &&
    event.endAt === defaultEvent.endAt &&
    event.room === defaultEvent.room &&
    event.location === defaultEvent.location;
  return (
    <section
      className={styles.hero}
      aria-label="Thư mời tham dự"
    >
      {event.englishTitle === defaultEvent.englishTitle ? (
        <div className={styles.heroType} aria-hidden="true">
          {[0, 1, 2, 3].map((index) => (
            <img
              key={index}
              style={stagger(index)}
              src={asset('hero-type.webp')}
              alt=""
              fetchPriority={index === 0 ? 'high' : 'auto'}
              width="810"
              height="365"
            />
          ))}
        </div>
      ) : (
        <div className={styles.english} aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} style={stagger(i)}>
              {event.englishTitle}
            </div>
          ))}
        </div>
      )}
      <FlowerDecor variant="hero" />
      <img
        className={styles.polaroid}
        src={asset('polaroid.webp')}
        alt=""
        width="810"
        height="905"
        fetchPriority="high"
      />
      <div className={styles.portrait}>
        <m.img
          src={asset('portrait.webp')}
          alt={'Chân dung ' + defaultEvent.hostName}
          width="710"
          height="747"
          fetchPriority="high"
          initial={preview || reduced ? false : { opacity: 0, translateY: 68, scale: 0.91 }}
          animate={{ opacity: 1, translateY: 0, scale: 1 }}
          transition={{ duration: 1.2, delay: preview || reduced ? 0 : 1.50, ease }}
        />
      </div>
      <div className={styles.nameplate}>
        <img src={asset('nameplate.webp')} alt="" width="462" height="160" />
        {event.hostName === defaultEvent.hostName ? (
          <img
            className={styles.hostTitle}
            src={asset('host-title.svg')}
            alt={event.hostName}
            width="348"
            height="53"
          />
        ) : (
          <span>{event.hostName}</span>
        )}
      </div>
      <header ref={headingRef} className={styles.heroHeading} data-hero-reveal={headingDelay !== undefined ? 'true' : 'false'} style={{ '--hero-delay': `${headingDelay ?? 0}ms` } as CSSProperties}>
        <p>
          <img
            className={styles.subtitleArt}
            src={asset('hero-subtitle.svg')}
            alt="Thư mời tham dự"
            width="315"
            height="51"
          />
        </p>
        <h1>
          {event.title === defaultEvent.title ? (
            <img
              className={styles.titleArt}
              src={asset('hero-title.svg')}
              alt={event.title}
              width="442"
              height="98"
            />
          ) : (
            event.title
          )}
        </h1>
      </header>
      <div ref={dateRef} className={styles.heroDate} data-hero-reveal={dateDelay !== undefined ? 'true' : 'false'} style={{ '--hero-delay': `${dateDelay ?? 0}ms` } as CSSProperties}>
        {useCanvaDate ? (
          <img
            className={styles.dateArt}
            src={asset('date-ornament.svg')}
            alt=""
            width="652"
            height="248"
          />
        ) : (
          <span className={styles.dateFlowers} aria-hidden="true">
            ✽ ✽ ✽
          </span>
        )}
        <div className={useCanvaDate ? 'sr-only' : styles.dateRow}>
          <span>{dayLabel(event.startAt)}</span>
          <time dateTime={new Date(event.startAt).toISOString()}>
            <strong>{Number(day)}</strong>
            <small>Tháng {month}</small>
          </time>
          <span>
            {timeLabel(event.startAt).replace(/^0/, '')} – {timeLabel(event.endAt)}
          </span>
        </div>
        <p className={useCanvaDate ? 'sr-only' : undefined}>
          Phòng {event.room}, {event.location}
        </p>
      </div>
    </section>
  );
}

// Rows enter in document order, not independent CSS delays. A row starts only
// once it is well inside the viewport and the previous row has settled.
const FIRST_ROW_DELAY = 900;
const NEXT_ROW_DELAY = 180;
const ROW_DURATION = 760; // Faster V0.8 timeline; visual motion stays readable.
function useTimelineSequence(count: number, immediate: boolean) {
  const ref = useRef<HTMLOListElement>(null);
  const [eligible, setEligible] = useState(0);
  const [started, setStarted] = useState(0);
  const [completed, setCompleted] = useState(0);
  useEffect(() => {
    if (immediate || count === 0) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const list = ref.current;
      if (!list) return;
      const edge = window.innerHeight - Math.min(145, window.innerHeight * .22);
      let reached = 0;
      let passed = 0;
      for (const row of Array.from(list.children)) {
        const box = row.getBoundingClientRect();
        if (box.top <= edge) reached += 1;
        if (box.bottom < -70) passed += 1;
      }
      setEligible(value => Math.max(value, reached));
      // A fast scroll must not leave the closing message blank for many seconds:
      // rows already far above the screen settle immediately, in order.
      if (passed) {
        setStarted(value => Math.max(value, passed));
        setCompleted(value => Math.max(value, passed));
      }
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(measure); };
    queue();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(queue);
    if (ref.current) observer?.observe(ref.current);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      observer?.disconnect();
    };
  }, [count, immediate]);
  const ready = !immediate && started === completed && eligible > started && started < count;
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setStarted(value => Math.max(value, started + 1)), started === 0 ? FIRST_ROW_DELAY : NEXT_ROW_DELAY);
    return () => clearTimeout(timer);
  }, [ready, started]);
  useEffect(() => {
    if (immediate || started <= completed) return;
    const timer = setTimeout(() => setCompleted(value => Math.max(value, started)), ROW_DURATION);
    return () => clearTimeout(timer);
  }, [started, completed, immediate]);
  return { ref, started: immediate ? count : started, completed: immediate ? count : completed, done: immediate || completed >= count };
}

function TimelineRow({ item, state }: { item: Invitation['schedule'][number]; state: 'false' | 'true' | 'done' }) {
  return (
    <li data-row-reveal={state}>
      <span className={styles.slot}>{item.start.replace(/^0/, '')} - {item.end.replace(/^0/, '')}</span>
      <span>{item.label}</span>
    </li>
  );
}

function PersonalTicket({ invitation, event, preview }: { invitation: Invitation; event: EventSettings; preview: boolean }) {
  const label = useId();
  const greeting = greetingAsset(invitation.greetingLine);
  const reduced = useReducedMotion();
  const audio = useAudio();
  const play = audio?.play;
  const audioStarted = audio?.started;
  const timeline = useTimelineSequence(invitation.schedule.length, preview || Boolean(reduced));
  const soundedRows = useRef(0);
  useEffect(() => {
    if (preview || reduced || !audioStarted || !play) return;
    if (timeline.started <= soundedRows.current) return;
    for (let index = soundedRows.current; index < timeline.started; index += 1) {
      play('pop', { once: `timeline-row-${invitation.id}-${index + 1}`, delay: index === 0 ? 40 : 0 });
    }
    soundedRows.current = timeline.started;
  }, [preview, reduced, audioStarted, play, timeline.started, invitation.id]);
  return (
    <section className={styles.ticketSection} aria-labelledby={label}>
      <FlowerDecor variant="guest" />
      <TicketSurface className={styles.personalTicket}>
        <Reveal className={styles.salutation}>
          {greeting ? <img className={styles.greetingArt} src={asset(greeting)} alt={invitation.greetingLine} decoding="async" /> : <span>{invitation.greetingLine}</span>}
        </Reveal>
        <Reveal index={1} className={styles.avatarWrap} sound="chime">
          <Avatar source={invitation.avatarData} className={styles.avatar} />
        </Reveal>
        <Reveal index={2}>
          <h2 className={styles.guestName} id={label}>
            {nameOf(invitation)}
          </h2>
        </Reveal>
        <Reveal index={3} className={styles.invitationMessage}>
          {invitation.invitationMessage}
        </Reveal>
        {!!invitation.schedule.length && (
          <div className={styles.schedule}>
            <Reveal><h3>
              Lịch trình {dayLabel(event.startAt)}, {dateLabel(event.startAt)}
            </h3></Reveal>
            <div className={styles.timeline} data-sequence="true">
              <ol ref={timeline.ref}>
                {invitation.schedule.map((item, index) => (
                  <TimelineRow key={item.id} item={item} state={index < timeline.completed ? 'done' : index < timeline.started ? 'true' : 'false'} />
                ))}
              </ol>
            </div>
          </div>
        )}
        {invitation.closingMessage && (
          <Reveal className={styles.closing} ready={timeline.done}>{invitation.closingMessage}</Reveal>
        )}
        <Reveal className={styles.dress} ready={timeline.done} index={invitation.closingMessage ? 4 : 0}>
          <strong>Trang phục</strong>
          <span>{invitation.dressCode || event.defaultDressCode}</span>
        </Reveal>
      </TicketSurface>
    </section>
  );
}

export function InvitationCard({
  invitation,
  event,
  response = null,
  preview = false,
  demo = false,
  wide = false,
}: {
  invitation: Invitation;
  event: EventSettings;
  response?: Response | null;
  preview?: boolean;
  demo?: boolean;
  wide?: boolean;
}) {
  const id = useId();
  const Card = preview ? 'div' : 'main';
  useEffect(() => {
    if (preview) return;
    document.title = 'Thiệp mời bảo vệ đồ án · ' + event.hostName;
  }, [event.hostName, preview]);
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <div className={styles.page} data-preview={preview || undefined} data-wide={wide || undefined}>
          {!preview && (
            <a className="skip-link" href={'#' + id}>
              Đến phần xác nhận tham gia
            </a>
          )}
          {demo && !preview && (
            <aside className={styles.demo}>
              <span>Bản chạy thử cục bộ</span>
              <a href="#/admin">Quản trị</a>
            </aside>
          )}
          <Card className={styles.card} aria-label="Thiệp mời">
            <Hero event={event} preview={preview} />
            <PersonalTicket key={invitation.id} invitation={invitation} event={event} preview={preview} />
            <ResponseCard {...{ invitation, event, response, preview }} sectionId={id} />
          </Card>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
