import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Company } from '../models/company';
import CompanySetting from '../models/company_setting';

const ENGINE_TO_SETTING_KEY: Record<string, string> = {
  'danger-zone-tower-crane': 'danger-zone-tower-crane_sub_engines',
  'danger-zone-dl': 'danger-zone-dl_sub_engines',
};

const SHOW_TOWER_CRANE_CHECKING_KEY = 'show_tower_crane_checking';
const SHOW_DZASS_LITE_CHECKING_KEY = 'show_dzass_lite_checking';

const DEFAULT_SUB_ENGINES: Record<string, string[]> = {
  'danger-zone-tower-crane': ['danger-zone-tower-crane'],
  'danger-zone-dl': ['danger-zone-dl'],
};

function isSettingEnabled(value: string | null | undefined): boolean {
  if (value == null || value === '') {
    return false;
  }
  const lower = String(value).toLowerCase();
  if (lower === 'true' || lower === '1') {
    return true;
  }
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed === true || parsed === 1;
  } catch {
    return false;
  }
}

/**
 * Returns the company_settings key for a given Camera AI engine name.
 * Used by getCameraAISubEngines.
 */
export function getCameraAISubEnginesSettingKey(
  engine: string,
): string | undefined {
  return ENGINE_TO_SETTING_KEY[engine];
}

/**
 * Service for company-level settings (e.g. Camera AI sub_engines).
 * Other modules can inject this to read settings by company.
 */
@Injectable()
export class CompanySettingService {
  constructor(
    @InjectModel(Company)
    private readonly companyModel: typeof Company,
    @InjectModel(CompanySetting)
    private readonly companySettingModel: typeof CompanySetting,
  ) {}

  /**
   * Get sub_engines (string array) from company_settings for Camera AI classification.
   * Returns [] if the corresponding "show" setting is disabled (show_tower_crane_checking for
   * tower-crane, show_dzass_lite_checking for mobile-plant-operation). If enabled but no
   * sub_engines row exists, returns default: ['danger-zone-tower-crane'] or ['danger-zone-dl'].
   * @param companyCode - company_code (siteId)
   * @param engine - 'danger-zone-tower-crane' or 'danger-zone-dl'
   * @returns Array of engine names, or [] if show is disabled / not found / invalid
   */
  async getCameraAISubEngines(
    companyCode: string,
    engine: string,
  ): Promise<string[]> {
    const key = getCameraAISubEnginesSettingKey(engine);
    if (!key) {
      return [];
    }
    const company = await this.companyModel.findOne({
      where: { company_code: companyCode },
      attributes: ['id'],
      raw: true,
    });
    if (!company) {
      return [];
    }
    const companyId = (company as { id?: string }).id;
    if (!companyId) {
      return [];
    }
    const showKey =
      engine === 'danger-zone-tower-crane'
        ? SHOW_TOWER_CRANE_CHECKING_KEY
        : engine === 'danger-zone-dl'
          ? SHOW_DZASS_LITE_CHECKING_KEY
          : null;
    if (showKey) {
      const showRow = await this.companySettingModel.findOne({
        where: { company_id: companyId, key: showKey },
        attributes: ['value'],
        raw: true,
      });
      if (!isSettingEnabled(showRow?.value)) {
        return [];
      }
    }
    const row = await this.companySettingModel.findOne({
      where: { company_id: companyId, key },
      attributes: ['value'],
      raw: true,
    });
    const defaultEngines = DEFAULT_SUB_ENGINES[engine];
    if (!row?.value) {
      return defaultEngines ?? [];
    }
    try {
      const parsed = JSON.parse(row.value) as unknown;
      if (Array.isArray(parsed) && parsed.every((x) => typeof x === 'string')) {
        return parsed;
      }
    } catch {
      // invalid JSON
    }
    return defaultEngines ?? [];
  }
}
