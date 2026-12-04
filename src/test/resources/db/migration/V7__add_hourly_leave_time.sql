ALTER TABLE leave_request ADD COLUMN leave_start TIME;
ALTER TABLE leave_request ADD COLUMN leave_end TIME;
ALTER TABLE task_assignment ADD COLUMN leave_start TIME;
ALTER TABLE task_assignment ADD COLUMN leave_end TIME;
