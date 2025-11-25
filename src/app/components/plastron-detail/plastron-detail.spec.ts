import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PlastronDetail } from './plastron-detail';

describe('PlastronDetail', () => {
  let component: PlastronDetail;
  let fixture: ComponentFixture<PlastronDetail>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlastronDetail]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PlastronDetail);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
