import { PermitAlertType } from '../../constants/alert-type.constant';

describe('PermitAlertType', () => {
  it('should define EXPIRATION as "expiration"', () => {
    expect(PermitAlertType.EXPIRATION).toBe('expiration');
  });

  it('should define STATUS_CHANGE as "status_change"', () => {
    expect(PermitAlertType.STATUS_CHANGE).toBe('status_change');
  });

  it('should define OTHERS as "others"', () => {
    expect(PermitAlertType.OTHERS).toBe('others');
  });

  it('should have exactly 3 alert types', () => {
    const types = Object.keys(PermitAlertType).filter((key) =>
      isNaN(Number(key)),
    );
    expect(types.length).toBe(3);
  });
});

