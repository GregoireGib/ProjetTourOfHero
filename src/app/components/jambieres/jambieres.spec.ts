import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Jambieres } from './jambieres';

describe('Jambieres', () => {
  let component: Jambieres;
  let fixture: ComponentFixture<Jambieres>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Jambieres]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Jambieres);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
