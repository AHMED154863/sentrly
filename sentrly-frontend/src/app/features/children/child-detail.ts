import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Child, ChildAttendance, ChildFinance } from '../../core/models';

@Component({
  selector: 'app-child-detail',
  imports: [RouterLink],
  templateUrl: './child-detail.html',
  styleUrls: ['./child-detail.scss'],
})
export class ChildDetailPage implements OnInit {
  private readonly api = inject(Api);

  // The id comes from the route, and the server re-checks that it is this parent's child.
  readonly id = input.required<string>();

  protected readonly child = signal<Child | null>(null);
  protected readonly attendance = signal<ChildAttendance | null>(null);
  protected readonly finance = signal<ChildFinance | null>(null);
  protected readonly failed = signal(false);

  ngOnInit(): void {
    const id = this.id();
    this.api.myChildren().subscribe({
      next: (children) => this.child.set(children.find((row) => row.id === id) ?? null),
      error: () => this.failed.set(true),
    });
    this.api.childAttendance(id).subscribe({
      next: (data) => this.attendance.set(data),
      error: () => this.failed.set(true),
    });
    this.api.childFinance(id).subscribe({
      next: (data) => this.finance.set(data),
      error: () => this.failed.set(true),
    });
  }

  protected statusLabel(status: 'present' | 'late' | 'absent'): string {
    return status === 'present' ? 'حاضر' : status === 'late' ? 'متأخر' : 'غايب';
  }

  protected methodLabel(method: 'cash' | 'bank_transfer' | 'other'): string {
    return method === 'cash' ? 'كاش' : method === 'bank_transfer' ? 'تحويل بنكي' : 'أخرى';
  }

  // Money is stored and returned in piastres; the screen is the only place that divides by 100.
  protected egp(piastres: number): string {
    return (piastres / 100).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected date(value: string | null): string {
    if (!value) {
      return '—';
    }
    return new Date(value).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
  }
}
