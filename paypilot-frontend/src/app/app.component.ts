import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './core/services/theme.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <button
      type="button"
      (click)="theme.toggleTheme()"
      [attr.aria-label]="theme.isDark() ? 'Switch to Light Mode' : 'Switch to Dark Mode'"
      [title]="theme.isDark() ? 'Switch to Light Mode' : 'Switch to Dark Mode'"
      class="fixed top-4 right-4 z-50 group inline-flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full border border-slate-200/80 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-lg shadow-slate-900/5 dark:shadow-black/30 hover:border-indigo-400 dark:hover:border-indigo-500 transition-all duration-300 cursor-pointer select-none"
    >
      <span
        class="relative w-12 h-6 rounded-full transition-colors duration-300 flex items-center px-0.5"
        [class.bg-indigo-600]="theme.isDark()"
        [class.bg-amber-400]="!theme.isDark()"
      >
        <span class="w-full flex items-center justify-between px-1">
          <svg class="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
            <circle cx="12" cy="12" r="4"></circle>
            <path stroke-linecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"></path>
          </svg>
          <svg class="w-3 h-3 text-indigo-200" viewBox="0 0 24 24" fill="currentColor">
            <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"></path>
          </svg>
        </span>

        <span
          class="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white dark:bg-slate-950 shadow-md flex items-center justify-center transition-transform duration-300 ease-out"
          [class.translate-x-6]="theme.isDark()"
          [class.translate-x-0]="!theme.isDark()"
        >
          @if (theme.isDark()) {
            <svg class="w-3 h-3 text-indigo-400 transition-transform duration-300 group-hover:-rotate-12" viewBox="0 0 24 24" fill="currentColor">
              <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"></path>
            </svg>
          } @else {
            <svg class="w-3.5 h-3.5 text-amber-500 transition-transform duration-500 group-hover:rotate-45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
              <circle cx="12" cy="12" r="4" fill="currentColor"></circle>
              <path stroke-linecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"></path>
            </svg>
          }
        </span>
      </span>

      <span class="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200">
        {{ theme.isDark() ? 'Dark' : 'Light' }}
      </span>
    </button>

    <router-outlet></router-outlet>
  `
})
export class AppComponent {
  readonly theme = inject(ThemeService);
}
