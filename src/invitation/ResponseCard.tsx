import { useAudio, useRevealSound } from '../audio/AudioProvider';
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useInView } from 'motion/react';
import {
  closed,
  countdown,
  dateLabel,
  MAX_WISH,
  nameOf,
  statusLabel,
  type EventSettings,
  type Invitation,
  type Response,
  type Status,
} from '../domain';
import { errorReason, repository } from '../services/repository';
import { asset, FlowerDecor, Reveal, TicketSurface } from './InvitationCard';
import styles from './invitation.module.css';

const units = ['NGÀY', 'GIỜ', 'PHÚT', 'GIÂY'] as const;
const choices = Object.keys(statusLabel) as Status[];

function useClock(visible: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!visible) return;
    let handle: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      clearInterval(handle);
      if (document.hidden) return;
      setNow(Date.now());
      handle = setInterval(() => setNow(Date.now()), 1000);
    };
    // Align updates to wall-clock seconds instead of decrementing a captured value.
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(handle);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [visible]);
  return now;
}

function Countdown({ event }: { event: EventSettings }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref);
  const revealed = useInView(ref, { once: true, amount: 0.15 });
  useRevealSound(revealed, 'chime');
  const now = useClock(visible);
  const state = countdown(event, now);
  return (
    <div ref={ref} className={styles.countdown} data-reveal={revealed ? 'true' : 'false'}>
      <h2 className={styles.countdownTitle}>
        <img
          src={asset('countdown-title.svg')}
          alt="Đếm ngược thời gian"
          width="290"
          height="39"
          loading="lazy"
        />
      </h2>
      <div className={styles.countdownGrid} role="list">
        {state.units.map((value, index) => (
          <div className={styles.countdownUnit} key={units[index]} role="listitem" style={{ '--i': index } as CSSProperties}>
            <strong key={value}>{String(value).padStart(2, '0')}</strong>
            <span>{units[index]}</span>
          </div>
        ))}
      </div>
      {state.phase !== 'waiting' && (
        <p className={styles.countdownStatus}>
          {state.phase === 'started'
            ? 'Buổi bảo vệ đang diễn ra.'
            : 'Buổi bảo vệ đã kết thúc. Cảm ơn bạn!'}
        </p>
      )}
    </div>
  );
}

function readDraft(key: string): { wish?: string; status?: Status } {
  try {
    const input = JSON.parse(localStorage.getItem(key) ?? '{}') as { wish?: unknown; status?: unknown };
    return {
      wish: typeof input.wish === 'string' ? input.wish.slice(0, MAX_WISH) : undefined,
      status: choices.includes(input.status as Status) ? (input.status as Status) : undefined,
    };
  } catch {
    return {};
  }
}

const confetti = Array.from(
  { length: 28 },
  (_, index) =>
    ({
      '--dx': Math.round(Math.cos((index * Math.PI) / 14) * (45 + index * 4)) + 'px',
      '--dy': Math.round(Math.sin((index * Math.PI) / 14) * (45 + index * 4)) + 'px',
      '--piece-color': ['#0f49c6', '#38b6ff', '#95d7f8', '#f8dfac'][index % 4],
    }) as CSSProperties,
);

