-- Seed 1,000 sample customers for local testing (represents legacy CRM data)
-- For full 50k scale test, run: node scripts/generate-seed.js

INSERT INTO customers (email, first_name, last_name, phone, company, created_at, updated_at, sync_status)
SELECT
  CONCAT('user', n, '@example.com'),
  CONCAT('First', n),
  CONCAT('Last', n),
  CONCAT('(', FLOOR(200 + RAND() * 800), ') ', FLOOR(100 + RAND() * 900), '-', FLOOR(1000 + RAND() * 9000)),
  CONCAT('Company ', (n % 200) + 1),
  DATE_FORMAT(DATE_SUB(NOW(), INTERVAL FLOOR(RAND() * 365) DAY), '%m/%d/%Y'),
  DATE_FORMAT(DATE_SUB(NOW(), INTERVAL FLOOR(RAND() * 30) DAY), '%Y-%m-%d'),
  'pending'
FROM (
  SELECT (@row := @row + 1) AS n
  FROM information_schema.columns a
  CROSS JOIN information_schema.columns b
  CROSS JOIN (SELECT @row := 0) r
  LIMIT 1000
) nums;
