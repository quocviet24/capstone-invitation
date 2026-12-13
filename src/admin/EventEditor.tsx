import { eventSchema, templateSchema } from '../schemas';
import { useState, type FormEvent } from 'react';
import { fromLocal, localDateTime, type EventSettings, type Template } from '../domain';
import type { Repository } from '../services/repository';
import { Field, ScheduleEditor, useUnsaved } from './fields';
import styles from './admin.module.css';

export function EventEditor({
  event,
  repository,
  onSaved,
  onDirty,
}: {
  event: EventSettings;
  repository: Repository;
  onSaved: () => Promise<void>;
  onDirty: (dirty: boolean) => void;
}) {
  const [form, setForm] = useState(event);
  const [persisted, setPersisted] = useState(event);
  const [times, setTimes] = useState({
    startAt: localDateTime(event.startAt),
    endAt: localDateTime(event.endAt),
    rsvpDeadline: localDateTime(event.rsvpDeadline),
  });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const dirty =
    JSON.stringify(form) !== JSON.stringify(persisted) ||
    Object.entries(times).some(
      ([key, value]) => value !== localDateTime(persisted[key as keyof typeof times]),
    );
  useUnsaved(dirty, onDirty);
  const update = <K extends keyof EventSettings>(key: K, value: EventSettings[K]) =>
    setForm((previous) => ({ ...previous, [key]: value }));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const parsed = eventSchema.safeParse({
      ...form,
      startAt: fromLocal(times.startAt),
      endAt: fromLocal(times.endAt),
      rsvpDeadline: fromLocal(times.rsvpDeadline),
    });
    if (!parsed.success) {
      setError('Kiểm tra giờ sự kiện, đường dẫn Facebook HTTPS và các trường bắt buộc.');
      return;
    }
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await repository.saveEvent(parsed.data);
      setPersisted(parsed.data);
      setForm(parsed.data);
      setMessage('Đã lưu thông tin sự kiện.');
      await onSaved();
    } catch {
      setError('Chưa tải lại được dữ liệu sự kiện. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>Cài đặt sự kiện</h2>
      <form onSubmit={submit} className={styles.panel}>
        <fieldset disabled={busy} className={styles.plainFieldset}>
          <div className={styles.formGrid}>
            {(
              [
                ['hostName', 'Chủ nhân', 120],
                ['title', 'Tiêu đề thiệp', 160],
                ['englishTitle', 'Tiêu đề tiếng Anh', 120],
                ['room', 'Phòng', 80],
                ['location', 'Địa điểm', 300],
                ['defaultDressCode', 'Trang phục mặc định', 100],
              ] as const
            ).map(([key, label, max]) => (
              <Field key={key} label={label}>
                <input
                  required
                  maxLength={max}
                  value={form[key]}
                  onChange={(event) => update(key, event.target.value)}
                />
              </Field>
            ))}
            {(
              [
                ['startAt', 'Bắt đầu'],
                ['endAt', 'Kết thúc'],
                ['rsvpDeadline', 'Hạn xác nhận'],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label + ' (giờ Việt Nam)'}>
                <input
                  required
                  type="datetime-local"
                  value={times[key]}
                  onChange={(event) => setTimes({ ...times, [key]: event.target.value })}
                />
              </Field>
            ))}
            {(
              [
                ['facebookLabel', 'Tên Facebook'],
                ['facebookUrl', 'URL Facebook'],
                ['phone', 'Điện thoại'],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label}>
                <input
                  type={key === 'facebookUrl' ? 'url' : key === 'phone' ? 'tel' : 'text'}
                  maxLength={key === 'phone' ? 30 : key === 'facebookUrl' ? 500 : 120}
                  value={form.contact[key]}
                  onChange={(event) => update('contact', { ...form.contact, [key]: event.target.value })}
                />
              </Field>
            ))}
            <Field label="Lời cảm ơn ({name} tự đổi thành tên khách)" wide>
              <textarea
                rows={2}
                maxLength={500}
                required
                value={form.thanks}
                onChange={(event) => update('thanks', event.target.value)}
              />
            </Field>
          </div>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={form.rsvpClosed}
              onChange={(event) => update('rsvpClosed', event.target.checked)}
            />{' '}
            Khóa gửi phản hồi sau hạn
          </label>
          <ScheduleEditor
            items={form.defaultSchedule}
            update={(items) => update('defaultSchedule', items)}
          />
          <button className={styles.primary} type="submit">
            {busy ? 'Đang lưu…' : 'Lưu sự kiện'}
          </button>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          {message && <p role="status">{message}</p>}
        </fieldset>
      </form>
    </section>
  );
}

export function TemplateEditor({
  templates,
  repository,
  onSaved,
  onDirty,
}: {
  templates: Template[];
  repository: Repository;
  onSaved: () => Promise<void>;
  onDirty: (dirty: boolean) => void;
}) {
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [schedule, setSchedule] = useState<Template['schedule']>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [original, setOriginal] = useState(JSON.stringify({ name: '', schedule: [] }));
  const dirty = original !== JSON.stringify({ name, schedule });
  useUnsaved(dirty, onDirty);
  function choose(template?: Template) {
    const builtIn = template?.id === 'defense' || template?.id === 'full-day';
    setId(builtIn ? '' : (template?.id ?? ''));
    const next = {
      name: template ? template.name + (builtIn ? ' – Bản sao' : '') : '',
      schedule: template?.schedule ?? [],
    };
    setName(next.name);
    setSchedule(next.schedule);
    setOriginal(JSON.stringify(next));
    setError('');
    setMessage('');
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const parsed = templateSchema.safeParse({ name, schedule });
    if (!parsed.success) {
      setError('Kiểm tra tên mẫu và thời gian của từng mốc.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await repository.saveTemplate(id || undefined, parsed.data);
      await onSaved();
      choose();
      setMessage('Đã lưu mẫu lịch trình.');
    } catch {
      setError('Chưa lưu được mẫu lịch trình.');
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!id || busy || !window.confirm('Xóa mẫu lịch trình này?')) return;
    setBusy(true);
    setError('');
    try {
      await repository.removeTemplate(id);
      await onSaved();
      choose();
      setMessage('Đã xóa mẫu.');
    } catch {
      setError('Chưa xóa được mẫu lịch trình.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>Mẫu lịch trình</h2>
      <div className={styles.actions}>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!dirty || confirm('Bỏ thay đổi ở mẫu hiện tại?')) choose();
          }}
        >
          Mẫu mới
        </button>
        {templates.map((item) => (
          <button
            type="button"
            key={item.id}
            disabled={busy}
            onClick={() => {
              if (!dirty || confirm('Bỏ thay đổi ở mẫu hiện tại?')) choose(item);
            }}
          >
            {item.name}
          </button>
        ))}
      </div>
      <form className={styles.panel} onSubmit={save}>
        <fieldset className={styles.plainFieldset} disabled={busy}>
          <Field label="Tên mẫu">
            <input
              required
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <ScheduleEditor items={schedule} update={setSchedule} />
          <div className={styles.actions}>
            <button className={styles.primary} type="submit">
              {busy ? 'Đang xử lý…' : 'Lưu mẫu'}
            </button>
            {id && (
              <button type="button" className={styles.danger} onClick={() => void remove()}>
                Xóa mẫu
              </button>
            )}
          </div>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          {message && <p role="status">{message}</p>}
        </fieldset>
      </form>
    </section>
  );
}
