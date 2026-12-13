-- Insert contracts
INSERT INTO contract (contract_code, contract_name, contract_type, contract_years)
VALUES 
    ('CAL113', 'Full Time Contract', 'Full Time', 5),
    ('CAL114', 'Part Time Contract', 'Part Time', 2)
ON CONFLICT (contract_code) DO NOTHING;

-- Insert provinces
INSERT INTO province (province_name, province_code, department)
VALUES 
    ('Gauteng', 'GP', 'Software Development'),
    ('Western Cape', 'WC', 'Auditing'),
    ('Free State', 'FS', 'Finance'),
    ('North West', 'NW', 'Human Resources')
ON CONFLICT (province_code) DO NOTHING;

-- Insert full-time employees with provincial registration
INSERT INTO fulltime_employee (emp_no, fullname, dob, contract_code, year_hired, provincial_registration)
SELECT '140010', ROW('Mr', 'John', 'Doe')::name_type, '1999-01-10', 'CAL113', 2010, ARRAY['NW']
WHERE NOT EXISTS (SELECT 1 FROM employee WHERE emp_no = '140010');

INSERT INTO fulltime_employee (emp_no, fullname, dob, contract_code, year_hired, provincial_registration)
SELECT '140015', ROW('Ms', 'Sarah', 'Smith')::name_type, '1997-05-25', 'CAL113', 2017, ARRAY['GP','NW']
WHERE NOT EXISTS (SELECT 1 FROM employee WHERE emp_no = '140015');

INSERT INTO fulltime_employee (emp_no, fullname, dob, contract_code, year_hired, provincial_registration)
SELECT '131120', ROW('Mrs', 'Emily', 'Johnson')::name_type, '1997-01-30', 'CAL113', 2020, ARRAY['FS']
WHERE NOT EXISTS (SELECT 1 FROM employee WHERE emp_no = '131120');

INSERT INTO fulltime_employee (emp_no, fullname, dob, contract_code, year_hired, provincial_registration)
SELECT '131140', ROW('Mr', 'David', 'Wilson')::name_type, '1998-02-20', 'CAL113', 2023, ARRAY['WC']
WHERE NOT EXISTS (SELECT 1 FROM employee WHERE emp_no = '131140');

-- Insert part-time employees with mentors
INSERT INTO parttime_employee (emp_no, fullname, dob, contract_code, year_hired, mentor)
SELECT '101122', ROW('Miss', 'Amy', 'Brown')::name_type, '2009-06-15', 'CAL114', 2022, ROW('Dr', 'Robert', 'Taylor')::mentor_name_type
WHERE NOT EXISTS (SELECT 1 FROM employee WHERE emp_no = '101122');

INSERT INTO parttime_employee (emp_no, fullname, dob, contract_code, year_hired, mentor)
SELECT '121101', ROW('Mr', 'James', 'Miller')::name_type, '2007-04-27', 'CAL114', 2021, ROW('Prof', 'Lisa', 'Anderson')::mentor_name_type
WHERE NOT EXISTS (SELECT 1 FROM employee WHERE emp_no = '121101');
