import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, expect, it } from 'vitest';
import { LoginPage } from './login';

describe('LoginPage', () => {
  it('should be created and prefill the demo account', async () => {
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    const fixture = TestBed.createComponent(LoginPage);
    const component = fixture.componentInstance as unknown as { email: string };
    expect(component).toBeTruthy();
    expect(component.email).toBe('owner@nile.test');
  });
});
