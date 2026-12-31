-- 090_csat_five_point_scale.sql
-- Preserve historical sentiment while moving CSAT to a 1-5 scale:
-- legacy negative (0) -> 1, legacy positive (1) -> 5.
alter table csat_ratings drop constraint if exists csat_ratings_rating_check;
update csat_ratings set rating = case rating when 0 then 1 when 1 then 5 else rating end
where rating in (0, 1);
alter table csat_ratings
  add constraint csat_ratings_rating_check check (rating between 1 and 5);
