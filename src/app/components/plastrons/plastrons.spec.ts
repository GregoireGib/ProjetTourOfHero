import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Plastrons } from './plastrons';

describe('Plastrons', () => {
  let component: Plastrons;
  let fixture: ComponentFixture<Plastrons>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Plastrons]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Plastrons);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
