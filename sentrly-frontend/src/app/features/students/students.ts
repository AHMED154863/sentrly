import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/api';
import { Student } from '../../core/models';

@Component({
  selector: 'app-students',
  imports: [FormsModule],
  template: `
    <header class="page-head">
      <div>
        <h1>الطلاب</h1>
        <p>{{ total() }} طالب في المركز</p>
      </div>
      <button class="btn primary" type="button" (click)="showForm.set(!showForm())">إضافة طالب</button>
    </header>

    @if (showForm()) {
      <form class="card form-row" (ngSubmit)="create()">
        <label class="field">
          <span>كود الطالب</span>
          <input name="code" [(ngModel)]="newCode" placeholder="ST-1004" required />
        </label>
        <label class="field">
          <span>الاسم</span>
          <input name="name" [(ngModel)]="newName" placeholder="اسم الطالب" required />
        </label>
        <button class="btn primary" type="submit" [disabled]="saving()">حفظ</button>
        @if (createdToken(); as token) {
          <p class="token">كود الـ QR (يظهر مرة واحدة): <code>{{ token }}</code></p>
        }
      </form>
    }

    <div class="card">
      <div class="toolbar">
        <input
          class="search"
          type="search"
          placeholder="ابحث بالاسم أو الكود"
          [ngModel]="search()"
          (ngModelChange)="search.set($event); load()"
        />
        <select [ngModel]="status()" (ngModelChange)="status.set($event); load()">
          <option value="active">نشط</option>
          <option value="inactive">موقوف</option>
          <option value="archived">مؤرشف</option>
          <option value="all">الكل</option>
        </select>
      </div>

      <table class="table">
        <thead>
          <tr>
            <th>الكود</th>
            <th>الاسم</th>
            <th>الحالة</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (student of students(); track student._id) {
            <tr>
              <td>{{ student.studentCode }}</td>
              <td>{{ student.fullName }}</td>
              <td>{{ statusLabel(student.status) }}</td>
              <td>
                @if (student.status !== 'archived') {
                  <button class="btn ghost danger" type="button" (click)="archive(student)">أرشفة</button>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="4" class="muted">لا يوجد طلاب بعد.</td></tr>
          }
        </tbody>
      </table>

      <div class="pager">
        <button class="btn ghost" type="button" [disabled]="page() === 1" (click)="go(page() - 1)">السابق</button>
        <span>صفحة {{ page() }} من {{ pages() }}</span>
        <button class="btn ghost" type="button" [disabled]="page() >= pages()" (click)="go(page() + 1)">التالي</button>
      </div>
    </div>
  `,
  styles: [
    `
      .form-row {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: flex-end;
        margin-bottom: 14px;
      }
      .toolbar {
        display: flex;
        gap: 10px;
        margin-bottom: 12px;
      }
      .search {
        flex: 1;
      }
      .pager {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 12px;
        color: #5b6885;
        font-size: 14px;
      }
      .token {
        width: 100%;
        font-size: 13px;
        color: #2f6bff;
        word-break: break-all;
      }
    `,
  ],
})
export class StudentsPage implements OnInit {
  private readonly api = inject(Api);

  protected readonly students = signal<Student[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly pages = signal(1);
  protected readonly search = signal('');
  protected readonly status = signal('active');
  protected readonly showForm = signal(false);
  protected readonly saving = signal(false);
  protected readonly createdToken = signal<string | null>(null);

  protected newCode = '';
  protected newName = '';

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.api.students({ page: this.page(), limit: 10, search: this.search(), status: this.status() }).subscribe({
      next: (response) => {
        this.students.set(response.data);
        this.total.set(response.meta.total);
        this.pages.set(Math.max(1, response.meta.pages));
      },
    });
  }

  protected go(page: number): void {
    this.page.set(page);
    this.load();
  }

  protected create(): void {
    if (!this.newCode || !this.newName) {
      return;
    }
    this.saving.set(true);
    this.api.createStudent({ studentCode: this.newCode, fullName: this.newName }).subscribe({
      next: (student) => {
        this.saving.set(false);
        this.createdToken.set(student.qrToken);
        this.newCode = '';
        this.newName = '';
        this.load();
      },
      error: () => this.saving.set(false),
    });
  }

  protected archive(student: Student): void {
    this.api.archiveStudent(student._id).subscribe({ next: () => this.load() });
  }

  protected statusLabel(status: Student['status']): string {
    return status === 'active' ? 'نشط' : status === 'inactive' ? 'موقوف' : 'مؤرشف';
  }
}
