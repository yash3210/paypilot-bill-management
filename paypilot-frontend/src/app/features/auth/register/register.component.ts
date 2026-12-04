import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ImageCaptchaComponent } from '../../../shared/components/image-captcha.component';

const BANKING_PWD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

function bankingPasswordValidator(control: AbstractControl): ValidationErrors | null {
  const val: string = control.value || '';
  if (!val) return null;
  return BANKING_PWD_REGEX.test(val) ? null : { weakPassword: true };
}

function adultDobValidator(control: AbstractControl): ValidationErrors | null {
  if (!control.value) return null;
  const dob = new Date(control.value);
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 18);
  return dob <= cutoff ? null : { underage: true };
}

function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const pwd = control.get('password')?.value;
  const confirm = control.get('confirmPassword')?.value;
  return pwd && confirm && pwd !== confirm ? { passwordMismatch: true } : null;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ImageCaptchaComponent],
  template: `
    <div class="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4 py-8">
      <div class="w-full max-w-lg bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 p-7 sm:p-8">
        <div class="text-center mb-5">
          <div class="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-indigo-600 text-white font-black text-xl shadow-lg shadow-indigo-500/30 mb-2">
            PP
          </div>
          <h1 class="text-2xl font-extrabold text-slate-900 tracking-tight">Create PayPilot Account</h1>
          <p class="text-xs text-slate-500 mt-1">BFSI-Compliant Secure Customer Onboarding</p>
        </div>

        @if (errorMessage()) {
          <div class="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            ⚠️ {{ errorMessage() }}
          </div>
        }

        <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" class="space-y-3.5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Full Name (as per KYC) *</label>
              <input type="text" formControlName="fullName" placeholder="Yash Sharma"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
              @if (registerForm.get('fullName')?.touched && registerForm.get('fullName')?.invalid) {
                <p class="text-[11px] text-rose-600 font-semibold mt-1">Enter full name (min 3 letters).</p>
              }
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Date of Birth (18+ Years) *</label>
              <input type="date" formControlName="dob" [max]="maxAdultDob"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
              @if (registerForm.get('dob')?.touched && registerForm.get('dob')?.hasError('underage')) {
                <p class="text-[11px] text-rose-600 font-semibold mt-1">Account holder must be at least 18 years old.</p>
              }
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
              <input type="email" formControlName="email" placeholder="yash@paypilot.com"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
              @if (registerForm.get('email')?.touched && registerForm.get('email')?.invalid) {
                <p class="text-[11px] text-rose-600 font-semibold mt-1">Enter a valid email address.</p>
              }
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Mobile Number (10-digit)</label>
              <input type="tel" maxlength="10" formControlName="phoneNumber" placeholder="9876543210"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
              @if (registerForm.get('phoneNumber')?.touched && registerForm.get('phoneNumber')?.invalid) {
                <p class="text-[11px] text-rose-600 font-semibold mt-1">Enter valid 10-digit Indian mobile number.</p>
              }
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Banking Password *</label>
              <input type="password" formControlName="password" placeholder="e.g. PayPilot@123"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Confirm Password *</label>
              <input type="password" formControlName="confirmPassword" placeholder="Re-enter password"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
            </div>
          </div>

          <!-- Live Banking Password Policy Checklist -->
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-1">
            <p class="font-bold text-slate-700 mb-1">BFSI Password Security Policy:</p>
            <div class="grid grid-cols-2 gap-x-3 gap-y-1 font-semibold">
              <span [class]="pwdChecks().minLen ? 'text-emerald-600' : 'text-slate-500'">
                {{ pwdChecks().minLen ? '✅' : '○' }} Min 8 characters
              </span>
              <span [class]="pwdChecks().upper ? 'text-emerald-600' : 'text-slate-500'">
                {{ pwdChecks().upper ? '✅' : '○' }} 1 Uppercase (A-Z)
              </span>
              <span [class]="pwdChecks().lower ? 'text-emerald-600' : 'text-slate-500'">
                {{ pwdChecks().lower ? '✅' : '○' }} 1 Lowercase (a-z)
              </span>
              <span [class]="pwdChecks().digit ? 'text-emerald-600' : 'text-slate-500'">
                {{ pwdChecks().digit ? '✅' : '○' }} 1 Number (0-9)
              </span>
              <span [class]="pwdChecks().special ? 'text-emerald-600' : 'text-slate-500'" class="col-span-2">
                {{ pwdChecks().special ? '✅' : '○' }} 1 Special character (!&#64;#$%^&amp;*)
              </span>
            </div>
          </div>

          @if (registerForm.hasError('passwordMismatch') && registerForm.get('confirmPassword')?.touched) {
            <p class="text-xs font-semibold text-rose-600">⚠️ Password and Confirm Password do not match.</p>
          }

          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <label class="block text-xs font-bold text-slate-700 mb-2">Preferred Notification Channel *</label>
            <div class="flex flex-wrap items-center gap-6">
              <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" formControlName="notifyEmail" class="w-4 h-4 rounded accent-indigo-600" />
                <span>📧 Email Alerts</span>
              </label>
              <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" formControlName="notifyMobile" class="w-4 h-4 rounded accent-indigo-600" />
                <span>📱 Mobile / SMS Alerts</span>
              </label>
            </div>
            @if (!registerForm.value.notifyEmail && !registerForm.value.notifyMobile) {
              <p class="text-[11px] text-rose-600 font-semibold mt-1">Select at least one notification preference.</p>
            }
          </div>

          <div class="pt-1">
            <app-image-captcha (verifiedChange)="captchaVerified.set($event)" />
          </div>

          <button type="submit"
            [disabled]="registerForm.invalid || (!registerForm.value.notifyEmail && !registerForm.value.notifyMobile) || !captchaVerified() || loading()"
            class="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-indigo-600/25 transition">
            {{ loading() ? 'Creating account...' : 'Create Account' }}
          </button>
        </form>

        <p class="text-center text-xs text-slate-500 mt-4">
          Already have an account? <a routerLink="/login" class="font-bold text-indigo-600 hover:underline">Sign in</a>
        </p>
      </div>
    </div>
  `
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly captchaVerified = signal(false);
  readonly maxAdultDob = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    return d.toISOString().split('T')[0];
  })();

  readonly registerForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(3), Validators.pattern(/^[a-zA-Z\s.'-]+$/)]],
    dob: ['', [Validators.required, adultDobValidator]],
    email: ['', [Validators.required, Validators.email]],
    phoneNumber: ['', [Validators.pattern(/^([6-9]\d{9})?$/)]],
    password: ['', [Validators.required, bankingPasswordValidator]],
    confirmPassword: ['', [Validators.required]],
    notifyEmail: [true],
    notifyMobile: [false]
  }, { validators: passwordMatchValidator });

  pwdChecks() {
    const p = this.registerForm.get('password')?.value || '';
    return {
      minLen: p.length >= 8,
      upper: /[A-Z]/.test(p),
      lower: /[a-z]/.test(p),
      digit: /\d/.test(p),
      special: /[^A-Za-z0-9]/.test(p)
    };
  }

  onSubmit(): void {
    this.registerForm.markAllAsTouched();
    if (this.registerForm.invalid || !this.captchaVerified()) return;
    const val = this.registerForm.getRawValue();

    const prefs: string[] = [];
    if (val.notifyEmail) prefs.push('EMAIL');
    if (val.notifyMobile) prefs.push('MOBILE');

    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService.register({
      fullName: val.fullName.trim(),
      email: val.email.trim(),
      password: val.password,
      phoneNumber: val.phoneNumber,
      dob: val.dob,
      preferredNotification: prefs.join(',')
    }).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message || 'Registration failed. Email may already exist.');
      }
    });
  }
}
