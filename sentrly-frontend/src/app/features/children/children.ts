import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Child } from '../../core/models';

@Component({
  selector: 'app-children',
  imports: [RouterLink],
  templateUrl: './children.html',
  styleUrls: ['./children.scss'],
})
export class ChildrenPage implements OnInit {
  private readonly api = inject(Api);

  protected readonly children = signal<Child[]>([]);
  // A failed request must not look like "you have no children".
  protected readonly failed = signal(false);

  ngOnInit(): void {
    this.api.myChildren().subscribe({
      next: (children) => this.children.set(children),
      error: () => this.failed.set(true),
    });
  }

  protected statusLabel(status: Child['status']): string {
    return status === 'active' ? 'نشط' : status === 'inactive' ? 'موقوف' : 'مؤرشف';
  }
}
