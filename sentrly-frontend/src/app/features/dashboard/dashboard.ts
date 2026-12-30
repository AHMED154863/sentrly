import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Api } from '../../core/api';
import { AuthService } from '../../core/auth.service';
import { FinanceSummary, NotificationStats } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  imports: [DecimalPipe],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss'],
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
