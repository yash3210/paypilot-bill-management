import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { BillService } from '../../../core/services/bill.service';
import { ImageCaptchaComponent } from '../../../shared/components/image-captcha.component';

const BANKING_PWD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ImageCaptchaComponent],
  template: `
    <div class="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div class="w-full max-w-md bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 p-8">
        <div class="text-center mb-6">
          <div class="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-600 text-white font-black text-2xl shadow-lg shadow-indigo-500/30 mb-3">
            P
          </div>
          <h1 class="text-2xl font-extrabold text-slate-900 tracking-tight">PayPilot BFSI</h1>
          <p class="text-xs text-slate-500 mt-1">Secure Bill Management & Payment Gateway</p>
        </div>

        @if (errorMsg()) {
          <div class="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <span>⚠️</span> <span>{{ errorMsg() }}</span>
          </div>
        }
        @if (successMsg()) {
          <div class="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
            <span>✅</span> <span>{{ successMsg() }}</span>
          </div>
        }

        @if (step() === 'LOGIN') {
          <form (ngSubmit)="submitCredentials()" class="space-y-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">User ID / Email</label>
              <input type="email" name="email" [(ngModel)]="email" required placeholder="you@paypilot.com"
                class="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
            </div>

            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="block text-xs font-bold text-slate-700">Password</label>
                <button type="button" (click)="step.set('FORGOT'); errorMsg.set(''); successMsg.set('')" class="text-xs font-semibold text-indigo-600 hover:underline">
                  Forgot Password?
                </button>
              </div>
              <input type="password" name="password" [(ngModel)]="password" required placeholder="Min 8 chars (A-z, 0-9, @#$)"
                class="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
              <p class="text-[11px] text-slate-400 mt-1">BFSI Policy: Min 8 chars with 1 uppercase, 1 lowercase, 1 number & 1 special char.</p>
            </div>

            <button type="submit" [disabled]="loading()"
              class="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-indigo-600/25 transition">
              {{ loading() ? 'Authenticating...' : 'Login' }}
            </button>

            <p class="text-center text-xs text-slate-500 pt-2">
              New to PayPilot? <a routerLink="/register" class="font-bold text-indigo-600 hover:underline">Create Account</a>
            </p>
          </form>
        }

        @if (step() === 'CAPTCHA') {
          <div class="space-y-4">
            <p class="text-center text-xs font-bold uppercase tracking-wider text-indigo-600">
              Step 2: Image Security Verification
            </p>

            <app-image-captcha (verifiedChange)="onCaptchaVerified($event)" />

            <button type="button" (click)="proceedAfterCaptcha()" [disabled]="!captchaVerified() || loading()"
              class="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-indigo-600/25 transition">
              {{ loading() ? 'Sending Real OTP to Phone/Gmail...' : 'Send 2FA OTP to Phone & Gmail' }}
            </button>
          </div>
        }

        @if (step() === 'OTP') {
          <div class="space-y-4">
            <div class="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 text-center">
              <p class="text-xs font-bold text-indigo-900">Step 3: Live 2FA OTP Sent</p>
              <p class="text-[11px] text-indigo-700 mt-1">{{ otpDeliveryInfo() }}</p>
            </div>

            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="block text-xs font-bold text-slate-700">Enter 6-Digit OTP</label>
                <button type="button" (click)="proceedAfterCaptcha()" [disabled]="loading()"
                  class="text-xs font-bold text-indigo-600 hover:underline">
                  Resend OTP
                </button>
              </div>
              <input type="text" maxlength="6" [(ngModel)]="otpInput" (keyup.enter)="verifyOtp()" placeholder="••••••"
                class="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-center text-lg font-mono font-bold tracking-[0.4em]" />
            </div>

            <button type="button" (click)="verifyOtp()" [disabled]="loading() || otpInput.trim().length !== 6"
              class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 transition">
              {{ loading() ? 'Verifying OTP...' : 'Verify OTP & Enter PayPilot' }}
            </button>
          </div>
        }

        @if (step() === 'FORGOT') {
          <div class="space-y-4">
            <p class="text-xs font-bold text-slate-700">Reset Account Password</p>
            <div>
              <label class="block text-xs font-bold text-slate-600 mb-1">Registered Email</label>
              <input type="email" [(ngModel)]="resetEmail" placeholder="you@paypilot.com"
                class="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-600 mb-1">New Banking Password</label>
              <input type="password" [(ngModel)]="newPassword" placeholder="e.g. PayPilot@123"
                class="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500" />
            </div>
            <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] grid grid-cols-2 gap-1 font-semibold">
              <span [class]="resetPwdChecks().minLen ? 'text-emerald-600' : 'text-slate-500'">{{ resetPwdChecks().minLen ? '✅' : '○' }} Min 8 chars</span>
              <span [class]="resetPwdChecks().upper ? 'text-emerald-600' : 'text-slate-500'">{{ resetPwdChecks().upper ? '✅' : '○' }} 1 Uppercase</span>
              <span [class]="resetPwdChecks().lower ? 'text-emerald-600' : 'text-slate-500'">{{ resetPwdChecks().lower ? '✅' : '○' }} 1 Lowercase</span>
              <span [class]="resetPwdChecks().digit ? 'text-emerald-600' : 'text-slate-500'">{{ resetPwdChecks().digit ? '✅' : '○' }} 1 Number</span>
              <span [class]="resetPwdChecks().special ? 'text-emerald-600' : 'text-slate-500'" class="col-span-2">{{ resetPwdChecks().special ? '✅' : '○' }} 1 Special char (!&#64;#$%^&amp;*)</span>
            </div>
            <div class="flex gap-2">
              <button type="button" (click)="step.set('LOGIN'); errorMsg.set('')" class="w-1/3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600">
                Back
              </button>
              <button type="button" (click)="handleResetPassword()" class="w-2/3 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold">
                Update Password
              </button>
            </div>
          </div>
        }
      </div>
    </div>
  `
})
export class LoginComponent {
  private authService = inject(AuthService);
  private billService = inject(BillService);
  private http = inject(HttpClient);
  private router = inject(Router);

