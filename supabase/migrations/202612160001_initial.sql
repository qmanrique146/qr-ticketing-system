CREATE TABLE IF NOT EXISTS public.tickets (
  id BIGSERIAL PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  attendee_name TEXT NOT NULL CHECK (char_length(attendee_name) BETWEEN 2 AND 200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.attendance (
  id BIGSERIAL PRIMARY KEY,
  ticket_id BIGINT NOT NULL UNIQUE REFERENCES public.tickets(id) ON DELETE RESTRICT,
  checked_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON public.tickets(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_checked_in_at ON public.attendance(checked_in_at DESC);

ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

-- The backend uses the service-role key. No public client access is granted.
CREATE OR REPLACE FUNCTION public.check_in_ticket(scan_token TEXT)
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
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'INVALID');
  END IF;

  SELECT * INTO found_attendance FROM public.attendance WHERE ticket_id = found_ticket.id;
  IF FOUND THEN
    RETURN jsonb_build_object('status', 'ALREADY_USED', 'fullName', found_ticket.attendee_name,
      'checkedInAt', found_attendance.checked_in_at);
  END IF;

  INSERT INTO public.attendance (ticket_id) VALUES (found_ticket.id) RETURNING * INTO found_attendance;
  RETURN jsonb_build_object('status', 'VALID', 'fullName', found_ticket.attendee_name,
    'checkedInAt', found_attendance.checked_in_at);
END;
$$;

REVOKE ALL ON FUNCTION public.check_in_ticket(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_in_ticket(TEXT) TO service_role;
