import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/api';
import { FeeRecord, FinanceSummary, Payment } from '../../core/models';

@Component({
  selector: 'app-finance',
  imports: [FormsModule, DecimalPipe, DatePipe],
  template: `
    <header class="page-head">
      <div>
        <h1>الحسابات</h1>
        <p>الرسوم والمدفوعات والمتأخرات — كل المبالغ بالجنيه</p>
      </div>
    </header>

    <section class="stats">
      <article class="card stat">
        <span>المستحق</span>
        <strong>{{ (summary()?.totalDue ?? 0) / 100 | number: '1.0-0' }}</strong>
      </article>
      <article class="card stat">
        <span>المحصّل</span>
        <strong>{{ (summary()?.totalCollected ?? 0) / 100 | number: '1.0-0' }}</strong>
      </article>
      <article class="card stat warn">
        <span>المتبقي</span>
        <strong>{{ (summary()?.outstanding ?? 0) / 100 | number: '1.0-0' }}</strong>
      </article>
    </section>

    <section class="card">
      <h2>الرسوم</h2>
      <table class="table">
        <thead>
          <tr>
            <th>الفترة</th>
            <th>المستحق</th>
            <th>المدفوع</th>
            <th>المتبقي</th>
            <th>تسجيل دفعة</th>
          </tr>
        </thead>
        <tbody>
          @for (fee of fees(); track fee._id) {
            <tr>
              <td>{{ fee.period }}</td>
              <td>{{ fee.netAmountDue / 100 | number: '1.0-0' }}</td>
              <td>{{ fee.totalPaid / 100 | number: '1.0-0' }}</td>
              <td [class.danger]="fee.remaining > 0">{{ fee.remaining / 100 | number: '1.0-0' }}</td>
              <td class="pay">
                <input type="number" min="1" [max]="fee.remaining / 100" [(ngModel)]="amounts[fee._id]" placeholder="جنيه" />
                <button class="btn primary" type="button" (click)="pay(fee)" [disabled]="!amounts[fee._id]">دفع</button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="5" class="muted">لا يوجد استحقاقات.</td></tr>
          }
        </tbody>
      </table>
      @if (message()) {
        <p class="message">{{ message() }}</p>
      }
    </section>

    <section class="card">
      <h2>آخر المدفوعات</h2>
      <table class="table">
        <thead>
          <tr>
            <th>المبلغ</th>
            <th>الطريقة</th>
            <th>التاريخ</th>
          </tr>
        </thead>
        <tbody>
          @for (payment of payments(); track payment._id) {
            <tr>
              <td>{{ payment.amount / 100 | number: '1.0-0' }}</td>
              <td>{{ methodLabel(payment.method) }}</td>
              <td>{{ payment.paidAt | date: 'short' }}</td>
            </tr>
          } @empty {
            <tr><td colspan="3" class="muted">لا يوجد مدفوعات.</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
  styles: [
    `
      .stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
        gap: 14px;
        margin-bottom: 14px;
      }
      .stat strong {
        display: block;
        font-size: 24px;
        margin-top: 6px;
      }
      .stat.warn strong,
      .danger {
        color: #b42318;
      }
      .pay {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .pay input {
        width: 90px;
      }
      .message {
        margin-top: 10px;
        color: #0f7b3f;
      }
    `,
  ],
})
export class FinancePage implements OnInit {
  private readonly api = inject(Api);

  protected readonly fees = signal<FeeRecord[]>([]);
  protected readonly payments = signal<Payment[]>([]);
  protected readonly summary = signal<FinanceSummary | null>(null);
  protected readonly message = signal<string | null>(null);
  protected amounts: Record<string, number | undefined> = {};

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.api.fees({ limit: 20 }).subscribe({ next: (page) => this.fees.set(page.data) });
    this.api.payments({ limit: 10 }).subscribe({ next: (page) => this.payments.set(page.data) });
    this.api.summary().subscribe({ next: (summary) => this.summary.set(summary) });
  }

  protected pay(fee: FeeRecord): void {
    const egp = this.amounts[fee._id];
    if (!egp) {
      return;
    }
    this.api.createPayment({ feeRecordId: fee._id, amount: Math.round(egp * 100), method: 'cash' }).subscribe({
      next: () => {
        this.message.set('تم تسجيل الدفعة.');
        this.amounts[fee._id] = undefined;
        this.load();
      },
      error: (error) => this.message.set(error?.error?.error?.message ?? 'تعذر تسجيل الدفعة'),
    });
  }

  protected methodLabel(method: Payment['method']): string {
    return method === 'cash' ? 'نقدي' : method === 'bank_transfer' ? 'تحويل بنكي' : 'أخرى';
  }
}
