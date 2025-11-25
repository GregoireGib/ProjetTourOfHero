import { ComponentFixture, TestBed } from '@angular/core/testing';

import { JambiereDetail } from './jambiere-detail';

describe('JambiereDetail', () => {
  let component: JambiereDetail;
  let fixture: ComponentFixture<JambiereDetail>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JambiereDetail]
    })
    .compileComponents();

    fixture = TestBed.createComponent(JambiereDetail);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
