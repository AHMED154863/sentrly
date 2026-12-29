import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { PublicCentre } from '../../core/models';

@Component({
  selector: 'app-centre-details',
  imports: [RouterLink],
  template: `
    <a class="back" routerLink="/centres">← رجوع للدليل</a>

    @if (centre(); as centre) {
      <article class="card">
        <h1>{{ centre.name }}</h1>
        <p class="muted">{{ centre.address }}</p>
        <p class="muted">
          بيانات الاتصال تظهر للمراكز المسجلة فقط. للحجز، تواصل مع المركز مباشرة من صفحته بعد تسجيل الدخول.
        </p>
      </article>
    } @else {
      <p class="muted">جاري التحميل…</p>
    }
  `,
  styles: [
    `
      .back {
        display: inline-block;
        margin-bottom: 14px;
        color: #2f6bff;
        text-decoration: none;
      }
      h1 {
        margin-top: 0;
      }
    `,
  ],
})
export class CentreDetailsPage implements OnInit {
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);

  protected readonly centre = signal<PublicCentre | null>(null);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.api.publicCentre(id).subscribe({ next: (centre) => this.centre.set(centre) });
    }
  }
}
