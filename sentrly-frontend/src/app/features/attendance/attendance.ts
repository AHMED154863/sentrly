import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Html5Qrcode } from 'html5-qrcode';
import { Api } from '../../core/api';
import { AttendanceRecord, Group } from '../../core/models';
import { OfflineQueueService } from './offline-queue.service';
import { OfflineScan, syncPendingScans } from './offline-sync';

type ScanOutcome = 'present' | 'late' | 'absent' | 'duplicate' | 'not_enrolled' | 'unknown' | 'pending' | 'error';

interface ScanLogEntry {
  label: string;
  outcome: ScanOutcome;
  at: string;
}

@Component({
  selector: 'app-attendance',
  imports: [FormsModule],
  template: `
    <header class="page-head">
      <div>
        <h1>تسجيل الحضور</h1>
        <p>امسح كارت الطالب، أو اكتب كود الـ QR لو الكاميرا مش متاحة</p>
      </div>
      <span class="chip" [class.offline]="!online()">{{ online() ? 'متصل' : 'أوفلاين — بيتخزن محليًا' }}</span>
    </header>

    <section class="card">
      <div class="row">
        <label class="field">
          <span>المجموعة</span>
          <select [ngModel]="selectedGroup()" (ngModelChange)="selectedGroup.set($event)">
            @for (group of groups(); track group._id) {
              <option [value]="group._id">{{ group.name }}</option>
            }
          </select>
        </label>
        <button class="btn primary" type="button" (click)="startSession()" [disabled]="!selectedGroup()">
          بدء حصة الآن
        </button>
        <div class="session">
          <span class="muted">الحصة الحالية</span>
          <code>{{ sessionId() || '—' }}</code>
        </div>
      </div>

      <div class="scanner">
        <div id="qr-reader" class="reader"></div>
        <div class="manual">
          <label class="field">
            <span>كود الـ QR</span>
            <input name="token" [(ngModel)]="manualToken" placeholder="الصق كود الكارت" />
          </label>
          <button class="btn" type="button" (click)="scanManual()" [disabled]="!sessionId()">تسجيل</button>
          <button class="btn ghost" type="button" (click)="toggleCamera()">
            {{ cameraOn() ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا' }}
          </button>
        </div>
      </div>
    </section>

    <section class="grid">
      <article class="card">
        <h2>آخر النتائج</h2>
        <ul class="log">
          @for (entry of log(); track entry.at + entry.label) {
            <li [class]="entry.outcome">
              <strong>{{ entry.label }}</strong>
              <span>{{ outcomeLabel(entry.outcome) }}</span>
              <small>{{ entry.at }}</small>
            </li>
          } @empty {
            <li class="muted">لسه مفيش مسح.</li>
          }
        </ul>
      </article>

      <article class="card">
        <h2>عمليات في الانتظار ({{ pendingCount() }})</h2>
        <p class="muted">بتتخزن في IndexedDB وبتروح للسيرفر لما الاتصال يرجع.</p>
        <button class="btn primary" type="button" (click)="syncNow()" [disabled]="pendingCount() === 0">
          مزامنة الآن
        </button>
        <ul class="log">
          @for (scan of pending(); track scan.id) {
            <li class="pending">
              <strong>{{ scan.qrToken.slice(0, 8) }}…</strong>
              <span>{{ scan.scannedAt }}</span>
            </li>
          }
        </ul>
      </article>
    </section>
  `,
  styles: [
    `
      .row {
        display: flex;
        gap: 12px;
        align-items: flex-end;
        flex-wrap: wrap;
      }
      .session code {
        font-size: 12px;
        color: #2f6bff;
      }
      .scanner {
        display: grid;
        grid-template-columns: minmax(220px, 320px) 1fr;
        gap: 16px;
        margin-top: 16px;
      }
      .reader {
        min-height: 240px;
        border-radius: 14px;
        background: #0f1d3a;
        color: #fff;
        display: grid;
        place-items: center;
        overflow: hidden;
      }
      .manual {
        display: flex;
        flex-direction: column;
        gap: 10px;
        align-items: flex-start;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 14px;
        margin-top: 14px;
      }
      .log {
        list-style: none;
        padding: 0;
        margin: 12px 0 0;
        display: grid;
        gap: 8px;
        max-height: 320px;
        overflow: auto;
      }
      .log li {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 4px 10px;
        padding: 8px 10px;
        border-radius: 10px;
        background: #f5f7fb;
        font-size: 14px;
      }
      .log li small {
        grid-column: 1 / -1;
        color: #7a869c;
      }
      .log li.present strong {
        color: #0f7b3f;
      }
      .log li.late strong {
        color: #a15c00;
      }
      .log li.duplicate strong,
      .log li.not_enrolled strong,
      .log li.unknown strong,
      .log li.error strong {
        color: #b42318;
      }
      .chip {
        padding: 6px 12px;
        border-radius: 999px;
        background: #e6f4ea;
        color: #0f7b3f;
        font-size: 13px;
      }
      .chip.offline {
        background: #fdf1e3;
        color: #a15c00;
      }
      @media (max-width: 800px) {
        .scanner {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class AttendancePage implements OnInit, OnDestroy {
  private readonly api = inject(Api);
  private readonly queue = inject(OfflineQueueService);
  private scanner?: Html5Qrcode;

  protected readonly groups = signal<Group[]>([]);
  protected readonly selectedGroup = signal<string>('');
  protected readonly sessionId = signal<string>('');
  protected readonly online = signal(navigator.onLine);
  protected readonly cameraOn = signal(false);
  protected readonly log = signal<ScanLogEntry[]>([]);
  protected readonly pending = signal<OfflineScan[]>([]);
  protected readonly pendingCount = signal(0);

  protected manualToken = '';

  ngOnInit(): void {
    this.api.groups().subscribe({
      next: (page) => {
        this.groups.set(page.data);
        // A select whose value matches no option renders blank, so pick the first group.
        if (!this.selectedGroup() && page.data.length > 0) {
          this.selectedGroup.set(page.data[0]._id);
        }
      },
    });
    void this.refreshPending();

    window.addEventListener('online', this.onOnline);
    window.addEventListener('offline', this.onOffline);
  }

  ngOnDestroy(): void {
    window.removeEventListener('online', this.onOnline);
    window.removeEventListener('offline', this.onOffline);
    void this.stopCamera();
  }

  private readonly onOnline = () => {
    this.online.set(true);
    void this.syncNow();
  };

  private readonly onOffline = () => this.online.set(false);

  protected startSession(): void {
    const groupId = this.selectedGroup();
    if (!groupId) {
      return;
    }
    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);
    this.api.createSession(groupId, { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }).subscribe({
      next: (session) => this.sessionId.set(session._id),
    });
  }

  protected toggleCamera(): void {
    if (this.cameraOn()) {
      void this.stopCamera();
      return;
    }
    this.scanner = new Html5Qrcode('qr-reader');
    this.scanner
      .start({ facingMode: 'environment' }, { fps: 10, qrbox: 240 }, (decoded) => {
        void this.record(decoded);
      }, () => undefined)
      .then(() => this.cameraOn.set(true))
      .catch(() => this.cameraOn.set(false));
  }

  private async stopCamera(): Promise<void> {
    if (this.scanner) {
      try {
        await this.scanner.stop();
        this.scanner.clear();
      } catch {
        // Camera already stopped.
      }
      this.scanner = undefined;
    }
    this.cameraOn.set(false);
  }

  protected scanManual(): void {
    if (this.manualToken.trim()) {
      void this.record(this.manualToken.trim());
      this.manualToken = '';
    }
  }

  private async record(qrToken: string): Promise<void> {
    const sessionId = this.sessionId();
    if (!sessionId) {
      return;
    }
    const scannedAt = new Date().toISOString();
    const idempotencyKey = `${sessionId}-${qrToken.slice(0, 10)}-${Date.now()}`;

    if (!navigator.onLine) {
      await this.saveOffline({ id: idempotencyKey, sessionId, qrToken, scannedAt, idempotencyKey, syncStatus: 'pending' });
      return;
    }

    this.api.scan({ sessionId, qrToken, scannedAt, idempotencyKey }).subscribe({
      next: (record: AttendanceRecord) => this.push(record.status, qrToken),
      error: (error) => {
        const code = error?.error?.error?.code as string | undefined;
        if (code === 'ATTENDANCE_DUPLICATE') {
          this.push('duplicate', qrToken);
          return;
        }
        if (code === 'STUDENT_NOT_ENROLLED') {
          this.push('not_enrolled', qrToken);
          return;
        }
        if (code === 'NOT_FOUND') {
          this.push('unknown', qrToken);
          return;
        }
        // A network failure keeps the scan locally instead of losing it.
        void this.saveOffline({ id: idempotencyKey, sessionId, qrToken, scannedAt, idempotencyKey, syncStatus: 'pending' });
      },
    });
  }

  private async saveOffline(scan: OfflineScan): Promise<void> {
    await this.queue.add(scan);
    this.push('pending', scan.qrToken);
    await this.refreshPending();
  }

  protected async syncNow(): Promise<void> {
    const scans = await this.queue.pending();
    const outcomes = await syncPendingScans(scans, async (scan) => {
      await new Promise<void>((resolve, reject) => {
        this.api
          .scan({
            sessionId: scan.sessionId,
            qrToken: scan.qrToken,
            scannedAt: scan.scannedAt,
            idempotencyKey: scan.idempotencyKey,
            source: 'offline_sync',
          })
          .subscribe({
            next: () => resolve(),
            error: (error) =>
              reject({ code: error?.error?.error?.code as string | undefined, message: error?.error?.error?.message }),
          });
      });
    });

    for (const outcome of outcomes) {
      if (outcome.result === 'failed') {
        await this.queue.update(outcome.id, { syncStatus: 'failed', error: outcome.error });
      } else {
        await this.queue.update(outcome.id, { syncStatus: 'synced' });
      }
    }

    await this.queue.clearSynced();
    await this.refreshPending();
  }

  private async refreshPending(): Promise<void> {
    const pending = await this.queue.pending();
    this.pending.set(pending);
    this.pendingCount.set(pending.length);
  }

  private push(outcome: ScanOutcome, label: string): void {
    const entry: ScanLogEntry = { label: label.slice(0, 10), outcome, at: new Date().toLocaleTimeString('ar-EG') };
    this.log.set([entry, ...this.log()].slice(0, 20));
  }

  protected outcomeLabel(outcome: ScanOutcome): string {
    const labels: Record<ScanOutcome, string> = {
      present: 'حضر',
      late: 'متأخر',
      absent: 'غائب',
      duplicate: 'مسجل قبل كده',
      not_enrolled: 'مش في المجموعة',
      unknown: 'كارت غير معروف',
      pending: 'محفوظ محليًا — في انتظار المزامنة',
      error: 'خطأ',
    };
    return labels[outcome];
  }
}
