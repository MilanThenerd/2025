-- Drop all objects in the correct order
DROP TABLE IF EXISTS DeletedFullTime CASCADE;
DROP TABLE IF EXISTS DeletedPartTime CASCADE;
DROP FUNCTION IF EXISTS personFullNames(name_type) CASCADE;
DROP FUNCTION IF EXISTS mentorFullNames(mentor_name_type) CASCADE;
DROP FUNCTION IF EXISTS ageInYears(DATE) CASCADE;
DROP FUNCTION IF EXISTS isLocatedAt(INT, VARCHAR(2)) CASCADE;  -- Fixed signature
DROP FUNCTION IF EXISTS durationOfEmployment(INT) CASCADE;

DROP TABLE IF EXISTS parttime_employee CASCADE;
DROP TABLE IF EXISTS fulltime_employee CASCADE;
DROP TABLE IF EXISTS employee CASCADE;
DROP TABLE IF EXISTS contract CASCADE;
DROP TABLE IF EXISTS province CASCADE;

DROP SEQUENCE IF EXISTS emp_seq CASCADE;
DROP SEQUENCE IF EXISTS employee_index_seq CASCADE;
DROP SEQUENCE IF EXISTS contract_seq CASCADE;
DROP SEQUENCE IF EXISTS province_seq CASCADE;

DROP TYPE IF EXISTS mentor_name_type CASCADE;
DROP TYPE IF EXISTS name_type CASCADE;
DROP TYPE IF EXISTS mentor_title_enum CASCADE;
DROP TYPE IF EXISTS title_enum CASCADE;

DROP DOMAIN IF EXISTS emp_no_dom CASCADE;
DROP DOMAIN IF EXISTS contract_code_dom CASCADE;
DROP DOMAIN IF EXISTS year_dom CASCADE;

-- Now recreate everything
CREATE TYPE title_enum AS ENUM ('Ms', 'Mev', 'Miss', 'Mrs', 'Mr', 'Mm');

CREATE TYPE mentor_title_enum AS ENUM ('Ms', 'Mev', 'Miss', 'Mrs', 'Mr', 'Mm', 'Dr', 'Prof');

CREATE DOMAIN emp_no_dom AS CHAR(6)
    CHECK (VALUE ~ '^[0-9]{6}$');

CREATE DOMAIN contract_code_dom AS VARCHAR(10)
    CHECK (VALUE ~ '^CAL[0-9]{3}$');

CREATE DOMAIN year_dom AS INT
    CHECK (VALUE >= 1900 AND VALUE <= EXTRACT(YEAR FROM CURRENT_DATE));

CREATE TYPE name_type AS (
    title     title_enum,
    firstname TEXT,
    surname   TEXT
);

CREATE TYPE mentor_name_type AS (
    title     mentor_title_enum,
    firstname TEXT,
    surname   TEXT
);

CREATE SEQUENCE IF NOT EXISTS emp_seq START 100001;
ALTER SEQUENCE emp_seq RESTART WITH 100001;

CREATE SEQUENCE IF NOT EXISTS employee_index_seq START 1;
ALTER SEQUENCE employee_index_seq RESTART WITH 1;

CREATE SEQUENCE IF NOT EXISTS contract_seq START 2001;
ALTER SEQUENCE contract_seq RESTART WITH 2001;

CREATE SEQUENCE IF NOT EXISTS province_seq START 301;
ALTER SEQUENCE province_seq RESTART WITH 301;

CREATE TABLE contract (
    contract_id   INT PRIMARY KEY DEFAULT nextval('contract_seq'),
    contract_code contract_code_dom UNIQUE NOT NULL,
    contract_name TEXT NOT NULL,
    contract_type TEXT NOT NULL,
    contract_years INT NOT NULL
);

CREATE TABLE province (
    province_id   INT PRIMARY KEY DEFAULT nextval('province_seq'),
    province_name TEXT NOT NULL,
    province_code VARCHAR(10) UNIQUE NOT NULL,
    department    TEXT NOT NULL
);

CREATE TABLE employee (
    emp_no        INT PRIMARY KEY DEFAULT nextval('emp_seq')::INT,
    employee_id   INT UNIQUE DEFAULT nextval('employee_index_seq'),
    fullname      name_type NOT NULL,
    dob           DATE NOT NULL,
    contract_code contract_code_dom REFERENCES contract(contract_code),
    year_hired    year_dom NOT NULL
);

CREATE TABLE fulltime_employee (
    provincial_registration VARCHAR(2)[]
) INHERITS (employee);

CREATE TABLE parttime_employee (
    mentor mentor_name_type NOT NULL
) INHERITS (employee);

-- Create audit tables (moved after main tables)
CREATE TABLE DeletedFullTime (
    emp_no INT PRIMARY KEY,
    employee_id INT,
    fullname name_type NOT NULL,
    dob DATE NOT NULL,
    contract_code contract_code_dom,
    year_hired year_dom NOT NULL,
    provincial_registration VARCHAR(2)[],
    deletion_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_by TEXT DEFAULT CURRENT_USER
);

CREATE TABLE DeletedPartTime (
    emp_no INT PRIMARY KEY,
    employee_id INT,
    fullname name_type NOT NULL,
    dob DATE NOT NULL,
    contract_code contract_code_dom,
    year_hired year_dom NOT NULL,
    mentor mentor_name_type NOT NULL,
    deletion_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_by TEXT DEFAULT CURRENT_USER
);

