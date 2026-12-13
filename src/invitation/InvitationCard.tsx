import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react';
import {
  MotionConfig,
  LazyMotion,
  domAnimation,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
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

export function Reveal({
  children,
  className = '',
  index = 0,
}: {
  children: ReactNode;
  className?: string;
  index?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { once: true, amount: 'some' });
  return (
    <div ref={ref} className={className} data-reveal={visible || undefined} style={stagger(index)}>
      {children}
    </div>
  );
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
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 15]);
  const skyOffset = useTransform(scrollYProgress, [0, 1], [0, 29]);
  const reduced = useReducedMotion();
  const visible = useInView(ref, { amount: 0.12 });
  const [day, month] = dateLabel(event.startAt).split('/');
  const useCanvaDate =
    event.startAt === defaultEvent.startAt &&
    event.endAt === defaultEvent.endAt &&
    event.room === defaultEvent.room &&
    event.location === defaultEvent.location;
  return (
    <section
      ref={ref}
      className={styles.hero}
      aria-label="Thư mời tham dự"
      data-moving={(visible && !preview) || undefined}
    >
      <m.img
        aria-hidden="true"
        className={styles.heroSky}
        src={asset('sky.webp')}
        alt=""
        width="900"
        height="1600"
        fetchPriority="high"
        style={reduced || preview ? {} : { y: skyOffset }}
      />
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
      <img
        className={styles.heroFlowerRight}
        src={asset('hero-flower-right.webp')}
        alt=""
        width="810"
        height="1440"
      />
      <img
        className={styles.heroFlowerLeft}
        src={asset('hero-flower-left.webp')}
        alt=""
        width="360"
        height="620"
      />
      <img
        className={styles.polaroid}
        src={asset('polaroid.webp')}
        alt=""
        width="810"
        height="905"
        fetchPriority="high"
      />
      <m.div className={styles.portrait} style={reduced || preview ? {} : { y }}>
        <m.img
          src={asset('portrait.webp')}
          alt={'Chân dung ' + defaultEvent.hostName}
          width="710"
          height="747"
          fetchPriority="high"
          initial={preview || reduced ? false : { opacity: 0.25, translateY: 6 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ duration: 0.45, ease }}
        />
      </m.div>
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
      <header className={styles.heroHeading}>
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
      <div className={styles.heroDate}>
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

function PersonalTicket({ invitation, event }: { invitation: Invitation; event: EventSettings }) {
  const label = useId();
  return (
    <section className={styles.ticketSection} aria-labelledby={label}>
      <div className={styles.ticketFlowers} aria-hidden="true" />
      <Reveal className={styles.ticket}>
        <Reveal className={styles.salutation}>{invitation.greetingLine}</Reveal>
        <Reveal index={1} className={styles.avatarWrap}>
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
            <h3>
              Lịch trình {dayLabel(event.startAt)}, {dateLabel(event.startAt)}
            </h3>
            <Reveal className={styles.timeline}>
              <ol>
                {invitation.schedule.map((item, index) => (
                  <li key={item.id} style={stagger(index)}>
                    <span className={styles.slot}>
                      {item.start.replace(/^0/, '')} - {item.end.replace(/^0/, '')}
                    </span>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        )}
        {invitation.closingMessage && (
          <Reveal className={styles.closing}>{invitation.closingMessage}</Reveal>
        )}
        <p className={styles.dress}>
          <strong>Trang phục</strong>
          <span>{invitation.dressCode || event.defaultDressCode}</span>
        </p>
      </Reveal>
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
