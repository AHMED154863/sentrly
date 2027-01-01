import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/api';
import { Consent, Parent, Student } from '../../core/models';

@Component({
  selector: 'app-parents',
  imports: [FormsModule],
  templateUrl: './parents.html',
  styleUrls: ['./parents.scss'],
})
export class ParentsPage implements OnInit {
  private readonly api = inject(Api);

  protected readonly parents = signal<Parent[]>([]);
  protected readonly students = signal<Student[]>([]);
  protected readonly consents = signal<Consent[]>([]);
  protected readonly showForm = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected newParent = { fullName: '', relation: 'father', phone: '', email: '' };
  protected linkTarget: Record<string, string> = {};

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.api.parents({ limit: 50 }).subscribe({ next: (page) => this.parents.set(page.data) });
    this.api.students({ limit: 100, status: 'active' }).subscribe({ next: (page) => this.students.set(page.data) });
    this.api.consents().subscribe({ next: (rows) => this.consents.set(rows) });
  }

  protected create(): void {
    if (!this.newParent.fullName) {
      return;
    }
    this.saving.set(true);
    this.api
      .createParent({
        fullName: this.newParent.fullName,
        relation: this.newParent.relation,
        phone: this.newParent.phone || undefined,
        email: this.newParent.email || undefined,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.newParent = { fullName: '', relation: 'father', phone: '', email: '' };
          this.showForm.set(false);
          this.message.set('تم حفظ ولي الأمر.');
          this.load();
        },
        error: (error) => {
          this.saving.set(false);
          this.message.set(error?.error?.error?.message ?? 'تعذر حفظ ولي الأمر');
        },
      });
  }

  protected link(parent: Parent): void {
    const studentId = this.linkTarget[parent._id];
    if (!studentId) {
      return;
    }
    this.api.linkStudentToParent(studentId, parent._id).subscribe({
      next: () => {
        this.message.set('تم ربط الطالب بولي الأمر.');
        this.linkTarget[parent._id] = '';
        this.load();
      },
      error: (error) => this.message.set(error?.error?.error?.message ?? 'تعذر الربط'),
    });
  }

  protected hasConsent(studentId: string, channel: 'sms' | 'whatsapp'): boolean {
    return this.consents().some((consent) => consent.studentId === studentId && consent.channel === channel);
  }

  protected toggleConsent(student: Student, channel: 'sms' | 'whatsapp'): void {
    const action = this.hasConsent(student._id, channel)
      ? this.api.revokeConsent(student._id, channel)
      : this.api.grantConsent(student._id, channel);
    action.subscribe({
      next: () => {
        this.message.set('تم تحديث الموافقة.');
        this.load();
      },
      error: (error) => this.message.set(error?.error?.error?.message ?? 'تعذر تحديث الموافقة'),
    });
  }

  protected relationLabel(relation: Parent['relation']): string {
    return relation === 'father' ? 'الأب' : relation === 'mother' ? 'الأم' : 'ولي أمر';
  }
}
