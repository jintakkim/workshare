ALTER TABLE leave_request ADD COLUMN leave_start TIME NULL, ADD COLUMN leave_end TIME NULL;
ALTER TABLE task_assignment ADD COLUMN leave_start TIME NULL, ADD COLUMN leave_end TIME NULL;
