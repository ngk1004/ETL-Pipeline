-- Schema for legacy customer source table
CREATE TABLE IF NOT EXISTS customers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  first_name VARCHAR(100),
  last_name VARCHAR(100),
  phone VARCHAR(50),
  company VARCHAR(200),
  created_at VARCHAR(50),
  updated_at VARCHAR(50),
  sync_status ENUM('pending', 'synced', 'failed') NOT NULL DEFAULT 'pending',
  last_synced_at DATETIME NULL,
  INDEX idx_sync_status (sync_status),
  INDEX idx_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
