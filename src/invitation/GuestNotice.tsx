import styles from './invitation.module.css';

export function GuestNotice({
  title,
  message,
  retry,
  busy,
}: {
  title: string;
  message?: string;
  retry?: () => void;
  busy?: boolean;
}) {
  return (
    <main className={styles.notice}>
      <div className={styles.noticeCard} aria-live="polite" aria-busy={busy}>
        {busy && <span className={styles.spinner} aria-hidden="true" />}
        <h1>{title}</h1>
        {message && <p>{message}</p>}
        {retry && (
          <button className={styles.primary} onClick={retry}>
            Thử lại
          </button>
        )}
      </div>
    </main>
  );
}
