import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CasqueDetail } from './casque-detail';

describe('CasqueDetail', () => {
  let component: CasqueDetail;
  let fixture: ComponentFixture<CasqueDetail>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CasqueDetail]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CasqueDetail);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
