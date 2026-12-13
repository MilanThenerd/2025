-- 1. SELECT statement to list details of all Employees working at North West province
SELECT 
    e.emp_no,
    personFullNames(e.fullname) AS full_name,
    e.dob,
    ageInYears(e.dob) AS age,
    e.contract_code,
    e.year_hired,
    durationOfEmployment(e.year_hired) AS years_employed,
    isLocatedAt(e.emp_no, 'NW') AS works_in_north_west
FROM employee e
WHERE isLocatedAt(e.emp_no, 'NW') = true
ORDER BY e.emp_no;

-- 2. SELECT statements to demonstrate hasValidProvincialCodes function
-- Test with valid 2-character provincial codes (should return true)
SELECT 
    hasValidProvincialCodes(ARRAY['GP', 'WC', 'FS']::VARCHAR(2)[]) AS test_valid_codes,
    'Expected: true' AS expected_result;

-- Test with invalid provincial codes (should return false)
SELECT 
    hasValidProvincialCodes(ARRAY['GP', 'XX', 'FS']::VARCHAR(2)[]) AS test_invalid_codes,
    'Expected: false' AS expected_result;

-- 3. SELECT statements to demonstrate hasDuplicateProvincialCodes function
-- Test with duplicate codes (should return true)
SELECT 
    hasDuplicateProvincialCodes(ARRAY['GP', 'WC', 'GP', 'FS']::VARCHAR(2)[]) AS test_duplicates,
    'Expected: true' AS expected_result;

-- Test with no duplicate codes (should return false)
SELECT 
    hasDuplicateProvincialCodes(ARRAY['GP', 'WC', 'FS', 'NW']::VARCHAR(2)[]) AS test_no_duplicates,
    'Expected: false' AS expected_result;