import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-dashboard-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './dashboard-layout.html',
  styleUrls: ['./dashboard-layout.scss'],
})
export class DashboardLayout {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected roleLabel(): string {
    const labels: Record<string, string> = {
      centre_owner: 'صاحب المركز',
      centre_admin: 'مدير المركز',
      accountant: 'محاسب',
      teacher: 'معلم',
      assistant: 'مساعد حضور',
      parent: 'ولي أمر',
      super_admin: 'إدارة المنصة',
    };
    return labels[this.auth.role() ?? ''] ?? '';
  }

  protected logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
