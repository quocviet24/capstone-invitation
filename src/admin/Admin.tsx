import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { newInvitation, type InvitationInput } from '../domain';
import { GuestNotice } from '../invitation/GuestNotice';
import {
  errorReason,
  isLocalDemo,
  repository,
  type DashboardData,
  type Repository,
  type Session,
} from '../services/repository';
import { Directory } from './Directory';
import { EventEditor, TemplateEditor } from './EventEditor';
import { InvitationEditor } from './InvitationEditor';
import { Field } from './fields';
import styles from './admin.module.css';

function Login({ repo }: { repo: Repository }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await repo.signIn(String(data.get('email') ?? ''), String(data.get('password') ?? ''));
    } catch (error) {
      setError(
        errorReason(error) === 'offline'
          ? 'Mất kết nối. Hãy thử lại.'
          : 'Không đăng nhập được. Kiểm tra email và mật khẩu.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={styles.login}>
      <form onSubmit={submit} className={styles.panel}>
        <p className={styles.brand}>Phương Thảo</p>
        <h1>Quản trị thiệp mời</h1>
        {isLocalDemo() ? (
          <p>Bản chạy thử. Thiệp và phản hồi lưu trong trình duyệt này.</p>
        ) : (
          <>
            <Field label="Email">
              <input type="email" name="email" autoComplete="username" required />
            </Field>
            <Field label="Mật khẩu">
              <input type="password" name="password" autoComplete="current-password" required />
            </Field>
          </>
        )}
        <button className={styles.primary} disabled={busy} type="submit">
          {busy ? 'Đang đăng nhập…' : isLocalDemo() ? 'Mở bản quản trị thử' : 'Đăng nhập'}
        </button>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {isLocalDemo() && (
          <p>
            <a href="#/">Xem thiệp mẫu</a>
          </p>
        )}
      </form>
    </main>
  );
}

const tabs = {
  guests: 'Khách mời',
  responses: 'Phản hồi',
  settings: 'Sự kiện',
  templates: 'Mẫu lịch trình',
};
type Tab = keyof typeof tabs | 'editor';

function Dashboard({ repo, session }: { repo: Repository; session: Session }) {
  const [data, setData] = useState<DashboardData>();
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('guests');
  const [loading, setLoading] = useState(false);
  const [editor, setEditor] = useState<{ id?: string; initial: InvitationInput; key: string }>();
  const [dirty, setDirty] = useState(false);
  const revision = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++revision.current;
    setLoading(true);
    try {
      const value = await repo.dashboard();
      if (request === revision.current) {
        setData(value);
        setError('');
      }
    } catch {
      if (request === revision.current)
        setError('Chưa tải được dữ liệu quản trị. Hãy kiểm tra kết nối rồi thử lại.');
    } finally {
      if (request === revision.current) setLoading(false);
    }
  }, [repo]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  function canLeave() {
    return !dirty || confirm('Có thay đổi chưa lưu. Rời khỏi màn hình này?');
  }
  function navigate(next: Tab) {
    if (next === tab) return;
    if (!canLeave()) return;
    setDirty(false);
    setTab(next);
  }
  function edit(id: string | undefined, initial: InvitationInput) {
    if (!canLeave()) return;
    setEditor({ id, initial, key: crypto.randomUUID() });
    setDirty(false);
    setTab('editor');
  }
  async function logout() {
    if (!canLeave()) return;
    try {
      await repo.signOut();
    } catch {
      setError('Chưa đăng xuất được. Hãy thử lại.');
    }
  }
  return (
    <div className={styles.shell}>
      <a
        className="skip-link"
        href="#/admin"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('admin-content')?.focus();
        }}
      >
        Đến nội dung quản trị
      </a>
      <header className={styles.top}>
        <div>
          <span className={styles.brand}>{data?.event.hostName ?? 'Phương Thảo'}</span>
          <h1>Quản trị thiệp mời</h1>
        </div>
        <div className={styles.account}>
          <span>{session.email}</span>
          <button disabled={loading} onClick={() => void refresh()}>
            {loading ? 'Đang tải…' : 'Làm mới dữ liệu'}
          </button>
          <button onClick={() => void logout()}>Đăng xuất</button>
        </div>
      </header>
      <nav className={styles.nav} aria-label="Quản trị">
        {Object.entries(tabs).map(([key, value]) => (
          <button
            key={key}
            type="button"
            aria-current={tab === key ? 'page' : undefined}
            onClick={() => navigate(key as Tab)}
          >
            {value}
          </button>
        ))}
      </nav>
      <main id="admin-content" tabIndex={-1} className={styles.content}>
        {error && (
          <p className={styles.error} role="alert">
            {error} <button onClick={() => void refresh()}>Thử lại</button>
          </p>
        )}
        {!data && !error && <p role="status">Đang tải dữ liệu…</p>}
        {data && (tab === 'guests' || tab === 'responses') && (
          <Directory
            key={tab}
            data={data}
            responsesOnly={tab === 'responses'}
            repo={repo}
            refresh={refresh}
            edit={edit}
            create={() => edit(undefined, newInvitation(data.event))}
          />
        )}
        {data && tab === 'editor' && editor && (
          <InvitationEditor
            key={editor.key}
            id={editor.id}
            initial={editor.initial}
            event={data.event}
            templates={data.templates}
            onDirty={setDirty}
            onSave={async (id, input) => {
              const savedId = await repo.saveInvitation(id, input);
              await refresh();
              return savedId;
            }}
          />
        )}
        {data && tab === 'settings' && (
          <EventEditor event={data.event} repository={repo} onSaved={refresh} onDirty={setDirty} />
        )}
        {data && tab === 'templates' && (
          <TemplateEditor
            templates={data.templates}
            repository={repo}
            onSaved={refresh}
            onDirty={setDirty}
          />
        )}
      </main>
    </div>
  );
}

export default function Admin() {
  const [repo, setRepo] = useState<Repository>();
  const [session, setSession] = useState<Session | null>();
  const [problem, setProblem] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    const failure = (error: unknown) => {
      if (active) setProblem(errorReason(error));
    };
    repository().then((service) => {
      if (!active) return;
      setRepo(service);
      unsubscribe = service.subscribeSession((user) => {
        if (active) {
          setSession(user);
          setProblem('');
        }
      }, failure);
    }, failure);
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [attempt]);
  if (problem)
    return (
      <GuestNotice
        title="Chưa mở được trang quản trị"
        message={
          problem === 'unconfigured'
            ? 'Cần cấu hình Firebase cho bản triển khai này.'
            : 'Kiểm tra kết nối rồi thử lại.'
        }
        retry={
          problem === 'unconfigured'
            ? undefined
            : () => {
                setProblem('');
                setAttempt(attempt + 1);
              }
        }
      />
    );
  if (!repo || session === undefined) return <GuestNotice busy title="Đang kiểm tra phiên đăng nhập" />;
  if (!session) return <Login repo={repo} />;
  if (!session.admin)
    return (
      <GuestNotice
        title="Tài khoản chưa có quyền quản trị"
        retry={() => void repo.signOut().catch(() => setProblem('offline'))}
        message="Chọn Thử lại để đăng xuất và dùng tài khoản đã được cấp quyền."
      />
    );
  return <Dashboard repo={repo} session={session} />;
}
