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
}: {
  children: ReactNode;
  className?: string;
  index?: number;
  sound?: Cue;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, revealViewport);
  useRevealSound(visible && Boolean(sound), sound ?? 'chime', undefined, 220 + Math.min(index, 4) * 260);
  return (
    <div ref={ref} className={className} data-reveal={visible ? 'true' : 'false'} style={stagger(index)}>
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
    if (headingVisible && headingDelay === undefined) setHeadingDelay(Math.max(260, 4800 - (performance.now() - startedAt.current)));
  }, [headingVisible, headingDelay]);
  useEffect(() => {
    if (dateVisible && dateDelay === undefined) setDateDelay(Math.max(260, 6900 - (performance.now() - startedAt.current)));
  }, [dateVisible, dateDelay]);
  useEffect(() => {
    if (preview || reduced || !play) return;
    play('whoosh', { once: 'hero-frame', delay: 1450 });
  }, [preview, reduced, play]);
  useRevealSound(!preview && !reduced && headingDelay !== undefined, 'chime', 'hero-title', (headingDelay ?? 0) + 780);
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
          transition={{ duration: 1.65, delay: preview || reduced ? 0 : 2.40, ease }}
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

function TimelineRow({ item, index }: { item: Invitation['schedule'][number]; index: number }) {
  const ref = useRef<HTMLLIElement>(null);
  const visible = useInView(ref, { ...revealViewport, amount: 0.2 });
  useRevealSound(visible && index === 0, 'pop', undefined, 240);
  return (
    <li ref={ref} data-row-reveal={visible ? 'true' : 'false'} style={stagger(index)}>
      <span className={styles.slot}>{item.start.replace(/^0/, '')} - {item.end.replace(/^0/, '')}</span>
      <span>{item.label}</span>
    </li>
  );
}

function PersonalTicket({ invitation, event }: { invitation: Invitation; event: EventSettings }) {
  const label = useId();
  const greeting = greetingAsset(invitation.greetingLine);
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
            <Reveal className={styles.timeline}>
              <ol>
                {invitation.schedule.map((item, index) => (
                  <TimelineRow key={item.id} item={item} index={index} />
                ))}
              </ol>
            </Reveal>
          </div>
        )}
        {invitation.closingMessage && (
          <Reveal className={styles.closing}>{invitation.closingMessage}</Reveal>
        )}
        <Reveal className={styles.dress}>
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
            <PersonalTicket invitation={invitation} event={event} />
            <ResponseCard {...{ invitation, event, response, preview }} sectionId={id} />
          </Card>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
