-- The api-token-session Edge Function signs in for a token with the service role
grant execute on function public.use_api_token(text) to service_role;
grant execute on function public.store_api_token_session(text, text) to service_role;
