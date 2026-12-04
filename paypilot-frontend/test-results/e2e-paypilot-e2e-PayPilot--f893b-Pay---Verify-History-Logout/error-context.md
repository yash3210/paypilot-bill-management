# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e/paypilot-e2e.spec.ts >> PayPilot BFSI Full Start-to-End Automation >> 3. Full Bill Lifecycle (Create -> Edit -> Snooze -> Schedule -> Pay -> Verify History) & Logout
- Location: e2e/paypilot-e2e.spec.ts:96:3

# Error details

```
Error: expect(received).toBeTruthy()

Received: false
```

# Page snapshot

```yaml
- generic [ref=e2]:
  - button "Switch to Dark Mode" [ref=e3] [cursor=pointer]:
    - generic [ref=e15]: Light
  - generic [ref=e17]:
    - banner [ref=e18]:
      - generic [ref=e19]:
        - button "P PayPilot BFSI Bill & Payment Hub" [ref=e20] [cursor=pointer]:
          - generic [ref=e21]: P
          - generic [ref=e22]:
            - text: PayPilot
            - generic [ref=e23]: BFSI Bill & Payment Hub
        - navigation [ref=e24]:
          - button "Home Hub" [ref=e25] [cursor=pointer]
          - button "Manage Bills" [ref=e26] [cursor=pointer]
          - button "Schedule Payment" [ref=e27] [cursor=pointer]
          - button "Track Payments" [ref=e28] [cursor=pointer]
          - button "Auto-Pay Vault 3" [ref=e29] [cursor=pointer]:
            - generic [ref=e30]: Auto-Pay Vault
            - generic [ref=e31]: "3"
        - generic [ref=e32]:
          - button "Notifications" [ref=e33] [cursor=pointer]
          - button "Profile" [ref=e37] [cursor=pointer]
          - button "Logout" [ref=e42] [cursor=pointer]
    - main [ref=e47]:
      - generic [ref=e48]:
        - generic [ref=e49]:
          - paragraph [ref=e51]: Total Upcoming Due
          - paragraph [ref=e55]: ₹0.00
          - paragraph [ref=e56]: 0 active bills
        - generic [ref=e57]:
          - paragraph [ref=e59]: Overdue Alerts
          - paragraph [ref=e63]: "0"
          - paragraph [ref=e64]: Requires immediate action
        - generic [ref=e65]:
          - paragraph [ref=e67]: Scheduled Payments
          - paragraph [ref=e72]: "0"
          - paragraph [ref=e73]: Auto-scheduled instructions
        - generic [ref=e74]:
          - paragraph [ref=e76]: Total Paid Volume
          - paragraph [ref=e80]: ₹0.00
          - paragraph [ref=e81]: 0 verified receipts
      - generic [ref=e82]:
        - generic [ref=e83] [cursor=pointer]:
          - heading "Schedule Payment" [level=2] [ref=e88]
          - paragraph [ref=e89]: Automate future bill payments with bank account auto-fill, recurring cycles, and one-click modify or cancel controls.
          - generic [ref=e90]: Open Scheduler
        - generic [ref=e94] [cursor=pointer]:
          - heading "Manage Bills" [level=2] [ref=e98]
          - paragraph [ref=e99]: Add new bills, inspect Bills Overview, filter upcoming/overdue bills, snooze due dates, configure reminders, or make partial payments.
          - generic [ref=e100]: Manage Bills
        - generic [ref=e104] [cursor=pointer]:
          - heading "Track Payments" [level=2] [ref=e107]
          - paragraph [ref=e108]: Visualize color-coded Payment Progress bars (Pending, Partial, Paid), Payment Overview by date range, and full Payment History.
          - generic [ref=e109]: Track Payments
```

# Test source

