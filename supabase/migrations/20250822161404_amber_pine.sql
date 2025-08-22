/*
  # Appointment Booking System Enhancement

  This migration transforms MediQueue from a simple token system to a comprehensive 
  appointment management system with dual-mode support (walk-in + scheduled appointments).

  ## New Features
  1. Advanced doctor profiles with availability management
  2. Time slot-based appointment booking
  3. Department-doctor relationships
  4. Dual-mode token system (walk-in + appointments)
  5. Conflict prevention and smart scheduling

  ## Changes Made
  1. Enhanced doctors table with detailed profiles
  2. New appointment_slots table for time-based booking
  3. Updated visits table to support both modes
  4. New doctor_availability table for schedule management
  5. Enhanced departments with better organization
*/

-- Update doctors table with enhanced profile information
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS photo_url text;
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS degree text;
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS bio text;
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS languages text[] DEFAULT ARRAY['English'];
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS rating numeric(3,2) DEFAULT 4.5;
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS total_reviews integer DEFAULT 0;
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS department_id uuid;

-- Add foreign key constraint for department
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'doctors_department_id_fkey'
  ) THEN
    ALTER TABLE doctors ADD CONSTRAINT doctors_department_id_fkey 
    FOREIGN KEY (department_id) REFERENCES departments(id);
  END IF;
END $$;

-- Create doctor_availability table for managing schedules
CREATE TABLE IF NOT EXISTS doctor_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  day_of_week integer NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6), -- 0=Sunday, 6=Saturday
  start_time time NOT NULL,
  end_time time NOT NULL,
  break_start_time time,
  break_end_time time,
  is_available boolean DEFAULT true,
  max_appointments_per_hour integer DEFAULT 4,
  appointment_duration_minutes integer DEFAULT 15,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(doctor_id, day_of_week, start_time, end_time)
);

-- Create appointment_slots table for time-based bookings
CREATE TABLE IF NOT EXISTS appointment_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  appointment_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  is_booked boolean DEFAULT false,
  visit_id uuid REFERENCES visits(id) ON DELETE SET NULL,
  slot_type text DEFAULT 'appointment' CHECK (slot_type IN ('appointment', 'emergency', 'follow_up')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(doctor_id, appointment_date, start_time)
);

-- Create doctor_leaves table for managing holidays and leaves
CREATE TABLE IF NOT EXISTS doctor_leaves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  leave_date date NOT NULL,
  leave_type text DEFAULT 'personal' CHECK (leave_type IN ('personal', 'medical', 'holiday', 'conference')),
  reason text,
  is_full_day boolean DEFAULT true,
  start_time time,
  end_time time,
  created_at timestamptz DEFAULT now(),
  UNIQUE(doctor_id, leave_date)
);

-- Update visits table to support appointment booking
ALTER TABLE visits ADD COLUMN IF NOT EXISTS appointment_type text DEFAULT 'walk_in' CHECK (appointment_type IN ('walk_in', 'appointment', 'emergency'));
ALTER TABLE visits ADD COLUMN IF NOT EXISTS appointment_slot_id uuid REFERENCES appointment_slots(id) ON DELETE SET NULL;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS scheduled_time timestamptz;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS booking_source text DEFAULT 'walk_in' CHECK (booking_source IN ('walk_in', 'online', 'phone', 'admin'));
ALTER TABLE visits ADD COLUMN IF NOT EXISTS patient_notes text;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS priority_level text DEFAULT 'normal' CHECK (priority_level IN ('low', 'normal', 'high', 'urgent'));

-- Create appointment_reminders table
CREATE TABLE IF NOT EXISTS appointment_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id uuid NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
  reminder_type text NOT NULL CHECK (reminder_type IN ('sms', 'email', 'whatsapp', 'call')),
  reminder_time timestamptz NOT NULL,
  is_sent boolean DEFAULT false,
  sent_at timestamptz,
  message_content text,
  created_at timestamptz DEFAULT now()
);

