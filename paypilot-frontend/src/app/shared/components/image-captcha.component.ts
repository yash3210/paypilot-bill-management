import { AfterViewInit, Component, ElementRef, EventEmitter, OnDestroy, Output, ViewChild, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

declare global {
  interface Window {
    grecaptcha?: any;
  }
}

@Component({
  selector: 'app-image-captcha',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="flex flex-col items-center justify-center my-2">
      <div #recaptchaHost></div>
      @if (loadError()) {
        <p class="text-[11px] text-rose-600 font-semibold mt-1">
          Unable to load Google reCAPTCHA.
        </p>
      }
    </div>
  `
})
export class ImageCaptchaComponent implements AfterViewInit, OnDestroy {
  @ViewChild('recaptchaHost', { static: true }) recaptchaHost!: ElementRef<HTMLDivElement>;
  @Output() verifiedChange = new EventEmitter<boolean>();

  readonly loadError = signal(false);
  private widgetId: number | null = null;
  private pollTimer: any;

  private readonly siteKey = '6Le1UT0uAAAAAMWDRB8CozCBheMUjFaCLZXKeLXr';

  ngAfterViewInit(): void {
    this.ensureScriptLoaded();
    this.pollTimer = setInterval(() => {
      if (window.grecaptcha && typeof window.grecaptcha.render === 'function') {
        clearInterval(this.pollTimer);
        this.renderWidget();
      }
    }, 200);
  }

  private ensureScriptLoaded(): void {
    if (document.getElementById('google-recaptcha-script')) return;
    const script = document.createElement('script');
    script.id = 'google-recaptcha-script';
    script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onerror = () => this.loadError.set(true);
    document.head.appendChild(script);
  }

  private renderWidget(): void {
    try {
      this.widgetId = window.grecaptcha.render(this.recaptchaHost.nativeElement, {
        sitekey: this.siteKey,
        callback: () => this.verifiedChange.emit(true),
        'expired-callback': () => this.verifiedChange.emit(false),
        'error-callback': () => this.verifiedChange.emit(false)
      });
    } catch {
      this.loadError.set(true);
    }
  }

  ngOnDestroy(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.widgetId !== null && window.grecaptcha?.reset) {
      try {
        window.grecaptcha.reset(this.widgetId);
      } catch {}
    }
  }
}
