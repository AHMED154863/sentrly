import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/api';
import { NotificationAttempt, NotificationItem, NotificationStats } from '../../core/models';

@Component({
  selector: 'app-notifications',
  imports: [FormsModule, DatePipe],
  templateUrl: './notifications.html',
  styleUrls: ['./notifications.scss'],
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
