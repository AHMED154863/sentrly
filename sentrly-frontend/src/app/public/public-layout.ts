import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink],
  template: `
    <div class="public">
      <header class="topbar">
        <a routerLink="/centres" class="brand">
          <span class="brand-mark">S</span>
          <strong>سنترلي</strong>
        </a>
        <span class="tag">دليل مراكز الدروس</span>
        <a class="login" routerLink="/login">دخول المراكز</a>
      </header>
      <main>
        <router-outlet />
      </main>
    </div>
  `,
  styles: [
    `
      .public {
        min-height: 100vh;
        background: #f5f7fb;
      }
      .topbar {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 14px 24px;
        background: #0f1d3a;
        color: #fff;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 10px;
        color: #fff;
        text-decoration: none;
      }
      .brand-mark {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: #2f6bff;
        display: grid;
        place-items: center;
        font-weight: 700;
      }
      .tag {
        opacity: 0.75;
        font-size: 13px;
      }
      .login {
        margin-inline-start: auto;
        color: #cdd8ef;
        text-decoration: none;
        font-size: 14px;
      }
      main {
        padding: 22px 24px 40px;
      }
    `,
  ],
})
export class PublicLayout {}
