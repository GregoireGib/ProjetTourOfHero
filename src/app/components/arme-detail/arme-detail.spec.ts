import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ArmeDetail } from './arme-detail';

describe('ArmeDetail', () => {
  let component: ArmeDetail;
  let fixture: ComponentFixture<ArmeDetail>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ArmeDetail]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ArmeDetail);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
