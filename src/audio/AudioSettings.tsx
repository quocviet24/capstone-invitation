import { useEffect, useId, useRef, useState } from 'react';
import { useAudio } from './AudioProvider';
import styles from './audio.module.css';

export function AudioSettings() {
  const audio = useAudio();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) { if (!root.current?.contains(event.target as Node)) setOpen(false); }
    function escape(event: KeyboardEvent) { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } }
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  if (!audio) return null;
  const { settings: s, update, blocked, started, unlock, play } = audio;
  const audible = s.enabled && ((s.music && s.musicVolume > 0) || (s.effects && s.effectsVolume > 0));
  function togglePanel() { if (started) play('click'); setOpen(!open); }
  return <div className={styles.dock} ref={root}>
    {open && <section id={id} className={styles.panel} aria-label="Cài đặt âm thanh">
      <header><span className={styles.flower} aria-hidden="true">✿</span><div><h2>Âm thanh</h2><p>Một chút giai điệu cho ngày đặc biệt</p></div><button type="button" className={styles.close} aria-label="Đóng cài đặt âm thanh" onClick={() => { setOpen(false); trigger.current?.focus(); }}>×</button></header>
      <label className={styles.switchRow}><span>Tất cả âm thanh</span><input type="checkbox" checked={s.enabled} onChange={e => update({ enabled: e.target.checked })} /><i aria-hidden="true" /></label>
      <div className={styles.group}>
        <label className={styles.switchRow}><span>Nhạc nền</span><input type="checkbox" checked={s.music} disabled={!s.enabled} onChange={e => update({ music: e.target.checked })} /><i aria-hidden="true" /></label>
        <label className={styles.volume}><span>Âm lượng nhạc <b>{Math.round(s.musicVolume * 100)}%</b></span><input type="range" min="0" max="100" step="5" value={Math.round(s.musicVolume * 100)} disabled={!s.enabled || !s.music} onChange={e => update({ musicVolume: Number(e.target.value) / 100 })} /></label>
      </div>
      <div className={styles.group}>
        <label className={styles.switchRow}><span>Hiệu ứng âm thanh</span><input type="checkbox" checked={s.effects} disabled={!s.enabled} onChange={e => update({ effects: e.target.checked })} /><i aria-hidden="true" /></label>
        <label className={styles.volume}><span>Âm lượng hiệu ứng <b>{Math.round(s.effectsVolume * 100)}%</b></span><input type="range" min="0" max="100" step="5" value={Math.round(s.effectsVolume * 100)} disabled={!s.enabled || !s.effects} onChange={e => update({ effectsVolume: Number(e.target.value) / 100 })} /></label>
      </div>
      {!started && <p className={styles.note}>Nhạc bắt đầu khi bạn chạm mở thiệp.</p>}
      {blocked && s.enabled && s.music && <button type="button" className={styles.retry} onClick={unlock}>Chạm để thử phát nhạc lại</button>}
      <footer><span>Felicity — Scott Buckley</span><small><a href="https://www.scottbuckley.com.au/library/felicity/" target="_blank" rel="noreferrer">Nguồn nhạc</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a> · <a href={import.meta.env.BASE_URL + 'audio/CREDITS.txt'} target="_blank" rel="noreferrer">Credits</a></small></footer>
    </section>}
    <button ref={trigger} type="button" className={styles.trigger} onClick={togglePanel} aria-expanded={open} aria-controls={open ? id : undefined} aria-label={open ? 'Đóng cài đặt âm thanh' : 'Mở cài đặt âm thanh'} data-playing={(started && audible && s.music && !blocked) || undefined} data-muted={!audible || undefined}>
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="16" rx="3" ry="2.5"/>{!audible && <path d="M3 3l18 18" strokeWidth="2.2"/>}</svg><span aria-hidden="true" className={styles.dot}/>
    </button>
  </div>;
}
