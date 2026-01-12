CREATE TABLE IF NOT EXISTS cp_to_cmp_event_logs
(
    `timestamp` DateTime64(3),
    `siteId` String CODEC(ZSTD(1)),
    `deviceSn` String DEFAULT '' CODEC(ZSTD(1)),
    `action` LowCardinality(String),
    `resource` LowCardinality(String),
    `category4S` LowCardinality(String),
    `status` LowCardinality(String),
    `cicSiteId` Nullable(Int64),
    `errorMessage` String DEFAULT '' CODEC(ZSTD(1)),
    `payload` String CODEC(ZSTD(1)),
    INDEX idx_error_message errorMessage TYPE tokenbf_v1(32768, 2, 0) GRANULARITY 1,
    INDEX idx_cic_site_id cicSiteId TYPE minmax GRANULARITY 1
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (siteId, deviceSn, resource, action, timestamp);