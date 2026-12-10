-- Scores and access checks. Expected totals match src/lib/compatibility.test.ts.

do $$
declare
  maya uuid := '11111111-1111-4111-8111-111111111111';
  jordan uuid := '22222222-2222-4222-8222-222222222222';
  sam uuid := '44444444-4444-4444-8444-444444444444';
  noah uuid := '88888888-8888-4888-8888-888888888888';
  score integer;
  visible integer;
  match_count integer;
  message_count integer;
  bio text;
  conversation bigint;
begin
  score := private.compatibility_score(maya, maya);
  if score <> 100 then
    raise exception 'identical profiles scored %, expected 100', score;
  end if;

  if private.compatibility_score(maya, sam) <> private.compatibility_score(sam, maya) then
    raise exception 'score is not symmetric';
  end if;

  if private.compatibility_score(maya, sam) <= private.compatibility_score(maya, jordan) then
    raise exception 'Sam should outrank Jordan for Maya';
  end if;

  if private.compatibility_score(maya, sam) <= private.compatibility_score(maya, noah) then
    raise exception 'Sam should outrank Noah for Maya';
  end if;

  if private.compatibility_score(maya, noah) > 25 then
    raise exception 'Maya and Noah should be a poor match, got %', private.compatibility_score(maya, noah);
  end if;

  perform set_config('request.jwt.claim.sub', maya::text, false);
  execute 'set role authenticated';

  select count(*) into visible from public.profiles where id = sam;
  if visible <> 1 then
    raise exception 'Maya should be able to read Sam';
  end if;

  update public.profiles set bio = 'hacked' where id = sam;
  execute 'reset role';
  select p.bio into bio from public.profiles p where p.id = sam;
  if bio = 'hacked' then
    raise exception 'Maya updated Sam''s profile';
  end if;

  perform set_config('request.jwt.claim.sub', maya::text, false);
  execute 'set role authenticated';
  insert into public.swipes (swiper_id, swipee_id, decision) values (maya, sam, 'like');

  begin
    insert into public.swipes (swiper_id, swipee_id, decision) values (sam, maya, 'like');
    raise exception 'Maya inserted a swipe as Sam';
  exception
    when insufficient_privilege or check_violation or others then
      if sqlerrm = 'Maya inserted a swipe as Sam' then
        raise;
      end if;
  end;

  execute 'reset role';
  perform set_config('request.jwt.claim.sub', sam::text, false);
  execute 'set role authenticated';
  insert into public.swipes (swiper_id, swipee_id, decision) values (sam, maya, 'like');

  execute 'reset role';
  select count(*) into match_count
  from public.matches
  where user_low_id = maya and user_high_id = sam;
  if match_count <> 1 then
    raise exception 'mutual like did not create a match';
  end if;

  select c.id into conversation
  from public.conversations c
  join public.matches m on m.id = c.match_id
  where m.user_low_id = maya and m.user_high_id = sam;

  perform set_config('request.jwt.claim.sub', maya::text, false);
  execute 'set role authenticated';
  insert into public.messages (conversation_id, sender_id, body)
  values (conversation, maya, 'Want to see the place this weekend?');

  perform set_config('request.jwt.claim.sub', noah::text, false);
  select count(*) into message_count from public.messages;
  if message_count <> 0 then
    raise exception 'Noah can read a conversation he is not in';
  end if;

  perform set_config('request.jwt.claim.sub', maya::text, false);
  insert into public.blocks (blocker_id, blocked_id) values (maya, jordan);
  select count(*) into visible from public.profiles where id = jordan;
  if visible <> 0 then
    raise exception 'blocked profile is still visible';
  end if;
  select display_name into bio from public.get_my_blocks() where user_id = jordan;
  if bio is distinct from 'Jordan Lee' then
    raise exception 'blocked list hid the name, got %', bio;
  end if;

  insert into public.reports (reporter_id, reported_id, reason, details)
  values (maya, noah, 'safety', 'Test report');

  execute 'reset role';
  select count(*) into visible from public.reports where reporter_id = maya;
  if visible <> 1 then
    raise exception 'report was not stored';
  end if;

  perform set_config('request.jwt.claim.sub', maya::text, false);
  execute 'set role authenticated';
  select count(*) into visible
  from public.get_candidate_feed(20, 80000)
  where id = noah;
  if visible <> 0 then
    raise exception 'Brooklyn profile leaked into an 80km Austin feed';
  end if;

  select count(*) into visible
  from public.get_candidate_feed(20, null)
  where id = sam;
  if visible <> 0 then
    raise exception 'already swiped profile is still in the feed';
  end if;
end $$;
