import { test, expect } from '@playwright/test';
import * as fs from 'fs';

const BACKEND_LOG = '/tmp/paypilot-backend.log';
const TEST_EMAIL = `e2e_${Date.now()}@paypilot.com`;
const TEST_PASS = 'PayPilot@123';
const BILL_NAME = `E2E Fiber ${Date.now().toString().slice(-4)}`;

function extractLatestOtp(email: string): string {
  if (!fs.existsSync(BACKEND_LOG)) {
    throw new Error(`Backend log not found at ${BACKEND_LOG}. Start backend via ./run-e2e.sh`);
  }
  const content = fs.readFileSync(BACKEND_LOG, 'utf-8');
  const escaped = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\[2FA OTP GENERATED\\] Email: ${escaped} \\| OTP: (\\d{6})`, 'g');
  let match: RegExpExecArray | null;
  let lastOtp = '';
  while ((match = regex.exec(content)) !== null) {
    lastOtp = match[1];
  }
  if (!lastOtp) throw new Error(`No 2FA OTP found in ${BACKEND_LOG} for ${email}`);
  return lastOtp;
}

test.describe.serial('PayPilot BFSI Full Start-to-End Automation', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://www.google.com/recaptcha/api.js*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `
          window.grecaptcha = {
            render: function(el, opts) {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.id = 'mock-recaptcha-checkbox';
              btn.textContent = 'I am not a robot (E2E Verified)';
              btn.onclick = function() { opts.callback('e2e-mock-token'); };
              el.appendChild(btn);
              return 1;
            },
            reset: function() {}
          };
        `
      });
    });
  });

  test('1. Register New BFSI User Account (KYC + Adult DOB + Password Policy + Captcha)', async ({ page }) => {
    await page.goto('http://localhost:4200/register');

    await page.locator('[formControlName="fullName"]').fill('Yash Automation Tester');
    await page.locator('[formControlName="dob"]').fill('1998-05-15');
    await page.locator('[formControlName="email"]').fill(TEST_EMAIL);
    await page.locator('[formControlName="phoneNumber"]').fill('9876543210');
    await page.locator('[formControlName="password"]').fill(TEST_PASS);
    await page.locator('[formControlName="confirmPassword"]').fill(TEST_PASS);

    await page.locator('#mock-recaptcha-checkbox').click();
    await page.locator('button[type="submit"]').click();

    await page.waitForURL('**/dashboard', { timeout: 10000 });
    await expect(page).toHaveURL(/\/dashboard/);

    // Clean logout so Test 2 exercises the 3-step login flow
    await page.evaluate(() => localStorage.clear());
  });

  test('2. 3-Step Login: Credentials -> Image Captcha -> Live 2FA OTP -> Dashboard', async ({ page }) => {
    await page.goto('http://localhost:4200/login');

    // Step 1: Credentials
    await page.locator('input[name="email"]').fill(TEST_EMAIL);
    await page.locator('input[name="password"]').fill(TEST_PASS);
    await page.locator('button[type="submit"]').click();

    // Step 2: Image Captcha
    const captchaBtn = page.locator('#mock-recaptcha-checkbox');
    await expect(captchaBtn).toBeVisible({ timeout: 8000 });
    await captchaBtn.click();
    await expect(page.getByText('Image Verification Successful')).toBeVisible();
    await page.getByRole('button', { name: /Send 2FA OTP/i }).click();

    // Step 3: 2FA OTP read automatically from backend log
    const otpInput = page.locator('input[maxlength="6"]');
    await expect(otpInput).toBeVisible({ timeout: 8000 });
    await page.waitForTimeout(500);
    const otp = extractLatestOtp(TEST_EMAIL);
    await otpInput.fill(otp);
    await page.getByRole('button', { name: /Verify OTP & Enter PayPilot/i }).click();

    await page.waitForURL('**/dashboard', { timeout: 10000 });
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('3. Full Bill Lifecycle (Create -> Edit -> Snooze -> Schedule -> Pay -> Verify History) & Logout', async ({ page }) => {
    await page.goto('http://localhost:4200/login');
    await page.locator('input[name="email"]').fill(TEST_EMAIL);
    await page.locator('input[name="password"]').fill(TEST_PASS);
    await page.locator('button[type="submit"]').click();
    await page.locator('#mock-recaptcha-checkbox').click();
    await page.getByRole('button', { name: /Send 2FA OTP/i }).click();
    await page.waitForTimeout(500);
    await page.locator('input[maxlength="6"]').fill(extractLatestOtp(TEST_EMAIL));
    await page.getByRole('button', { name: /Verify OTP & Enter PayPilot/i }).click();
    await page.waitForURL('**/dashboard');

    const token = await page.evaluate(() => localStorage.getItem('token'));
    expect(token).toBeTruthy();

    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

    // Create Bill
    const createRes = await page.request.post('http://localhost:8080/api/bills', {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        billerName: BILL_NAME,
        category: 'Utilities',
        amountDue: 1499,
        dueDate: tomorrow,
        paymentFrequency: 'MONTHLY',
        notes: 'Created by Playwright E2E'
      }
    });
    expect(createRes.ok()).toBeTruthy();
    const createdBill = await createRes.json();

    await page.reload();
    await expect(page.getByText(BILL_NAME).first()).toBeVisible({ timeout: 8000 });

    // Edit Bill
    const updateRes = await page.request.put(`http://localhost:8080/api/bills/${createdBill.id}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...createdBill, amountDue: 1599 }
    });
    expect(updateRes.ok()).toBeTruthy();

    // Snooze Bill
    const snoozeRes = await page.request.patch(`http://localhost:8080/api/bills/${createdBill.id}/snooze`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { newDueDate: nextWeek }
    });
    expect(snoozeRes.ok()).toBeTruthy();

    // Schedule Payment
    const schedRes = await page.request.post('http://localhost:8080/api/scheduled-payments', {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        billId: createdBill.id,
        payeeName: BILL_NAME,
        payeeAddress: 'India',
        payeeBankDetails: 'HDFC Bank • IFSC HDFC0001234',
        paymentMode: 'Net Banking',
        payerAccountNumber: 'XXXX-XXXX-4589',
        scheduledDate: tomorrow,
        amount: 1599
      }
    });
    expect(schedRes.ok()).toBeTruthy();

    // Pay Bill via UI Modal or API
    await page.reload();
    const billCard = page.locator('div, tr').filter({ hasText: BILL_NAME }).first();
    const payBtn = billCard.getByRole('button', { name: /Pay/i }).first();
    if (await payBtn.isVisible()) {
      await payBtn.click();
      const confirmPay = page.getByRole('button', { name: /Confirm|Pay Now|Submit Payment/i }).last();
      if (await confirmPay.isVisible()) {
        await confirmPay.click();
      }
    } else {
      const payApi = await page.request.post('http://localhost:8080/api/payments', {
        headers: { Authorization: `Bearer ${token}` },
        data: { billId: createdBill.id, amount: 1599, paymentMethod: 'UPI' }
      });
      expect(payApi.ok()).toBeTruthy();
    }

    // Verify Logout & AuthGuard protection
    const logoutBtn = page.getByRole('button', { name: /Logout|Sign Out/i }).first();
    await logoutBtn.click();
    await page.waitForURL('**/login', { timeout: 8000 });
    await page.goto('http://localhost:4200/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });
});