  step = signal<'LOGIN' | 'CAPTCHA' | 'OTP' | 'FORGOT'>('LOGIN');
  captchaVerified = signal(false);

  email = '';
  password = '';
  loading = signal(false);

  otpDeliveryInfo = signal('Check your registered Gmail inbox or Telegram phone notification.');
  otpInput = '';
  private pendingToken = '';

  resetEmail = '';
  newPassword = '';

  errorMsg = signal('');
  successMsg = signal('');

  resetPwdChecks() {
    const p = this.newPassword || '';
    return {
      minLen: p.length >= 8,
      upper: /[A-Z]/.test(p),
      lower: /[a-z]/.test(p),
      digit: /\d/.test(p),
      special: /[^A-Za-z0-9]/.test(p)
    };
  }

  submitCredentials() {
    this.errorMsg.set('');
    if (!EMAIL_REGEX.test(this.email.trim())) {
      this.errorMsg.set('Please enter a valid registered email address.');
      return;
    }
    if (!BANKING_PWD_REGEX.test(this.password)) {
      this.errorMsg.set('Password must be at least 8 characters with 1 uppercase, 1 lowercase, 1 number & 1 special character.');
      return;
    }
    this.loading.set(true);
    this.authService.login({ email: this.email.trim(), password: this.password }).subscribe({
      next: (res: any) => {
        this.loading.set(false);
        this.pendingToken = res.token;
        localStorage.removeItem('token');
        this.captchaVerified.set(false);
        this.step.set('CAPTCHA');
      },
      error: () => {
        this.loading.set(false);
        this.errorMsg.set('Invalid User ID or Password!!');
      }
    });
  }

  onCaptchaVerified(valid: boolean) {
    this.captchaVerified.set(valid);
    if (valid) {
      this.errorMsg.set('');
      this.successMsg.set('Image Verification Successful !!');
    } else {
      this.successMsg.set('');
    }
  }

  proceedAfterCaptcha() {
    if (!this.captchaVerified()) {
      this.errorMsg.set('Please complete the image verification first.');
      return;
    }
    this.loading.set(true);
    this.errorMsg.set('');
    this.http.post<any>('http://localhost:8080/api/auth/send-otp', { email: this.email.trim() }).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.otpInput = '';
        this.otpDeliveryInfo.set(res?.message || 'OTP sent to your registered Gmail & Telegram!');
        this.successMsg.set(res?.message || 'OTP Sent!');
        this.step.set('OTP');
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err?.error?.message || 'Failed to dispatch OTP.');
      }
    });
  }

  verifyOtp() {
    this.loading.set(true);
    this.errorMsg.set('');
    this.http.post<any>('http://localhost:8080/api/auth/verify-otp', {
      email: this.email.trim(),
      otp: this.otpInput.trim()
    }).subscribe({
      next: () => {
        this.loading.set(false);
        localStorage.setItem('token', this.pendingToken);
        this.successMsg.set('2FA OTP Verified!! Redirecting to PayPilot...');
        setTimeout(() => this.router.navigate(['/dashboard']), 500);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err?.error?.message || 'Invalid or expired OTP! Please check your Gmail/Telegram.');
      }
    });
  }

  handleResetPassword() {
    if (!EMAIL_REGEX.test(this.resetEmail.trim())) {
      this.errorMsg.set('Please enter a valid registered email address.');
      return;
    }
    if (!BANKING_PWD_REGEX.test(this.newPassword)) {
      this.errorMsg.set('New password must be min 8 chars with 1 uppercase, 1 lowercase, 1 number & 1 special character.');
      return;
    }
    this.billService.resetPassword(this.resetEmail.trim(), this.newPassword).subscribe({
      next: () => {
        this.errorMsg.set('');
        this.successMsg.set('Password updated! Please log in with your new password.');
        this.step.set('LOGIN');
      },
      error: (err) => this.errorMsg.set(err?.error?.message || 'Could not reset password.')
    });
  }
}
