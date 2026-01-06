import { registerAs } from '@nestjs/config';

export default registerAs('ums', () => ({
  host: process.env.UMS_HOST || 'http://localhost:3001',
}));
