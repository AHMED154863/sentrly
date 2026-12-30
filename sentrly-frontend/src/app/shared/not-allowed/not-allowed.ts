import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { AREA_LABELS, Area, areasFor } from '../../core/permissions';

@Component({
  selector: 'app-not-allowed',
  imports: [RouterLink],
  templateUrl: './not-allowed.html',
  styleUrls: ['./not-allowed.scss'],
})
export class NotAllowedPage {
  protected readonly auth = inject(AuthService);

  protected roleLabel(): string {
    const labels: Record<string, string> = {
      centre_owner: 'صاحب المركز',
      centre_admin: 'مدير المركز',
      accountant: 'محاسب',
      teacher: 'معلم',
      assistant: 'مساعد حضور',
      parent: 'ولي أمر',
      super_admin: 'إدارة المنصة',
    };
    return labels[this.auth.role() ?? ''] ?? 'غير معروف';
  }

  protected allowedAreas(): Array<{ area: Area; label: string }> {
    return areasFor(this.auth.role()).map((area) => ({ area, label: AREA_LABELS[area] }));
  }
}
