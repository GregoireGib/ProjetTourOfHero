import { AsyncPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { Messages } from './components/messages/messages';
import { LanguageService } from './services/language.service';
import { AuthService } from './services/auth.service';

@Component({
    standalone: true,
    selector: 'app-root',
    imports: [RouterOutlet, Messages, RouterLink, AsyncPipe],
    templateUrl: './app.html',
    styleUrl: './app.css'
})
export class App {
  protected readonly title = 'Grégoire';
  protected readonly language = inject(LanguageService);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected onToggleLanguage(): void {
    this.language.toggleLocale();
  }

  protected async onLogout(): Promise<void> {
    try {
      await this.auth.logout();
    } finally {
      void this.router.navigate(['/login']);
    }
  }
}