```ts
  26  |   test.beforeEach(async ({ page }) => {
  27  |     await page.route('https://www.google.com/recaptcha/api.js*', async (route) => {
  28  |       await route.fulfill({
  29  |         status: 200,
  30  |         contentType: 'application/javascript',
  31  |         body: `
  32  |           window.grecaptcha = {
  33  |             render: function(el, opts) {
  34  |               const btn = document.createElement('button');
  35  |               btn.type = 'button';
  36  |               btn.id = 'mock-recaptcha-checkbox';
  37  |               btn.textContent = 'I am not a robot (E2E Verified)';
  38  |               btn.onclick = function() { opts.callback('e2e-mock-token'); };
  39  |               el.appendChild(btn);
  40  |               return 1;
  41  |             },
  42  |             reset: function() {}
  43  |           };
  44  |         `
  45  |       });
  46  |     });
  47  |   });
  48  | 
  49  |   test('1. Register New BFSI User Account (KYC + Adult DOB + Password Policy + Captcha)', async ({ page }) => {
  50  |     await page.goto('http://localhost:4200/register');
  51  | 
  52  |     await page.locator('[formControlName="fullName"]').fill('Yash Automation Tester');
  53  |     await page.locator('[formControlName="dob"]').fill('1998-05-15');
  54  |     await page.locator('[formControlName="email"]').fill(TEST_EMAIL);
  55  |     await page.locator('[formControlName="phoneNumber"]').fill('9876543210');
  56  |     await page.locator('[formControlName="password"]').fill(TEST_PASS);
  57  |     await page.locator('[formControlName="confirmPassword"]').fill(TEST_PASS);
  58  | 
  59  |     await page.locator('#mock-recaptcha-checkbox').click();
  60  |     await page.locator('button[type="submit"]').click();
  61  | 
  62  |     await page.waitForURL('**/dashboard', { timeout: 10000 });
  63  |     await expect(page).toHaveURL(/\/dashboard/);
  64  | 
  65  |     // Clean logout so Test 2 exercises the 3-step login flow
  66  |     await page.evaluate(() => localStorage.clear());
  67  |   });
  68  | 
  69  |   test('2. 3-Step Login: Credentials -> Image Captcha -> Live 2FA OTP -> Dashboard', async ({ page }) => {
  70  |     await page.goto('http://localhost:4200/login');
  71  | 
  72  |     // Step 1: Credentials
  73  |     await page.locator('input[name="email"]').fill(TEST_EMAIL);
  74  |     await page.locator('input[name="password"]').fill(TEST_PASS);
  75  |     await page.locator('button[type="submit"]').click();
  76  | 
  77  |     // Step 2: Image Captcha
  78  |     const captchaBtn = page.locator('#mock-recaptcha-checkbox');
  79  |     await expect(captchaBtn).toBeVisible({ timeout: 8000 });
  80  |     await captchaBtn.click();
  81  |     await expect(page.getByText('Image Verification Successful')).toBeVisible();
  82  |     await page.getByRole('button', { name: /Send 2FA OTP/i }).click();
  83  | 
  84  |     // Step 3: 2FA OTP read automatically from backend log
  85  |     const otpInput = page.locator('input[maxlength="6"]');
  86  |     await expect(otpInput).toBeVisible({ timeout: 8000 });
  87  |     await page.waitForTimeout(500);
  88  |     const otp = extractLatestOtp(TEST_EMAIL);
  89  |     await otpInput.fill(otp);
  90  |     await page.getByRole('button', { name: /Verify OTP & Enter PayPilot/i }).click();
  91  | 
  92  |     await page.waitForURL('**/dashboard', { timeout: 10000 });
  93  |     await expect(page).toHaveURL(/\/dashboard/);
  94  |   });
  95  | 
  96  |   test('3. Full Bill Lifecycle (Create -> Edit -> Snooze -> Schedule -> Pay -> Verify History) & Logout', async ({ page }) => {
  97  |     await page.goto('http://localhost:4200/login');
  98  |     await page.locator('input[name="email"]').fill(TEST_EMAIL);
  99  |     await page.locator('input[name="password"]').fill(TEST_PASS);
  100 |     await page.locator('button[type="submit"]').click();
  101 |     await page.locator('#mock-recaptcha-checkbox').click();
  102 |     await page.getByRole('button', { name: /Send 2FA OTP/i }).click();
  103 |     await page.waitForTimeout(500);
  104 |     await page.locator('input[maxlength="6"]').fill(extractLatestOtp(TEST_EMAIL));
  105 |     await page.getByRole('button', { name: /Verify OTP & Enter PayPilot/i }).click();
  106 |     await page.waitForURL('**/dashboard');
  107 | 
  108 |     const token = await page.evaluate(() => localStorage.getItem('token'));
  109 |     expect(token).toBeTruthy();
  110 | 
  111 |     const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  112 |     const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
  113 | 
  114 |     // Create Bill
  115 |     const createRes = await page.request.post('http://localhost:8080/api/bills', {
  116 |       headers: { Authorization: `Bearer ${token}` },
  117 |       data: {
  118 |         billerName: BILL_NAME,
  119 |         category: 'Utilities',
  120 |         amountDue: 1499,
  121 |         dueDate: tomorrow,
  122 |         paymentFrequency: 'MONTHLY',
  123 |         notes: 'Created by Playwright E2E'
  124 |       }
  125 |     });
> 126 |     expect(createRes.ok()).toBeTruthy();
      |                            ^ Error: expect(received).toBeTruthy()
  127 |     const createdBill = await createRes.json();
  128 | 
  129 |     await page.reload();
  130 |     await expect(page.getByText(BILL_NAME).first()).toBeVisible({ timeout: 8000 });
  131 | 
  132 |     // Edit Bill
  133 |     const updateRes = await page.request.put(`http://localhost:8080/api/bills/${createdBill.id}`, {
  134 |       headers: { Authorization: `Bearer ${token}` },
  135 |       data: { ...createdBill, amountDue: 1599 }
  136 |     });
  137 |     expect(updateRes.ok()).toBeTruthy();
  138 | 
  139 |     // Snooze Bill
  140 |     const snoozeRes = await page.request.patch(`http://localhost:8080/api/bills/${createdBill.id}/snooze`, {
  141 |       headers: { Authorization: `Bearer ${token}` },
  142 |       data: { newDueDate: nextWeek }
  143 |     });
  144 |     expect(snoozeRes.ok()).toBeTruthy();
  145 | 
  146 |     // Schedule Payment
  147 |     const schedRes = await page.request.post('http://localhost:8080/api/scheduled-payments', {
  148 |       headers: { Authorization: `Bearer ${token}` },
  149 |       data: {
  150 |         billId: createdBill.id,
  151 |         payeeName: BILL_NAME,
  152 |         payeeAddress: 'India',
  153 |         payeeBankDetails: 'HDFC Bank • IFSC HDFC0001234',
  154 |         paymentMode: 'Net Banking',
  155 |         payerAccountNumber: 'XXXX-XXXX-4589',
  156 |         scheduledDate: tomorrow,
  157 |         amount: 1599
  158 |       }
  159 |     });
  160 |     expect(schedRes.ok()).toBeTruthy();
  161 | 
  162 |     // Pay Bill via UI Modal or API
  163 |     await page.reload();
  164 |     const billCard = page.locator('div, tr').filter({ hasText: BILL_NAME }).first();
  165 |     const payBtn = billCard.getByRole('button', { name: /Pay/i }).first();
  166 |     if (await payBtn.isVisible()) {
  167 |       await payBtn.click();
  168 |       const confirmPay = page.getByRole('button', { name: /Confirm|Pay Now|Submit Payment/i }).last();
  169 |       if (await confirmPay.isVisible()) {
  170 |         await confirmPay.click();
  171 |       }
  172 |     } else {
  173 |       const payApi = await page.request.post('http://localhost:8080/api/payments', {
  174 |         headers: { Authorization: `Bearer ${token}` },
  175 |         data: { billId: createdBill.id, amount: 1599, paymentMethod: 'UPI' }
  176 |       });
  177 |       expect(payApi.ok()).toBeTruthy();
  178 |     }
  179 | 
  180 |     // Verify Logout & AuthGuard protection
  181 |     const logoutBtn = page.getByRole('button', { name: /Logout|Sign Out/i }).first();
  182 |     await logoutBtn.click();
  183 |     await page.waitForURL('**/login', { timeout: 8000 });
  184 |     await page.goto('http://localhost:4200/dashboard');
  185 |     await expect(page).toHaveURL(/\/login/);
  186 |   });
  187 | });
  188 | 
```