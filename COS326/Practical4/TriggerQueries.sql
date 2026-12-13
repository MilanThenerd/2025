-- 1. INSERT into Fulltime with invalid contract code
-- Should trigger check_valid_contract and fail
INSERT INTO fulltime_employee (emp_no, fullname, dob, contract_code, year_hired, provincial_registration)
VALUES ('150001', ROW('Mr', 'Test', 'InvalidContract')::name_type, '1995-01-01', 'INVALID123', 2023, ARRAY['GP']::VARCHAR(2)[]);

-- 2. INSERT into Fulltime with invalid provincial code
-- Should trigger check_valid_provincial_registration and fail
INSERT INTO fulltime_employee (emp_no, fullname, dob, contract_code, year_hired, provincial_registration)
VALUES ('150002', ROW('Ms', 'Test', 'InvalidProvince')::name_type, '1995-02-02', 'CAL113', 2023, ARRAY['XX']::VARCHAR(2)[]);

-- 3. INSERT into Parttime with invalid contract code
-- Should trigger check_valid_contract and fail
INSERT INTO parttime_employee (emp_no, fullname, dob, contract_code, year_hired, mentor)
VALUES ('150003', ROW('Mrs', 'Test', 'InvalidContractPT')::name_type, '1995-03-03', 'INVALID456', 2023, ROW('Dr', 'Mentor', 'Test')::mentor_name_type);

-- 4. UPDATE Fulltime to invalid contract code
-- Should trigger check_valid_contract and fail
UPDATE fulltime_employee 
SET contract_code = 'INVALID789'
WHERE emp_no = '140010';

-- 5. UPDATE Fulltime to invalid provincial code
-- Should trigger check_valid_provincial_codes and fail
UPDATE fulltime_employee 
SET provincial_registration = ARRAY['YY']::VARCHAR(2)[]
WHERE emp_no = '140015';

-- 6. UPDATE Parttime to invalid contract code
-- Should trigger check_valid_contract and fail
UPDATE parttime_employee 
SET contract_code = 'INVALID000'
WHERE emp_no = '101122';

-- 7. DELETE from Fulltime (test audit_delete_fulltime)
-- Should succeed and create record in DeletedFullTime
DELETE FROM fulltime_employee 
WHERE emp_no = '131120';

-- Verify the deletion was audited
SELECT * FROM DeletedFullTime WHERE emp_no = '131120';

-- 8. DELETE from Parttime (test audit_delete_parttime)
-- Should succeed and create record in DeletedPartTime
DELETE FROM parttime_employee 
WHERE emp_no = '121101';

-- Verify the deletion was audited
SELECT * FROM DeletedPartTime WHERE emp_no = '121101';



SELECT * FROM DeletedPartTime