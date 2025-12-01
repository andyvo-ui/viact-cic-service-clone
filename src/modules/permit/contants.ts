import { PermitStatus, PermitUserTypes } from './interface';

export const SIGN_OFF_SECTION_ID = 'sign_off';

export const IotDeviceAlertType = {
  'E-PERMIT': {
    alertTypeName: 'INVALID PERMIT',
    alertTypeCode: '2',
    iotTypeCode: '8',
    iotTypeName: 'E-PERMIT',
  },
};

export const IotAlertSubTypeCode = {
  E_PERMIT: {
    [PermitStatus.EXPIRED]: '1',
  },
};

const allUserTypes = [
  PermitUserTypes.APPROVER,
  PermitUserTypes.ISSUER,
  PermitUserTypes.RECEIVER,
  PermitUserTypes.VIEWER,
];

export const WHO_RECEIVE_PERMIT_ALERTS = {
  [PermitStatus.EXPIRED]: allUserTypes,
  [PermitStatus.OPEN]: allUserTypes,
  [PermitStatus.REJECTED]: allUserTypes,
  [PermitStatus.REVOKED]: allUserTypes,
  [PermitStatus.CLOSED]: allUserTypes,
};
