import { invitationSchema } from '../schemas';
import { useDeferredValue, useState, type FormEvent } from 'react';
import {
  invitationUrl,
  type EventSettings,
  type Invitation,
  type InvitationInput,
  type Template,
} from '../domain';
import { InvitationCard } from '../invitation/InvitationCard';
import { AvatarEditor } from './AvatarEditor';
import { Field, ScheduleEditor, useUnsaved } from './fields';
import styles from './admin.module.css';

const fields = [
  ['guestName', 'Họ tên', 120],
  ['displayName', 'Tên hiển thị', 120],
  ['greetingLine', 'Dòng mở đầu', 120],
  ['dressCode', 'Trang phục', 100],
  ['invitationMessage', 'Lời mời chính', 600],
  ['closingMessage', 'Lời nhắn cuối', 400],
  ['rsvpPrompt', 'Lời nhắc RSVP', 300],
] as const;

export async function copyLink(id: string) {
  await navigator.clipboard.writeText(invitationUrl(id));
}

export function InvitationEditor({
  id,
  initial,
  event,
  templates,
  onSave,
  onDirty,
}: {
  id?: string;
  initial: InvitationInput;
  event: EventSettings;
  templates: Template[];
  onSave: (id: string | undefined, data: InvitationInput) => Promise<string>;
  onDirty: (dirty: boolean) => void;
}) {
  const [currentId, setId] = useState(id);
  const [form, setForm] = useState(initial);
  const [persisted, setPersisted] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [cropping, setCropping] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState<'off' | 'mobile' | 'desktop'>('mobile');
  const previewData = useDeferredValue(form);
  const [templateId, setTemplateId] = useState('');
  useUnsaved(JSON.stringify(form) !== JSON.stringify(persisted), onDirty);
  const update = <K extends keyof InvitationInput>(key: K, value: InvitationInput[K]) =>
    setForm((previous) => ({ ...previous, [key]: value }));
  const shown: Invitation = { ...previewData, id: currentId ?? 'preview', createdAt: 0, updatedAt: 0 };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const publish = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'publish';
    if (busy || cropping) return;
    const next = { ...form, published: publish || form.published };
    const parsed = invitationSchema.safeParse(next);
    if (!parsed.success) {
      setError('Kiểm tra nội dung thư mời và giờ bắt đầu, kết thúc của từng mốc.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const savedId = await onSave(currentId, parsed.data);
      setId(savedId);
      setForm(parsed.data);
      setPersisted(parsed.data);
      setMessage(publish && !persisted.published ? 'Đã xuất bản thiệp.' : 'Đã lưu thiệp.');
    } catch {
      setError('Chưa lưu được thiệp. Nội dung của bạn vẫn còn.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.editor}>
      <div className={styles.sectionHead}>
        <h2>{id ? 'Chỉnh sửa thiệp' : 'Soạn thiệp'}</h2>
        <label className={styles.previewToggle}>
          Xem trước{' '}
          <select value={preview} onChange={(event) => setPreview(event.target.value as typeof preview)}>
            <option value="off">Ẩn</option>
            <option value="mobile">Điện thoại</option>
            <option value="desktop">Máy tính</option>
          </select>
        </label>
      </div>
      <div className={styles.editorLayout} data-preview={preview !== 'off' || undefined}>
        <form onSubmit={submit} className={styles.panel}>
          <fieldset className={styles.plainFieldset} disabled={busy}>
            <div className={styles.formGrid}>
              {fields.map(([key, label, max]) => (
                <Field key={key} label={label} wide={max > 120}>
                  {max > 120 ? (
                    <textarea
                      rows={2}
                      value={form[key]}
                      maxLength={max}
                      required={key === 'invitationMessage'}
                      onChange={(event) => update(key, event.target.value)}
                    />
                  ) : (
                    <input
                      value={form[key]}
                      maxLength={max}
                      required={key === 'guestName'}
                      onChange={(event) => update(key, event.target.value)}
                    />
                  )}
                </Field>
              ))}
            </div>
            <AvatarEditor
              source={form.avatarData}
              update={(value) => update('avatarData', value)}
              setWorking={setCropping}
            />
            <div className={styles.templatePicker}>
              <Field label="Mẫu lịch trình">
                <select value={templateId} onChange={(event) => setTemplateId(event.target.value)}>
                  <option value="">Chọn mẫu</option>
                  {templates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                    </option>
                  ))}
                </select>
              </Field>
              <button
                type="button"
                disabled={!templateId}
                onClick={() => {
                  const template = templates.find((entry) => entry.id === templateId);
                  if (template)
                    update(
                      'schedule',
                      template.schedule.map((item) => ({ ...item })),
                    );
                }}
              >
                Áp dụng mẫu
              </button>
            </div>
            <ScheduleEditor items={form.schedule} update={(value) => update('schedule', value)} />
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={form.active}
                onChange={(event) => update('active', event.target.checked)}
              />{' '}
              Cho phép khách mở thiệp
            </label>
            <div className={styles.actions}>
              <button type="submit" disabled={cropping} value="save">
                {busy ? 'Đang lưu…' : persisted.published ? 'Lưu thay đổi' : 'Lưu bản nháp'}
              </button>
              {!persisted.published && (
                <button type="submit" disabled={cropping} className={styles.primary} value="publish">
                  Xuất bản thiệp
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
          {currentId && persisted.published && (
            <div className={styles.links}>
              <Field label="Đường dẫn thiệp">
                <input
                  value={invitationUrl(currentId)}
                  readOnly
                  onFocus={(event) => event.target.select()}
                />
              </Field>
              <div className={styles.actions}>
                <button
                  type="button"
                  onClick={() =>
                    void copyLink(currentId).then(
                      () => setMessage('Đã sao chép đường dẫn.'),
                      () => setError('Hãy sao chép trực tiếp từ ô đường dẫn.'),
                    )
                  }
                >
                  Sao chép link
                </button>
                <a
                  className={styles.buttonLink}
                  href={invitationUrl(currentId)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Mở thiệp
                </a>
              </div>
            </div>
          )}
        </form>
        {preview !== 'off' && (
          <aside className={styles.preview} aria-label="Xem trước thiệp">
            <InvitationCard invitation={shown} event={event} preview wide={preview === 'desktop'} />
          </aside>
        )}
      </div>
    </section>
  );
}
