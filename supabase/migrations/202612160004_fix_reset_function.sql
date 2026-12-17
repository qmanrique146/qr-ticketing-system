CREATE OR REPLACE FUNCTION public.delete_all_ticket_records()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE deleted_count INTEGER;
BEGIN
  SELECT COUNT(*)::INTEGER INTO deleted_count FROM public.tickets;
  DELETE FROM public.attendance WHERE TRUE;
  DELETE FROM public.tickets WHERE TRUE;
  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_all_ticket_records() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_all_ticket_records() TO service_role;
