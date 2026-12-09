-- Incremental, non-destructive migration for Double Opt-In, Secure Unsubscribe,
-- NewsletterCampaign, and MySQL-backed rate-limited delivery queue.
-- Preserves all existing subscribers (confirmed=true remains confirmed), blog posts, and delivery history.

-- 1. Extend subscribers table for double opt-in & consent tracking
ALTER TABLE `subscribers`
  MODIFY COLUMN `confirmed` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `confirmation_token_hash` VARCHAR(64) NULL,
  ADD COLUMN `confirmation_expires_at` DATETIME(3) NULL,
  ADD COLUMN `unsubscribe_token` VARCHAR(64) NULL,
  ADD COLUMN `confirmed_at` DATETIME(3) NULL,
  ADD COLUMN `consent_at` DATETIME(3) NULL;

-- Preserve existing confirmed subscribers by backfilling confirmed_at and consent_at
UPDATE `subscribers`
SET `confirmed_at` = `subscribed_at`, `consent_at` = `subscribed_at`
WHERE `confirmed` = true AND `confirmed_at` IS NULL;

-- Backfill unique opaque unsubscribe tokens for existing subscribers (64 hex chars)
UPDATE `subscribers`
SET `unsubscribe_token` = LOWER(REPLACE(CONCAT(UUID(), UUID()), '-', ''))
WHERE `unsubscribe_token` IS NULL;

CREATE UNIQUE INDEX `subscribers_confirmation_token_hash_key` ON `subscribers`(`confirmation_token_hash`);
CREATE UNIQUE INDEX `subscribers_unsubscribe_token_key` ON `subscribers`(`unsubscribe_token`);
CREATE INDEX `subscribers_active_confirmed_idx` ON `subscribers`(`active`, `confirmed`);

-- 2. Create newsletter_campaigns table
CREATE TABLE `newsletter_campaigns` (
  `id` CHAR(36) NOT NULL,
  `blog_post_id` CHAR(36) NULL,
  `type` VARCHAR(32) NOT NULL DEFAULT 'blog_post',
  `title` VARCHAR(255) NOT NULL,
  `subject` VARCHAR(255) NOT NULL,
  `preview_text` VARCHAR(500) NULL,
  `html_content` LONGTEXT NULL,
  `text_content` LONGTEXT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'queued',
  `total_recipients` INTEGER NOT NULL DEFAULT 0,
  `started_at` DATETIME(3) NULL,
  `completed_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  UNIQUE INDEX `newsletter_campaigns_blog_post_id_key`(`blog_post_id`),
  INDEX `newsletter_campaigns_status_created_at_idx`(`status`, `created_at`),
  PRIMARY KEY (`id`),
  CONSTRAINT `newsletter_campaigns_blog_post_id_fkey`
    FOREIGN KEY (`blog_post_id`) REFERENCES `blog_posts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 3. Extend newsletter_deliveries for persistent queue, retries, and campaign tracking
ALTER TABLE `newsletter_deliveries`
  ADD COLUMN `campaign_id` CHAR(36) NULL AFTER `id`,
  MODIFY COLUMN `blog_post_id` CHAR(36) NULL,
  MODIFY COLUMN `status` VARCHAR(32) NOT NULL DEFAULT 'pending',
  ADD COLUMN `attempts` INTEGER NOT NULL DEFAULT 0 AFTER `status`,
  ADD COLUMN `max_attempts` INTEGER NOT NULL DEFAULT 3 AFTER `attempts`,
  ADD COLUMN `next_retry_at` DATETIME(3) NULL AFTER `max_attempts`,
  ADD COLUMN `queued_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `error_message`,
  MODIFY COLUMN `sent_at` DATETIME(3) NULL,
  ADD COLUMN `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3);

CREATE UNIQUE INDEX `newsletter_deliveries_campaign_id_subscriber_id_key` ON `newsletter_deliveries`(`campaign_id`, `subscriber_id`);
CREATE INDEX `newsletter_deliveries_campaign_id_idx` ON `newsletter_deliveries`(`campaign_id`);
CREATE INDEX `newsletter_deliveries_status_next_retry_at_idx` ON `newsletter_deliveries`(`status`, `next_retry_at`);
CREATE INDEX `newsletter_deliveries_status_sent_at_idx` ON `newsletter_deliveries`(`status`, `sent_at`);

ALTER TABLE `newsletter_deliveries`
  ADD CONSTRAINT `newsletter_deliveries_campaign_id_fkey`
    FOREIGN KEY (`campaign_id`) REFERENCES `newsletter_campaigns`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
