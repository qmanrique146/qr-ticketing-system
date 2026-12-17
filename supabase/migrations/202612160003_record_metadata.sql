ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS ticket_type TEXT NOT NULL DEFAULT 'General' CHECK (char_length(ticket_type) BETWEEN 1 AND 50);

ALTER TABLE public.attendance
  ADD COLUMN IF NOT EXISTS gate TEXT;

CREATE OR REPLACE FUNCTION public.check_in_ticket(scan_token TEXT, scan_gate TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  found_ticket public.tickets%ROWTYPE;
  found_attendance public.attendance%ROWTYPE;
BEGIN
  SELECT * INTO found_ticket FROM public.tickets WHERE token = scan_token FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'INVALID'); END IF;

  SELECT * INTO found_attendance FROM public.attendance WHERE ticket_id = found_ticket.id;
  IF FOUND THEN
    RETURN jsonb_build_object('status', 'ALREADY_USED', 'fullName', found_ticket.attendee_name,
      'checkedInAt', found_attendance.checked_in_at, 'gate', found_attendance.gate);
  END IF;

  INSERT INTO public.attendance (ticket_id, gate) VALUES (found_ticket.id, NULLIF(scan_gate, '')) RETURNING * INTO found_attendance;
  RETURN jsonb_build_object('status', 'VALID', 'fullName', found_ticket.attendee_name,
    'checkedInAt', found_attendance.checked_in_at, 'gate', found_attendance.gate);
END;
$$;

REVOKE ALL ON FUNCTION public.check_in_ticket(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_in_ticket(TEXT, TEXT) TO service_role;
