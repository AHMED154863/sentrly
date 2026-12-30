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
  templateUrl: './attendance.html',
  styleUrls: ['./attendance.scss'],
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
