CREATE OR REPLACE FUNCTION public.delete_ticket_record(ticket_record_id BIGINT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.attendance WHERE ticket_id = ticket_record_id;
  DELETE FROM public.tickets WHERE id = ticket_record_id;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_all_ticket_records()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE deleted_count INTEGER;
BEGIN
  SELECT COUNT(*)::INTEGER INTO deleted_count FROM public.tickets;
  DELETE FROM public.attendance;
  DELETE FROM public.tickets;
  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_ticket_record(BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_all_ticket_records() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_ticket_record(BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_all_ticket_records() TO service_role;
