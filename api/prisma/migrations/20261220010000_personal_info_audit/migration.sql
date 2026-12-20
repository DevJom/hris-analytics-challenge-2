CREATE TABLE "personal_info_audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "viewer_id" INTEGER NOT NULL,
    "employee_id" INTEGER NOT NULL,
    "viewer_role" TEXT NOT NULL,
    "access_level" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "accessed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "personal_info_audit_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "personal_info_audit_logs_access_level_check" CHECK ("access_level" IN ('FULL', 'MASKED')),
    CONSTRAINT "personal_info_audit_logs_endpoint_check" CHECK ("endpoint" IN ('GET /employees', 'GET /employees/:id'))
);

CREATE INDEX "personal_info_audit_logs_viewer_id_accessed_at_idx"
    ON "personal_info_audit_logs"("viewer_id", "accessed_at");
CREATE INDEX "personal_info_audit_logs_employee_id_accessed_at_idx"
    ON "personal_info_audit_logs"("employee_id", "accessed_at");
CREATE INDEX "personal_info_audit_logs_accessed_at_idx"
    ON "personal_info_audit_logs"("accessed_at");
