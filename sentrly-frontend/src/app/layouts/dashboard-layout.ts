import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-dashboard-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <aside class="sidebar">
        <div class="brand">
          <span class="brand-mark">S</span>
          <div>
            <strong>سنترلي</strong>
            <small>إدارة المركز</small>
          </div>
        </div>

        <nav>
          <a routerLink="/dashboard" routerLinkActive="active">لوحة المركز</a>
          <a routerLink="/students" routerLinkActive="active">الطلاب</a>
          <a routerLink="/attendance" routerLinkActive="active">الحضور</a>
          <a routerLink="/finance" routerLinkActive="active">الحسابات</a>
          <a routerLink="/notifications" routerLinkActive="active">الإشعارات</a>
          <a routerLink="/centres" routerLinkActive="active">دليل المراكز</a>
        </nav>

        <div class="sidebar-footer">
          <div class="who">
            <strong>{{ auth.user()?.name }}</strong>
            <small>{{ roleLabel() }}</small>
          </div>
          <button class="btn ghost" type="button" (click)="logout()">خروج</button>
        </div>
      </aside>

      <main class="content">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [
    `
      .shell {
        display: grid;
        grid-template-columns: 260px 1fr;
        min-height: 100vh;
      }
      .sidebar {
        background: #0f1d3a;
        color: #e8eefc;
        display: flex;
        flex-direction: column;
        padding: 20px 16px;
        gap: 24px;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .brand-mark {
        width: 38px;
        height: 38px;
        border-radius: 12px;
        background: #2f6bff;
        display: grid;
        place-items: center;
        font-weight: 700;
      }
      .brand small,
      .who small {
        display: block;
        opacity: 0.7;
        font-size: 12px;
      }
      nav {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      nav a {
        color: #cdd8ef;
        text-decoration: none;
        padding: 10px 12px;
        border-radius: 10px;
        font-size: 15px;
      }
      nav a.active,
      nav a:hover {
        background: rgba(47, 107, 255, 0.18);
        color: #fff;
      }
      .sidebar-footer {
        margin-top: auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        border-top: 1px solid rgba(255, 255, 255, 0.12);
        padding-top: 14px;
      }
      .sidebar-footer .btn {
        color: #e8eefc;
        border-color: rgba(255, 255, 255, 0.25);
        background: transparent;
      }
      .content {
        padding: 24px 28px;
        background: #f5f7fb;
        min-width: 0;
      }
      @media (max-width: 900px) {
        .shell {
          grid-template-columns: 1fr;
        }
        .sidebar {
          flex-direction: row;
          flex-wrap: wrap;
          align-items: center;
        }
        nav {
          flex-direction: row;
          flex-wrap: wrap;
        }
      }
    `,
  ],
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
