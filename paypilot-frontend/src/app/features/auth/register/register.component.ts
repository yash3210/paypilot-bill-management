import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ImageCaptchaComponent } from '../../../shared/components/image-captcha.component';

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
          <p class="text-xs text-slate-500 mt-1">Start tracking and paying your bills securely</p>
        </div>

        @if (errorMessage()) {
          <div class="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            ⚠️ {{ errorMessage() }}
          </div>
        }

        <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" class="space-y-3.5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
              <input type="text" formControlName="fullName" placeholder="Yash Sharma"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Date of Birth *</label>
              <input type="date" formControlName="dob" [max]="maxDob"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
              <input type="email" formControlName="email" placeholder="yash@paypilot.com"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Mobile Number</label>
              <input type="tel" formControlName="phoneNumber" placeholder="9876543210"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Password (min 6 chars) *</label>
              <input type="password" formControlName="password" placeholder="••••••••"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Confirm Password *</label>
              <input type="password" formControlName="confirmPassword" placeholder="••••••••"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm" />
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
  readonly maxDob = new Date().toISOString().split('T')[0];

  readonly registerForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    dob: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    phoneNumber: [''],
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]],
    notifyEmail: [true],
    notifyMobile: [false]
  }, { validators: passwordMatchValidator });

  onSubmit(): void {
    if (this.registerForm.invalid || !this.captchaVerified()) return;
    const val = this.registerForm.getRawValue();

    const prefs: string[] = [];
    if (val.notifyEmail) prefs.push('EMAIL');
    if (val.notifyMobile) prefs.push('MOBILE');

    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService.register({
      fullName: val.fullName,
      email: val.email,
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
