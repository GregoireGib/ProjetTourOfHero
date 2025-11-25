import { TestBed } from '@angular/core/testing';

import { JambiereService } from './jambiere-service';

describe('JambiereService', () => {
  let service: JambiereService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(JambiereService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
