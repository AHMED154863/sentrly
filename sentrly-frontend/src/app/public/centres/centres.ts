import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { Api } from '../../core/api';
import { PublicCentre } from '../../core/models';

@Component({
  selector: 'app-centres',
  imports: [RouterLink, DecimalPipe],
  template: `
    <header class="page-head">
      <div>
        <h1>مراكز قريبة منك</h1>
        <p>ابحث عن مركز دروس حسب الموقع، مع المسافة</p>
      </div>
      <button class="btn primary" type="button" (click)="useMyLocation()">استخدم موقعي</button>
    </header>

    <div class="layout">
      <div id="map" class="map"></div>

      <ul class="results">
        @for (centre of centres(); track centre._id) {
          <li class="card">
            <a [routerLink]="['/centres', centre._id]">{{ centre.name }}</a>
            <p class="muted">{{ centre.address }}</p>
            @if (centre.distanceMeters !== undefined) {
              <span class="chip">{{ centre.distanceMeters / 1000 | number: '1.1-1' }} كم</span>
            }
          </li>
        } @empty {
          <li class="muted">لا يوجد مراكز منشورة في النطاق ده.</li>
        }
      </ul>
    </div>
  `,
  styles: [
    `
      .layout {
        display: grid;
        grid-template-columns: 1fr 340px;
        gap: 16px;
        align-items: start;
      }
      .map {
        height: 520px;
        border-radius: 16px;
        overflow: hidden;
        background: #dfe6f3;
      }
      .results {
        list-style: none;
        padding: 0;
        margin: 0;
        display: grid;
        gap: 10px;
        max-height: 520px;
        overflow: auto;
      }
      .results a {
        font-weight: 600;
        color: #0f1d3a;
        text-decoration: none;
      }
      .chip {
        display: inline-block;
        margin-top: 6px;
        padding: 3px 10px;
        border-radius: 999px;
        background: #e8eefc;
        color: #2f6bff;
        font-size: 12px;
      }
      @media (max-width: 900px) {
        .layout {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class CentresPage implements OnInit, OnDestroy {
  private readonly api = inject(Api);
  private map?: L.Map;

  protected readonly centres = signal<PublicCentre[]>([]);

  ngOnInit(): void {
    this.map = L.map('map').setView([30.0444, 31.2357], 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(this.map);
    this.load();
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  protected useMyLocation(): void {
    if (!navigator.geolocation) {
      return;
    }
    navigator.geolocation.getCurrentPosition((position) => {
      const { latitude, longitude } = position.coords;
      this.map?.setView([latitude, longitude], 12);
      this.load(latitude, longitude);
    });
  }

  private load(lat?: number, lng?: number): void {
    this.api.publicCentres({ lat, lng, radius: 10000 }).subscribe({
      next: (page) => {
        this.centres.set(page.data);
        this.drawMarkers(page.data);
      },
    });
  }

  private drawMarkers(centres: PublicCentre[]): void {
    if (!this.map) {
      return;
    }
    for (const centre of centres) {
      if (!centre.location) {
        continue;
      }
      const [lng, lat] = centre.location.coordinates;
      // A divIcon keeps the marker independent of Leaflet's image assets,
      // which a bundler does not copy the way the default icon expects.
      const icon = L.divIcon({
        className: 'centre-pin',
        html: '<span></span>',
        iconSize: [22, 22],
        iconAnchor: [11, 22],
      });
      L.marker([lat, lng], { icon }).addTo(this.map).bindPopup(`<strong>${centre.name}</strong><br/>${centre.address ?? ''}`);
    }
  }
}
