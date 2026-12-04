-- REVERSÃO do B3: volta ao estado anterior (service_role sem EXECUTE em escala_wip_modo()). Não mexe em dados nem em flags.
revoke execute on function public.escala_wip_modo() from service_role;
