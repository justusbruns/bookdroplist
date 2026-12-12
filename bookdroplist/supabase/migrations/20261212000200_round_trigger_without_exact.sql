-- The rounding trigger no longer names exact_* directly, so phase B
-- (20261211000100) can drop those columns without breaking list updates.

CREATE OR REPLACE FUNCTION public.lists_round_private_location()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- Lists created by the old app still send purpose = 'minilibrary'
  IF TG_OP = 'INSERT' AND NEW.purpose = 'minilibrary' THEN
    NEW.location_kind := 'public';
    NEW.edit_mode := 'anyone_with_link';
  END IF;

  IF NEW.location_kind = 'private' THEN
    -- 0.005 deg latitude ~ 555 m; 0.0075 deg longitude ~ 500 m at 52 N
    IF NEW.public_latitude IS NOT NULL THEN
      NEW.public_latitude := round(NEW.public_latitude / 0.005) * 0.005;
    END IF;
    IF NEW.public_longitude IS NOT NULL THEN
      NEW.public_longitude := round(NEW.public_longitude / 0.0075) * 0.0075;
    END IF;
    -- Clear the old exact_* columns if they still exist (phase B drops them)
    NEW := jsonb_populate_record(NEW, '{"exact_latitude": null, "exact_longitude": null}'::jsonb);
  END IF;
  RETURN NEW;
END;
$$;
