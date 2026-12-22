-- Keep existing values in place until the application migration has authenticated
-- every encrypted replacement. The conversion script changes rows atomically.
ALTER TABLE "employee_personal_info"
  ALTER COLUMN "birth_date" TYPE TEXT USING "birth_date"::TEXT;

ALTER TABLE "employee_personal_info"
  ADD COLUMN "is_encrypted" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "employee_personal_info"
  ADD CONSTRAINT "employee_personal_info_encrypted_format_check" CHECK (
    NOT "is_encrypted" OR (
      "birth_date" LIKE 'v1:%' AND "sex" LIKE 'v1:%' AND
      "civil_status" LIKE 'v1:%' AND "mobile_number" LIKE 'v1:%' AND
      "personal_email" LIKE 'v1:%' AND "home_address" LIKE 'v1:%' AND
      "sss_number" LIKE 'v1:%' AND "philhealth_number" LIKE 'v1:%' AND
      "pagibig_number" LIKE 'v1:%' AND "tin" LIKE 'v1:%' AND
      "bank_name" LIKE 'v1:%' AND "bank_account_number" LIKE 'v1:%'
    )
  );