-- Create doctor_reviews table for patient feedback
CREATE TABLE IF NOT EXISTS doctor_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  visit_id uuid REFERENCES visits(id) ON DELETE SET NULL,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review_text text,
  is_anonymous boolean DEFAULT false,
  is_verified boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE(doctor_id, patient_id, visit_id)
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_doctor_availability_doctor_day ON doctor_availability(doctor_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_appointment_slots_doctor_date ON appointment_slots(doctor_id, appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointment_slots_date_time ON appointment_slots(appointment_date, start_time);
CREATE INDEX IF NOT EXISTS idx_doctor_leaves_doctor_date ON doctor_leaves(doctor_id, leave_date);
CREATE INDEX IF NOT EXISTS idx_visits_appointment_type ON visits(appointment_type);
CREATE INDEX IF NOT EXISTS idx_visits_scheduled_time ON visits(scheduled_time);
CREATE INDEX IF NOT EXISTS idx_appointment_reminders_time ON appointment_reminders(reminder_time, is_sent);
CREATE INDEX IF NOT EXISTS idx_doctor_reviews_doctor_rating ON doctor_reviews(doctor_id, rating);

-- Enable RLS on new tables
ALTER TABLE doctor_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_reviews ENABLE ROW LEVEL SECURITY;

-- RLS Policies for doctor_availability
CREATE POLICY "Public can read doctor availability"
  ON doctor_availability
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Authenticated users can manage doctor availability"
  ON doctor_availability
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies for appointment_slots
CREATE POLICY "Public can read available appointment slots"
  ON appointment_slots
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can book appointment slots"
  ON appointment_slots
  FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can manage appointment slots"
  ON appointment_slots
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies for doctor_leaves
CREATE POLICY "Public can read doctor leaves for availability"
  ON doctor_leaves
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Authenticated users can manage doctor leaves"
  ON doctor_leaves
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies for appointment_reminders
CREATE POLICY "Authenticated users can manage appointment reminders"
  ON appointment_reminders
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies for doctor_reviews
CREATE POLICY "Public can read doctor reviews"
  ON doctor_reviews
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can create doctor reviews"
  ON doctor_reviews
  FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Authenticated users can manage doctor reviews"
  ON doctor_reviews
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Create triggers for updated_at columns
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Add triggers for new tables
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_doctor_availability_updated_at') THEN
    CREATE TRIGGER update_doctor_availability_updated_at
      BEFORE UPDATE ON doctor_availability
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_appointment_slots_updated_at') THEN
    CREATE TRIGGER update_appointment_slots_updated_at
      BEFORE UPDATE ON appointment_slots
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

-- Insert default doctor availability for existing doctors
INSERT INTO doctor_availability (doctor_id, day_of_week, start_time, end_time, max_appointments_per_hour, appointment_duration_minutes)
SELECT 
  d.id,
  generate_series(1, 5) as day_of_week, -- Monday to Friday
  '09:00'::time as start_time,
  '17:00'::time as end_time,
  4 as max_appointments_per_hour,
  15 as appointment_duration_minutes
FROM doctors d
WHERE d.status = 'active'
ON CONFLICT (doctor_id, day_of_week, start_time, end_time) DO NOTHING;

-- Update existing doctors with department assignments
DO $$
DECLARE
  general_dept_id uuid;
  cardiology_dept_id uuid;
  orthopedics_dept_id uuid;
  pediatrics_dept_id uuid;
BEGIN
  -- Get department IDs
  SELECT id INTO general_dept_id FROM departments WHERE name = 'general' LIMIT 1;
  SELECT id INTO cardiology_dept_id FROM departments WHERE name = 'cardiology' LIMIT 1;
  SELECT id INTO orthopedics_dept_id FROM departments WHERE name = 'orthopedics' LIMIT 1;
  SELECT id INTO pediatrics_dept_id FROM departments WHERE name = 'pediatrics' LIMIT 1;
  
  -- Assign doctors to departments based on specialization
  UPDATE doctors SET department_id = general_dept_id WHERE specialization = 'general' AND department_id IS NULL;
  UPDATE doctors SET department_id = cardiology_dept_id WHERE specialization = 'cardiology' AND department_id IS NULL;
  UPDATE doctors SET department_id = orthopedics_dept_id WHERE specialization = 'orthopedics' AND department_id IS NULL;
  UPDATE doctors SET department_id = pediatrics_dept_id WHERE specialization = 'pediatrics' AND department_id IS NULL;
END $$;

-- Create function to generate appointment slots for a doctor
CREATE OR REPLACE FUNCTION generate_appointment_slots(
  p_doctor_id uuid,
  p_date date,
  p_force_regenerate boolean DEFAULT false
)
RETURNS integer AS $$
DECLARE
  availability_record RECORD;
  slot_start_time time;
  slot_end_time time;
  slot_duration interval;
  slots_created integer := 0;
  day_of_week_num integer;
BEGIN
  -- Get day of week (0=Sunday, 6=Saturday)
  day_of_week_num := EXTRACT(DOW FROM p_date);
  
  -- Check if doctor has leave on this date
  IF EXISTS (SELECT 1 FROM doctor_leaves WHERE doctor_id = p_doctor_id AND leave_date = p_date AND is_full_day = true) THEN
    RETURN 0;
  END IF;
  
  -- Delete existing slots if force regenerate
  IF p_force_regenerate THEN
    DELETE FROM appointment_slots 
    WHERE doctor_id = p_doctor_id AND appointment_date = p_date AND is_booked = false;
  END IF;
  
  -- Get doctor availability for this day
  FOR availability_record IN 
    SELECT * FROM doctor_availability 
    WHERE doctor_id = p_doctor_id 
    AND day_of_week = day_of_week_num 
    AND is_available = true
  LOOP
    slot_duration := (availability_record.appointment_duration_minutes || ' minutes')::interval;
    slot_start_time := availability_record.start_time;
    
    -- Generate slots until end time
    WHILE slot_start_time < availability_record.end_time LOOP
      slot_end_time := slot_start_time + slot_duration;
      
      -- Skip if slot overlaps with break time
      IF availability_record.break_start_time IS NOT NULL AND availability_record.break_end_time IS NOT NULL THEN
        IF NOT (slot_end_time <= availability_record.break_start_time OR slot_start_time >= availability_record.break_end_time) THEN
          slot_start_time := slot_end_time;
          CONTINUE;
        END IF;
      END IF;
      
      -- Insert slot if it doesn't exist
      INSERT INTO appointment_slots (doctor_id, appointment_date, start_time, end_time)
      VALUES (p_doctor_id, p_date, slot_start_time, slot_end_time)
      ON CONFLICT (doctor_id, appointment_date, start_time) DO NOTHING;
      
      IF FOUND THEN
        slots_created := slots_created + 1;
      END IF;
      
      slot_start_time := slot_end_time;
    END LOOP;
  END LOOP;
  
  RETURN slots_created;
END;
$$ LANGUAGE plpgsql;

-- Create function to get available appointment slots
CREATE OR REPLACE FUNCTION get_available_slots(
  p_doctor_id uuid,
  p_date date
)
RETURNS TABLE (
  slot_id uuid,
  start_time time,
  end_time time,
  is_available boolean
) AS $$
BEGIN
  -- Generate slots for the date if they don't exist
  PERFORM generate_appointment_slots(p_doctor_id, p_date);
  
  -- Return available slots
  RETURN QUERY
  SELECT 
    s.id,
    s.start_time,
    s.end_time,
    NOT s.is_booked as is_available
  FROM appointment_slots s
  WHERE s.doctor_id = p_doctor_id 
  AND s.appointment_date = p_date
  ORDER BY s.start_time;
END;
$$ LANGUAGE plpgsql;

-- Create function to book an appointment slot
CREATE OR REPLACE FUNCTION book_appointment_slot(
  p_slot_id uuid,
  p_visit_id uuid
)
RETURNS boolean AS $$
DECLARE
  slot_available boolean := false;
BEGIN
  -- Check if slot is available
  SELECT NOT is_booked INTO slot_available
  FROM appointment_slots
  WHERE id = p_slot_id;
  
  IF NOT slot_available THEN
    RETURN false;
  END IF;
  
  -- Book the slot
  UPDATE appointment_slots
  SET is_booked = true, visit_id = p_visit_id, updated_at = now()
  WHERE id = p_slot_id AND NOT is_booked;
  
  -- Update visit with appointment details
  UPDATE visits
  SET 
    appointment_slot_id = p_slot_id,
    appointment_type = 'appointment',
    scheduled_time = (
      SELECT (appointment_date + start_time)::timestamptz
      FROM appointment_slots
      WHERE id = p_slot_id
    ),
    updated_at = now()
  WHERE id = p_visit_id;
  
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql;

-- Generate slots for next 30 days for all active doctors
DO $$
DECLARE
  doctor_record RECORD;
  current_date date := CURRENT_DATE;
  end_date date := CURRENT_DATE + INTERVAL '30 days';
BEGIN
  FOR doctor_record IN SELECT id FROM doctors WHERE status = 'active' LOOP
    WHILE current_date <= end_date LOOP
      PERFORM generate_appointment_slots(doctor_record.id, current_date);
      current_date := current_date + 1;
    END LOOP;
    current_date := CURRENT_DATE; -- Reset for next doctor
  END LOOP;
END $$;