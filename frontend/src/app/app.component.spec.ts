import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';

import { AppComponent } from './app.component';
import { AuthService } from './services/auth.service';

@Component({
  standalone: true,
  template: '',
})
class TestRouteComponent {}

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([{ path: '**', component: TestRouteComponent }]),
        {
          provide: AuthService,
          useValue: {
            currentUser$: of(null),
            loadSession: () => null,
            logout: jasmine.createSpy('logout'),
          },
        },
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the application name', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Cluster Control');
  });

  it('should keep the dashboard tab active when the URL has query parameters', async () => {
    await TestBed.inject(Router).navigateByUrl('/dashboard?clusterId=2');
    const app = TestBed.createComponent(AppComponent).componentInstance;

    expect(app.isActive('/dashboard')).toBeTrue();
  });
});
