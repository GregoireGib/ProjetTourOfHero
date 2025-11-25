import { TestBed } from '@angular/core/testing';

import { CasqueService } from './casque-service';

describe('CasqueService', () => {
  let service: CasqueService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(CasqueService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
