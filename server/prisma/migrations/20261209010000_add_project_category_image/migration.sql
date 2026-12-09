-- Incremental migration: add category and optional image_url to projects table

ALTER TABLE `projects`
  ADD COLUMN `category` VARCHAR(100) NOT NULL DEFAULT 'Cybersecurity' AFTER `title`,
  ADD COLUMN `image_url` VARCHAR(1024) NULL AFTER `description`;

CREATE INDEX `projects_category_idx` ON `projects`(`category`);
