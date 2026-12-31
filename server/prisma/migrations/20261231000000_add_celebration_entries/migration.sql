-- Add anonymous celebration entries table for New Year 2027 aggregate counter

CREATE TABLE IF NOT EXISTS `celebration_entries` (
    `id` CHAR(36) NOT NULL,
    `campaign` VARCHAR(64) NOT NULL DEFAULT 'new-year-2027',
    `visitor_hash` CHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `celebration_entries_campaign_visitor_hash_key`(`campaign`, `visitor_hash`),
    INDEX `celebration_entries_campaign_idx`(`campaign`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
