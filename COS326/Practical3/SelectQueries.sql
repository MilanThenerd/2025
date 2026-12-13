-- -- 1
SELECT 
    employee_id,
    emp_no AS staffnumber,
    personFullNames(fullname) AS personfullnames,
    contract_code AS employeecontractcode,
    year_hired AS employeeyearhired,
    provincial_registration AS provincialregistration
FROM 
    fulltime_employee
WHERE 
    isLocatedAt(emp_no, 'NW')
ORDER BY 
    employee_id;


-- -- 2
SELECT * FROM fulltime_employee;
