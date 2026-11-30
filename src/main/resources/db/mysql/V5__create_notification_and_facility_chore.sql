CREATE TABLE push_subscription (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    endpoint VARCHAR(700) NOT NULL,
    p256dh VARCHAR(120) NOT NULL,
    auth VARCHAR(60) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT uq_push_subscription_endpoint UNIQUE (endpoint),
    CONSTRAINT fk_push_subscription_employee FOREIGN KEY (employee_id) REFERENCES employee (id)
);

CREATE INDEX idx_push_subscription_employee ON push_subscription (employee_id);

CREATE TABLE notification_setting (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    type VARCHAR(40) NOT NULL,
    enabled BOOLEAN NOT NULL,
    CONSTRAINT uq_notification_setting_type UNIQUE (type)
);

CREATE TABLE vapid_key (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    public_key VARCHAR(120) NOT NULL,
    private_key VARCHAR(300) NOT NULL
);

CREATE TABLE facility_chore_completion (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    work_date DATE NOT NULL,
    chore VARCHAR(40) NOT NULL,
    employee_id BIGINT NOT NULL,
    employee_name VARCHAR(30) NOT NULL,
    completed_at DATETIME(6) NOT NULL,
    CONSTRAINT uq_facility_chore_completion_day UNIQUE (work_date, chore)
);
