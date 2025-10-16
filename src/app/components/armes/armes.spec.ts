import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Armes } from './armes';

describe('Armes', () => {
  let component: Armes;
  let fixture: ComponentFixture<Armes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Armes]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Armes);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
