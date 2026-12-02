import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './core/services/theme.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    <button
      type="button"
      (click)="theme.toggleTheme()"
      class="theme-fab fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-full font-bold text-xs shadow-xl border transition-all cursor-pointer"
      [title]="theme.isDark() ? 'Switch to Light Mode' : 'Switch to Dark Mode'"
    >
      <span>{{ theme.isDark() ? '☀️' : '🌙' }}</span>
      <span>{{ theme.isDark() ? 'Light Mode' : 'Dark Mode' }}</span>
    </button>
  `
})
export class AppComponent {
  readonly theme = inject(ThemeService);
}