function WishForm({
  event,
  invitation,
  response,
  preview,
}: {
  event: EventSettings;
  invitation: Invitation;
  response: Response | null;
  preview: boolean;
}) {
  const key = 'capstone-rsvp-draft:' + invitation.id;
  const audio = useAudio();
  const [draft] = useState(() => (preview ? {} : readDraft(key)));
  const [wish, setWish] = useState(draft.wish ?? response?.wish ?? '');
  const [status, setStatus] = useState<Status | undefined>(draft.status ?? response?.status);
  const [saved, setSaved] = useState(
    Boolean(response) && draft.wish === undefined && draft.status === undefined,
  );
  const [submitting, setSubmitting] = useState(false);
  const [celebration, setCelebration] = useState(0);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const firstChoice = useRef<HTMLInputElement>(null);
  const rsvpRef = useRef<HTMLFieldSetElement>(null);
  const sendRef = useRef<HTMLDivElement>(null);
  const rsvpVisible = useInView(rsvpRef, { once: true, amount: 0.15 });
  const sendVisible = useInView(sendRef, { once: true, amount: 0.15 });
  const wishId = useId();
  const hintId = useId();
  const feedbackId = useId();
  const [deadlineClock, setDeadlineClock] = useState(Date.now);
  const locked = closed(event, deadlineClock);
  useEffect(() => {
    if (!event.rsvpClosed) return;
    let timer: ReturnType<typeof setTimeout>;
    const sync = () => {
      const now = Date.now();
      setDeadlineClock(now);
      const remaining = event.rsvpDeadline - now;
      clearTimeout(timer);
      if (remaining > 0) timer = setTimeout(sync, Math.min(remaining, 2_147_483_647));
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [event.rsvpClosed, event.rsvpDeadline]);
  const prompt = (invitation.rsvpPrompt || 'Vui lòng xác nhận trước {deadline}.').replaceAll(
    '{deadline}',
    dateLabel(event.rsvpDeadline),
  );

  function update(nextWish: string, nextStatus: Status | undefined) {
    setWish(nextWish);
    setStatus(nextStatus);
    setSaved(false);
    setError('');
    if (preview) return;
    try {
      localStorage.setItem(key, JSON.stringify({ wish: nextWish, status: nextStatus }));
    } catch {
      /* private browsing or quota */
    }
  }

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (lock.current || preview || closed(event)) return;
    const message = wish.trim();
    if (!status || message.length > MAX_WISH) {
      setError(
        status
          ? 'Lời chúc chỉ được dài tối đa 1500 ký tự.'
          : 'Hãy chọn trạng thái tham gia để gửi xác nhận.',
      );
      if (!status) firstChoice.current?.focus();
      return;
    }
    audio?.play('click');
    lock.current = true;
    setSubmitting(true);
    setError('');
    try {
      await (await repository()).submit(invitation.id, { wish: message, status });
      setSaved(true);
      setCelebration((value) => value + 1);
      audio?.play('success', { duck: 2200 });
      try {
        localStorage.removeItem(key);
      } catch {
        /* storage can be disabled */
      }
    } catch (failure) {
      const reason = errorReason(failure);
      setError(
        reason === 'denied' || reason === 'missing'
          ? 'Thiệp hoặc thời hạn xác nhận đã thay đổi. Hãy mở lại thiệp để kiểm tra.'
          : 'Chưa gửi được phản hồi. Nội dung vẫn còn, bạn có thể thử gửi lại.',
      );
    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  }

  return (
    <form className={styles.responseForm} onSubmit={submit} aria-busy={submitting}>
      <Reveal className={styles.wish} sound="paper">
        <h2>
          <label htmlFor={wishId}>Gửi lời nhắn/lời chúc cho Phương Thảo</label>
        </h2>
        <div className={styles.wishPaper}>
          <textarea
            id={wishId}
            aria-describedby={hintId}
            value={wish}
            maxLength={MAX_WISH}
            onChange={(event) => update(event.target.value, status)}
            disabled={submitting || locked}
            readOnly={preview}
            placeholder="Viết lời nhắn cho Thảo…"
            rows={5}
          />
          <span id={hintId} className="sr-only">
            Tối đa {MAX_WISH} ký tự. Bạn có thể để trống.
          </span>
          {wish && (
            <span className={styles.counter}>
              {wish.length}/{MAX_WISH}
            </span>
          )}
        </div>
      </Reveal>
      <fieldset ref={rsvpRef} data-reveal={rsvpVisible ? 'true' : 'false'} className={styles.rsvp} disabled={submitting || preview || locked}>
        <legend>Xác nhận tham gia</legend>
        <p className={styles.prompt}>{locked ? 'Đã hết hạn gửi xác nhận.' : prompt}</p>
        <div className={styles.choices}>
          {choices.map((choice, index) => (
            <label key={choice} data-checked={choice === status || undefined} style={{ '--i': index } as CSSProperties}>
              <input
                type="radio"
                name={wishId + '-rsvp'}
                value={choice}
                checked={status === choice}
                onChange={() => { audio?.play('click'); update(wish, choice); }}
                ref={index === 0 ? firstChoice : undefined}
                aria-invalid={Boolean(error && !status)}
                aria-describedby={feedbackId}
              />
              <span>
                {status === choice && <span aria-hidden="true">✓ </span>}
                {statusLabel[choice]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div ref={sendRef} data-reveal={sendVisible ? 'true' : 'false'} className={styles.sendWrap}>
        <button
          type="submit"
          className={styles.send}
          disabled={submitting || preview || locked || saved}
        >
          {submitting ? (
            <>
              <i className={styles.spinner} aria-hidden="true" />
              Đang gửi…
            </>
          ) : saved ? (
            'Đã gửi xác nhận'
          ) : (
            'Gửi xác nhận'
          )}
        </button>
        {celebration > 0 && (
          <span key={celebration} className={styles.confetti} aria-hidden="true">
            {confetti.map((style, index) => (
              <i key={index} style={style} />
            ))}
          </span>
        )}
      </div>
      <div id={feedbackId} aria-live="polite">
        {error && (
          <p className={styles.formFeedback} role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className={styles.formFeedback}>
            {event.thanks.replaceAll('{name}', nameOf(invitation))} Bạn có thể sửa và gửi lại.
          </p>
        )}
      </div>
    </form>
  );
}

export function ResponseCard({
  event,
  invitation,
  response,
  preview,
  sectionId,
}: {
  event: EventSettings;
  invitation: Invitation;
  response: Response | null;
  preview: boolean;
  sectionId: string;
}) {
  const { phone, facebookLabel, facebookUrl } = event.contact;
  return (
    <section
      id={sectionId}
      className={styles.responseSection}
      aria-label="Đếm ngược và xác nhận tham gia"
    >
      <FlowerDecor variant="response" />
      <TicketSurface className={styles.responseTicket}>
        <Countdown event={event} />
        <WishForm {...{ event, invitation, response, preview }} />
        <Reveal sound="chime"><footer className={styles.contact}>
          <div>
            <strong>Liên hệ cho em qua:</strong>
            <ul>
              {facebookLabel && (
                <li>
                  Facebook:{' '}
                  {facebookUrl ? (
                    <a href={facebookUrl} target="_blank" rel="noopener noreferrer">
                      {facebookLabel}
                    </a>
                  ) : (
                    facebookLabel
                  )}
                </li>
              )}
              <li>
                Số điện thoại: <a href={'tel:' + phone.replace(/[^\d+]/g, '')}>{phone}</a>
              </li>
            </ul>
          </div>
          <img
            src={asset('cat.webp')}
            alt="Chú mèo nằm trên cỏ"
            width="330"
            height="207"
            loading="lazy"
            decoding="async"
          />
        </footer></Reveal>
      </TicketSurface>
    </section>
  );
}
