import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { PublicCentre } from '../../core/models';

@Component({
  selector: 'app-centre-details',
  imports: [RouterLink],
  templateUrl: './centre-details.html',
  styleUrls: ['./centre-details.scss'],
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
