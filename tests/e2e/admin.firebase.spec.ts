import { CAPSTONE_PATH } from '../../src/services/paths';
import { expect, test } from '@playwright/test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

test('admin publishes a cropped avatar, two guests respond independently, and revocation works', async ({
  page,
  browser,
  request,
}) => {
  const password = 'LocalEmulatorOnly!4481';
  const email = 'admin-' + Date.now() + '@example.test';
  const account = await request.post(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-capstone-local',
    {
      data: { email, password, returnSecureToken: true },
    },
  );
  expect(account.ok()).toBe(true);
  const { localId } = await account.json();
  const rules = await initializeTestEnvironment({
    projectId: 'demo-capstone',
    firestore: { host: '127.0.0.1', port: 8080 },
  });
  try {
    await rules.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), CAPSTONE_PATH), { initialized: false });
      await setDoc(doc(context.firestore(), CAPSTONE_PATH, 'admins', localId), { enabled: true });
    });
    await page.goto('/#/admin');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Mật khẩu').fill(password);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await page.getByRole('button', { name: 'Tạo thiệp' }).click();
    await page.getByLabel('Họ tên', { exact: true }).fill('Nguyễn Hà An');
    await page.getByLabel('Tên hiển thị', { exact: true }).fill('An Bé');
    await page.getByLabel('Lời mời chính').fill('An đến xem Thảo bảo vệ nhé!');
    await page.getByLabel('Ảnh đại diện').setInputFiles('public/assets/cat.webp');
    await expect(page.getByLabel('Phóng to')).toBeVisible();
    await page.getByLabel('Phóng to').fill('1.8');
    await page.getByLabel('Ngang').fill('25');
    await page.getByLabel('Nội dung mốc 1').fill('Gặp nhau trước cửa phòng');
    await expect(page.getByRole('heading', { name: 'An Bé' })).toBeVisible();
    await page.getByRole('button', { name: 'Lưu bản nháp' }).click();
    await expect(page.getByRole('status')).toContainText('Đã lưu thiệp');
    await page.getByRole('button', { name: 'Xuất bản thiệp' }).click();
    const link = page.getByLabel('Đường dẫn thiệp');
    await expect(link).toHaveValue(/id=[a-f0-9]{40}$/);
    const guestUrl = await link.inputValue();
    const id = new URL(guestUrl).searchParams.get('id')!;
    await page.getByRole('button', { name: 'Khách mời', exact: true }).click();
    await page.getByRole('button', { name: 'Tạo thiệp' }).click();
    await page.getByLabel('Họ tên', { exact: true }).fill('Vũ Trúc B');
    await page.getByRole('button', { name: 'Xuất bản thiệp' }).click();
    await expect(link).toHaveValue(/id=[a-f0-9]{40}$/);
    const secondUrl = await link.inputValue();
    expect(secondUrl).not.toBe(guestUrl);

    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    try {
      const guest = await context.newPage();
      await guest.goto(guestUrl);
      await expect(guest.getByRole('heading', { name: 'An Bé' })).toBeVisible();
      await expect(guest.getByText('Gặp nhau trước cửa phòng')).toBeVisible();
      await expect(guest.locator('main > section').nth(1).locator('img')).toHaveAttribute(
        'src',
        /^data:image\/(?:webp|jpeg);base64,/,
      );
      await guest.getByRole('textbox', { name: /gửi lời nhắn/i }).fill('Chúc mừng Thảo!\nTự tin nhé 🌷');
      await guest.getByRole('radio', { name: 'Tham dự', exact: true }).check();
      await guest.getByRole('button', { name: 'Gửi xác nhận' }).click();
      await expect(guest.getByText(/Cảm ơn An Bé/)).toBeVisible();
      await guest.goto(secondUrl);
      await expect(guest.getByRole('heading', { name: 'Vũ Trúc B' })).toBeVisible();
      await expect(guest.getByRole('textbox', { name: /gửi lời nhắn/i })).toHaveValue('');
      await expect(guest.getByRole('radio', { checked: true })).toHaveCount(0);
      await guest.getByRole('radio', { name: 'Không tham dự', exact: true }).check();
      await guest.getByRole('button', { name: 'Gửi xác nhận' }).click();
      await expect(guest.getByText(/Cảm ơn Vũ Trúc B/)).toBeVisible();
      await guest.goto(guestUrl);
      await expect(guest.getByRole('radio', { name: 'Tham dự', exact: true })).toBeChecked();
      await guest.getByRole('radio', { name: 'Chưa chắc', exact: true }).check();
      await guest.getByRole('button', { name: 'Gửi xác nhận' }).click();
      await expect(guest.getByText(/Cảm ơn An Bé/)).toBeVisible();
      await rules.withSecurityRulesDisabled(async (context) => {
        const stored = await getDoc(doc(context.firestore(), CAPSTONE_PATH, 'responses', id));
        const summary = await getDoc(doc(context.firestore(), CAPSTONE_PATH, 'invitations', id));
        expect(summary.data()?.hasAvatar).toBe(true);
        expect(summary.data()).not.toHaveProperty('avatarData');
        expect(stored.data()?.status).toBe('maybe');
        expect(stored.data()?.wish).toContain('Chúc mừng Thảo!');
        expect(stored.data()?.updatedAt.toMillis()).toBeGreaterThan(
          stored.data()?.submittedAt.toMillis(),
        );
      });

      await page.getByRole('button', { name: 'Phản hồi', exact: true }).click();
      await expect(page.getByRole('cell', { name: 'Chưa chắc', exact: true })).toHaveCount(0);
      await page.getByRole('button', { name: 'Làm mới dữ liệu' }).click();
      await expect(page.getByRole('cell', { name: 'Chưa chắc', exact: true })).toBeVisible();
      await expect(page.getByText(/Chúc mừng Thảo!/)).toBeVisible();
      await page.getByRole('button', { name: 'Khách mời', exact: true }).click();
      await page
        .getByRole('row', { name: /Nguyễn Hà An/ })
        .getByRole('button', { name: 'Thu hồi', exact: true })
        .click();
      await expect(page.getByRole('status')).toContainText('Đã thu hồi thiệp.');
      await guest.reload();
      await expect(guest.getByRole('heading', { name: 'Thiệp này không còn khả dụng' })).toBeVisible();
    } finally {
      await context.close();
    }
  } finally {
    await rules.cleanup();
  }
});
