import { MeasurementDto, MetadataDto } from '../dto/measurement-response.dto';

/**
 * Measurement item type for pagination response
 */
export interface MeasurementItem {
  siteId: string;
  cicSiteId: number | null;
  deviceSn: string;
  pushTime: string | null;
  measurement: MeasurementDto[];
  metadata: MetadataDto | null;
}
