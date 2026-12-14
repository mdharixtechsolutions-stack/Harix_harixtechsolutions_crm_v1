-- =========================================================================
-- Harix Tech Solutions CRM - Production MySQL Database Schema & Migrations
-- Target Database: MySQL 8.0+ / MariaDB 10.5+
-- =========================================================================

CREATE DATABASE IF NOT EXISTS `harix_crm_db` 
  DEFAULT CHARACTER SET utf8mb4 
  COLLATE utf8mb4_unicode_ci;

USE `harix_crm_db`;

-- Generic persistent documents for CRM screens that keep flexible records.
CREATE TABLE IF NOT EXISTS `app_state` (
  `collection` VARCHAR(64) NOT NULL PRIMARY KEY,
  `data` JSON NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Master catalog records are stored as normalized rows, not demo JSON blobs.
CREATE TABLE IF NOT EXISTS `software_catalog_groups` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `group_name` VARCHAR(128) NOT NULL UNIQUE,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `software_catalog_types` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `group_id` VARCHAR(64) NOT NULL,
  `type_name` VARCHAR(128) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_software_group_type` (`group_id`, `type_name`),
  CONSTRAINT `fk_software_type_group` FOREIGN KEY (`group_id`) REFERENCES `software_catalog_groups` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `product_catalog` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `product_code` VARCHAR(64) NOT NULL UNIQUE,
  `product_name` VARCHAR(191) NOT NULL UNIQUE,
  `category` VARCHAR(128) NOT NULL,
  `software_group` VARCHAR(128) DEFAULT NULL,
  `software_type_id` VARCHAR(64) DEFAULT NULL,
  `base_price` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `default_amc` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `default_amc_type` ENUM('amount', 'percentage') NOT NULL DEFAULT 'percentage',
  `description` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_product_category` (`category`),
  INDEX `idx_product_software_type` (`software_type_id`),
  CONSTRAINT `fk_product_software_type` FOREIGN KEY (`software_type_id`) REFERENCES `software_catalog_types` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `service_catalog` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `service_code` VARCHAR(64) NOT NULL UNIQUE,
  `service_name` VARCHAR(191) NOT NULL UNIQUE,
  `description` TEXT DEFAULT NULL,
  `terms` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_service_name` (`service_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- HRMS attendance records (one employee record per work date)
CREATE TABLE IF NOT EXISTS `attendance_records` (
  `id` VARCHAR(96) NOT NULL PRIMARY KEY,
  `employee_id` VARCHAR(96) NOT NULL,
  `employee_name` VARCHAR(128) NOT NULL,
  `work_date` DATE NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'Present',
  `clock_in` VARCHAR(32) DEFAULT NULL,
  `clock_out` VARCHAR(32) DEFAULT NULL,
  `work_hours` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `latitude` DECIMAL(10,7) DEFAULT NULL,
  `longitude` DECIMAL(10,7) DEFAULT NULL,
  `location_accuracy` DECIMAL(7,2) DEFAULT NULL,
  `location_address` TEXT DEFAULT NULL,
  `is_late` TINYINT(1) NOT NULL DEFAULT 0,
  `record_data` JSON NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_attendance_employee_date` (`employee_id`, `work_date`),
  INDEX `idx_attendance_date_status` (`work_date`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 1. USERS & AUTHENTICATION TABLE
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `emp_code` VARCHAR(32) NOT NULL UNIQUE,
  `username` VARCHAR(64) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `name` VARCHAR(128) NOT NULL,
  `email` VARCHAR(128) NOT NULL UNIQUE,
  `phone` VARCHAR(32) DEFAULT NULL,
  `role` VARCHAR(64) NOT NULL DEFAULT 'Developer',
  `department` VARCHAR(64) NOT NULL DEFAULT 'Engineering',
  `designation` VARCHAR(128) NOT NULL,
  `avatar_url` TEXT DEFAULT NULL,
  `status` ENUM('Active', 'Inactive', 'Suspended') NOT NULL DEFAULT 'Active',
  `permissions` JSON DEFAULT NULL,
  `profile_data` JSON DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_users_role` (`role`),
  INDEX `idx_users_department` (`department`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- HRMS leave applications and review history. Employee names/departments are snapshots for audit history.
CREATE TABLE IF NOT EXISTS `leave_requests` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `employee_id` VARCHAR(64) NOT NULL,
  `employee_name` VARCHAR(128) NOT NULL,
  `department` VARCHAR(64) DEFAULT NULL,
  `leave_type` VARCHAR(40) NOT NULL,
  `start_date` DATE NOT NULL,
  `end_date` DATE NOT NULL,
  `days` SMALLINT UNSIGNED NOT NULL,
  `reason` TEXT NOT NULL,
  `status` ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  `applied_on` DATE NOT NULL,
  `reviewed_by` VARCHAR(64) DEFAULT NULL,
  `reviewed_at` DATETIME DEFAULT NULL,
  `review_note` VARCHAR(500) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_leave_employee_dates` (`employee_id`, `start_date`, `end_date`),
  INDEX `idx_leave_status_applied` (`status`, `applied_on`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Approved short permissions used for hourly payroll deductions.
CREATE TABLE IF NOT EXISTS `hrms_permission_logs` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `employee_id` VARCHAR(64) NOT NULL,
  `permission_date` DATE NOT NULL,
  `hours` DECIMAL(4,2) NOT NULL,
  `reason` VARCHAR(500) NOT NULL,
  `recorded_by` VARCHAR(64) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_permission_employee_date` (`employee_id`, `permission_date`),
  CONSTRAINT `fk_permission_employee` FOREIGN KEY (`employee_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Saved monthly payroll calculation snapshots; recalculable until payroll is paid.
CREATE TABLE IF NOT EXISTS `hrms_payroll_runs` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `employee_id` VARCHAR(64) NOT NULL,
  `payroll_month` TINYINT UNSIGNED NOT NULL,
  `payroll_year` SMALLINT UNSIGNED NOT NULL,
  `basic_salary` DECIMAL(12,2) NOT NULL,
  `payable_days` DECIMAL(5,2) NOT NULL,
  `permission_hours` DECIMAL(6,2) NOT NULL DEFAULT 0,
  `permission_deduction` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `net_salary` DECIMAL(12,2) NOT NULL,
  `calculation_data` JSON NOT NULL,
  `saved_by` VARCHAR(64) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_payroll_employee_period` (`employee_id`, `payroll_year`, `payroll_month`),
  INDEX `idx_payroll_period` (`payroll_year`, `payroll_month`),
  CONSTRAINT `fk_payroll_employee` FOREIGN KEY (`employee_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. BIOMETRIC & GEO-SELFIE ATTENDANCE RECORDS
CREATE TABLE IF NOT EXISTS `attendance` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(64) NOT NULL,
  `emp_code` VARCHAR(32) NOT NULL,
  `employee_name` VARCHAR(128) NOT NULL,
  `punch_date` DATE NOT NULL,
  `clock_in` VARCHAR(32) NOT NULL,
  `clock_out` VARCHAR(32) DEFAULT NULL,
  `work_hours` DECIMAL(4,2) DEFAULT 8.50,
  `status` ENUM('Present', 'Absent', 'Half Day', 'On Leave', 'Late') NOT NULL DEFAULT 'Present',
  `selfie_url` LONGTEXT DEFAULT NULL,
  `latitude` DECIMAL(10,6) DEFAULT 13.006700,
  `longitude` DECIMAL(10,6) DEFAULT 80.202400,
  `geo_address` VARCHAR(255) DEFAULT 'Harix Tech Park, Guindy, Chennai',
  `is_late` TINYINT(1) NOT NULL DEFAULT 0,
  `verified_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_user_daily_punch` (`user_id`, `punch_date`),
  INDEX `idx_att_date` (`punch_date`),
  INDEX `idx_att_emp_code` (`emp_code`),
  CONSTRAINT `fk_attendance_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. CRM ENQUIRIES & SALES PIPELINE
CREATE TABLE IF NOT EXISTS `enquiries` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `enquiry_no` VARCHAR(32) NOT NULL UNIQUE,
  `company_name` VARCHAR(191) NOT NULL,
  `customer_name` VARCHAR(128) NOT NULL,
  `phone` VARCHAR(32) NOT NULL,
  `email` VARCHAR(128) DEFAULT NULL,
  `state` VARCHAR(64) NOT NULL DEFAULT 'Tamil Nadu',
  `district` VARCHAR(64) NOT NULL DEFAULT 'Chennai',
  `area` VARCHAR(128) DEFAULT NULL,
  `interested_product` VARCHAR(128) NOT NULL DEFAULT 'Enterprise ERP',
  `product_catalog_id` VARCHAR(64) DEFAULT NULL,
  `product_category` VARCHAR(64) DEFAULT NULL,
  `source` VARCHAR(191) NOT NULL DEFAULT 'Website / Inbound',
  `status` VARCHAR(32) NOT NULL DEFAULT 'New',
  `priority` ENUM('Low', 'Medium', 'High', 'Urgent') NOT NULL DEFAULT 'Medium',
  `quote_amount` DECIMAL(12,2) DEFAULT 0.00,
  `assigned_to_id` VARCHAR(64) DEFAULT NULL,
  `assigned_to_name` VARCHAR(128) DEFAULT NULL,
  `next_follow_up_date` DATE DEFAULT NULL,
  `enquiry_date` DATE DEFAULT NULL,
  `payload` JSON DEFAULT NULL,
  `notes` TEXT DEFAULT NULL,
  `converted_customer_id` VARCHAR(64) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_enq_status` (`status`),
  INDEX `idx_enq_phone` (`phone`),
  INDEX `idx_enq_company` (`company_name`),
  INDEX `idx_enq_assigned` (`assigned_to_id`),
  INDEX `idx_enq_product_catalog` (`product_catalog_id`),
  CONSTRAINT `fk_enquiry_product_catalog` FOREIGN KEY (`product_catalog_id`) REFERENCES `product_catalog` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. CUSTOMERS & CLIENT DIRECTORY
CREATE TABLE IF NOT EXISTS `customers` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `customer_id` VARCHAR(32) NOT NULL UNIQUE,
  `company_name` VARCHAR(191) NOT NULL,
  `name` VARCHAR(128) NOT NULL,
  `phone` VARCHAR(32) NOT NULL,
  `email` VARCHAR(128) DEFAULT NULL,
  `address` TEXT DEFAULT NULL,
  `city` VARCHAR(64) NOT NULL DEFAULT 'Chennai',
  `state` VARCHAR(64) NOT NULL DEFAULT 'Tamil Nadu',
  `pincode` VARCHAR(16) DEFAULT '600001',
  `gstin` VARCHAR(32) DEFAULT NULL,
  `pan` VARCHAR(32) DEFAULT NULL,
  `active_products` JSON DEFAULT NULL,
  `total_orders_value` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `pending_outstanding` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `amc_due_amount` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `amc_status` ENUM('Active', 'Expiring Soon', 'Expired', 'None') NOT NULL DEFAULT 'Active',
  `status` ENUM('Active', 'Inactive', 'Overdue', 'Suspended') NOT NULL DEFAULT 'Active',
  `origin_enquiry_id` VARCHAR(64) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_cust_status` (`status`),
  INDEX `idx_cust_phone` (`phone`),
  INDEX `idx_cust_company` (`company_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. AMC CONTRACTS (ANNUAL MAINTENANCE CONTRACTS)
CREATE TABLE IF NOT EXISTS `amc_contracts` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `contract_no` VARCHAR(32) NOT NULL UNIQUE,
  `customer_id` VARCHAR(64) NOT NULL,
  `company_name` VARCHAR(191) NOT NULL,
  `product_name` VARCHAR(128) NOT NULL,
  `start_date` DATE NOT NULL,
  `end_date` DATE NOT NULL,
  `annual_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `due_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `status` ENUM('Active', 'Expiring Soon', 'Expired', 'Renewed') NOT NULL DEFAULT 'Active',
  `sla_tier` ENUM('Standard', 'Gold', 'Platinum 24x7') NOT NULL DEFAULT 'Platinum 24x7',
  `notes` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_amc_dates` (`start_date`, `end_date`),
  INDEX `idx_amc_status` (`status`),
  CONSTRAINT `fk_amc_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `amc_service_logs` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `contract_id` VARCHAR(64) NOT NULL,
  `service_date` DATE NOT NULL,
  `technician` VARCHAR(128) NOT NULL,
  `service_type` VARCHAR(128) NOT NULL DEFAULT 'Preventive Service',
  `notes` TEXT NOT NULL,
  `status` ENUM('Completed', 'In Progress', 'Cancelled') NOT NULL DEFAULT 'Completed',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_amc_service_contract_date` (`contract_id`, `service_date`),
  CONSTRAINT `fk_amc_service_contract` FOREIGN KEY (`contract_id`) REFERENCES `amc_contracts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. TASKS & TECHNICAL WORK ORDERS
CREATE TABLE IF NOT EXISTS `tasks` (  
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `task_code` VARCHAR(32) NOT NULL UNIQUE,
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT DEFAULT NULL,
  `category` ENUM('Bug Fix', 'Feature Development', 'Server / Deployment', 'Client Support', 'AMC Maintenance', 'Code Review') NOT NULL DEFAULT 'Feature Development',
  `priority` ENUM('Low', 'Medium', 'High', 'Urgent') NOT NULL DEFAULT 'Medium',
  `status` ENUM('Pending', 'In Progress', 'Testing / QA', 'Completed', 'Delayed') NOT NULL DEFAULT 'Pending',
  `assigned_to_id` VARCHAR(64) DEFAULT NULL,
  `assigned_to_name` VARCHAR(128) NOT NULL,
  `related_client_id` VARCHAR(64) DEFAULT NULL,
  `related_client_name` VARCHAR(191) DEFAULT NULL,
  `deadline` DATE NOT NULL,
  `estimated_hours` DECIMAL(5,2) DEFAULT 8.00,
  `logged_hours` DECIMAL(5,2) DEFAULT 0.00,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_task_status` (`status`),
  INDEX `idx_task_deadline` (`deadline`),
  INDEX `idx_task_assigned` (`assigned_to_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. ACCOUNTS & FINANCIAL LEDGERS
CREATE TABLE IF NOT EXISTS `ledgers` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `ledger_name` VARCHAR(191) NOT NULL UNIQUE,
  `group_name` VARCHAR(64) NOT NULL,
  `account_type` ENUM('Asset', 'Liability', 'Income', 'Expense', 'Bank', 'Cash') NOT NULL,
  `opening_balance` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `balance_type` ENUM('Dr', 'Cr') NOT NULL DEFAULT 'Dr',
  `current_balance` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `contact_person` VARCHAR(128) DEFAULT NULL,
  `phone` VARCHAR(32) DEFAULT NULL,
  `email` VARCHAR(128) DEFAULT NULL,
  `status` ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_ledger_group` (`group_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. ACCOUNTING VOUCHERS (DAY BOOK TRANSACTIONS)
CREATE TABLE IF NOT EXISTS `vouchers` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `voucher_no` VARCHAR(32) NOT NULL UNIQUE,
  `voucher_type` ENUM('Receipt', 'Payment', 'Sales', 'Purchase', 'Journal', 'Contra') NOT NULL,
  `date` DATE NOT NULL,
  `debit_ledger` VARCHAR(191) NOT NULL,
  `credit_ledger` VARCHAR(191) NOT NULL,
  `amount` DECIMAL(14,2) NOT NULL,
  `narration` TEXT DEFAULT NULL,
  `reference_no` VARCHAR(64) DEFAULT NULL,
  `created_by` VARCHAR(128) DEFAULT 'System Admin',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_voucher_date` (`date`),
  INDEX `idx_voucher_type` (`voucher_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
