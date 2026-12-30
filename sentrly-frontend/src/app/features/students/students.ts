import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/api';
import { AuthService } from '../../core/auth.service';
import { Student } from '../../core/models';
import { canManageStudents } from '../../core/permissions';

@Component({
  selector: 'app-students',
  imports: [FormsModule],
  templateUrl: './students.html',
  styleUrls: ['./students.scss'],
})
export class StudentsPage implements OnInit {
  private readonly api = inject(Api);
  private readonly auth = inject(AuthService);

  /** Mirrors the backend: a teacher and an assistant read students, they do not change them. */
  protected readonly canWrite = computed(() => canManageStudents(this.auth.role()));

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
