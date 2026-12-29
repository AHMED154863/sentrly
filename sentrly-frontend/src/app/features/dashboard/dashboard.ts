import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Api } from '../../core/api';
import { AuthService } from '../../core/auth.service';
import { FinanceSummary, NotificationStats } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  imports: [DecimalPipe],
  template: `
    <header class="page-head">
      <div>
        <h1>لوحة المركز</h1>
        <p>ملخص الطلاب والحضور والتحصيل</p>
      </div>
    </header>

    <section class="stats">
      <article class="card stat">
        <span>الطلاب النشطون</span>
        <strong>{{ studentsCount() ?? '—' }}</strong>
      </article>
      <article class="card stat">
        <span>إجمالي المستحق</span>
        <strong>{{ (summary()?.totalDue ?? 0) / 100 | number: '1.0-0' }} ج.م</strong>
      </article>
      <article class="card stat">
        <span>تم تحصيله</span>
        <strong>{{ (summary()?.totalCollected ?? 0) / 100 | number: '1.0-0' }} ج.م</strong>
      </article>
      <article class="card stat warn">
        <span>المتأخرات</span>
        <strong>{{ (summary()?.outstanding ?? 0) / 100 | number: '1.0-0' }} ج.م</strong>
      </article>
    </section>

    <section class="grid-2">
      <article class="card">
        <h2>الإشعارات</h2>
        @if (notifications(); as stats) {
          <ul class="kv">
            <li><span>تم الإرسال</span><strong>{{ stats.byStatus['sent'] ?? 0 }}</strong></li>
            <li><span>في الانتظار</span><strong>{{ stats.byStatus['pending'] ?? 0 }}</strong></li>
            <li><span>فشل</span><strong class="danger">{{ stats.byStatus['failed'] ?? 0 }}</strong></li>
          </ul>
        } @else {
          <p class="muted">…</p>
        }
      </article>

      <article class="card">
        <h2>المركز</h2>
        <p class="muted">مساحة العمل معزولة: كل قراءة وكتابة محدودة بالمركز المسجل به المستخدم.</p>
        <p class="muted">العملة بالجنيه المصري، وكل المبالغ محسوبة بالقرش داخل النظام.</p>
      </article>
    </section>
  `,
  styles: [
    `
      .stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 14px;
        margin-bottom: 18px;
      }
      .stat span {
        color: #5b6885;
        font-size: 13px;
      }
      .stat strong {
        display: block;
        font-size: 26px;
        margin-top: 6px;
      }
      .stat.warn strong {
        color: #b4451f;
      }
      .grid-2 {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 14px;
      }
      .kv {
        list-style: none;
        padding: 0;
        margin: 0;
        display: grid;
        gap: 8px;
      }
      .kv li {
        display: flex;
        justify-content: space-between;
        border-bottom: 1px dashed #e2e7f2;
        padding-bottom: 6px;
      }
      .danger {
        color: #b42318;
      }
    `,
  ],
})
export class DashboardPage implements OnInit {
  private readonly api = inject(Api);
  protected readonly auth = inject(AuthService);

  protected readonly studentsCount = signal<number | null>(null);
  protected readonly summary = signal<FinanceSummary | null>(null);
  protected readonly notifications = signal<NotificationStats | null>(null);

  ngOnInit(): void {
    this.api.students({ limit: 1 }).subscribe({
      next: (page) => this.studentsCount.set(page.meta.total),
      error: () => this.studentsCount.set(null),
    });
    this.api.summary().subscribe({
      next: (summary) => this.summary.set(summary),
      error: () => this.summary.set(null),
    });
    this.api.notificationStats().subscribe({
      next: (stats) => this.notifications.set(stats),
      error: () => this.notifications.set(null),
    });
  }
}
