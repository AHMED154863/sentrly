import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/api';
import { NotificationAttempt, NotificationItem, NotificationStats } from '../../core/models';

@Component({
  selector: 'app-notifications',
  imports: [FormsModule, DatePipe],
  template: `
    <header class="page-head">
      <div>
        <h1>سجل الإشعارات</h1>
        <p>كل رسالة بحالتها وعدد محاولاتها وتفاصيل الفشل</p>
      </div>
    </header>

    @if (stats(); as s) {
      <section class="chips">
        <span class="chip ok">تم الإرسال {{ s.byStatus['sent'] ?? 0 }}</span>
        <span class="chip">في الانتظار {{ s.byStatus['pending'] ?? 0 }}</span>
        <span class="chip bad">فشل {{ s.byStatus['failed'] ?? 0 }}</span>
      </section>
    }

    <section class="card">
      <div class="toolbar">
        <select [ngModel]="status()" (ngModelChange)="status.set($event); load()">
          <option value="">كل الحالات</option>
          <option value="sent">تم الإرسال</option>
          <option value="pending">في الانتظار</option>
          <option value="failed">فشل</option>
        </select>
        <select [ngModel]="channel()" (ngModelChange)="channel.set($event); load()">
          <option value="">كل القنوات</option>
          <option value="email">Email</option>
          <option value="sms">SMS</option>
          <option value="whatsapp">WhatsApp</option>
        </select>
      </div>

      <table class="table">
        <thead>
          <tr>
            <th>النوع</th>
            <th>القناة</th>
            <th>المستلم</th>
            <th>الحالة</th>
            <th>المحاولات</th>
            <th>التاريخ</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (item of items(); track item._id) {
            <tr>
              <td>{{ typeLabel(item.type) }}</td>
              <td>{{ item.channel }}</td>
              <td>{{ item.recipient }}</td>
              <td><span class="chip" [class.ok]="item.status === 'sent'" [class.bad]="item.status === 'failed'">{{ statusLabel(item.status) }}</span></td>
              <td>{{ item.attempts }} / {{ item.maxAttempts }}</td>
              <td>{{ item.createdAt | date: 'short' }}</td>
              <td class="actions">
                <button class="btn ghost" type="button" (click)="open(item)">تفاصيل</button>
                @if (item.status !== 'sent') {
                  <button class="btn ghost" type="button" (click)="retry(item)">إعادة محاولة</button>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="7" class="muted">لا يوجد إشعارات.</td></tr>
          }
        </tbody>
      </table>
    </section>

    @if (selected(); as detail) {
      <section class="card">
        <h2>محاولات الإرسال</h2>
        <p class="muted">{{ detail.notification.body }}</p>
        <ul class="attempts">
          @for (attempt of detail.attempts; track attempt.attemptNumber) {
            <li [class.bad]="attempt.outcome === 'failed'">
              <strong>#{{ attempt.attemptNumber }} — {{ attempt.provider }}</strong>
              <span>{{ attempt.outcome === 'sent' ? 'تم' : 'فشل' }}</span>
              <small>{{ attempt.finishedAt | date: 'short' }}</small>
              @if (attempt.error) {
                <small class="err">{{ attempt.error }}</small>
              }
            </li>
          } @empty {
            <li class="muted">لسه محصلش إرسال.</li>
          }
        </ul>
      </section>
    }
  `,
  styles: [
    `
      .toolbar {
        display: flex;
        gap: 10px;
        margin-bottom: 12px;
      }
      .chips {
        display: flex;
        gap: 10px;
        margin-bottom: 14px;
        flex-wrap: wrap;
      }
      .chip.ok {
        background: #e6f4ea;
        color: #0f7b3f;
      }
      .chip.bad {
        background: #fdecea;
        color: #b42318;
      }
      .actions {
        display: flex;
        gap: 6px;
      }
      .attempts {
        list-style: none;
        padding: 0;
        margin: 12px 0 0;
        display: grid;
        gap: 8px;
      }
      .attempts li {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 4px;
        background: #f5f7fb;
        border-radius: 10px;
        padding: 8px 10px;
      }
      .attempts li small {
        grid-column: 1 / -1;
        color: #7a869c;
      }
      .attempts li.bad strong,
      .err {
        color: #b42318;
      }
    `,
  ],
})
export class NotificationsPage implements OnInit {
  private readonly api = inject(Api);

  protected readonly items = signal<NotificationItem[]>([]);
  protected readonly stats = signal<NotificationStats | null>(null);
  protected readonly status = signal('');
  protected readonly channel = signal('');
  protected readonly selected = signal<{ notification: NotificationItem; attempts: NotificationAttempt[] } | null>(null);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.api
      .notifications({ limit: 20, status: this.status() || undefined, channel: this.channel() || undefined })
      .subscribe({ next: (page) => this.items.set(page.data) });
    this.api.notificationStats().subscribe({ next: (stats) => this.stats.set(stats) });
  }

  protected open(item: NotificationItem): void {
    this.api.notification(item._id).subscribe({ next: (detail) => this.selected.set(detail) });
  }

  protected retry(item: NotificationItem): void {
    this.api.retryNotification(item._id).subscribe({ next: () => this.load() });
  }

  protected statusLabel(status: NotificationItem['status']): string {
    return status === 'sent' ? 'تم الإرسال' : status === 'pending' ? 'في الانتظار' : status === 'processing' ? 'جاري الإرسال' : 'فشل';
  }

  protected typeLabel(type: string): string {
    const labels: Record<string, string> = {
      absence: 'غياب',
      late: 'تأخير',
      payment_due: 'استحقاق دفع',
      payment_received: 'تأكيد دفع',
      exam_result: 'نتيجة امتحان',
    };
    return labels[type] ?? type;
  }
}
