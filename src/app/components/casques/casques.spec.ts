import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Casques } from './casques';

describe('Casques', () => {
  let component: Casques;
  let fixture: ComponentFixture<Casques>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Casques]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Casques);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
