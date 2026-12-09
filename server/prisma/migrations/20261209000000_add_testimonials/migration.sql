-- Add testimonials table for moderated client & academic feedback

CREATE TABLE IF NOT EXISTS `testimonials` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `designation` VARCHAR(150) NULL,
    `organisation` VARCHAR(180) NULL,
    `collaboration_type` VARCHAR(100) NULL,
    `message` TEXT NOT NULL,
    `rating` INTEGER NULL,
    `image_url` VARCHAR(1024) NULL,
    `status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    `consent_given` BOOLEAN NOT NULL DEFAULT false,
    `ip_hash` VARCHAR(64) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `approved_at` DATETIME(3) NULL,

    INDEX `testimonials_status_approved_at_idx`(`status`, `approved_at`),
    INDEX `testimonials_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
