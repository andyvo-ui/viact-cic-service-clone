import { SpAlertUpdate } from './dto/alert-update-request.dto';

export interface AlertRepo {
  /**
   * Get existing alert record by alertId.
   * Should return null/undefined if not found.
   */
  get(alertId: string): Promise<unknown | null>;

  /**
   * Update alert handling status/metadata in SP database.
   * Not implemented yet – reserved for future use.
   */
  update(alertId: string, payload: SpAlertUpdate): Promise<void>;
}

