import { PermitAlertType } from './alert-type.constant';

describe('PermitAlertType', () => {
  it('should define EXPIRATION as 1', () => {
    expect(PermitAlertType.EXPIRATION).toBe(1);
  });

  it('should define STATUS_CHANGE as 2', () => {
    expect(PermitAlertType.STATUS_CHANGE).toBe(2);
  });

  it('should define OTHERS as 9', () => {
    expect(PermitAlertType.OTHERS).toBe(9);
  });

  it('should have exactly 3 alert types', () => {
    const types = Object.keys(PermitAlertType).filter((key) =>
      isNaN(Number(key)),
    );
    expect(types.length).toBe(3);
  });
});
