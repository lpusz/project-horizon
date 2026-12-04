import { z } from 'zod';
import { idParam } from '../applications.schemas.js';

export const getApplicationInput = z.strictObject({
  applicationId: idParam.describe('The application id, from list_applications'),
});
export type GetApplicationInput = z.output<typeof getApplicationInput>;
