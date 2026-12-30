import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { Api } from '../../core/api';
import { PublicCentre } from '../../core/models';

@Component({
  selector: 'app-centres',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './centres.html',
  styleUrls: ['./centres.scss'],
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
