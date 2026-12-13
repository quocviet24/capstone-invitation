import { useAudio } from '../audio/AudioProvider';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { nameOf, type Invitation } from '../domain';
import styles from './opening.module.css';

type Props = {
  progress: number;
  invitation?: Invitation;
  hostName?: string;
  demo: boolean;
  onOpen: () => void;
};

export function OpeningExperience({ progress, invitation, hostName, demo, onOpen }: Props) {
  const [opening, setOpening] = useState(false);
  const audio = useAudio();
  const flower = import.meta.env.BASE_URL + 'assets/flower-full.svg';
  const opened = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function open() {
    if (!invitation || opened.current) return;
    opened.current = true;
    audio?.unlock();
    audio?.play('click');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onOpen();
      return;
    }
    audio?.play('envelope', { delay: 650, duck: 1700 });
    audio?.play('paper', { delay: 1850 });
    audio?.play('sparkle', { delay: 2700, duck: 2200 });
    audio?.play('whoosh', { delay: 4070 });
    setOpening(true);
    timer.current = setTimeout(onOpen, 4800);
  }

  return (
    <main className={styles.stage} data-opening={opening || undefined} aria-label="Mở thiệp mời">
      <div className={styles.sky} aria-hidden="true" />
      <img className={styles.flowerLeft} src={flower} alt="" aria-hidden="true" />
      <img className={styles.flowerRight} src={flower} alt="" aria-hidden="true" />
      <div className={styles.sparkles} aria-hidden="true"><i>✧</i><i>✦</i><i>✧</i></div>
      {demo && <a className={styles.admin} href="#/admin">Quản trị · Demo</a>}
      {!invitation ? (
        <div className={styles.loading} aria-busy="true">
          <p className={styles.eyebrow}>CAPSTONE PROJECT DEFENSE</p>
          <span className={styles.loadingFlower} aria-hidden="true">✿</span>
          <h1>Đang chuẩn bị thiệp</h1>
          <div className={styles.percent} aria-hidden="true">{progress}%</div>
          <div className={styles.track} role="progressbar" aria-label="Tiến độ tải thiệp" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div className={styles.bar} style={{ width: `${progress}%` }} />
          </div>
          <p className={styles.description}>Một lời mời đặc biệt dành riêng cho bạn…</p>
        </div>
      ) : (
        <div className={styles.letterScene}>
          <div className={styles.introText}>
            <p className={styles.eyebrow}>A SPECIAL INVITATION</p>
            <h1>Bạn có một lời mời</h1>
            <p className={styles.description}>Từ {hostName || 'Phương Thảo'}</p>
          </div>
          <button type="button" className={styles.envelopeButton} onClick={open} disabled={opening} aria-label={`Mở thiệp dành cho ${nameOf(invitation)}`}>
            <span className={styles.envelope} aria-hidden="true">
              <span className={styles.back} />
              <span className={styles.paper}>
                <span>CAPSTONE PROJECT DEFENSE</span>
                <strong>Thư mời tham dự</strong>
                <span className={styles.paperName}>{nameOf(invitation)}</span>
                <span className={styles.paperFlowers}>✿ ✿ ✿</span>
              </span>
              <span className={styles.leftFold} />
              <span className={styles.rightFold} />
              <span className={styles.bottomFold} />
              <span className={styles.flap} />
              <span className={styles.seal}>✿</span>
              {opening && <span className={styles.sealBurst}>{Array.from({ length: 18 }, (_, index) => {
                const angle = index * Math.PI / 9;
                return <i key={index} style={{ '--x': `${Math.cos(angle) * (90 + index % 3 * 18)}px`, '--y': `${Math.sin(angle) * (90 + index % 3 * 18)}px`, '--d': `${index * 27}ms` } as CSSProperties}>✦</i>;
              })}</span>}
            </span>
          </button>
          <div className={styles.recipient}>
            <p>Gửi đến</p>
            <strong>{nameOf(invitation)}</strong>
            <button type="button" className={styles.openButton} onClick={open} disabled={opening}>
              {opening ? 'Đang mở thư…' : 'Chạm để mở thiệp'} <span aria-hidden="true">✧</span>
            </button>
          </div>
        </div>
      )}
      {opening && <>
        <div className={styles.openingHalo} aria-hidden="true"><i /><i /></div>
        <div className={styles.magicTrail} aria-hidden="true">{Array.from({ length: 12 }, (_, index) => <i key={index} style={{ '--x': `${12 + (index * 37) % 76}%`, '--y': `${18 + (index * 19) % 65}%`, '--d': `${index * 85}ms` } as CSSProperties}>✧</i>)}</div>
        <div className={styles.transitionVeil} aria-hidden="true" />
      </>}
    </main>
  );
}
