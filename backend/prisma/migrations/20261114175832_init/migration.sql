-- CreateTable
CREATE TABLE `departments` (
    `department_id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `parent_id` INTEGER NULL,

    PRIMARY KEY (`department_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `positions` (
    `position_id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,

    UNIQUE INDEX `positions_name_key`(`name`),
    PRIMARY KEY (`position_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `employees` (
    `employee_id` INTEGER NOT NULL AUTO_INCREMENT,
    `department_id` INTEGER NOT NULL,
    `position_id` INTEGER NOT NULL,
    `manager_id` INTEGER NULL,
    `full_name` VARCHAR(120) NOT NULL,
    `email` VARCHAR(120) NOT NULL,
    `hire_date` DATE NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `employees_email_key`(`email`),
    PRIMARY KEY (`employee_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `user_id` INTEGER NOT NULL AUTO_INCREMENT,
    `employee_id` INTEGER NOT NULL,
    `username` VARCHAR(50) NOT NULL,
    `password_hash` VARCHAR(100) NOT NULL,
    `role` ENUM('ADMIN', 'MANAGER', 'EMPLOYEE') NOT NULL,
    `last_login` DATETIME(3) NULL,

    UNIQUE INDEX `users_employee_id_key`(`employee_id`),
    UNIQUE INDEX `users_username_key`(`username`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kpi_definitions` (
    `kpi_id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `unit` VARCHAR(20) NOT NULL,
    `formula_type` VARCHAR(30) NOT NULL,
    `direction` ENUM('HIGHER_BETTER', 'LOWER_BETTER') NOT NULL,
    `bsc_perspective` ENUM('FINANCIAL', 'CUSTOMER', 'PROCESS', 'LEARNING') NOT NULL,
    `kpi_type` ENUM('LAGGING', 'LEADING') NOT NULL,
    `frequency` ENUM('MONTHLY', 'QUARTERLY') NOT NULL,
    `cap_percent` DECIMAL(5, 2) NOT NULL DEFAULT 120,

    UNIQUE INDEX `kpi_definitions_code_key`(`code`),
    PRIMARY KEY (`kpi_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `position_kpis` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `position_id` INTEGER NOT NULL,
    `kpi_id` INTEGER NOT NULL,
    `weight_percent` DECIMAL(5, 2) NOT NULL,

    UNIQUE INDEX `position_kpis_position_id_kpi_id_key`(`position_id`, `kpi_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `targets` (
    `target_id` INTEGER NOT NULL AUTO_INCREMENT,
    `employee_id` INTEGER NOT NULL,
    `kpi_id` INTEGER NOT NULL,
    `period` DATE NOT NULL,
    `target_value` DECIMAL(14, 2) NOT NULL,

    INDEX `targets_employee_id_period_idx`(`employee_id`, `period`),
    UNIQUE INDEX `targets_employee_id_kpi_id_period_key`(`employee_id`, `kpi_id`, `period`),
    PRIMARY KEY (`target_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `import_batches` (
    `batch_id` INTEGER NOT NULL AUTO_INCREMENT,
    `uploaded_by` INTEGER NOT NULL,
    `file_name` VARCHAR(200) NOT NULL,
    `source` ENUM('CSV', 'XLSX', 'API') NOT NULL,
    `total_rows` INTEGER NOT NULL DEFAULT 0,
    `error_rows` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('PENDING', 'DONE', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`batch_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kpi_actuals` (
    `actual_id` INTEGER NOT NULL AUTO_INCREMENT,
    `employee_id` INTEGER NOT NULL,
    `kpi_id` INTEGER NOT NULL,
    `period` DATE NOT NULL,
    `actual_value` DECIMAL(14, 2) NOT NULL,
    `source` ENUM('MANUAL', 'IMPORT', 'API') NOT NULL,
    `batch_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `kpi_actuals_employee_id_period_idx`(`employee_id`, `period`),
    UNIQUE INDEX `kpi_actuals_employee_id_kpi_id_period_key`(`employee_id`, `kpi_id`, `period`),
    PRIMARY KEY (`actual_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rating_levels` (
    `level_id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(50) NOT NULL,
    `min_score` DECIMAL(5, 2) NOT NULL,
    `max_score` DECIMAL(5, 2) NOT NULL,
    `recommended_action` TEXT NULL,

    PRIMARY KEY (`level_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `performance_scores` (
    `score_id` INTEGER NOT NULL AUTO_INCREMENT,
    `employee_id` INTEGER NOT NULL,
    `period` DATE NOT NULL,
    `total_score` DECIMAL(5, 2) NOT NULL,
    `level_id` INTEGER NULL,
    `calculated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `performance_scores_employee_id_period_idx`(`employee_id`, `period`),
    UNIQUE INDEX `performance_scores_employee_id_period_key`(`employee_id`, `period`),
    PRIMARY KEY (`score_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `score_details` (
    `detail_id` INTEGER NOT NULL AUTO_INCREMENT,
    `score_id` INTEGER NOT NULL,
    `kpi_id` INTEGER NOT NULL,
    `target_value` DECIMAL(14, 2) NOT NULL,
    `actual_value` DECIMAL(14, 2) NOT NULL,
    `achievement_pct` DECIMAL(6, 2) NOT NULL,
    `weight_percent` DECIMAL(5, 2) NOT NULL,
    `weighted_score` DECIMAL(6, 2) NOT NULL,

    PRIMARY KEY (`detail_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `log_id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NULL,
    `action` VARCHAR(30) NOT NULL,
    `entity_name` VARCHAR(50) NOT NULL,
    `entity_id` INTEGER NULL,
    `old_value` JSON NULL,
    `new_value` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`log_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `departments` ADD CONSTRAINT `departments_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `departments`(`department_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_department_id_fkey` FOREIGN KEY (`department_id`) REFERENCES `departments`(`department_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_position_id_fkey` FOREIGN KEY (`position_id`) REFERENCES `positions`(`position_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_manager_id_fkey` FOREIGN KEY (`manager_id`) REFERENCES `employees`(`employee_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_employee_id_fkey` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`employee_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `position_kpis` ADD CONSTRAINT `position_kpis_position_id_fkey` FOREIGN KEY (`position_id`) REFERENCES `positions`(`position_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `position_kpis` ADD CONSTRAINT `position_kpis_kpi_id_fkey` FOREIGN KEY (`kpi_id`) REFERENCES `kpi_definitions`(`kpi_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `targets` ADD CONSTRAINT `targets_employee_id_fkey` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`employee_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `targets` ADD CONSTRAINT `targets_kpi_id_fkey` FOREIGN KEY (`kpi_id`) REFERENCES `kpi_definitions`(`kpi_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `import_batches` ADD CONSTRAINT `import_batches_uploaded_by_fkey` FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `kpi_actuals` ADD CONSTRAINT `kpi_actuals_employee_id_fkey` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`employee_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `kpi_actuals` ADD CONSTRAINT `kpi_actuals_kpi_id_fkey` FOREIGN KEY (`kpi_id`) REFERENCES `kpi_definitions`(`kpi_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `kpi_actuals` ADD CONSTRAINT `kpi_actuals_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `import_batches`(`batch_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `performance_scores` ADD CONSTRAINT `performance_scores_employee_id_fkey` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`employee_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `performance_scores` ADD CONSTRAINT `performance_scores_level_id_fkey` FOREIGN KEY (`level_id`) REFERENCES `rating_levels`(`level_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `score_details` ADD CONSTRAINT `score_details_score_id_fkey` FOREIGN KEY (`score_id`) REFERENCES `performance_scores`(`score_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `score_details` ADD CONSTRAINT `score_details_kpi_id_fkey` FOREIGN KEY (`kpi_id`) REFERENCES `kpi_definitions`(`kpi_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;