-- Create functions
CREATE OR REPLACE FUNCTION personFullNames(n name_type)
RETURNS TEXT AS $$
BEGIN
    RETURN n.title || ' ' || n.firstname || ' ' || n.surname;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION mentorFullNames(m mentor_name_type)
RETURNS TEXT AS $$
BEGIN
    RETURN m.title || ' ' || m.firstname || ' ' || m.surname;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION ageInYears(birthdate DATE)
RETURNS TEXT AS $$
BEGIN
    RETURN (EXTRACT(YEAR FROM age(CURRENT_DATE, birthdate)))::TEXT || ' years';
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION isLocatedAt(emp_no INT, prov_code VARCHAR(2))
RETURNS BOOLEAN AS $$
DECLARE
    prov_codes VARCHAR(2)[];
BEGIN
    SELECT provincial_registration INTO prov_codes
    FROM fulltime_employee
    WHERE fulltime_employee.emp_no = isLocatedAt.emp_no;
    
    RETURN prov_code = ANY(prov_codes);
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION durationOfEmployment(year_hired INT)
RETURNS INT AS $$
BEGIN
    RETURN EXTRACT(YEAR FROM CURRENT_DATE)::INT - year_hired;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION isValidProvincialCode(prov_code VARCHAR(2))
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM province WHERE province_code = prov_code
    );
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION hasValidProvincialCodes(prov_codes VARCHAR(2)[])
RETURNS BOOLEAN AS $$
DECLARE
    prov_code VARCHAR(2);
BEGIN
    IF prov_codes IS NULL THEN
        RETURN TRUE;
    END IF;
    
    FOREACH prov_code IN ARRAY prov_codes
    LOOP
        IF NOT isValidProvincialCode(prov_code) THEN
            RETURN FALSE;
        END IF;
    END LOOP;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION hasDuplicateProvincialCodes(prov_codes VARCHAR(2)[])
RETURNS BOOLEAN AS $$
DECLARE
    i INT;
    j INT;
    outer_code VARCHAR(2);
    inner_code VARCHAR(2);
BEGIN
    IF prov_codes IS NULL OR array_length(prov_codes, 1) <= 1 THEN
        RETURN FALSE;
    END IF;
    
    FOR i IN 1..array_length(prov_codes, 1) - 1
    LOOP
        outer_code := prov_codes[i];
        FOR j IN i + 1..array_length(prov_codes, 1)
        LOOP
            inner_code := prov_codes[j];
            IF outer_code = inner_code THEN
                RETURN TRUE;
            END IF;
        END LOOP;
    END LOOP;
    
    RETURN FALSE;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION isValidEmployeeNumber(emp_no INT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM employee WHERE employee.emp_no = isValidEmployeeNumber.emp_no
    );
END;
$$ LANGUAGE plpgsql;

-- Create trigger procedures
CREATE OR REPLACE FUNCTION check_valid_contract_code()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.contract_code IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM contract WHERE contract_code = NEW.contract_code
    ) THEN
        RAISE EXCEPTION 'Invalid contract code: %', NEW.contract_code;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION check_valid_provincial_codes()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if provincial codes are valid
    IF NOT hasValidProvincialCodes(NEW.provincial_registration) THEN
        RAISE EXCEPTION 'Invalid provincial code(s) found in provincial_registration array';
    END IF;
    
    -- Check for duplicate provincial codes
    IF hasDuplicateProvincialCodes(NEW.provincial_registration) THEN
        RAISE EXCEPTION 'Duplicate provincial codes found in provincial_registration array';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION record_delete_fulltime()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO DeletedFullTime (emp_no, employee_id, fullname, dob, contract_code, year_hired, provincial_registration)
    VALUES (OLD.emp_no, OLD.employee_id, OLD.fullname, OLD.dob, OLD.contract_code, OLD.year_hired, OLD.provincial_registration);
    
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION record_delete_parttime()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO DeletedPartTime (emp_no, employee_id, fullname, dob, contract_code, year_hired, mentor)
    VALUES (OLD.emp_no, OLD.employee_id, OLD.fullname, OLD.dob, OLD.contract_code, OLD.year_hired, OLD.mentor);
    
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

-- Create triggers
CREATE TRIGGER check_valid_contract
    BEFORE INSERT OR UPDATE ON employee
    FOR EACH ROW
    EXECUTE FUNCTION check_valid_contract_code();

CREATE TRIGGER check_valid_contract_fulltime
    BEFORE INSERT OR UPDATE ON fulltime_employee
    FOR EACH ROW
    EXECUTE FUNCTION check_valid_contract_code();

CREATE TRIGGER check_valid_contract_parttime
    BEFORE INSERT OR UPDATE ON parttime_employee
    FOR EACH ROW
    EXECUTE FUNCTION check_valid_contract_code();

CREATE TRIGGER check_valid_provincial_registration
    BEFORE INSERT OR UPDATE ON fulltime_employee
    FOR EACH ROW
    EXECUTE FUNCTION check_valid_provincial_codes();

CREATE TRIGGER audit_delete_fulltime
    BEFORE DELETE ON fulltime_employee
    FOR EACH ROW
    EXECUTE FUNCTION record_delete_fulltime();

CREATE TRIGGER audit_delete_parttime
    BEFORE DELETE ON parttime_employee
    FOR EACH ROW
    EXECUTE FUNCTION record_delete_parttime();