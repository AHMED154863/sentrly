import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/api';
import { FeeRecord, FinanceSummary, Payment } from '../../core/models';

@Component({
  selector: 'app-finance',
  imports: [FormsModule, DecimalPipe, DatePipe],
  templateUrl: './finance.html',
  styleUrls: ['./finance.scss'],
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
